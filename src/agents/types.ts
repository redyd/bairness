import type { PluginTarget } from '../core/catalog.js';
import type { RunResult } from '../core/exec.js';

export const AGENT_IDS = ['claude', 'codex', 'antigravity'] as const;
export type AgentId = (typeof AGENT_IDS)[number];

/** An MCP server, resolved from the catalog (paths expanded, secrets filled). */
export type McpServer =
  | { name: string; transport: 'stdio'; command: string; args: string[]; env: Record<string, string>; windowsCmd?: boolean }
  | {
      name: string;
      transport: 'http';
      url: string;
      /** Literal header values. */
      headers: Record<string, string>;
      /** Header name -> env var that holds its value, for agents that read it at launch. */
      envHeaders: Record<string, string>;
      /** Env var holding a bearer token ("Authorization: Bearer ${VAR}"). */
      bearerEnv?: string;
    };

/** Something `bairness reset` will remove. */
export interface ResetTarget {
  label: string;
  remove: () => Promise<boolean>;
}

/**
 * Everything bairness needs to know about one agent.
 * Adding an agent means writing one adapter and registering it in agents/index.ts.
 */
export interface AgentAdapter {
  id: AgentId;
  label: string;
  /** Executable name, used for detection. */
  bin: string;
  /** --agent value for `npx skills`. */
  skillsAgentId: string;
  /** Global skill folders this agent reads. */
  skillDirs: string[];
  /** Entries of skillDirs that belong to the agent itself and are never reset (hidden entries are always kept). */
  protectedSkillEntries: string[];
  /** The agent reads MCP header secrets from env vars at launch (no secret is written to its config). */
  mcpHeadersFromEnv: boolean;

  installPlugin(target: PluginTarget): Promise<RunResult>;
  updatePlugin(target: PluginTarget): Promise<RunResult>;
  removePlugin(target: PluginTarget): Promise<RunResult>;

  addMcpServer(server: McpServer): Promise<RunResult>;
  removeMcpServer(name: string): Promise<RunResult>;

  /** Point the status line at `command`. Returns the previous value (null if none). */
  applyStatusline(command: string): unknown;
  /** Put back the value returned by applyStatusline. */
  restoreStatusline(original: unknown): void;
  /** Short description of what applyStatusline configures, for output. */
  statuslineSummary(command: string): string;

  /** Forbid AI attribution in commits and PRs/MRs. Returns what to hand back to restoreAiAttribution. */
  disableAiAttribution(instructions: string): unknown;
  restoreAiAttribution(original: unknown): void;

  /** Local plugins, MCP servers and settings `bairness reset` should remove. Synced connectors are excluded. */
  resetTargets(): Promise<ResetTarget[]>;
}
