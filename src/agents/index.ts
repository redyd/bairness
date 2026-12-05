import { commandExists } from '../core/exec.js';
import { antigravity } from './antigravity.js';
import { claude } from './claude.js';
import { codex } from './codex.js';
import { AGENT_IDS, type AgentAdapter, type AgentId } from './types.js';

export { AGENT_IDS, type AgentAdapter, type AgentId } from './types.js';

export const AGENTS: Record<AgentId, AgentAdapter> = { claude, codex, antigravity };

const ALIASES: Record<string, AgentId> = {
  claude: 'claude',
  'claude-code': 'claude',
  codex: 'codex',
  antigravity: 'antigravity',
  agy: 'antigravity',
};

export function parseAgentList(list: string): AgentId[] {
  return list
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .map((name) => {
      const id = ALIASES[name];
      if (!id) throw new Error(`Unknown agent "${name}". Expected: ${AGENT_IDS.join(', ')}`);
      return id;
    });
}

export async function detectInstalledAgents(): Promise<AgentId[]> {
  const found = await Promise.all(AGENT_IDS.map(async (id) => ((await commandExists(AGENTS[id].bin)) ? id : undefined)));
  return found.filter((id): id is AgentId => id !== undefined);
}

export const agentLabels = (ids: readonly AgentId[]): string => ids.map((id) => AGENTS[id].label).join(', ');
