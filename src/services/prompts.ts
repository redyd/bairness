/** Prompt templates: templates/prompts/<id>.md, TOML front matter between +++ lines, {{field}} placeholders. */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'smol-toml';
import { PATHS } from '../core/paths.js';

export interface PromptTemplate {
  id: string;
  name: string;
  description: string;
  /** Placeholder name -> question asked to fill it. */
  fields: Record<string, string>;
  body: string;
}

const FRONT_MATTER = /^\+\+\+\r?\n([\s\S]*?)\r?\n\+\+\+\r?\n/;

export function loadPrompts(dir: string = PATHS.prompts): PromptTemplate[] {
  return fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.md'))
    .sort()
    .map((file) => {
      const text = fs.readFileSync(path.join(dir, file), 'utf8');
      const match = FRONT_MATTER.exec(text);
      if (!match) throw new Error(`${file}: missing +++ front matter`);
      const meta = parse(match[1]!) as { name?: string; description?: string; fields?: Record<string, string> };
      if (!meta.name) throw new Error(`${file}: missing name`);
      return { id: path.basename(file, '.md'), name: meta.name, description: meta.description ?? '', fields: meta.fields ?? {}, body: text.slice(match[0].length).trim() };
    });
}

/** Fill the placeholders; an empty answer becomes "(not specified)" so the agent knows to ask or infer. */
export function renderPrompt(template: PromptTemplate, values: Record<string, string>): string {
  return template.body.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    if (!(key in template.fields)) throw new Error(`${template.id}: {{${key}}} is not declared in fields`);
    return values[key]?.trim() || '(not specified)';
  });
}
