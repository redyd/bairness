import { AGENTS } from '../agents/index.js';
import type { PluginItem, PluginSetting } from '../core/catalog.js';
import { failureReason } from '../core/exec.js';
import { readJsonObject, setJsonKey } from '../core/files/json.js';
import { expandPaths } from '../core/template.js';
import { perAgent, type Installer, type Prompter } from './types.js';

async function applySetting(setting: PluginSetting, prompter: Prompter): Promise<string> {
  const file = expandPaths(setting.file);
  const current = readJsonObject(file)[setting.key];
  const initial = typeof current === 'string' ? current : setting.default;
  const value = await prompter.choice(setting.prompt, setting.choices, initial);
  setJsonKey(file, setting.key, value);
  return `${setting.key} = ${value} (${file})`;
}

export const pluginInstaller: Installer<PluginItem> = {
  async install(item, agents, ctx) {
    const result = await perAgent(agents, async (agent) => {
      const r = await AGENTS[agent].installPlugin(item[agent]!);
      return { ok: r.ok, reason: failureReason(r) };
    });
    for (const agent of result.succeeded) {
      const note = item[agent]?.note;
      if (note) result.notes.push(`${AGENTS[agent].label}: ${note}`);
    }
    if (item.setting && result.succeeded.length > 0) result.notes.push(await applySetting(item.setting, ctx.prompter));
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
