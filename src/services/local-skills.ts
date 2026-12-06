/** Your own skills, in ~/.bairness/skills (outside the package, so reinstalls and npx keep them). */
import fs from 'node:fs';
import path from 'node:path';
import { detectInstalledAgents, type AgentId } from '../agents/index.js';
import { loadCatalog, type SkillItem } from '../core/catalog.js';
import { failureReason } from '../core/exec.js';
import { moveToBackup, timestamp } from '../core/files/backup.js';
import { PATHS } from '../core/paths.js';
import type { State } from '../core/state.js';
import { localSkillNames, removeSkills } from '../installers/index.js';

const NAME = /^[a-z0-9][a-z0-9-]*$/;

export const listLocalSkills = (): string[] => localSkillNames(PATHS.localSkills);

/** The catalog entry that installs the local skills folder. */
function localSkillsItem(): SkillItem | undefined {
  return loadCatalog().find((item): item is SkillItem => item.type === 'skill' && Boolean(item.local));
}

export function createLocalSkill(name: string): string {
  if (!NAME.test(name)) throw new Error('Use a kebab-case name, e.g. my-skill');
  const folder = path.join(PATHS.localSkills, name);
  if (fs.existsSync(folder)) throw new Error(`${folder} already exists`);
  fs.mkdirSync(folder, { recursive: true });
  const file = path.join(folder, 'SKILL.md');
  fs.writeFileSync(file, fs.readFileSync(PATHS.skillTemplate, 'utf8').replaceAll('{{name}}', name));
  return file;
}

export interface DeleteReport {
  /** Agents the skill was removed from. */
  agents: AgentId[];
  /** Where the folder was moved. */
  backup?: string;
  error?: string;
}

/** Uninstall the skill from the agents, then move its folder to ~/.bairness/backups. */
export async function deleteLocalSkill(name: string, state: State): Promise<DeleteReport> {
  if (!listLocalSkills().includes(name)) throw new Error(`No skill "${name}" in ${PATHS.localSkills}`);

  const item = localSkillsItem();
  const record = item ? state.items[item.id] : undefined;
  // Not tracked (installed by hand, or state wiped by a reset): try every installed agent.
  const agents = record?.agents.length ? record.agents : await detectInstalledAgents();

  if (agents.length > 0) {
    const result = await removeSkills([name], agents);
    if (!result.ok) return { agents: [], error: failureReason(result) };
    const recorded = record?.meta?.skills;
    if (record && Array.isArray(recorded)) record.meta = { ...record.meta, skills: recorded.filter((s) => s !== name) };
  }

  const backup = moveToBackup(path.join(PATHS.localSkills, name), `skill-${name}-${timestamp()}`);
  return { agents, backup };
}
