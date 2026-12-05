import fs from 'node:fs';
import path from 'node:path';
import type { SkillItem } from '../core/catalog.js';
import { failureReason } from '../core/exec.js';
import { expandPaths } from '../core/template.js';
import { addSkills, removeSkills, skillsFromSource } from './skills-cli.js';
import { runSteps } from './steps.js';
import { allOrNothing, outcome, type Installer } from './types.js';

/** Sub-folders of `dir` that contain a SKILL.md. */
export function localSkillNames(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(dir, entry.name, 'SKILL.md')))
    .map((entry) => entry.name);
}

export const skillInstaller: Installer<SkillItem> = {
  async install(item, agents, ctx) {
    const source = expandPaths(item.source);
    const skills = item.local ? localSkillNames(source) : item.skills;
    if (item.local && skills?.length === 0) {
      return outcome({ notes: [`No skill in ${source} yet (create one: bairness new-skill <name>)`] });
    }
    const result = await addSkills(source, agents, skills, ctx.copySkills);
    if (!result.ok) return outcome({ failed: [{ reason: failureReason(result) }] });
    const error = await runSteps(item.postInstall ?? []);
    return allOrNothing(!error, agents, error ?? '', { meta: { source, skills: skills ?? ['*'] } });
  },

  async update(item, agents, ctx) {
    // Remote skills are refreshed by the global `npx skills update`.
    // Local skills are re-added so new folders get picked up.
    if (item.local) return this.install(item, agents, ctx);
    const error = await runSteps(item.postInstall ?? []);
    return allOrNothing(!error, agents, error ?? '');
  },

  async remove(item, agents, meta) {
    const source = (meta?.source as string | undefined) ?? expandPaths(item.source);
    const recorded = meta?.skills as string[] | undefined;
    const names = recorded && !recorded.includes('*') ? recorded : await skillsFromSource(source);
    if (names.length === 0) return outcome({ succeeded: agents });
    const result = await removeSkills(names, agents);
    return allOrNothing(result.ok, agents, failureReason(result));
  },
};
