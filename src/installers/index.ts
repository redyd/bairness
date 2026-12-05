import type { AgentId } from '../agents/index.js';
import type { CatalogItem } from '../core/catalog.js';
import { mcpInstaller } from './mcp.js';
import { pluginInstaller } from './plugin.js';
import { skillInstaller } from './skill.js';
import { toolInstaller } from './tool.js';
import type { InstallContext, Installer, Outcome } from './types.js';

export type { InstallContext, Outcome, Prompter } from './types.js';
export { localSkillNames } from './skill.js';
export { removeAllTrackedSkills, removeSkills, updateAllSkills } from './skills-cli.js';

const INSTALLERS: { [K in CatalogItem['type']]: Installer<Extract<CatalogItem, { type: K }>> } = {
  skill: skillInstaller,
  plugin: pluginInstaller,
  mcp: mcpInstaller,
  tool: toolInstaller,
};

const installerFor = (item: CatalogItem) => INSTALLERS[item.type] as Installer<CatalogItem>;

export const installItem = (item: CatalogItem, agents: AgentId[], ctx: InstallContext): Promise<Outcome> =>
  installerFor(item).install(item, agents, ctx);

export const updateItem = (item: CatalogItem, agents: AgentId[], ctx: InstallContext): Promise<Outcome> =>
  installerFor(item).update(item, agents, ctx);

export const removeItem = (item: CatalogItem, agents: AgentId[], meta?: Record<string, unknown>): Promise<Outcome> =>
  installerFor(item).remove(item, agents, meta);
