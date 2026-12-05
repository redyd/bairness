/**
 * Keep AI attribution out of commits and PRs/MRs:
 * - each agent gets its own setting or a global instruction;
 * - a global git commit-msg hook strips leftover AI trailers, whatever wrote them.
 */
import fs from 'node:fs';
import path from 'node:path';
import { AGENTS, type AgentId } from '../agents/index.js';
import { PACKAGE_ROOT } from '../core/paths.js';
import type { State } from '../core/state.js';
import { installGitHooks, removeGitHooks } from './git-hooks.js';

const INSTRUCTIONS_FILE = path.join(PACKAGE_ROOT, 'templates', 'no-ai-attribution.md');

/** Returns one summary line per change. */
export async function disableAiAttribution(agents: AgentId[], state: State): Promise<string[]> {
  const instructions = fs.readFileSync(INSTRUCTIONS_FILE, 'utf8');
  const lines: string[] = [];

  for (const id of agents) {
    const original = AGENTS[id].disableAiAttribution(instructions);
    state.attribution.agents[id] ??= { original }; // keep the very first original
    lines.push(`${AGENTS[id].label}: no AI attribution in commits and PRs/MRs`);
  }

  const hooks = await installGitHooks();
  if (hooks.status === 'installed') {
    state.attribution.gitHooks ??= { previous: hooks.previous };
    lines.push('git: global commit-msg hook strips AI co-author trailers');
  } else {
    lines.push(`git hook skipped: ${hooks.reason}`);
  }
  return lines;
}

/** Undo disableAiAttribution for these agents; the git hook goes when no agent needs it anymore. */
export async function restoreAiAttribution(agents: AgentId[], state: State): Promise<AgentId[]> {
  const restored: AgentId[] = [];
  for (const id of agents) {
    const record = state.attribution.agents[id];
    if (!record) continue;
    AGENTS[id].restoreAiAttribution(record.original);
    delete state.attribution.agents[id];
    restored.push(id);
  }
  const stillUsed = Object.keys(state.attribution.agents).length > 0;
  if (!stillUsed && state.attribution.gitHooks) {
    await removeGitHooks(state.attribution.gitHooks.previous);
    delete state.attribution.gitHooks;
  }
  return restored;
}
