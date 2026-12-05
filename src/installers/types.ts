import type { AgentId } from '../agents/types.js';
import type { CatalogItem } from '../core/catalog.js';

/** User interaction an installer may need. Injected so installers stay UI-agnostic. */
export interface Prompter {
  /** Returns undefined when the user skips or input is disabled. */
  secret(name: string): Promise<string | undefined>;
  choice(message: string, choices: string[], initial: string): Promise<string>;
}

export interface InstallContext {
  prompter: Prompter;
  /** Copy skill folders instead of symlinking them. */
  copySkills: boolean;
}

export interface Failure {
  /** undefined when the failure is not specific to one agent. */
  agent?: AgentId;
  reason: string;
}

export interface Outcome {
  succeeded: AgentId[];
  failed: Failure[];
  /** Messages for the user (manual follow-up steps, hints). */
  notes: string[];
  /** Stored in state.json and handed back on removal. */
  meta?: Record<string, unknown>;
}

export interface Installer<T extends CatalogItem = CatalogItem> {
  install(item: T, agents: AgentId[], ctx: InstallContext): Promise<Outcome>;
  update(item: T, agents: AgentId[], ctx: InstallContext): Promise<Outcome>;
  remove(item: T, agents: AgentId[], meta: Record<string, unknown> | undefined): Promise<Outcome>;
}

export const outcome = (partial: Partial<Outcome> = {}): Outcome => ({ succeeded: [], failed: [], notes: [], ...partial });

/** Outcome for an action that covers all agents at once. */
export function allOrNothing(ok: boolean, agents: AgentId[], reason: string, extra: Partial<Outcome> = {}): Outcome {
  return ok ? outcome({ succeeded: agents, ...extra }) : outcome({ failed: [{ reason }], ...extra });
}

/** Run an action per agent and collect the results. */
export async function perAgent(
  agents: AgentId[],
  action: (agent: AgentId) => Promise<{ ok: boolean; reason?: string }>,
): Promise<Outcome> {
  const result = outcome();
  for (const agent of agents) {
    const { ok, reason } = await action(agent);
    if (ok) result.succeeded.push(agent);
    else result.failed.push({ agent, reason: reason ?? 'failed' });
  }
  return result;
}
