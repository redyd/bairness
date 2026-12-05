import fs from 'node:fs';
import path from 'node:path';
import { AGENTS, type AgentAdapter, type AgentId } from '../agents/index.js';
import type { McpServer } from '../agents/types.js';
import type { McpItem } from '../core/catalog.js';
import { execSettings, failureReason } from '../core/exec.js';
import { envRefs, expandPaths, fillEnvRefs, soleEnvRef } from '../core/template.js';
import { outcome, perAgent, type InstallContext, type Installer, type Outcome } from './types.js';

const BEARER_REF = /^Bearer \$\{([A-Z0-9_]+)\}$/;

/** Every ${VAR} the item's headers need. */
const requiredSecrets = (item: McpItem): string[] => [...new Set(Object.values(item.headers ?? {}).flatMap(envRefs))];

/**
 * Build the server definition for one agent. Agents that read env vars at
 * launch get references; the others get the secret values written in.
 */
function buildServer(item: McpItem, agent: AgentAdapter, secrets: Record<string, string>): McpServer {
  if (item.command) {
    const env = Object.fromEntries(Object.entries(item.env ?? {}).map(([k, v]) => [k, expandPaths(v)]));
    return { name: item.id, transport: 'stdio', command: item.command, args: (item.args ?? []).map(expandPaths), env };
  }

  const server: Extract<McpServer, { transport: 'http' }> = { name: item.id, transport: 'http', url: item.url!, headers: {}, envHeaders: {} };
  for (const [header, value] of Object.entries(item.headers ?? {})) {
    const bearer = BEARER_REF.exec(value)?.[1];
    const sole = soleEnvRef(value);
    if (agent.mcpHeadersFromEnv && header.toLowerCase() === 'authorization' && bearer) server.bearerEnv = bearer;
    else if (agent.mcpHeadersFromEnv && sole) server.envHeaders[header] = sole;
    else server.headers[header] = fillEnvRefs(value, secrets);
  }
  return server;
}

/** Secret values from the environment, or asked for. Every agent needs them, at install or at launch. */
async function collectSecrets(item: McpItem, ctx: InstallContext): Promise<{ values: Record<string, string>; missing: string[] }> {
  const values: Record<string, string> = {};
  const missing: string[] = [];
  for (const name of requiredSecrets(item)) {
    const value = process.env[name] ?? (await ctx.prompter.secret(name));
    if (value) values[name] = value;
    else missing.push(name);
  }
  return { values, missing };
}

function ensureMemoryFolder(item: McpItem): void {
  const file = item.env?.MEMORY_FILE_PATH;
  if (file && !execSettings.dryRun) fs.mkdirSync(path.dirname(expandPaths(file)), { recursive: true });
}

async function install(item: McpItem, agents: AgentId[], ctx: InstallContext): Promise<Outcome> {
  ensureMemoryFolder(item);
  const { values, missing } = await collectSecrets(item, ctx);
  if (missing.length > 0) {
    return outcome({ notes: [`Skipped: set ${missing.join(', ')} and run bairness install --items ${item.id}`] });
  }

  const result = await perAgent(agents, async (agentId) => {
    const agent = AGENTS[agentId];
    await agent.removeMcpServer(item.id); // replace any previous definition
    const r = await agent.addMcpServer(buildServer(item, agent, values));
    return { ok: r.ok, reason: failureReason(r) };
  });

  const envAgents = result.succeeded.filter((a) => AGENTS[a].mcpHeadersFromEnv);
  const secrets = requiredSecrets(item);
  if (envAgents.length > 0 && secrets.length > 0) {
    result.notes.push(`${envAgents.map((a) => AGENTS[a].label).join(', ')} read ${secrets.join(', ')} from your environment: export it in your shell profile.`);
  }
  return result;
}

export const mcpInstaller: Installer<McpItem> = {
  install,
  update: install, // re-apply the catalog definition
  remove: (item, agents) =>
    perAgent(agents, async (agent) => {
      const r = await AGENTS[agent].removeMcpServer(item.id);
      return { ok: r.ok, reason: failureReason(r) };
    }),
};
