import path from 'node:path';
import { run, runJson } from '../core/exec.js';
import { HOME } from '../core/paths.js';
import { readJsonObject, setJsonKey } from '../core/files/json.js';
import type { AgentAdapter, McpServer, ResetTarget } from './types.js';
import { envFlags, headerFlags, okIfAlreadyDone, windowsSafeCommand } from './shared.js';

const SETTINGS = path.join(HOME, '.claude', 'settings.json');
const USER_CONFIG = path.join(HOME, '.claude.json');
const KEPT_MARKETPLACES = new Set(['claude-plugins-official']);

interface ClaudePlugin {
  id: string;
  scope?: string;
}

const isSyncedOrBuiltin = (p: ClaudePlugin) => p.scope === 'synced' || p.id.endsWith('@builtin');

export const claude: AgentAdapter = {
  id: 'claude',
  label: 'Claude Code',
  bin: 'claude',
  skillsAgentId: 'claude-code',
  skillDirs: [path.join(HOME, '.claude', 'skills')],
  protectedSkillEntries: ['synced'], // skills synced from claude.ai
  mcpHeadersFromEnv: false,

  async installPlugin(target) {
    if (target.marketplace) {
      const added = okIfAlreadyDone(await run('claude', ['plugin', 'marketplace', 'add', target.marketplace]));
      if (!added.ok) return added;
    }
    return okIfAlreadyDone(await run('claude', ['plugin', 'install', target.plugin, '--scope', 'user']));
  },
  updatePlugin: (target) => run('claude', ['plugin', 'update', target.plugin, '--scope', 'user']),
  removePlugin: (target) => run('claude', ['plugin', 'uninstall', target.plugin, '--scope', 'user']),

  addMcpServer(server: McpServer) {
    // -e and -H take several values: they must come after the name, or they swallow it.
    if (server.transport === 'http') {
      return run('claude', ['mcp', 'add', '-s', 'user', '--transport', 'http', server.name, server.url, ...headerFlags('-H', server.headers)]);
    }
    const [command, args] = windowsSafeCommand(server.command, server.args, server.windowsCmd);
    return run('claude', ['mcp', 'add', '-s', 'user', server.name, ...envFlags('-e', server.env), '--', command, ...args]);
  },
  removeMcpServer: (name) => run('claude', ['mcp', 'remove', '-s', 'user', name]),

  applyStatusline(command) {
    const original = readJsonObject(SETTINGS).statusLine ?? null;
    setJsonKey(SETTINGS, 'statusLine', { type: 'command', command, padding: 0 });
    return original;
  },
  restoreStatusline(original) {
    setJsonKey(SETTINGS, 'statusLine', original ?? undefined);
  },
  statuslineSummary: (command) => `settings.json statusLine -> ${command}`,

  disableAiAttribution() {
    const original = readJsonObject(SETTINGS).attribution ?? null;
    const kept = typeof original === 'object' && original !== null ? original : {};
    setJsonKey(SETTINGS, 'attribution', { ...kept, commit: '', pr: '' });
    return original;
  },
  restoreAiAttribution(original) {
    setJsonKey(SETTINGS, 'attribution', original ?? undefined);
  },

  async resetTargets() {
    const targets: ResetTarget[] = [];

    const plugins = (await runJson<ClaudePlugin[]>('claude', ['plugin', 'list', '--json'])) ?? [];
    for (const plugin of plugins.filter((p) => !isSyncedOrBuiltin(p))) {
      const scope = plugin.scope ?? 'user';
      targets.push({
        label: `plugin ${plugin.id}`,
        remove: async () => (await run('claude', ['plugin', 'uninstall', plugin.id, '--scope', scope])).ok,
      });
    }

    const marketplaces = (await runJson<{ name: string }[]>('claude', ['plugin', 'marketplace', 'list', '--json'])) ?? [];
    for (const { name } of marketplaces.filter((m) => !KEPT_MARKETPLACES.has(m.name))) {
      targets.push({ label: `marketplace ${name}`, remove: async () => (await run('claude', ['plugin', 'marketplace', 'remove', name])).ok });
    }

    // User-scope servers only: claude.ai connectors are not stored here and stay untouched.
    const servers = Object.keys((readJsonObject(USER_CONFIG).mcpServers as object | undefined) ?? {});
    for (const name of servers) {
      targets.push({ label: `mcp ${name}`, remove: async () => (await claude.removeMcpServer(name)).ok });
    }

    if (readJsonObject(SETTINGS).statusLine !== undefined) {
      targets.push({ label: 'statusLine', remove: async () => (setJsonKey(SETTINGS, 'statusLine', undefined), true) });
    }
    return targets;
  },
};
