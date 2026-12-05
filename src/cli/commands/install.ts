import * as p from '@clack/prompts';
import pc from 'picocolors';
import type { Command } from 'commander';
import { loadCatalog } from '../../core/catalog.js';
import { loadState, recordInstall, saveState } from '../../core/state.js';
import { installItem } from '../../installers/index.js';
import { countFailures, runItems } from '../../services/items.js';
import { disableAiAttribution } from '../../services/attribution.js';
import { installStatusline } from '../../services/statusline.js';
import { applyGlobalOptions, confirm, createPrompter, log, progressHooks, selectAgents, selectItems, type GlobalOptions } from '../ui.js';
import { resetAgents } from './reset.js';

interface InstallOptions extends GlobalOptions {
  items?: string;
  copy?: boolean;
  reset?: boolean;
  statusline?: boolean;
  attribution?: boolean;
}

export function registerInstall(program: Command, withGlobalOptions: (c: Command) => Command): void {
  withGlobalOptions(program.command('install'))
    .description('install skills, plugins, MCP servers, tools and the status line')
    .option('-i, --items <ids>', 'comma-separated catalog ids (see: bairness list)')
    .option('--copy', 'copy skill folders instead of symlinking them')
    .option('--reset', 'wipe the existing local setup first (see: bairness reset)')
    .option('--no-statusline', 'leave the status line alone')
    .option('--no-attribution', 'allow AI co-author trailers in commits and PRs/MRs')
    .action(async (options: InstallOptions) => {
      applyGlobalOptions(options);
      p.intro(pc.bold('bairness install'));

      const agents = await selectAgents(options);
      if (agents.length === 0) return p.outro(pc.red('No agent found (claude, codex, agy).'));

      const items = await selectItems(loadCatalog(), options.items, options);
      const withStatusline = options.statusline !== false && (options.items ? true : await confirm(options, 'Set up the status line?'));

      const state = loadState();
      if (options.reset) await resetAgents(agents, state, options);

      const ctx = { prompter: createPrompter(!options.yes), copySkills: Boolean(options.copy) };
      const runs = await runItems(items, agents, (item, targets) => installItem(item, targets, ctx), progressHooks('Installing'));
      for (const { item, outcome } of runs) recordInstall(state, item.id, item.type, outcome.succeeded, outcome.meta);

      if (withStatusline) {
        log.step(pc.bold('Status line'));
        installStatusline(agents, state).forEach(log.ok);
      }
      if (options.attribution !== false) {
        log.step(pc.bold('No AI attribution'));
        (await disableAiAttribution(agents, state)).forEach(log.ok);
      }
      saveState(state);

      const failures = countFailures(runs);
      p.outro(failures ? pc.yellow(`Done with ${failures} error(s).`) : pc.green('Done. Restart your agents to load everything.'));
      process.exitCode = failures ? 1 : 0;
    });
}
