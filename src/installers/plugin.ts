import { AGENTS } from '../agents/index.js';
import type { PluginItem } from '../core/catalog.js';
import { failureReason } from '../core/exec.js';
import { perAgent, type Installer } from './types.js';

export const pluginInstaller: Installer<PluginItem> = {
  async install(item, agents) {
    const result = await perAgent(agents, async (agent) => {
      const r = await AGENTS[agent].installPlugin(item[agent]!);
      return { ok: r.ok, reason: failureReason(r) };
    });
    for (const agent of result.succeeded) {
      const note = item[agent]?.note;
      if (note) result.notes.push(`${AGENTS[agent].label}: ${note}`);
    }
    return result;
  },

  update: (item, agents) =>
    perAgent(agents, async (agent) => {
      const r = await AGENTS[agent].updatePlugin(item[agent]!);
      return { ok: r.ok, reason: failureReason(r) };
    }),

  remove: (item, agents) =>
    perAgent(agents, async (agent) => {
      const r = await AGENTS[agent].removePlugin(item[agent]!);
      return { ok: r.ok, reason: failureReason(r) };
    }),
};
