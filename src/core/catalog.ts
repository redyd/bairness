import fs from 'node:fs';
import { parse } from 'smol-toml';
import { AGENT_IDS, type AgentId } from '../agents/types.js';
import { PATHS } from './paths.js';

interface BaseItem {
  id: string;
  name: string;
  description?: string;
  /** Pre-selected in the install menu. */
  default?: boolean;
  /** Restrict the item to some agents. */
  agents?: AgentId[];
  /** Printed before installing. */
  warning?: string;
}

export interface SkillItem extends BaseItem {
  type: 'skill';
  source: string;
  skills?: string[];
  /** Source is a local folder of skills (one sub-folder per skill). */
  local?: boolean;
  /** Commands run after the skill is installed or updated. */
  postInstall?: string[][];
}

export interface PluginTarget {
  plugin: string;
  marketplace?: string;
  url?: string;
  note?: string;
}

export interface PluginItem extends BaseItem {
  type: 'plugin';
  claude?: PluginTarget;
  codex?: PluginTarget;
  antigravity?: PluginTarget;
}

export interface McpItem extends BaseItem {
  type: 'mcp';
  /** Optional npm package installed globally before registering the server (avoids npx cache issues). */
  npm?: string;
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  url?: string;
  /** HTTP headers; values may reference ${ENV_VARS}. */
  headers?: Record<string, string>;
}

export interface ToolItem extends BaseItem {
  type: 'tool';
  npm: string;
  postInstall?: string[][];
  skillSource?: string;
  linuxNote?: string;
}

export type CatalogItem = SkillItem | PluginItem | McpItem | ToolItem;
export type ItemType = CatalogItem['type'];
const ITEM_TYPES: ItemType[] = ['skill', 'plugin', 'mcp', 'tool'];

/** TOML uses snake_case; the code uses camelCase. */
const KEY_ALIASES: Record<string, string> = { post_install: 'postInstall', skill_source: 'skillSource', note_linux: 'linuxNote' };

export function loadCatalog(file: string = PATHS.catalog): CatalogItem[] {
  const raw = parse(fs.readFileSync(file, 'utf8')) as { item?: Record<string, unknown>[] };
  const items = (raw.item ?? []).map(normalizeKeys) as unknown as CatalogItem[];
  validate(items);
  return items;
}

function normalizeKeys(entry: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(entry).map(([k, v]) => [KEY_ALIASES[k] ?? k, v]));
}

function validate(items: CatalogItem[]): void {
  const seen = new Set<string>();
  for (const item of items) {
    const where = `catalog.toml (${item.id ?? '?'})`;
    if (!item.id || !item.name) throw new Error(`${where}: "id" and "name" are required`);
    if (seen.has(item.id)) throw new Error(`${where}: duplicate id`);
    seen.add(item.id);
    if (!ITEM_TYPES.includes(item.type)) throw new Error(`${where}: unknown type "${String(item.type)}"`);
    for (const agent of item.agents ?? []) {
      if (!AGENT_IDS.includes(agent)) throw new Error(`${where}: unknown agent "${agent}"`);
    }
    if (item.type === 'mcp' && !item.command === !item.url) throw new Error(`${where}: set exactly one of "command" or "url"`);
    if (item.type === 'mcp' && item.npm && !item.command) throw new Error(`${where}: "npm" requires "command"`);
    if (item.type === 'skill' && !item.source) throw new Error(`${where}: "source" is required`);
    if (item.type === 'tool' && !item.npm) throw new Error(`${where}: "npm" is required`);
  }
}

/** The selected agents this item applies to. */
export function targetAgents(item: CatalogItem, selected: readonly AgentId[]): AgentId[] {
  return selected.filter((agent) => {
    if (item.agents && !item.agents.includes(agent)) return false;
    if (item.type === 'plugin') return item[agent] !== undefined;
    return true;
  });
}
