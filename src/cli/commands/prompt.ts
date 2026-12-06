import * as p from '@clack/prompts';
import pc from 'picocolors';
import type { Command } from 'commander';
import { loadPrompts, renderPrompt } from '../../services/prompts.js';
import { unlessCancelled } from '../ui.js';

export function registerPrompt(program: Command): void {
  program
    .command('prompt [template]')
    .description('build a ready-to-paste prompt from a template (security audit, feature, bug fix, ...)')
    .option('-l, --list', 'list the templates')
    .action(async (id: string | undefined, options: { list?: boolean }) => {
      const templates = loadPrompts();
      if (options.list) {
        for (const t of templates) console.log(`${pc.bold(t.id.padEnd(16))}${t.description}`);
        return;
      }
      if (id && !templates.some((t) => t.id === id)) throw new Error(`Unknown template "${id}" (see: bairness prompt --list)`);
      const chosen = id ?? unlessCancelled(await p.select({ message: 'Which prompt?', options: templates.map((t) => ({ value: t.id, label: t.name, hint: t.description })) }));
      const template = templates.find((t) => t.id === chosen)!;

      const values: Record<string, string> = {};
      for (const [key, question] of Object.entries(template.fields)) {
        values[key] = unlessCancelled(await p.text({ message: question, placeholder: 'leave empty to let the agent infer it' })) ?? '';
      }
      p.outro('Copy the prompt below into your agent:');
      console.log(`\n${renderPrompt(template, values)}\n`);
    });
}
