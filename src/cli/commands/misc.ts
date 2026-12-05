import pc from 'picocolors';
import type { Command } from 'commander';
import { AGENT_IDS, AGENTS } from '../../agents/index.js';
import { loadCatalog } from '../../core/catalog.js';
import { loadState, saveState } from '../../core/state.js';
import { installStatusline, removeStatusline } from '../../services/statusline.js';
import { applyGlobalOptions, log, selectAgents, type GlobalOptions } from '../ui.js';

interface StatuslineOptions extends GlobalOptions {
  capture?: boolean;
  remove?: boolean;
}

export function registerStatusline(program: Command, withGlobalOptions: (c: Command) => Command): void {
  withGlobalOptions(program.command('statusline'))
    .description('install (or remove) the bairness status line')
    .option('--capture', 'also save the JSON each agent sends to ~/.bairness/capture-<agent>.json (debugging)')
    .option('--remove', 'restore the original status line')
    .action(async (options: StatuslineOptions) => {
      applyGlobalOptions(options);
      const state = loadState();
      const agents = await selectAgents(options);
      if (options.remove) removeStatusline(agents, state).forEach((a) => log.ok(`${AGENTS[a].label}: status line restored`));
      else installStatusline(agents, state, Boolean(options.capture)).forEach(log.ok);
      saveState(state);
    });
}

export function registerStatus(program: Command): void {
  program
    .command('status')
    .description('show what bairness installed, per agent')
    .action(() => {
      const state = loadState();
      const ids = Object.keys(state.items);
      if (ids.length === 0 && Object.keys(state.statusline).length === 0) return console.log(pc.dim('Nothing installed by bairness.'));
      for (const agent of AGENT_IDS) {
        const mine = ids.filter((id) => state.items[id]!.agents.includes(agent));
        if (mine.length === 0 && !state.statusline[agent]) continue;
        console.log(pc.bold(AGENTS[agent].label));
        for (const id of mine) console.log(`  ${pc.dim(state.items[id]!.type.padEnd(7))}${id}`);
        if (state.statusline[agent]) console.log(`  ${pc.dim('status'.padEnd(7))}bairness status line`);
      }
    });
}

export function registerList(program: Command): void {
  program
    .command('list')
    .description('show the catalog')
    .action(() => {
      for (const item of loadCatalog()) {
        const mark = item.default ? pc.green('●') : pc.dim('○');
        console.log(`${mark} ${pc.bold(item.id.padEnd(22))}${pc.dim(item.type.padEnd(7))}${item.description ?? ''}`);
      }
      console.log(pc.dim('\n● selected by default. Edit catalog.toml to add or remove entries.'));
    });
}
