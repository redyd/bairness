#!/usr/bin/env node

// src/cli/index.ts
import fs17 from "fs";
import path18 from "path";
import { Command } from "commander";
import pc8 from "picocolors";

// src/core/paths.ts
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
var HOME = os.homedir();
var IS_WINDOWS = process.platform === "win32";
var BAIRNESS_HOME = process.env.BAIRNESS_HOME ?? path.join(HOME, ".bairness");
function findPackageRoot(start) {
  let dir = start;
  while (!fs.existsSync(path.join(dir, "package.json"))) {
    const parent = path.dirname(dir);
    if (parent === dir) return start;
    dir = parent;
  }
  return dir;
}
var PACKAGE_ROOT = findPackageRoot(path.dirname(fileURLToPath(import.meta.url)));
var PATHS = {
  state: path.join(BAIRNESS_HOME, "state.json"),
  backups: path.join(BAIRNESS_HOME, "backups"),
  statuslineScript: path.join(BAIRNESS_HOME, "statusline.mjs"),
  statuslineBuild: path.join(PACKAGE_ROOT, "dist", "statusline.mjs"),
  catalog: path.join(PACKAGE_ROOT, "catalog.toml"),
  localSkills: path.join(PACKAGE_ROOT, "skills"),
  skillTemplate: path.join(PACKAGE_ROOT, "templates", "skill", "SKILL.md")
};

// src/cli/commands/install.ts
import * as p2 from "@clack/prompts";
import pc4 from "picocolors";

// src/core/catalog.ts
import fs2 from "fs";
import { parse } from "smol-toml";

// src/agents/types.ts
var AGENT_IDS = ["claude", "codex", "antigravity"];

// src/core/catalog.ts
var ITEM_TYPES = ["skill", "plugin", "mcp", "tool"];
var KEY_ALIASES = { post_install: "postInstall", skill_source: "skillSource", note_linux: "linuxNote" };
function loadCatalog(file = PATHS.catalog) {
  const raw = parse(fs2.readFileSync(file, "utf8"));
  const items = (raw.item ?? []).map(normalizeKeys);
  validate(items);
  return items;
}
function normalizeKeys(entry) {
  return Object.fromEntries(Object.entries(entry).map(([k, v]) => [KEY_ALIASES[k] ?? k, v]));
}
function validate(items) {
  const seen = /* @__PURE__ */ new Set();
  for (const item of items) {
    const where = `catalog.toml (${item.id ?? "?"})`;
    if (!item.id || !item.name) throw new Error(`${where}: "id" and "name" are required`);
    if (seen.has(item.id)) throw new Error(`${where}: duplicate id`);
    seen.add(item.id);
    if (!ITEM_TYPES.includes(item.type)) throw new Error(`${where}: unknown type "${String(item.type)}"`);
    for (const agent of item.agents ?? []) {
      if (!AGENT_IDS.includes(agent)) throw new Error(`${where}: unknown agent "${agent}"`);
    }
    if (item.type === "mcp" && !item.command === !item.url) throw new Error(`${where}: set exactly one of "command" or "url"`);
    if (item.type === "skill" && !item.source) throw new Error(`${where}: "source" is required`);
    if (item.type === "tool" && !item.npm) throw new Error(`${where}: "npm" is required`);
  }
}
function targetAgents(item, selected) {
  return selected.filter((agent) => {
    if (item.agents && !item.agents.includes(agent)) return false;
    if (item.type === "plugin") return item[agent] !== void 0;
    return true;
  });
}

// src/core/state.ts
import fs3 from "fs";
import path2 from "path";

// src/core/exec.ts
import { execa } from "execa";
import pc from "picocolors";
var execSettings = { dryRun: false, verbose: false };
var DEFAULT_TIMEOUT_MS = 10 * 6e4;
function formatCommand(cmd, args) {
  return [cmd, ...args].map((a) => /[\s"]/.test(a) ? JSON.stringify(a) : a).join(" ");
}
async function run(cmd, args, options = {}) {
  const mutates = options.mutates ?? true;
  const skip = execSettings.dryRun && mutates;
  if (execSettings.verbose || skip) console.log(pc.dim(`  $ ${formatCommand(cmd, args)}`));
  if (skip) return { ok: true, stdout: "", stderr: "" };
  try {
    const result = await execa(cmd, args, {
      reject: false,
      stdin: "ignore",
      timeout: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      env: { CI: "1", ...options.env }
    });
    const ok = result.exitCode === 0 && !result.failed;
    return { ok, stdout: String(result.stdout ?? ""), stderr: String(result.stderr ?? "") };
  } catch (error) {
    return { ok: false, stdout: "", stderr: error.message };
  }
}
async function runJson(cmd, args) {
  const result = await run(cmd, args, { mutates: false });
  return result.ok ? parseJson(result.stdout) : void 0;
}
async function commandExists(cmd) {
  const finder = process.platform === "win32" ? "where" : "which";
  return (await run(finder, [cmd], { mutates: false })).ok;
}
function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return void 0;
  }
}
function failureReason(result) {
  const text = (result.stderr || result.stdout).trim();
  return text ? text.split("\n").slice(-3).join(" | ") : "command failed";
}

// src/core/state.ts
var emptyState = () => ({ version: 1, items: {}, statusline: {}, attribution: { agents: {} } });
function loadState() {
  try {
    const saved = JSON.parse(fs3.readFileSync(PATHS.state, "utf8"));
    return {
      ...emptyState(),
      items: saved.items ?? {},
      statusline: saved.statusline ?? {},
      attribution: { agents: {}, ...saved.attribution }
    };
  } catch {
    return emptyState();
  }
}
function saveState(state) {
  if (execSettings.dryRun) return;
  fs3.mkdirSync(path2.dirname(PATHS.state), { recursive: true });
  fs3.writeFileSync(PATHS.state, `${JSON.stringify(state, null, 2)}
`);
}
function recordInstall(state, id, type, agents, meta) {
  if (agents.length === 0) return;
  const previous = state.items[id];
  state.items[id] = {
    type,
    agents: [.../* @__PURE__ */ new Set([...previous?.agents ?? [], ...agents])],
    installedAt: (/* @__PURE__ */ new Date()).toISOString(),
    meta: meta ?? previous?.meta
  };
}
function recordRemoval(state, id, agents) {
  const item = state.items[id];
  if (!item) return;
  item.agents = item.agents.filter((a) => !agents.includes(a));
  if (item.agents.length === 0) delete state.items[id];
}

// src/installers/mcp.ts
import fs8 from "fs";
import path10 from "path";

// src/agents/antigravity.ts
import path6 from "path";

// src/core/files/json.ts
import fs5 from "fs";
import path4 from "path";

// src/core/files/backup.ts
import fs4 from "fs";
import path3 from "path";
var timestamp = () => (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
function backupFile(file) {
  if (execSettings.dryRun || !fs4.existsSync(file)) return void 0;
  fs4.mkdirSync(PATHS.backups, { recursive: true });
  const name = `${path3.basename(path3.dirname(file))}-${path3.basename(file)}.${timestamp()}`;
  const destination = path3.join(PATHS.backups, name);
  fs4.copyFileSync(file, destination);
  return destination;
}
function moveToBackup(target, group) {
  if (!pathExists(target)) return void 0;
  const destination = path3.join(PATHS.backups, group, `${path3.basename(path3.dirname(target))}__${path3.basename(target)}`);
  if (execSettings.dryRun) return destination;
  fs4.mkdirSync(path3.dirname(destination), { recursive: true });
  try {
    fs4.renameSync(target, destination);
  } catch {
    fs4.cpSync(target, destination, { recursive: true, verbatimSymlinks: true });
    fs4.rmSync(target, { recursive: true, force: true });
  }
  return destination;
}
function pathExists(target) {
  try {
    fs4.lstatSync(target);
    return true;
  } catch {
    return false;
  }
}

// src/core/files/json.ts
function readJsonObject(file) {
  if (!fs5.existsSync(file)) return {};
  const text = fs5.readFileSync(file, "utf8").trim();
  if (!text) return {};
  try {
    const value = JSON.parse(text);
    return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
  } catch (error) {
    throw new Error(`${file} is not valid JSON (${error.message}). Fix it, then run bairness again.`);
  }
}
function setJsonKey(file, key, value) {
  const data = readJsonObject(file);
  if (value === void 0) delete data[key];
  else data[key] = value;
  if (execSettings.dryRun) return;
  backupFile(file);
  fs5.mkdirSync(path4.dirname(file), { recursive: true });
  fs5.writeFileSync(file, `${JSON.stringify(data, null, 2)}
`);
}

// src/core/files/managed-block.ts
import fs6 from "fs";
import path5 from "path";
var START = "<!-- bairness:start -->";
var END = "<!-- bairness:end -->";
var BLOCK = new RegExp(`\\n*${START}[\\s\\S]*?${END}\\n?`);
function write(file, text) {
  if (execSettings.dryRun) return;
  backupFile(file);
  fs6.mkdirSync(path5.dirname(file), { recursive: true });
  fs6.writeFileSync(file, text);
}
function setManagedBlock(file, content) {
  const current = fs6.existsSync(file) ? fs6.readFileSync(file, "utf8") : "";
  const block = `${START}
${content.trim()}
${END}
`;
  const base = current.replace(BLOCK, "\n").trimEnd();
  write(file, base ? `${base}

${block}` : block);
}
function removeManagedBlock(file) {
  if (!fs6.existsSync(file)) return;
  const current = fs6.readFileSync(file, "utf8");
  if (!BLOCK.test(current)) return;
  const rest = current.replace(BLOCK, "\n").trim();
  if (rest) write(file, `${rest}
`);
  else if (!execSettings.dryRun) fs6.rmSync(file);
}

// src/agents/shared.ts
function okIfAlreadyDone(result) {
  return !result.ok && /already/i.test(result.stderr + result.stdout) ? { ...result, ok: true } : result;
}
function windowsSafeCommand(command, args) {
  const needsShell = IS_WINDOWS && ["npx", "npm", "pnpm", "bunx", "yarn"].includes(command);
  return needsShell ? ["cmd", ["/c", command, ...args]] : [command, args];
}
var envFlags = (flag, env) => Object.entries(env).flatMap(([key, value]) => [flag, `${key}=${value}`]);
var headerFlags = (flag, headers) => Object.entries(headers).flatMap(([key, value]) => [flag, `${key}: ${value}`]);

// src/agents/antigravity.ts
var SETTINGS = path6.join(HOME, ".gemini", "antigravity-cli", "settings.json");
var MCP_CONFIG = path6.join(HOME, ".gemini", "config", "mcp_config.json");
var ATTRIBUTION_RULE = path6.join(HOME, ".gemini", "config", "rules", "bairness-git-attribution.md");
function listPlugins(raw) {
  if (Array.isArray(raw)) return raw;
  const wrapped = raw?.plugins;
  return Array.isArray(wrapped) ? wrapped : [];
}
var antigravity = {
  id: "antigravity",
  label: "Antigravity CLI",
  bin: "agy",
  skillsAgentId: "antigravity-cli",
  skillDirs: [path6.join(HOME, ".gemini", "config", "skills")],
  protectedSkillEntries: [],
  mcpHeadersFromEnv: false,
  installPlugin: async (target) => okIfAlreadyDone(await run("agy", ["plugin", "install", target.url ?? target.plugin])),
  updatePlugin: (target) => run("agy", ["plugin", "install", target.url ?? target.plugin]),
  removePlugin: (target) => run("agy", ["plugin", "uninstall", target.plugin]),
  addMcpServer(server) {
    if (server.transport === "http") {
      return run("agy", ["mcp", "add", ...headerFlags("--header", server.headers), server.name, server.url]);
    }
    return run("agy", ["mcp", "add", ...envFlags("--env", server.env), server.name, "--", server.command, ...server.args]);
  },
  removeMcpServer: (name) => run("agy", ["mcp", "remove", name]),
  applyStatusline(command) {
    const original = readJsonObject(SETTINGS).statusLine ?? null;
    setJsonKey(SETTINGS, "statusLine", { type: "command", command });
    return original;
  },
  restoreStatusline(original) {
    setJsonKey(SETTINGS, "statusLine", original ?? void 0);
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
    const targets = [];
    for (const plugin of listPlugins(await runJson("agy", ["plugin", "list", "--json"]))) {
      const name = plugin.name;
      if (!name || plugin.builtin) continue;
      targets.push({ label: `plugin ${name}`, remove: async () => (await run("agy", ["plugin", "uninstall", name])).ok });
    }
    const servers = Object.keys(readJsonObject(MCP_CONFIG).mcpServers ?? {});
    for (const name of servers) {
      targets.push({ label: `mcp ${name}`, remove: async () => (await antigravity.removeMcpServer(name)).ok });
    }
    if (readJsonObject(SETTINGS).statusLine !== void 0) {
      targets.push({ label: "statusLine", remove: async () => (setJsonKey(SETTINGS, "statusLine", void 0), true) });
    }
    return targets;
  }
};

// src/agents/claude.ts
import path7 from "path";
var SETTINGS2 = path7.join(HOME, ".claude", "settings.json");
var USER_CONFIG = path7.join(HOME, ".claude.json");
var KEPT_MARKETPLACES = /* @__PURE__ */ new Set(["claude-plugins-official"]);
var isSyncedOrBuiltin = (p4) => p4.scope === "synced" || p4.id.endsWith("@builtin");
var claude = {
  id: "claude",
  label: "Claude Code",
  bin: "claude",
  skillsAgentId: "claude-code",
  skillDirs: [path7.join(HOME, ".claude", "skills")],
  protectedSkillEntries: ["synced"],
  // skills synced from claude.ai
  mcpHeadersFromEnv: false,
  async installPlugin(target) {
    if (target.marketplace) {
      const added = okIfAlreadyDone(await run("claude", ["plugin", "marketplace", "add", target.marketplace]));
      if (!added.ok) return added;
    }
    return okIfAlreadyDone(await run("claude", ["plugin", "install", target.plugin, "--scope", "user"]));
  },
  updatePlugin: (target) => run("claude", ["plugin", "update", target.plugin, "--scope", "user"]),
  removePlugin: (target) => run("claude", ["plugin", "uninstall", target.plugin, "--scope", "user"]),
  addMcpServer(server) {
    if (server.transport === "http") {
      return run("claude", ["mcp", "add", "-s", "user", "--transport", "http", server.name, server.url, ...headerFlags("-H", server.headers)]);
    }
    const [command, args] = windowsSafeCommand(server.command, server.args);
    return run("claude", ["mcp", "add", "-s", "user", server.name, ...envFlags("-e", server.env), "--", command, ...args]);
  },
  removeMcpServer: (name) => run("claude", ["mcp", "remove", "-s", "user", name]),
  applyStatusline(command) {
    const original = readJsonObject(SETTINGS2).statusLine ?? null;
    setJsonKey(SETTINGS2, "statusLine", { type: "command", command, padding: 0 });
    return original;
  },
  restoreStatusline(original) {
    setJsonKey(SETTINGS2, "statusLine", original ?? void 0);
  },
  statuslineSummary: (command) => `settings.json statusLine -> ${command}`,
  disableAiAttribution() {
    const original = readJsonObject(SETTINGS2).attribution ?? null;
    const kept = typeof original === "object" && original !== null ? original : {};
    setJsonKey(SETTINGS2, "attribution", { ...kept, commit: "", pr: "" });
    return original;
  },
  restoreAiAttribution(original) {
    setJsonKey(SETTINGS2, "attribution", original ?? void 0);
  },
  async resetTargets() {
    const targets = [];
    const plugins = await runJson("claude", ["plugin", "list", "--json"]) ?? [];
    for (const plugin of plugins.filter((p4) => !isSyncedOrBuiltin(p4))) {
      const scope = plugin.scope ?? "user";
      targets.push({
        label: `plugin ${plugin.id}`,
        remove: async () => (await run("claude", ["plugin", "uninstall", plugin.id, "--scope", scope])).ok
      });
    }
    const marketplaces = await runJson("claude", ["plugin", "marketplace", "list", "--json"]) ?? [];
    for (const { name } of marketplaces.filter((m) => !KEPT_MARKETPLACES.has(m.name))) {
      targets.push({ label: `marketplace ${name}`, remove: async () => (await run("claude", ["plugin", "marketplace", "remove", name])).ok });
    }
    const servers = Object.keys(readJsonObject(USER_CONFIG).mcpServers ?? {});
    for (const name of servers) {
      targets.push({ label: `mcp ${name}`, remove: async () => (await claude.removeMcpServer(name)).ok });
    }
    if (readJsonObject(SETTINGS2).statusLine !== void 0) {
      targets.push({ label: "statusLine", remove: async () => (setJsonKey(SETTINGS2, "statusLine", void 0), true) });
    }
    return targets;
  }
};

// src/agents/codex.ts
import path9 from "path";

// src/core/files/toml.ts
import fs7 from "fs";
import path8 from "path";
import { parse as parse2 } from "smol-toml";
function readText(file) {
  return fs7.existsSync(file) ? fs7.readFileSync(file, "utf8") : "";
}
function getTomlKey(text, table, key) {
  const lines = text.split("\n");
  const location = findKey(lines, table, key);
  return location ? lines.slice(location.start, location.end + 1).join("\n") : void 0;
}
function setTomlKey(text, table, key, rawLine) {
  const lines = text.split("\n");
  const location = findKey(lines, table, key);
  const replacement = rawLine === void 0 ? [] : [rawLine];
  if (location) {
    lines.splice(location.start, location.end - location.start + 1, ...replacement);
  } else if (rawLine !== void 0) {
    const header = lines.findIndex((line) => isTableHeader(line, table));
    if (header >= 0) {
      lines.splice(header + 1, 0, rawLine);
    } else {
      while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
      lines.push("", `[${table}]`, rawLine, "");
    }
  }
  const result = lines.join("\n");
  parse2(result);
  return result;
}
function writeTomlFile(file, text) {
  if (execSettings.dryRun) return;
  backupFile(file);
  fs7.mkdirSync(path8.dirname(file), { recursive: true });
  fs7.writeFileSync(file, text);
}
function tomlKey(name) {
  return /^[A-Za-z0-9_-]+$/.test(name) ? name : JSON.stringify(name);
}
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function isTableHeader(line, table) {
  return new RegExp(`^\\s*\\[\\s*${escapeRegExp(table)}\\s*\\]\\s*(#.*)?$`).test(line);
}
function findKey(lines, table, key) {
  const header = lines.findIndex((line) => isTableHeader(line, table));
  if (header < 0) return void 0;
  const keyPattern = new RegExp(`^\\s*${escapeRegExp(key)}\\s*=`);
  for (let i = header + 1; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (/^\s*\[/.test(line)) return void 0;
    if (!keyPattern.test(line)) continue;
    let end = i;
    let depth = bracketBalance(line);
    while (depth > 0 && end + 1 < lines.length) {
      end++;
      depth += bracketBalance(lines[end] ?? "");
    }
    return { start: i, end };
  }
  return void 0;
}
function bracketBalance(line) {
  const code = line.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, "").replace(/#.*/, "");
  const count = (c) => code.split(c).length - 1;
  return count("[") + count("{") - count("]") - count("}");
}

// src/agents/codex.ts
var CONFIG = path9.join(HOME, ".codex", "config.toml");
var AGENTS_MD = path9.join(HOME, ".codex", "AGENTS.md");
var CODEX_STATUS_ITEMS = ["model-with-reasoning", "git-branch", "context-remaining", "five-hour-limit", "weekly-limit"];
var STATUS_LINE = `status_line = [${CODEX_STATUS_ITEMS.map((i) => JSON.stringify(i)).join(", ")}]`;
function writeHttpHeaders(server) {
  const table = `mcp_servers.${tomlKey(server.name)}`;
  const inline = (map) => `{ ${Object.entries(map).map(([k, v]) => `${JSON.stringify(k)} = ${JSON.stringify(v)}`).join(", ")} }`;
  let text = readText(CONFIG);
  if (Object.keys(server.headers).length) text = setTomlKey(text, table, "http_headers", `http_headers = ${inline(server.headers)}`);
  if (Object.keys(server.envHeaders).length) text = setTomlKey(text, table, "env_http_headers", `env_http_headers = ${inline(server.envHeaders)}`);
  writeTomlFile(CONFIG, text);
}
var codex = {
  id: "codex",
  label: "Codex",
  bin: "codex",
  skillsAgentId: "codex",
  skillDirs: [path9.join(HOME, ".agents", "skills"), path9.join(HOME, ".codex", "skills")],
  protectedSkillEntries: [],
  // hidden entries such as .system are always kept
  mcpHeadersFromEnv: true,
  async installPlugin(target) {
    if (target.marketplace) {
      const added = okIfAlreadyDone(await run("codex", ["plugin", "marketplace", "add", target.marketplace]));
      if (!added.ok) return added;
    }
    return okIfAlreadyDone(await run("codex", ["plugin", "add", target.plugin]));
  },
  async updatePlugin(target) {
    await run("codex", ["plugin", "marketplace", "upgrade"]);
    return okIfAlreadyDone(await run("codex", ["plugin", "add", target.plugin]));
  },
  removePlugin: (target) => run("codex", ["plugin", "remove", target.plugin]),
  async addMcpServer(server) {
    if (server.transport === "stdio") {
      return run("codex", ["mcp", "add", ...envFlags("--env", server.env), server.name, "--", server.command, ...server.args]);
    }
    const bearer = server.bearerEnv ? ["--bearer-token-env-var", server.bearerEnv] : [];
    const result = await run("codex", ["mcp", "add", server.name, "--url", server.url, ...bearer]);
    if (result.ok) writeHttpHeaders(server);
    return result;
  },
  removeMcpServer: (name) => run("codex", ["mcp", "remove", name]),
  applyStatusline() {
    const text = readText(CONFIG);
    const original = getTomlKey(text, "tui", "status_line") ?? null;
    writeTomlFile(CONFIG, setTomlKey(text, "tui", "status_line", STATUS_LINE));
    return original;
  },
  restoreStatusline(original) {
    const text = readText(CONFIG);
    if (text) writeTomlFile(CONFIG, setTomlKey(text, "tui", "status_line", typeof original === "string" ? original : void 0));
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
    const targets = [];
    const plugins = await runJson("codex", ["plugin", "list", "--json"]);
    for (const { pluginId } of (plugins?.installed ?? []).filter((p4) => p4.source?.source !== "remote")) {
      targets.push({ label: `plugin ${pluginId}`, remove: async () => (await run("codex", ["plugin", "remove", pluginId])).ok });
    }
    const servers = await runJson("codex", ["mcp", "list", "--json"]) ?? [];
    for (const { name } of servers) {
      targets.push({ label: `mcp ${name}`, remove: async () => (await codex.removeMcpServer(name)).ok });
    }
    if (getTomlKey(readText(CONFIG), "tui", "status_line") !== void 0) {
      targets.push({ label: "[tui] status_line", remove: async () => (codex.restoreStatusline(null), true) });
    }
    return targets;
  }
};

// src/agents/index.ts
var AGENTS = { claude, codex, antigravity };
var ALIASES = {
  claude: "claude",
  "claude-code": "claude",
  codex: "codex",
  antigravity: "antigravity",
  agy: "antigravity"
};
function parseAgentList(list) {
  return list.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).map((name) => {
    const id = ALIASES[name];
    if (!id) throw new Error(`Unknown agent "${name}". Expected: ${AGENT_IDS.join(", ")}`);
    return id;
  });
}
async function detectInstalledAgents() {
  const found = await Promise.all(AGENT_IDS.map(async (id) => await commandExists(AGENTS[id].bin) ? id : void 0));
  return found.filter((id) => id !== void 0);
}
var agentLabels = (ids) => ids.map((id) => AGENTS[id].label).join(", ");

// src/core/template.ts
function expandPaths(value) {
  return value.replaceAll("{bairness_home}", BAIRNESS_HOME).replaceAll("{home}", HOME).replaceAll("{repo}", PACKAGE_ROOT);
}
var ENV_REF = /\$\{([A-Z0-9_]+)\}/g;
function envRefs(value) {
  return [...value.matchAll(ENV_REF)].map((m) => m[1]);
}
function soleEnvRef(value) {
  return /^\$\{([A-Z0-9_]+)\}$/.exec(value)?.[1];
}
function fillEnvRefs(value, values) {
  return value.replace(ENV_REF, (_, name) => values[name] ?? "");
}

// src/installers/types.ts
var outcome = (partial = {}) => ({ succeeded: [], failed: [], notes: [], ...partial });
function allOrNothing(ok, agents, reason, extra = {}) {
  return ok ? outcome({ succeeded: agents, ...extra }) : outcome({ failed: [{ reason }], ...extra });
}
async function perAgent(agents, action) {
  const result = outcome();
  for (const agent of agents) {
    const { ok, reason } = await action(agent);
    if (ok) result.succeeded.push(agent);
    else result.failed.push({ agent, reason: reason ?? "failed" });
  }
  return result;
}

// src/installers/mcp.ts
var BEARER_REF = /^Bearer \$\{([A-Z0-9_]+)\}$/;
var requiredSecrets = (item) => [...new Set(Object.values(item.headers ?? {}).flatMap(envRefs))];
function buildServer(item, agent, secrets) {
  if (item.command) {
    const env = Object.fromEntries(Object.entries(item.env ?? {}).map(([k, v]) => [k, expandPaths(v)]));
    return { name: item.id, transport: "stdio", command: item.command, args: (item.args ?? []).map(expandPaths), env };
  }
  const server = { name: item.id, transport: "http", url: item.url, headers: {}, envHeaders: {} };
  for (const [header, value] of Object.entries(item.headers ?? {})) {
    const bearer = BEARER_REF.exec(value)?.[1];
    const sole = soleEnvRef(value);
    if (agent.mcpHeadersFromEnv && header.toLowerCase() === "authorization" && bearer) server.bearerEnv = bearer;
    else if (agent.mcpHeadersFromEnv && sole) server.envHeaders[header] = sole;
    else server.headers[header] = fillEnvRefs(value, secrets);
  }
  return server;
}
async function collectSecrets(item, ctx) {
  const values = {};
  const missing = [];
  for (const name of requiredSecrets(item)) {
    const value = process.env[name] ?? await ctx.prompter.secret(name);
    if (value) values[name] = value;
    else missing.push(name);
  }
  return { values, missing };
}
function ensureMemoryFolder(item) {
  const file = item.env?.MEMORY_FILE_PATH;
  if (file && !execSettings.dryRun) fs8.mkdirSync(path10.dirname(expandPaths(file)), { recursive: true });
}
async function install(item, agents, ctx) {
  ensureMemoryFolder(item);
  const { values, missing } = await collectSecrets(item, ctx);
  if (missing.length > 0) {
    return outcome({ notes: [`Skipped: set ${missing.join(", ")} and run bairness install --items ${item.id}`] });
  }
  const result = await perAgent(agents, async (agentId) => {
    const agent = AGENTS[agentId];
    await agent.removeMcpServer(item.id);
    const r = await agent.addMcpServer(buildServer(item, agent, values));
    return { ok: r.ok, reason: failureReason(r) };
  });
  const envAgents = result.succeeded.filter((a) => AGENTS[a].mcpHeadersFromEnv);
  const secrets = requiredSecrets(item);
  if (envAgents.length > 0 && secrets.length > 0) {
    result.notes.push(`${envAgents.map((a) => AGENTS[a].label).join(", ")} read ${secrets.join(", ")} from your environment: export it in your shell profile.`);
  }
  return result;
}
var mcpInstaller = {
  install,
  update: install,
  // re-apply the catalog definition
  remove: (item, agents) => perAgent(agents, async (agent) => {
    const r = await AGENTS[agent].removeMcpServer(item.id);
    return { ok: r.ok, reason: failureReason(r) };
  })
};

// src/installers/plugin.ts
async function applySetting(setting, prompter) {
  const file = expandPaths(setting.file);
  const current = readJsonObject(file)[setting.key];
  const initial = typeof current === "string" ? current : setting.default;
  const value = await prompter.choice(setting.prompt, setting.choices, initial);
  setJsonKey(file, setting.key, value);
  return `${setting.key} = ${value} (${file})`;
}
var pluginInstaller = {
  async install(item, agents, ctx) {
    const result = await perAgent(agents, async (agent) => {
      const r = await AGENTS[agent].installPlugin(item[agent]);
      return { ok: r.ok, reason: failureReason(r) };
    });
    for (const agent of result.succeeded) {
      const note = item[agent]?.note;
      if (note) result.notes.push(`${AGENTS[agent].label}: ${note}`);
    }
    if (item.setting && result.succeeded.length > 0) result.notes.push(await applySetting(item.setting, ctx.prompter));
    return result;
  },
  update: (item, agents) => perAgent(agents, async (agent) => {
    const r = await AGENTS[agent].updatePlugin(item[agent]);
    return { ok: r.ok, reason: failureReason(r) };
  }),
  remove: (item, agents) => perAgent(agents, async (agent) => {
    const r = await AGENTS[agent].removePlugin(item[agent]);
    return { ok: r.ok, reason: failureReason(r) };
  })
};

// src/installers/skill.ts
import fs9 from "fs";
import path11 from "path";

// src/installers/skills-cli.ts
var SKILLS = ["-y", "skills@latest"];
var agentFlags = (agents) => agents.flatMap((a) => ["-a", AGENTS[a].skillsAgentId]);
async function addSkills(source, agents, skills, copy) {
  const args = (useCopy) => [
    ...SKILLS,
    "add",
    source,
    "-g",
    "-y",
    ...agentFlags(agents),
    ...(skills ?? []).flatMap((s) => ["--skill", s]),
    ...useCopy ? ["--copy"] : []
  ];
  const result = await run("npx", args(copy));
  if (!result.ok && !copy && IS_WINDOWS) return run("npx", args(true));
  return result;
}
function removeSkills(names, agents) {
  return run("npx", [...SKILLS, "remove", "-g", "-y", ...agentFlags(agents), ...names]);
}
function removeAllTrackedSkills(agents) {
  return run("npx", [...SKILLS, "remove", "-g", "-y", "--skill", "*", ...agentFlags(agents)]);
}
function updateAllSkills() {
  return run("npx", [...SKILLS, "update", "-g", "-y"]);
}
async function skillsFromSource(source) {
  const result = await run("npx", [...SKILLS, "ls", "-g", "--json"], { mutates: false });
  const list = parseJson(result.stdout) ?? [];
  return list.filter((s) => s.source && sameSource(s.source, source)).map((s) => s.name);
}
function normalizeSource(source) {
  return source.toLowerCase().replace(/^https:\/\/github\.com\//, "").replace(/\.git$/, "").replace(/\/$/, "");
}
var sameSource = (a, b) => normalizeSource(a) === normalizeSource(b);

// src/installers/steps.ts
async function runSteps(steps) {
  for (const [cmd, ...args] of steps) {
    if (!cmd) continue;
    const result = await run(cmd, args);
    if (!result.ok) return `${[cmd, ...args].join(" ")}: ${failureReason(result)}`;
  }
  return void 0;
}

// src/installers/skill.ts
function localSkillNames(dir) {
  if (!fs9.existsSync(dir)) return [];
  return fs9.readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory() && fs9.existsSync(path11.join(dir, entry.name, "SKILL.md"))).map((entry) => entry.name);
}
var skillInstaller = {
  async install(item, agents, ctx) {
    const source = expandPaths(item.source);
    const skills = item.local ? localSkillNames(source) : item.skills;
    if (item.local && skills?.length === 0) {
      return outcome({ notes: [`No skill in ${source} yet (create one: bairness new-skill <name>)`] });
    }
    const result = await addSkills(source, agents, skills, ctx.copySkills);
    if (!result.ok) return outcome({ failed: [{ reason: failureReason(result) }] });
    const error = await runSteps(item.postInstall ?? []);
    return allOrNothing(!error, agents, error ?? "", { meta: { source, skills: skills ?? ["*"] } });
  },
  async update(item, agents, ctx) {
    if (item.local) return this.install(item, agents, ctx);
    const error = await runSteps(item.postInstall ?? []);
    return allOrNothing(!error, agents, error ?? "");
  },
  async remove(item, agents, meta) {
    const source = meta?.source ?? expandPaths(item.source);
    const recorded = meta?.skills;
    const names = recorded && !recorded.includes("*") ? recorded : await skillsFromSource(source);
    if (names.length === 0) return outcome({ succeeded: agents });
    const result = await removeSkills(names, agents);
    return allOrNothing(result.ok, agents, failureReason(result));
  }
};

// src/installers/npm-global.ts
import fs10 from "fs";
import path12 from "path";
var USER_PREFIX = path12.join(HOME, ".local");
function isWritable(dir) {
  try {
    fs10.accessSync(dir, fs10.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}
async function globalPrefixArgs() {
  if (IS_WINDOWS) return [];
  const result = await run("npm", ["prefix", "-g"], { mutates: false });
  const prefix = result.stdout.trim();
  const target = path12.join(prefix, "lib", "node_modules");
  if (prefix && isWritable(fs10.existsSync(target) ? target : prefix)) return [];
  return ["--prefix", USER_PREFIX];
}
function pathNote(prefixArgs) {
  if (prefixArgs.length === 0) return void 0;
  const bin = path12.join(USER_PREFIX, "bin");
  const onPath = (process.env.PATH ?? "").split(path12.delimiter).includes(bin);
  return onPath ? void 0 : `Installed in ${USER_PREFIX}: add ${bin} to your PATH.`;
}
async function npmInstallGlobal(pkg, prefixArgs) {
  return run("npm", ["install", "-g", ...prefixArgs, `${pkg}@latest`]);
}
async function npmUninstallGlobal(pkg, prefixArgs) {
  return run("npm", ["uninstall", "-g", ...prefixArgs, pkg]);
}

// src/installers/tool.ts
async function installBinary(item, prefixArgs) {
  const npm = await npmInstallGlobal(item.npm, prefixArgs);
  if (!npm.ok) return `npm install -g ${item.npm}: ${failureReason(npm)}`;
  return runSteps(item.postInstall ?? []);
}
function notesFor(item, prefixArgs) {
  const linux = item.linuxNote && process.platform === "linux" ? item.linuxNote : void 0;
  return [pathNote(prefixArgs), linux].filter((n) => Boolean(n));
}
async function install2(item, agents, ctx) {
  const prefixArgs = await globalPrefixArgs();
  const error = await installBinary(item, prefixArgs);
  if (error) return outcome({ failed: [{ reason: error }] });
  const extra = { notes: notesFor(item, prefixArgs), meta: { prefixArgs } };
  if (!item.skillSource) return outcome({ succeeded: agents, ...extra });
  const skill = await addSkills(item.skillSource, agents, void 0, ctx.copySkills);
  return allOrNothing(skill.ok, agents, `skill: ${failureReason(skill)}`, extra);
}
var toolInstaller = {
  install: install2,
  async update(item, agents) {
    const prefixArgs = await globalPrefixArgs();
    const error = await installBinary(item, prefixArgs);
    return allOrNothing(!error, agents, error ?? "", { meta: { prefixArgs } });
  },
  async remove(item, agents, meta) {
    if (item.skillSource) {
      const names = await skillsFromSource(item.skillSource);
      if (names.length > 0) await removeSkills(names, agents);
    }
    const prefixArgs = meta?.prefixArgs ?? await globalPrefixArgs();
    const result = await npmUninstallGlobal(item.npm, prefixArgs);
    return allOrNothing(result.ok, agents, failureReason(result));
  }
};

// src/installers/index.ts
var INSTALLERS = {
  skill: skillInstaller,
  plugin: pluginInstaller,
  mcp: mcpInstaller,
  tool: toolInstaller
};
var installerFor = (item) => INSTALLERS[item.type];
var installItem = (item, agents, ctx) => installerFor(item).install(item, agents, ctx);
var updateItem = (item, agents, ctx) => installerFor(item).update(item, agents, ctx);
var removeItem = (item, agents, meta) => installerFor(item).remove(item, agents, meta);

// src/services/items.ts
async function runItems(items, selected, action, hooks = {}, agentsFor = (_, agents) => agents) {
  const runs = [];
  for (const item of items) {
    const agents = agentsFor(item, targetAgents(item, selected));
    if (agents.length === 0) {
      hooks.onSkip?.(item);
      continue;
    }
    hooks.onStart?.(item, agents);
    const run2 = { item, agents, outcome: await action(item, agents) };
    hooks.onDone?.(run2);
    runs.push(run2);
  }
  return runs;
}
var countFailures = (runs) => runs.reduce((n, r) => n + r.outcome.failed.length, 0);

// src/services/attribution.ts
import fs12 from "fs";
import path14 from "path";

// src/services/git-hooks.ts
import fs11 from "fs";
import path13 from "path";
var HOOKS_DIR = path13.join(BAIRNESS_HOME, "git-hooks");
var COMMIT_MSG_TEMPLATE = path13.join(PACKAGE_ROOT, "templates", "git-hooks", "commit-msg");
var DELEGATED_HOOKS = [
  "applypatch-msg",
  "pre-applypatch",
  "post-applypatch",
  "pre-commit",
  "pre-merge-commit",
  "prepare-commit-msg",
  "post-commit",
  "pre-rebase",
  "post-checkout",
  "post-merge",
  "pre-push",
  "pre-auto-gc",
  "post-rewrite",
  "sendemail-validate",
  "reference-transaction",
  "push-to-checkout",
  "post-index-change"
];
var DELEGATE_SCRIPT = `#!/bin/sh
# bairness: run the repository's own hook, if any.
repo_hook="$(git rev-parse --git-common-dir)/hooks/$(basename "$0")"
if [ -x "$repo_hook" ]; then exec "$repo_hook" "$@"; fi
exit 0
`;
async function currentHooksPath() {
  const result = await run("git", ["config", "--global", "--get", "core.hooksPath"], { mutates: false });
  return result.ok ? result.stdout.trim() : null;
}
function writeHooks() {
  if (execSettings.dryRun) return;
  fs11.mkdirSync(HOOKS_DIR, { recursive: true });
  const write2 = (name, content) => fs11.writeFileSync(path13.join(HOOKS_DIR, name), content, { mode: 493 });
  write2("commit-msg", fs11.readFileSync(COMMIT_MSG_TEMPLATE, "utf8"));
  for (const hook of DELEGATED_HOOKS) write2(hook, DELEGATE_SCRIPT);
}
async function installGitHooks() {
  const previous = await currentHooksPath();
  if (previous && path13.resolve(previous) !== HOOKS_DIR) {
    return { status: "skipped", reason: `git core.hooksPath is already set to ${previous}; left untouched` };
  }
  writeHooks();
  const set = await run("git", ["config", "--global", "core.hooksPath", HOOKS_DIR]);
  return set.ok ? { status: "installed", previous } : { status: "skipped", reason: set.stderr.trim() };
}
async function removeGitHooks(previous) {
  if (await currentHooksPath() !== HOOKS_DIR) return;
  if (previous) await run("git", ["config", "--global", "core.hooksPath", previous]);
  else await run("git", ["config", "--global", "--unset", "core.hooksPath"]);
  if (!execSettings.dryRun) fs11.rmSync(HOOKS_DIR, { recursive: true, force: true });
}

// src/services/attribution.ts
var INSTRUCTIONS_FILE = path14.join(PACKAGE_ROOT, "templates", "no-ai-attribution.md");
async function disableAiAttribution(agents, state) {
  const instructions = fs12.readFileSync(INSTRUCTIONS_FILE, "utf8");
  const lines = [];
  for (const id of agents) {
    const original = AGENTS[id].disableAiAttribution(instructions);
    state.attribution.agents[id] ??= { original };
    lines.push(`${AGENTS[id].label}: no AI attribution in commits and PRs/MRs`);
  }
  const hooks = await installGitHooks();
  if (hooks.status === "installed") {
    state.attribution.gitHooks ??= { previous: hooks.previous };
    lines.push("git: global commit-msg hook strips AI co-author trailers");
  } else {
    lines.push(`git hook skipped: ${hooks.reason}`);
  }
  return lines;
}
async function restoreAiAttribution(agents, state) {
  const restored = [];
  for (const id of agents) {
    const record = state.attribution.agents[id];
    if (!record) continue;
    AGENTS[id].restoreAiAttribution(record.original);
    delete state.attribution.agents[id];
    restored.push(id);
  }
  const stillUsed = Object.keys(state.attribution.agents).length > 0;
  if (!stillUsed && state.attribution.gitHooks) {
    await removeGitHooks(state.attribution.gitHooks.previous);
    delete state.attribution.gitHooks;
  }
  return restored;
}

// src/services/statusline.ts
import fs13 from "fs";
import path15 from "path";
function statuslineCommand(agent, capture) {
  return `node "${PATHS.statuslineScript}" --agent ${agent}${capture ? " --capture" : ""}`;
}
function copyScript() {
  if (!fs13.existsSync(PATHS.statuslineBuild)) {
    throw new Error(`${PATHS.statuslineBuild} not found: run "npm run bundle" first.`);
  }
  if (execSettings.dryRun) return;
  fs13.mkdirSync(path15.dirname(PATHS.statuslineScript), { recursive: true });
  fs13.copyFileSync(PATHS.statuslineBuild, PATHS.statuslineScript);
}
function installStatusline(agents, state, capture = false) {
  copyScript();
  return agents.map((id) => {
    const agent = AGENTS[id];
    const command = statuslineCommand(id, capture);
    const original = agent.applyStatusline(command);
    state.statusline[id] ??= { original };
    return `${agent.label}: ${agent.statuslineSummary(command)}`;
  });
}
function removeStatusline(agents, state) {
  const restored = [];
  for (const id of agents) {
    const record = state.statusline[id];
    if (!record) continue;
    AGENTS[id].restoreStatusline(record.original);
    delete state.statusline[id];
    restored.push(id);
  }
  return restored;
}

// src/cli/ui.ts
import * as p from "@clack/prompts";
import pc2 from "picocolors";
var log = {
  step: (text) => console.log(`${pc2.cyan("\u203A")} ${text}`),
  ok: (text) => console.log(`  ${pc2.green("\u2713")} ${text}`),
  fail: (text) => console.log(`  ${pc2.red("\u2717")} ${text}`),
  warn: (text) => console.log(pc2.yellow(`  ! ${text}`)),
  info: (text) => console.log(pc2.dim(`  ${text}`))
};
function applyGlobalOptions(options) {
  execSettings.dryRun = Boolean(options.dryRun);
  execSettings.verbose = Boolean(options.verbose);
  if (options.dryRun) console.log(pc2.yellow("Dry run: commands are printed, nothing is changed."));
}
function unlessCancelled(value) {
  if (p.isCancel(value)) {
    p.cancel("Cancelled.");
    process.exit(1);
  }
  return value;
}
async function confirm2(options, message) {
  if (options.yes || options.dryRun) return true;
  return unlessCancelled(await p.confirm({ message }));
}
async function selectAgents(options) {
  const installed = await detectInstalledAgents();
  if (options.agents) {
    const wanted = parseAgentList(options.agents);
    for (const id of wanted.filter((a) => !installed.includes(a))) log.warn(`${AGENTS[id].label} not found (${AGENTS[id].bin}): skipped`);
    return wanted.filter((a) => installed.includes(a));
  }
  if (options.yes || installed.length <= 1) return installed;
  const chosen = unlessCancelled(
    await p.multiselect({
      message: "Which agents do you want to configure?",
      options: AGENT_IDS.filter((a) => installed.includes(a)).map((a) => ({ value: a, label: AGENTS[a].label })),
      initialValues: installed,
      required: true
    })
  );
  return AGENT_IDS.filter((a) => chosen.includes(a));
}
var TYPE_LABELS = { skill: "skill", plugin: "plugin", mcp: "mcp", tool: "tool" };
async function selectItems(catalog, itemsOption, options) {
  if (itemsOption) {
    const ids = itemsOption.split(",").map((s) => s.trim()).filter(Boolean);
    const unknown = ids.filter((id) => !catalog.some((item) => item.id === id));
    if (unknown.length > 0) throw new Error(`Unknown items: ${unknown.join(", ")} (see: bairness list)`);
    return catalog.filter((item) => ids.includes(item.id));
  }
  const defaults = catalog.filter((item) => item.default);
  if (options.yes) return defaults;
  const chosen = unlessCancelled(
    await p.multiselect({
      message: "What do you want to install?",
      options: catalog.map((item) => ({
        value: item.id,
        label: `${pc2.dim(`[${TYPE_LABELS[item.type]}]`)} ${item.name}`,
        hint: item.description
      })),
      initialValues: defaults.map((item) => item.id),
      required: false
    })
  );
  return catalog.filter((item) => chosen.includes(item.id));
}
function createPrompter(interactive) {
  return {
    async secret(name) {
      if (!interactive) return void 0;
      const value = unlessCancelled(await p.password({ message: `${name} (leave empty to skip)` }));
      return value || void 0;
    },
    async choice(message, choices, initial) {
      if (!interactive) return initial;
      return unlessCancelled(await p.select({ message, options: choices.map((c) => ({ value: c, label: c })), initialValue: initial }));
    }
  };
}
function progressHooks(verb) {
  return {
    onSkip: (item) => log.info(`${item.name}: no selected agent applies, skipped`),
    onStart: (item, agents) => {
      log.step(`${verb} ${pc2.bold(item.name)} ${pc2.dim(`\u2192 ${agentLabels(agents)}`)}`);
      if (item.warning) log.warn(item.warning);
    },
    onDone: ({ outcome: outcome2 }) => {
      if (outcome2.succeeded.length > 0) log.ok(agentLabels(outcome2.succeeded));
      for (const failure of outcome2.failed) log.fail(failure.agent ? `${AGENTS[failure.agent].label}: ${failure.reason}` : failure.reason);
      for (const note of outcome2.notes) log.info(note);
    }
  };
}

// src/cli/commands/reset.ts
import pc3 from "picocolors";

// src/services/reset.ts
import fs14 from "fs";
import path16 from "path";
var isProtected = (entry, protectedEntries) => entry.startsWith(".") || protectedEntries.includes(entry);
function skillFolderSteps(agent, backupGroup) {
  const { skillDirs, protectedSkillEntries } = AGENTS[agent];
  return skillDirs.filter((dir) => fs14.existsSync(dir)).flatMap((dir) => fs14.readdirSync(dir).filter((entry) => !isProtected(entry, protectedSkillEntries)).map((entry) => path16.join(dir, entry))).map((folder) => ({ agent, label: `skill ${folder}`, remove: async () => (moveToBackup(folder, backupGroup), true) }));
}
async function planReset(agents) {
  const backupGroup = `reset-${timestamp()}`;
  const steps = [];
  for (const agent of agents) {
    const targets = await AGENTS[agent].resetTargets();
    steps.push(...targets.map((t) => ({ ...t, agent })), ...skillFolderSteps(agent, backupGroup));
  }
  return steps;
}
async function executeReset(steps, agents, state) {
  await removeAllTrackedSkills(agents);
  const reports = [];
  for (const step of steps) {
    const ok = await step.remove().catch(() => false);
    reports.push({ step, ok });
  }
  for (const [id, item] of Object.entries(state.items)) {
    item.agents = item.agents.filter((a) => !agents.includes(a));
    if (item.agents.length === 0) delete state.items[id];
  }
  for (const agent of agents) delete state.statusline[agent];
  return reports;
}

// src/cli/commands/reset.ts
async function resetAgents(agents, state, options) {
  const steps = await planReset(agents);
  if (steps.length === 0) return log.info("Nothing to clean.");
  console.log(pc3.bold("\nWill remove (skill folders are moved to ~/.bairness/backups/):"));
  for (const step of steps) console.log(`  - ${AGENTS[step.agent].label}: ${step.label}`);
  console.log(pc3.dim("Kept: claude.ai synced plugins and connectors, built-in plugins, Codex default plugins, auth, history."));
  if (!await confirm2(options, "Remove all of this?")) return;
  const reports = await executeReset(steps, agents, state);
  for (const { step, ok } of reports) (ok ? log.ok : log.fail)(`${AGENTS[step.agent].label}: ${step.label}`);
  saveState(state);
}
function registerReset(program2, withGlobalOptions2) {
  withGlobalOptions2(program2.command("reset")).description("wipe the local setup (skills, plugins, MCP servers, status line); keeps synced connectors").action(async (options) => {
    applyGlobalOptions(options);
    await resetAgents(await selectAgents(options), loadState(), options);
  });
}

// src/cli/commands/install.ts
function registerInstall(program2, withGlobalOptions2) {
  withGlobalOptions2(program2.command("install")).description("install skills, plugins, MCP servers, tools and the status line").option("-i, --items <ids>", "comma-separated catalog ids (see: bairness list)").option("--copy", "copy skill folders instead of symlinking them").option("--reset", "wipe the existing local setup first (see: bairness reset)").option("--no-statusline", "leave the status line alone").option("--no-attribution", "allow AI co-author trailers in commits and PRs/MRs").action(async (options) => {
    applyGlobalOptions(options);
    p2.intro(pc4.bold("bairness install"));
    const agents = await selectAgents(options);
    if (agents.length === 0) return p2.outro(pc4.red("No agent found (claude, codex, agy)."));
    const items = await selectItems(loadCatalog(), options.items, options);
    const withStatusline = options.statusline !== false && (options.items ? true : await confirm2(options, "Set up the status line?"));
    const state = loadState();
    if (options.reset) await resetAgents(agents, state, options);
    const ctx = { prompter: createPrompter(!options.yes), copySkills: Boolean(options.copy) };
    const runs = await runItems(items, agents, (item, targets) => installItem(item, targets, ctx), progressHooks("Installing"));
    for (const { item, outcome: outcome2 } of runs) recordInstall(state, item.id, item.type, outcome2.succeeded, outcome2.meta);
    if (withStatusline) {
      log.step(pc4.bold("Status line"));
      installStatusline(agents, state).forEach(log.ok);
    }
    if (options.attribution !== false) {
      log.step(pc4.bold("No AI attribution"));
      (await disableAiAttribution(agents, state)).forEach(log.ok);
    }
    saveState(state);
    const failures = countFailures(runs);
    p2.outro(failures ? pc4.yellow(`Done with ${failures} error(s).`) : pc4.green("Done. Restart your agents to load everything."));
    process.exitCode = failures ? 1 : 0;
  });
}

// src/cli/commands/local-skills.ts
import * as p3 from "@clack/prompts";

// src/services/local-skills.ts
import fs15 from "fs";
import path17 from "path";
var NAME = /^[a-z0-9][a-z0-9-]*$/;
var listLocalSkills = () => localSkillNames(PATHS.localSkills);
function localSkillsItem() {
  return loadCatalog().find((item) => item.type === "skill" && Boolean(item.local));
}
function createLocalSkill(name) {
  if (!NAME.test(name)) throw new Error("Use a kebab-case name, e.g. my-skill");
  const folder = path17.join(PATHS.localSkills, name);
  if (fs15.existsSync(folder)) throw new Error(`${folder} already exists`);
  fs15.mkdirSync(folder, { recursive: true });
  const file = path17.join(folder, "SKILL.md");
  fs15.writeFileSync(file, fs15.readFileSync(PATHS.skillTemplate, "utf8").replaceAll("{{name}}", name));
  return file;
}
async function deleteLocalSkill(name, state) {
  if (!listLocalSkills().includes(name)) throw new Error(`No skill "${name}" in ${PATHS.localSkills}`);
  const item = localSkillsItem();
  const record = item ? state.items[item.id] : void 0;
  const agents = record?.agents.length ? record.agents : await detectInstalledAgents();
  if (agents.length > 0) {
    const result = await removeSkills([name], agents);
    if (!result.ok) return { agents: [], error: failureReason(result) };
    const recorded = record?.meta?.skills;
    if (record && Array.isArray(recorded)) record.meta = { ...record.meta, skills: recorded.filter((s) => s !== name) };
  }
  const backup = moveToBackup(path17.join(PATHS.localSkills, name), `skill-${name}-${timestamp()}`);
  return { agents, backup };
}

// src/cli/commands/local-skills.ts
async function pickSkill() {
  const skills = listLocalSkills();
  if (skills.length === 0) return void 0;
  const choice = await p3.select({ message: "Which skill do you want to delete?", options: skills.map((s) => ({ value: s, label: s })) });
  return p3.isCancel(choice) ? void 0 : choice;
}
function registerLocalSkills(program2, withGlobalOptions2) {
  program2.command("new-skill <name>").description("create skills/<name>/SKILL.md from the template").action((name) => {
    log.ok(createLocalSkill(name));
    log.info("Then: bairness install --items my-skills");
  });
  withGlobalOptions2(program2.command("remove-skill [name]")).description("uninstall one of your skills from the agents and move its folder to ~/.bairness/backups").action(async (name, options) => {
    applyGlobalOptions(options);
    const skill = name ?? (options.yes ? void 0 : await pickSkill());
    if (!skill) return log.info("No skill to delete (skills/ is empty, or nothing was chosen).");
    if (!await confirm2(options, `Delete the skill "${skill}"?`)) return;
    const state = loadState();
    const report = await deleteLocalSkill(skill, state);
    if (report.error) return log.fail(`Could not uninstall ${skill}: ${report.error}`);
    saveState(state);
    if (report.agents.length > 0) log.ok(`removed from ${agentLabels(report.agents)}`);
    if (report.backup) log.ok(`folder moved to ${report.backup}`);
  });
}

// src/cli/commands/misc.ts
import pc5 from "picocolors";
function registerStatusline(program2, withGlobalOptions2) {
  withGlobalOptions2(program2.command("statusline")).description("install (or remove) the bairness status line").option("--capture", "also save the JSON each agent sends to ~/.bairness/capture-<agent>.json (debugging)").option("--remove", "restore the original status line").action(async (options) => {
    applyGlobalOptions(options);
    const state = loadState();
    const agents = await selectAgents(options);
    if (options.remove) removeStatusline(agents, state).forEach((a) => log.ok(`${AGENTS[a].label}: status line restored`));
    else installStatusline(agents, state, Boolean(options.capture)).forEach(log.ok);
    saveState(state);
  });
}
function registerStatus(program2) {
  program2.command("status").description("show what bairness installed, per agent").action(() => {
    const state = loadState();
    const ids = Object.keys(state.items);
    if (ids.length === 0 && Object.keys(state.statusline).length === 0) return console.log(pc5.dim("Nothing installed by bairness."));
    for (const agent of AGENT_IDS) {
      const mine = ids.filter((id) => state.items[id].agents.includes(agent));
      if (mine.length === 0 && !state.statusline[agent]) continue;
      console.log(pc5.bold(AGENTS[agent].label));
      for (const id of mine) console.log(`  ${pc5.dim(state.items[id].type.padEnd(7))}${id}`);
      if (state.statusline[agent]) console.log(`  ${pc5.dim("status".padEnd(7))}bairness status line`);
    }
  });
}
function registerList(program2) {
  program2.command("list").description("show the catalog").action(() => {
    for (const item of loadCatalog()) {
      const mark = item.default ? pc5.green("\u25CF") : pc5.dim("\u25CB");
      console.log(`${mark} ${pc5.bold(item.id.padEnd(22))}${pc5.dim(item.type.padEnd(7))}${item.description ?? ""}`);
    }
    console.log(pc5.dim("\n\u25CF selected by default. Edit catalog.toml to add or remove entries."));
  });
}

// src/cli/commands/uninstall.ts
import fs16 from "fs";
import pc6 from "picocolors";
function purgeSharedMemory() {
  const memory = loadCatalog().find((item) => item.id === "memory");
  const file = memory?.type === "mcp" ? memory.env?.MEMORY_FILE_PATH : void 0;
  if (!file) return;
  const path19 = expandPaths(file);
  if (fs16.existsSync(path19) && !execSettings.dryRun) fs16.rmSync(path19);
  log.ok(`shared memory deleted (${path19})`);
}
function registerUninstall(program2, withGlobalOptions2) {
  withGlobalOptions2(program2.command("uninstall")).description("remove what bairness installed and restore the original status line").option("-i, --items <ids>", "only these catalog ids").option("--purge-memory", "also delete the shared memory file").action(async (options) => {
    applyGlobalOptions(options);
    const state = loadState();
    const agents = options.agents ? parseAgentList(options.agents) : [...AGENT_IDS];
    const only = options.items?.split(",").map((s) => s.trim());
    const catalog = loadCatalog();
    const items = catalog.filter((item) => state.items[item.id] && (!only || only.includes(item.id)));
    const installedOn = (id, candidates) => candidates.filter((a) => state.items[id]?.agents.includes(a));
    const orphans = Object.keys(state.items).filter((id) => !catalog.some((item) => item.id === id));
    if (orphans.length > 0) log.warn(`No longer in the catalog (remove by hand or with bairness reset): ${orphans.join(", ")}`);
    console.log(pc6.bold("Will remove:"));
    for (const item of items) console.log(`  - ${item.name} (${installedOn(item.id, agents).map((a) => AGENTS[a].label).join(", ")})`);
    if (!only) console.log("  - bairness status line and AI attribution guard (originals restored)");
    if (!await confirm2(options, "Continue?")) return;
    const runs = await runItems(
      items,
      agents,
      (item, targets) => removeItem(item, targets, state.items[item.id]?.meta),
      progressHooks("Removing"),
      (item, targets) => installedOn(item.id, targets)
    );
    for (const { item, outcome: outcome2 } of runs) recordRemoval(state, item.id, outcome2.succeeded);
    if (!only) {
      removeStatusline(agents, state).forEach((a) => log.ok(`${AGENTS[a].label}: status line restored`));
      (await restoreAiAttribution(agents, state)).forEach((a) => log.ok(`${AGENTS[a].label}: attribution settings restored`));
    }
    if (options.purgeMemory) purgeSharedMemory();
    saveState(state);
    process.exitCode = countFailures(runs) > 0 ? 1 : 0;
  });
}

// src/cli/commands/self-update.ts
var REPO = "git+ssh://git@github.com/redyd/bairness.git";
function registerSelfUpdate(program2, withGlobalOptions2) {
  withGlobalOptions2(program2.command("self-update")).description("update bairness itself from its git repository").option("--ref <ref>", "tag, branch or commit to install (default: main)").action(async (options) => {
    applyGlobalOptions(options);
    const source = options.ref ? `${REPO}#${options.ref}` : REPO;
    log.step(`Installing ${source}`);
    const result = await run("npm", ["install", "-g", ...await globalPrefixArgs(), "--install-links", "--allow-git=all", source]);
    if (!result.ok) {
      log.fail(failureReason(result));
      process.exitCode = 1;
      return;
    }
    const version = await run("bairness", ["--version"], { mutates: false });
    log.ok(`bairness ${version.stdout.trim() || "updated"}`);
  });
}

// src/cli/commands/update.ts
import pc7 from "picocolors";
function registerUpdate(program2, withGlobalOptions2) {
  withGlobalOptions2(program2.command("update")).description("update everything bairness installed").option("--copy", "skills were installed as copies: reinstall them").action(async (options) => {
    applyGlobalOptions(options);
    const state = loadState();
    const items = loadCatalog().filter((item) => state.items[item.id]);
    if (items.length === 0) return console.log(pc7.dim("Nothing installed by bairness yet. Run: bairness install"));
    const agents = options.agents ? parseAgentList(options.agents) : [...AGENT_IDS];
    const installedOn = (id, candidates) => candidates.filter((a) => state.items[id]?.agents.includes(a));
    log.step(`${pc7.bold("Skills")} ${pc7.dim("(npx skills update)")}`);
    const skills = await updateAllSkills();
    if (skills.ok) log.ok("skills up to date");
    else log.fail(failureReason(skills));
    const ctx = { prompter: createPrompter(false), copySkills: Boolean(options.copy) };
    const runs = await runItems(
      items,
      agents,
      (item, targets) => updateItem(item, targets, ctx),
      progressHooks("Updating"),
      (item, targets) => installedOn(item.id, targets)
    );
    for (const { item, outcome: outcome2 } of runs) recordInstall(state, item.id, item.type, outcome2.succeeded, outcome2.meta);
    const statuslineAgents = Object.keys(state.statusline);
    if (statuslineAgents.length > 0) installStatusline(statuslineAgents, state).forEach(log.ok);
    const attributionAgents = Object.keys(state.attribution.agents);
    if (attributionAgents.length > 0) (await disableAiAttribution(attributionAgents, state)).forEach(log.ok);
    saveState(state);
    process.exitCode = countFailures(runs) + (skills.ok ? 0 : 1) > 0 ? 1 : 0;
  });
}

// src/cli/index.ts
var withGlobalOptions = (command) => command.option("-a, --agents <list>", "agents to target: claude,codex,antigravity (default: installed ones)").option("-y, --yes", "no questions, use defaults").option("--dry-run", "print the commands without changing anything").option("-v, --verbose", "print every command that runs");
var program = new Command().name("bairness").description("Set up AI coding agents (Claude Code, Codex, Antigravity): skills, plugins, MCP servers, tools, status line").version(JSON.parse(fs17.readFileSync(path18.join(PACKAGE_ROOT, "package.json"), "utf8")).version);
registerInstall(program, withGlobalOptions);
registerUpdate(program, withGlobalOptions);
registerSelfUpdate(program, withGlobalOptions);
registerUninstall(program, withGlobalOptions);
registerReset(program, withGlobalOptions);
registerStatusline(program, withGlobalOptions);
registerStatus(program);
registerList(program);
registerLocalSkills(program, withGlobalOptions);
program.parseAsync().catch((error) => {
  console.error(pc8.red(`Error: ${error.message}`));
  process.exit(1);
});
