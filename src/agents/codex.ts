import path from 'node:path';
import { run, runJson, type RunResult } from '../core/exec.js';
import { HOME } from '../core/paths.js';
import { removeManagedBlock, setManagedBlock } from '../core/files/managed-block.js';
import { getTomlKey, readText, setTomlKey, tomlKey, writeTomlFile } from '../core/files/toml.js';
import type { AgentAdapter, McpServer, ResetTarget } from './types.js';
import { envFlags, okIfAlreadyDone } from './shared.js';

const CONFIG = path.join(HOME, '.codex', 'config.toml');
const AGENTS_MD = path.join(HOME, '.codex', 'AGENTS.md');

/** Codex has no custom-command status line, so bairness uses its built-in items. */
export const CODEX_STATUS_ITEMS = ['model-with-reasoning', 'git-branch', 'context-remaining', 'five-hour-limit', 'weekly-limit'];
const STATUS_LINE = `status_line = [${CODEX_STATUS_ITEMS.map((i) => JSON.stringify(i)).join(', ')}]`;

interface CodexPluginList {
  installed?: { pluginId: string; source?: { source?: string } }[];
}

/** Literal and env-backed HTTP headers live in config.toml, which `codex mcp add` cannot set. */
function writeHttpHeaders(server: Extract<McpServer, { transport: 'http' }>): void {
  const table = `mcp_servers.${tomlKey(server.name)}`;
  const inline = (map: Record<string, string>) =>
    `{ ${Object.entries(map).map(([k, v]) => `${JSON.stringify(k)} = ${JSON.stringify(v)}`).join(', ')} }`;

  let text = readText(CONFIG);
  if (Object.keys(server.headers).length) text = setTomlKey(text, table, 'http_headers', `http_headers = ${inline(server.headers)}`);
  if (Object.keys(server.envHeaders).length) text = setTomlKey(text, table, 'env_http_headers', `env_http_headers = ${inline(server.envHeaders)}`);
  writeTomlFile(CONFIG, text);
}

export const codex: AgentAdapter = {
  id: 'codex',
  label: 'Codex',
  bin: 'codex',
  skillsAgentId: 'codex',
  skillDirs: [path.join(HOME, '.agents', 'skills'), path.join(HOME, '.codex', 'skills')],
  protectedSkillEntries: [], // hidden entries such as .system are always kept
  mcpHeadersFromEnv: true,

  async installPlugin(target) {
    if (target.marketplace) {
      const added = okIfAlreadyDone(await run('codex', ['plugin', 'marketplace', 'add', target.marketplace]));
      if (!added.ok) return added;
    }
    return okIfAlreadyDone(await run('codex', ['plugin', 'add', target.plugin]));
  },
  async updatePlugin(target) {
    await run('codex', ['plugin', 'marketplace', 'upgrade']);
    return okIfAlreadyDone(await run('codex', ['plugin', 'add', target.plugin]));
  },
  removePlugin: (target) => run('codex', ['plugin', 'remove', target.plugin]),

  async addMcpServer(server): Promise<RunResult> {
    if (server.transport === 'stdio') {
      return run('codex', ['mcp', 'add', ...envFlags('--env', server.env), server.name, '--', server.command, ...server.args]);
    }
    const bearer = server.bearerEnv ? ['--bearer-token-env-var', server.bearerEnv] : [];
    const result = await run('codex', ['mcp', 'add', server.name, '--url', server.url, ...bearer]);
    if (result.ok) writeHttpHeaders(server);
    return result;
  },
  removeMcpServer: (name) => run('codex', ['mcp', 'remove', name]),

  applyStatusline() {
    const text = readText(CONFIG);
    const original = getTomlKey(text, 'tui', 'status_line') ?? null;
    writeTomlFile(CONFIG, setTomlKey(text, 'tui', 'status_line', STATUS_LINE));
    return original;
  },
  restoreStatusline(original) {
    const text = readText(CONFIG);
    if (text) writeTomlFile(CONFIG, setTomlKey(text, 'tui', 'status_line', typeof original === 'string' ? original : undefined));
  },
  statuslineSummary: () => `config.toml [tui] ${STATUS_LINE}`,

  disableAiAttribution(instructions) {
    setManagedBlock(AGENTS_MD, instructions);
    return null;
  },
  restoreAiAttribution() {
    removeManagedBlock(AGENTS_MD);
  },

  async resetTargets() {
    const targets: ResetTarget[] = [];

    const plugins = await runJson<CodexPluginList>('codex', ['plugin', 'list', '--json']);
    // "remote" plugins are OpenAI connectors / defaults: keep them.
    for (const { pluginId } of (plugins?.installed ?? []).filter((p) => p.source?.source !== 'remote')) {
      targets.push({ label: `plugin ${pluginId}`, remove: async () => (await run('codex', ['plugin', 'remove', pluginId])).ok });
    }

    const servers = (await runJson<{ name: string }[]>('codex', ['mcp', 'list', '--json'])) ?? [];
    for (const { name } of servers) {
      targets.push({ label: `mcp ${name}`, remove: async () => (await codex.removeMcpServer(name)).ok });
    }

    if (getTomlKey(readText(CONFIG), 'tui', 'status_line') !== undefined) {
      targets.push({ label: '[tui] status_line', remove: async () => (codex.restoreStatusline(null), true) });
    }
    return targets;
  },
};
