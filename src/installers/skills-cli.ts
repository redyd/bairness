/** Thin wrapper around the `npx skills` CLI (vercel-labs/skills). */
import { AGENTS, detectInstalledAgents, type AgentId } from '../agents/index.js';
import { parseJson, run, type RunResult } from '../core/exec.js';
import { IS_WINDOWS } from '../core/paths.js';

const SKILLS = ['-y', 'skills@latest'] as const;

const agentFlags = (agents: AgentId[]) => agents.flatMap((a) => ['-a', AGENTS[a].skillsAgentId]);

export async function addSkills(source: string, agents: AgentId[], skills: string[] | undefined, copy: boolean): Promise<RunResult> {
  const args = (useCopy: boolean) => [
    ...SKILLS, 'add', source, '-g', '-y',
    ...agentFlags(agents),
    ...(skills ?? []).flatMap((s) => ['--skill', s]),
    ...(useCopy ? ['--copy'] : []),
  ];
  const result = await run('npx', args(copy));
  // Symlinks need developer mode on Windows: fall back to copies.
  if (!result.ok && !copy && IS_WINDOWS) return run('npx', args(true));
  return result;
}

/**
 * -a for a partial removal only: with -a the skills CLI keeps the shared ~/.agents/skills folder
 * (read by Codex and others), so removing from every installed agent must go without it.
 */
async function removeFlags(agents: AgentId[]): Promise<string[]> {
  const installed = await detectInstalledAgents();
  return installed.every((a) => agents.includes(a)) ? [] : agentFlags(agents);
}

export async function removeSkills(names: string[], agents: AgentId[]): Promise<RunResult> {
  // Names before the flags: -a is variadic in the skills CLI and would read them as agent names.
  return run('npx', [...SKILLS, 'remove', ...names, '-g', '-y', ...(await removeFlags(agents))]);
}

/** Remove every skill tracked by the skills CLI for these agents. */
export async function removeAllTrackedSkills(agents: AgentId[]): Promise<RunResult> {
  return run('npx', [...SKILLS, 'remove', '-g', '-y', '--skill', '*', ...(await removeFlags(agents))]);
}

export function updateAllSkills(): Promise<RunResult> {
  return run('npx', [...SKILLS, 'update', '-g', '-y']);
}

/** Names of globally installed skills that came from `source`. */
export async function skillsFromSource(source: string): Promise<string[]> {
  const result = await run('npx', [...SKILLS, 'ls', '-g', '--json'], { mutates: false });
  const list = parseJson<{ name: string; source?: string }[]>(result.stdout) ?? [];
  return list.filter((s) => s.source && sameSource(s.source, source)).map((s) => s.name);
}

function normalizeSource(source: string): string {
  return source.toLowerCase().replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, '');
}

const sameSource = (a: string, b: string) => normalizeSource(a) === normalizeSource(b);
