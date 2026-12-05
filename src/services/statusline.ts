import fs from 'node:fs';
import path from 'node:path';
import { AGENTS, type AgentId } from '../agents/index.js';
import { execSettings } from '../core/exec.js';
import { PATHS } from '../core/paths.js';
import type { State } from '../core/state.js';

export function statuslineCommand(agent: AgentId, capture: boolean): string {
  return `node "${PATHS.statuslineScript}" --agent ${agent}${capture ? ' --capture' : ''}`;
}

function copyScript(): void {
  if (!fs.existsSync(PATHS.statuslineBuild)) {
    throw new Error(`${PATHS.statuslineBuild} not found: run "npm run bundle" first.`);
  }
  if (execSettings.dryRun) return;
  fs.mkdirSync(path.dirname(PATHS.statuslineScript), { recursive: true });
  fs.copyFileSync(PATHS.statuslineBuild, PATHS.statuslineScript);
}

/** Install the bairness status line. Returns one summary line per agent. */
export function installStatusline(agents: AgentId[], state: State, capture = false): string[] {
  copyScript();
  return agents.map((id) => {
    const agent = AGENTS[id];
    const command = statuslineCommand(id, capture);
    const original = agent.applyStatusline(command);
    // Keep the very first original value, so re-installs don't lose it.
    state.statusline[id] ??= { original };
    return `${agent.label}: ${agent.statuslineSummary(command)}`;
  });
}

/** Restore what was configured before bairness. Returns the agents restored. */
export function removeStatusline(agents: AgentId[], state: State): AgentId[] {
  const restored: AgentId[] = [];
  for (const id of agents) {
    const record = state.statusline[id];
    if (!record) continue;
    AGENTS[id].restoreStatusline(record.original);
    delete state.statusline[id];
    restored.push(id);
  }
  return restored;
}
