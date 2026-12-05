/**
 * Wipe the local setup of some agents so bairness starts from a clean slate.
 *
 * Kept: anything synced from claude.ai (plugins, connectors), built-in plugins,
 * Codex default/remote plugins, authentication, history and other settings.
 * Skill folders are moved to ~/.bairness/backups/reset-<date>/, never deleted.
 */
import fs from 'node:fs';
import path from 'node:path';
import { AGENTS, type AgentId } from '../agents/index.js';
import type { ResetTarget } from '../agents/types.js';
import { moveToBackup, timestamp } from '../core/files/backup.js';
import type { State } from '../core/state.js';
import { removeAllTrackedSkills } from '../installers/index.js';

export interface ResetStep extends ResetTarget {
  agent: AgentId;
}

export interface ResetReport {
  step: ResetStep;
  ok: boolean;
}

/** Hidden entries (.system, .trash...) belong to the agent itself. */
const isProtected = (entry: string, protectedEntries: string[]) => entry.startsWith('.') || protectedEntries.includes(entry);

function skillFolderSteps(agent: AgentId, backupGroup: string): ResetStep[] {
  const { skillDirs, protectedSkillEntries } = AGENTS[agent];
  return skillDirs
    .filter((dir) => fs.existsSync(dir))
    .flatMap((dir) => fs.readdirSync(dir).filter((entry) => !isProtected(entry, protectedSkillEntries)).map((entry) => path.join(dir, entry)))
    .map((folder) => ({ agent, label: `skill ${folder}`, remove: async () => (moveToBackup(folder, backupGroup), true) }));
}

export async function planReset(agents: AgentId[]): Promise<ResetStep[]> {
  const backupGroup = `reset-${timestamp()}`;
  const steps: ResetStep[] = [];
  for (const agent of agents) {
    const targets = await AGENTS[agent].resetTargets();
    steps.push(...targets.map((t) => ({ ...t, agent })), ...skillFolderSteps(agent, backupGroup));
  }
  return steps;
}

export async function executeReset(steps: ResetStep[], agents: AgentId[], state: State): Promise<ResetReport[]> {
  // Let the skills CLI drop its own records first so its lock file stays consistent.
  await removeAllTrackedSkills(agents);

  const reports: ResetReport[] = [];
  for (const step of steps) {
    const ok = await step.remove().catch(() => false);
    reports.push({ step, ok });
  }

  for (const [id, item] of Object.entries(state.items)) {
    item.agents = item.agents.filter((a) => !agents.includes(a));
    if (item.agents.length === 0) delete state.items[id];
  }
  for (const agent of agents) delete state.statusline[agent];
  return reports;
}
