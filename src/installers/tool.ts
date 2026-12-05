import type { ToolItem } from '../core/catalog.js';
import { failureReason } from '../core/exec.js';
import { globalPrefixArgs, npmInstallGlobal, npmUninstallGlobal, pathNote } from './npm-global.js';
import { addSkills, removeSkills, skillsFromSource } from './skills-cli.js';
import { runSteps } from './steps.js';
import { allOrNothing, outcome, type InstallContext, type Installer, type Outcome } from './types.js';
import type { AgentId } from '../agents/index.js';

/** npm install + post-install steps. Also used for updates: reinstalling @latest is the upgrade. */
async function installBinary(item: ToolItem, prefixArgs: string[]): Promise<string | undefined> {
  const npm = await npmInstallGlobal(item.npm, prefixArgs);
  if (!npm.ok) return `npm install -g ${item.npm}: ${failureReason(npm)}`;
  return runSteps(item.postInstall ?? []);
}

function notesFor(item: ToolItem, prefixArgs: string[]): string[] {
  const linux = item.linuxNote && process.platform === 'linux' ? item.linuxNote : undefined;
  return [pathNote(prefixArgs), linux].filter((n): n is string => Boolean(n));
}

async function install(item: ToolItem, agents: AgentId[], ctx: InstallContext): Promise<Outcome> {
  const prefixArgs = await globalPrefixArgs();
  const error = await installBinary(item, prefixArgs);
  if (error) return outcome({ failed: [{ reason: error }] });

  const extra = { notes: notesFor(item, prefixArgs), meta: { prefixArgs } };
  if (!item.skillSource) return outcome({ succeeded: agents, ...extra });
  const skill = await addSkills(item.skillSource, agents, undefined, ctx.copySkills);
  return allOrNothing(skill.ok, agents, `skill: ${failureReason(skill)}`, extra);
}

export const toolInstaller: Installer<ToolItem> = {
  install,

  async update(item, agents) {
    const prefixArgs = await globalPrefixArgs();
    const error = await installBinary(item, prefixArgs);
    return allOrNothing(!error, agents, error ?? '', { meta: { prefixArgs } });
  },

  async remove(item, agents, meta) {
    if (item.skillSource) {
      const names = await skillsFromSource(item.skillSource);
      if (names.length > 0) await removeSkills(names, agents);
    }
    const prefixArgs = (meta?.prefixArgs as string[] | undefined) ?? (await globalPrefixArgs());
    const result = await npmUninstallGlobal(item.npm, prefixArgs);
    return allOrNothing(result.ok, agents, failureReason(result));
  },
};
