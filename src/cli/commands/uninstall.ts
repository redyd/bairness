import fs from 'node:fs';
import pc from 'picocolors';
import type { Command } from 'commander';
import { AGENT_IDS, AGENTS, parseAgentList, type AgentId } from '../../agents/index.js';
import { loadCatalog } from '../../core/catalog.js';
import { execSettings } from '../../core/exec.js';
import { loadState, recordRemoval, saveState } from '../../core/state.js';
import { expandPaths } from '../../core/template.js';
import { removeItem } from '../../installers/index.js';
import { countFailures, runItems } from '../../services/items.js';
import { restoreAiAttribution } from '../../services/attribution.js';
import { removeStatusline } from '../../services/statusline.js';
import { applyGlobalOptions, confirm, log, progressHooks, type GlobalOptions } from '../ui.js';

interface UninstallOptions extends GlobalOptions {
  items?: string;
  purgeMemory?: boolean;
}

function purgeSharedMemory(): void {
  const memory = loadCatalog().find((item) => item.id === 'memory');
  const file = memory?.type === 'mcp' ? memory.env?.MEMORY_FILE_PATH : undefined;
  if (!file) return;
  const path = expandPaths(file);
  if (fs.existsSync(path) && !execSettings.dryRun) fs.rmSync(path);
  log.ok(`shared memory deleted (${path})`);
}

export function registerUninstall(program: Command, withGlobalOptions: (c: Command) => Command): void {
  withGlobalOptions(program.command('uninstall'))
    .description('remove what bairness installed and restore the original status line')
    .option('-i, --items <ids>', 'only these catalog ids')
    .option('--purge-memory', 'also delete the shared memory file')
    .action(async (options: UninstallOptions) => {
      applyGlobalOptions(options);
      const state = loadState();
      const agents: AgentId[] = options.agents ? parseAgentList(options.agents) : [...AGENT_IDS];
      const only = options.items?.split(',').map((s) => s.trim());
      const catalog = loadCatalog();
      const items = catalog.filter((item) => state.items[item.id] && (!only || only.includes(item.id)));
      const installedOn = (id: string, candidates: AgentId[]) => candidates.filter((a) => state.items[id]?.agents.includes(a));

      const orphans = Object.keys(state.items).filter((id) => !catalog.some((item) => item.id === id));
      if (orphans.length > 0) log.warn(`No longer in the catalog (remove by hand or with bairness reset): ${orphans.join(', ')}`);

      console.log(pc.bold('Will remove:'));
      for (const item of items) console.log(`  - ${item.name} (${installedOn(item.id, agents).map((a) => AGENTS[a].label).join(', ')})`);
      if (!only) console.log('  - bairness status line and AI attribution guard (originals restored)');
      if (!(await confirm(options, 'Continue?'))) return;

      const runs = await runItems(
        items,
        agents,
        (item, targets) => removeItem(item, targets, state.items[item.id]?.meta),
        progressHooks('Removing'),
        (item, targets) => installedOn(item.id, targets),
      );
      for (const { item, outcome } of runs) recordRemoval(state, item.id, outcome.succeeded);

      if (!only) {
        removeStatusline(agents, state).forEach((a) => log.ok(`${AGENTS[a].label}: status line restored`));
        (await restoreAiAttribution(agents, state)).forEach((a) => log.ok(`${AGENTS[a].label}: attribution settings restored`));
      }
      if (options.purgeMemory) purgeSharedMemory();
      saveState(state);
      process.exitCode = countFailures(runs) > 0 ? 1 : 0;
    });
}
