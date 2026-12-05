import pc from 'picocolors';
import type { Command } from 'commander';
import { AGENT_IDS, parseAgentList, type AgentId } from '../../agents/index.js';
import { loadCatalog } from '../../core/catalog.js';
import { failureReason } from '../../core/exec.js';
import { loadState, recordInstall, saveState } from '../../core/state.js';
import { updateAllSkills, updateItem } from '../../installers/index.js';
import { countFailures, runItems } from '../../services/items.js';
import { disableAiAttribution } from '../../services/attribution.js';
import { installStatusline } from '../../services/statusline.js';
import { applyGlobalOptions, createPrompter, log, progressHooks, type GlobalOptions } from '../ui.js';

interface UpdateOptions extends GlobalOptions {
  copy?: boolean;
}

export function registerUpdate(program: Command, withGlobalOptions: (c: Command) => Command): void {
  withGlobalOptions(program.command('update'))
    .description('update everything bairness installed')
    .option('--copy', 'skills were installed as copies: reinstall them')
    .action(async (options: UpdateOptions) => {
      applyGlobalOptions(options);
      const state = loadState();
      const items = loadCatalog().filter((item) => state.items[item.id]);
      if (items.length === 0) return console.log(pc.dim('Nothing installed by bairness yet. Run: bairness install'));

      const agents = options.agents ? parseAgentList(options.agents) : [...AGENT_IDS];
      const installedOn = (id: string, candidates: AgentId[]) => candidates.filter((a) => state.items[id]?.agents.includes(a));

      log.step(`${pc.bold('Skills')} ${pc.dim('(npx skills update)')}`);
      const skills = await updateAllSkills();
      if (skills.ok) log.ok('skills up to date');
      else log.fail(failureReason(skills));

      const ctx = { prompter: createPrompter(false), copySkills: Boolean(options.copy) };
      const runs = await runItems(
        items,
        agents,
        (item, targets) => updateItem(item, targets, ctx),
        progressHooks('Updating'),
        (item, targets) => installedOn(item.id, targets),
      );
      for (const { item, outcome } of runs) recordInstall(state, item.id, item.type, outcome.succeeded, outcome.meta);

      const statuslineAgents = Object.keys(state.statusline) as AgentId[];
      if (statuslineAgents.length > 0) installStatusline(statuslineAgents, state).forEach(log.ok);
      const attributionAgents = Object.keys(state.attribution.agents) as AgentId[];
      if (attributionAgents.length > 0) (await disableAiAttribution(attributionAgents, state)).forEach(log.ok);
      saveState(state);

      process.exitCode = countFailures(runs) + (skills.ok ? 0 : 1) > 0 ? 1 : 0;
    });
}
