import * as p from '@clack/prompts';
import type { Command } from 'commander';
import { agentLabels } from '../../agents/index.js';
import { loadState, saveState } from '../../core/state.js';
import { createLocalSkill, deleteLocalSkill, listLocalSkills } from '../../services/local-skills.js';
import { applyGlobalOptions, confirm, log, type GlobalOptions } from '../ui.js';

async function pickSkill(): Promise<string | undefined> {
  const skills = listLocalSkills();
  if (skills.length === 0) return undefined;
  const choice = await p.select({ message: 'Which skill do you want to delete?', options: skills.map((s) => ({ value: s, label: s })) });
  return p.isCancel(choice) ? undefined : choice;
}

export function registerLocalSkills(program: Command, withGlobalOptions: (c: Command) => Command): void {
  program
    .command('new-skill <name>')
    .description('create ~/.bairness/skills/<name>/SKILL.md from the template')
    .action((name: string) => {
      log.ok(createLocalSkill(name));
      log.info('Then: bairness install --items my-skills');
    });

  withGlobalOptions(program.command('remove-skill [name]'))
    .description('uninstall one of your skills from the agents and move its folder to ~/.bairness/backups')
    .action(async (name: string | undefined, options: GlobalOptions) => {
      applyGlobalOptions(options);
      const skill = name ?? (options.yes ? undefined : await pickSkill());
      if (!skill) return log.info('No skill to delete (~/.bairness/skills is empty, or nothing was chosen).');
      if (!(await confirm(options, `Delete the skill "${skill}"?`))) return;

      const state = loadState();
      const report = await deleteLocalSkill(skill, state);
      if (report.error) return log.fail(`Could not uninstall ${skill}: ${report.error}`);
      saveState(state);
      if (report.agents.length > 0) log.ok(`removed from ${agentLabels(report.agents)}`);
      if (report.backup) log.ok(`folder moved to ${report.backup}`);
    });
}
