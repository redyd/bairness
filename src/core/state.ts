import fs from 'node:fs';
import path from 'node:path';
import type { AgentId } from '../agents/types.js';
import { PATHS } from './paths.js';
import { execSettings } from './exec.js';

export interface InstalledItem {
  type: string;
  agents: AgentId[];
  installedAt: string;
  /** Whatever the installer needs later to remove the item. */
  meta?: Record<string, unknown>;
}

export interface StatuslineRecord {
  /** Setting value before bairness changed it; null when there was none. */
  original: unknown;
}

export interface AttributionRecord {
  /** Per agent, what disableAiAttribution returned. */
  agents: Partial<Record<AgentId, { original: unknown }>>;
  /** Set when bairness owns git core.hooksPath; previous global value. */
  gitHooks?: { previous: string | null };
}

export interface State {
  version: 1;
  items: Record<string, InstalledItem>;
  statusline: Partial<Record<AgentId, StatuslineRecord>>;
  attribution: AttributionRecord;
}

const emptyState = (): State => ({ version: 1, items: {}, statusline: {}, attribution: { agents: {} } });

export function loadState(): State {
  try {
    const saved = JSON.parse(fs.readFileSync(PATHS.state, 'utf8')) as Partial<State>;
    return {
      ...emptyState(),
      items: saved.items ?? {},
      statusline: saved.statusline ?? {},
      attribution: { agents: {}, ...saved.attribution },
    };
  } catch {
    return emptyState();
  }
}

export function saveState(state: State): void {
  if (execSettings.dryRun) return;
  fs.mkdirSync(path.dirname(PATHS.state), { recursive: true });
  fs.writeFileSync(PATHS.state, `${JSON.stringify(state, null, 2)}\n`);
}

export function recordInstall(state: State, id: string, type: string, agents: AgentId[], meta?: Record<string, unknown>): void {
  if (agents.length === 0) return;
  const previous = state.items[id];
  state.items[id] = {
    type,
    agents: [...new Set([...(previous?.agents ?? []), ...agents])],
    installedAt: new Date().toISOString(),
    meta: meta ?? previous?.meta,
  };
}

export function recordRemoval(state: State, id: string, agents: AgentId[]): void {
  const item = state.items[id];
  if (!item) return;
  item.agents = item.agents.filter((a) => !agents.includes(a));
  if (item.agents.length === 0) delete state.items[id];
}
