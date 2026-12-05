import path from 'node:path';
import { run, runJson } from '../core/exec.js';
import { HOME } from '../core/paths.js';
import { readJsonObject, setJsonKey } from '../core/files/json.js';
import { removeManagedBlock, setManagedBlock } from '../core/files/managed-block.js';
import type { AgentAdapter, McpServer, ResetTarget } from './types.js';
import { envFlags, headerFlags, okIfAlreadyDone } from './shared.js';

const SETTINGS = path.join(HOME, '.gemini', 'antigravity-cli', 'settings.json');
const MCP_CONFIG = path.join(HOME, '.gemini', 'config', 'mcp_config.json');
const ATTRIBUTION_RULE = path.join(HOME, '.gemini', 'config', 'rules', 'bairness-git-attribution.md');

interface AgyPlugin {
  name?: string;
  builtin?: boolean;
}

function listPlugins(raw: unknown): AgyPlugin[] {
  if (Array.isArray(raw)) return raw as AgyPlugin[];
  const wrapped = (raw as { plugins?: unknown } | undefined)?.plugins;
  return Array.isArray(wrapped) ? (wrapped as AgyPlugin[]) : [];
}

export const antigravity: AgentAdapter = {
  id: 'antigravity',
  label: 'Antigravity CLI',
  bin: 'agy',
  skillsAgentId: 'antigravity-cli',
  skillDirs: [path.join(HOME, '.gemini', 'config', 'skills')],
  protectedSkillEntries: [],
  mcpHeadersFromEnv: false,

  installPlugin: async (target) => okIfAlreadyDone(await run('agy', ['plugin', 'install', target.url ?? target.plugin])),
  updatePlugin: (target) => run('agy', ['plugin', 'install', target.url ?? target.plugin]),
  removePlugin: (target) => run('agy', ['plugin', 'uninstall', target.plugin]),

  addMcpServer(server: McpServer) {
    // `agy mcp add` updates an existing entry, and flags must come before the name.
    if (server.transport === 'http') {
      return run('agy', ['mcp', 'add', ...headerFlags('--header', server.headers), server.name, server.url]);
    }
    return run('agy', ['mcp', 'add', ...envFlags('--env', server.env), server.name, '--', server.command, ...server.args]);
  },
  removeMcpServer: (name) => run('agy', ['mcp', 'remove', name]),

  applyStatusline(command) {
    const original = readJsonObject(SETTINGS).statusLine ?? null;
    setJsonKey(SETTINGS, 'statusLine', { type: 'command', command });
    return original;
  },
  restoreStatusline(original) {
    setJsonKey(SETTINGS, 'statusLine', original ?? undefined);
  },
  disableAiAttribution(instructions) {
    setManagedBlock(ATTRIBUTION_RULE, instructions);
    return null;
  },
  restoreAiAttribution() {
    removeManagedBlock(ATTRIBUTION_RULE);
  },

  statuslineSummary: (command) => `settings.json statusLine -> ${command} (or type: /statusline ${command})`,

  async resetTargets() {
    const targets: ResetTarget[] = [];

    for (const plugin of listPlugins(await runJson<unknown>('agy', ['plugin', 'list', '--json']))) {
      const name = plugin.name;
      if (!name || plugin.builtin) continue;
      targets.push({ label: `plugin ${name}`, remove: async () => (await run('agy', ['plugin', 'uninstall', name])).ok });
    }

    const servers = Object.keys((readJsonObject(MCP_CONFIG).mcpServers as object | undefined) ?? {});
    for (const name of servers) {
      targets.push({ label: `mcp ${name}`, remove: async () => (await antigravity.removeMcpServer(name)).ok });
    }

    if (readJsonObject(SETTINGS).statusLine !== undefined) {
      targets.push({ label: 'statusLine', remove: async () => (setJsonKey(SETTINGS, 'statusLine', undefined), true) });
    }
    return targets;
  },
};
