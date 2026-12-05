import pc from 'picocolors';
import type { Command } from 'commander';
import { AGENTS, type AgentId } from '../../agents/index.js';
import { loadState, saveState, type State } from '../../core/state.js';
import { executeReset, planReset } from '../../services/reset.js';
import { applyGlobalOptions, confirm, log, selectAgents, type GlobalOptions } from '../ui.js';

/** Show what will be removed, confirm, then wipe. Shared with `install --reset`. */
export async function resetAgents(agents: AgentId[], state: State, options: GlobalOptions): Promise<void> {
  const steps = await planReset(agents);
  if (steps.length === 0) return log.info('Nothing to clean.');

  console.log(pc.bold('\nWill remove (skill folders are moved to ~/.bairness/backups/):'));
  for (const step of steps) console.log(`  - ${AGENTS[step.agent].label}: ${step.label}`);
  console.log(pc.dim('Kept: claude.ai synced plugins and connectors, built-in plugins, Codex default plugins, auth, history.'));
  if (!(await confirm(options, 'Remove all of this?'))) return;

  const reports = await executeReset(steps, agents, state);
  for (const { step, ok } of reports) (ok ? log.ok : log.fail)(`${AGENTS[step.agent].label}: ${step.label}`);
  saveState(state);
}

export function registerReset(program: Command, withGlobalOptions: (c: Command) => Command): void {
  withGlobalOptions(program.command('reset'))
    .description('wipe the local setup (skills, plugins, MCP servers, status line); keeps synced connectors')
    .action(async (options: GlobalOptions) => {
      applyGlobalOptions(options);
      await resetAgents(await selectAgents(options), loadState(), options);
    });
}
