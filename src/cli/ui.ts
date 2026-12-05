/** Everything that talks to the terminal: prompts, progress output, option parsing helpers. */
import * as p from '@clack/prompts';
import pc from 'picocolors';
import { AGENT_IDS, AGENTS, agentLabels, detectInstalledAgents, parseAgentList, type AgentId } from '../agents/index.js';
import type { CatalogItem } from '../core/catalog.js';
import { execSettings } from '../core/exec.js';
import type { Prompter } from '../installers/index.js';
import type { ItemRunHooks } from '../services/items.js';

export interface GlobalOptions {
  agents?: string;
  yes?: boolean;
  dryRun?: boolean;
  verbose?: boolean;
}

export const log = {
  step: (text: string) => console.log(`${pc.cyan('›')} ${text}`),
  ok: (text: string) => console.log(`  ${pc.green('✓')} ${text}`),
  fail: (text: string) => console.log(`  ${pc.red('✗')} ${text}`),
  warn: (text: string) => console.log(pc.yellow(`  ! ${text}`)),
  info: (text: string) => console.log(pc.dim(`  ${text}`)),
};

export function applyGlobalOptions(options: GlobalOptions): void {
  execSettings.dryRun = Boolean(options.dryRun);
  execSettings.verbose = Boolean(options.verbose);
  if (options.dryRun) console.log(pc.yellow('Dry run: commands are printed, nothing is changed.'));
}

/** Exit cleanly when the user cancels a prompt (Ctrl+C / Esc). */
function unlessCancelled<T>(value: T): Exclude<T, symbol> {
  if (p.isCancel(value)) {
    p.cancel('Cancelled.');
    process.exit(1);
  }
  return value as Exclude<T, symbol>;
}

export async function confirm(options: GlobalOptions, message: string): Promise<boolean> {
  if (options.yes || options.dryRun) return true;
  return unlessCancelled(await p.confirm({ message }));
}

/** Agents from --agents, or a menu of the installed ones (all of them with --yes). */
export async function selectAgents(options: GlobalOptions): Promise<AgentId[]> {
  const installed = await detectInstalledAgents();
  if (options.agents) {
    const wanted = parseAgentList(options.agents);
    for (const id of wanted.filter((a) => !installed.includes(a))) log.warn(`${AGENTS[id].label} not found (${AGENTS[id].bin}): skipped`);
    return wanted.filter((a) => installed.includes(a));
  }
  if (options.yes || installed.length <= 1) return installed;
  const chosen = unlessCancelled(
    await p.multiselect({
      message: 'Which agents do you want to configure?',
      options: AGENT_IDS.filter((a) => installed.includes(a)).map((a) => ({ value: a, label: AGENTS[a].label })),
      initialValues: installed,
      required: true,
    }),
  );
  return AGENT_IDS.filter((a) => chosen.includes(a)); // stable order, whatever the click order
}

const TYPE_LABELS: Record<CatalogItem['type'], string> = { skill: 'skill', plugin: 'plugin', mcp: 'mcp', tool: 'tool' };

/** Items from --items, the defaults with --yes, or a menu. */
export async function selectItems(catalog: CatalogItem[], itemsOption: string | undefined, options: GlobalOptions): Promise<CatalogItem[]> {
  if (itemsOption) {
    const ids = itemsOption.split(',').map((s) => s.trim()).filter(Boolean);
    const unknown = ids.filter((id) => !catalog.some((item) => item.id === id));
    if (unknown.length > 0) throw new Error(`Unknown items: ${unknown.join(', ')} (see: bairness list)`);
    return catalog.filter((item) => ids.includes(item.id));
  }
  const defaults = catalog.filter((item) => item.default);
  if (options.yes) return defaults;
  const chosen = unlessCancelled(
    await p.multiselect<string>({
      message: 'What do you want to install?',
      options: catalog.map((item) => ({
        value: item.id,
        label: `${pc.dim(`[${TYPE_LABELS[item.type]}]`)} ${item.name}`,
        hint: item.description,
      })),
      initialValues: defaults.map((item) => item.id),
      required: false,
    }),
  );
  return catalog.filter((item) => chosen.includes(item.id));
}

export function createPrompter(interactive: boolean): Prompter {
  return {
    async secret(name) {
      if (!interactive) return undefined;
      const value = unlessCancelled(await p.password({ message: `${name} (leave empty to skip)` }));
      return value || undefined;
    },
    async choice(message, choices, initial) {
      if (!interactive) return initial;
      return unlessCancelled(await p.select({ message, options: choices.map((c) => ({ value: c, label: c })), initialValue: initial }));
    },
  };
}

/** Progress output for install / update / uninstall loops. */
export function progressHooks(verb: string): ItemRunHooks {
  return {
    onSkip: (item) => log.info(`${item.name}: no selected agent applies, skipped`),
    onStart: (item, agents) => {
      log.step(`${verb} ${pc.bold(item.name)} ${pc.dim(`→ ${agentLabels(agents)}`)}`);
      if (item.warning) log.warn(item.warning);
    },
    onDone: ({ outcome }) => {
      if (outcome.succeeded.length > 0) log.ok(agentLabels(outcome.succeeded));
      for (const failure of outcome.failed) log.fail(failure.agent ? `${AGENTS[failure.agent].label}: ${failure.reason}` : failure.reason);
      for (const note of outcome.notes) log.info(note);
    },
  };
}
