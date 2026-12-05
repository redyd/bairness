import type { AgentId } from '../agents/index.js';
import { targetAgents, type CatalogItem } from '../core/catalog.js';
import type { Outcome } from '../installers/index.js';

export interface ItemRun {
  item: CatalogItem;
  agents: AgentId[];
  outcome: Outcome;
}

export interface ItemRunHooks {
  /** Called before an item starts. */
  onStart?(item: CatalogItem, agents: AgentId[]): void;
  /** Called when an item does not apply to any selected agent. */
  onSkip?(item: CatalogItem): void;
  onDone?(run: ItemRun): void;
}

/**
 * Apply `action` to each item for the agents it targets, one item at a time.
 * `agentsFor` lets callers narrow the agents per item (e.g. only where it is installed).
 */
export async function runItems(
  items: CatalogItem[],
  selected: AgentId[],
  action: (item: CatalogItem, agents: AgentId[]) => Promise<Outcome>,
  hooks: ItemRunHooks = {},
  agentsFor: (item: CatalogItem, agents: AgentId[]) => AgentId[] = (_, agents) => agents,
): Promise<ItemRun[]> {
  const runs: ItemRun[] = [];
  for (const item of items) {
    const agents = agentsFor(item, targetAgents(item, selected));
    if (agents.length === 0) {
      hooks.onSkip?.(item);
      continue;
    }
    hooks.onStart?.(item, agents);
    const run: ItemRun = { item, agents, outcome: await action(item, agents) };
    hooks.onDone?.(run);
    runs.push(run);
  }
  return runs;
}

export const countFailures = (runs: ItemRun[]): number => runs.reduce((n, r) => n + r.outcome.failed.length, 0);
