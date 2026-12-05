// src/statusline/main.ts
import fs4 from "fs";
import os3 from "os";
import path4 from "path";

// src/statusline/format.ts
var colorEnabled = () => !process.env.NO_COLOR;
var ansi = (code, s) => colorEnabled() ? `\x1B[${code}m${s}\x1B[0m` : s;
var dim = (s) => ansi(2, s);
var bold = (s) => ansi(1, s);
var WARN_AT = 50;
var DANGER_AT = 80;
function colorByUsage(usedPercent, text2) {
  if (usedPercent >= DANGER_AT) return ansi(31, text2);
  if (usedPercent >= WARN_AT) return ansi(33, text2);
  return ansi(32, text2);
}
function usage(usedPercent) {
  return colorByUsage(usedPercent, `${Math.round(usedPercent)}%`);
}
function remaining(usedPercent) {
  return colorByUsage(usedPercent, `${Math.round(Math.max(0, 100 - usedPercent))}% left`);
}
function timeLeft(until, now = /* @__PURE__ */ new Date()) {
  const minutes = Math.max(0, Math.round((until.getTime() - now.getTime()) / 6e4));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h${String(minutes % 60).padStart(2, "0")}`;
  return `${Math.floor(hours / 24)}j${hours % 24}h`;
}
function formatStatus(status, now = /* @__PURE__ */ new Date()) {
  const parts = [];
  if (status.model) parts.push(bold(status.model) + (status.effort ? `${dim(" \xB7 ")}${status.effort}` : ""));
  if (status.branch) parts.push(status.branch);
  if (status.contextPercent !== void 0) parts.push(`ctx ${remaining(status.contextPercent)}`);
  for (const limit of status.limits) {
    const reset = limit.resetsAt ? dim(` (${timeLeft(limit.resetsAt, now)})`) : "";
    parts.push(`${limit.label} ${usage(limit.usedPercent)}${reset}`);
  }
  return parts.join(dim(" \u2502 "));
}

// src/statusline/json.ts
import fs from "fs";
var isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
function get(source, dottedPath) {
  let current = source;
  for (const key of dottedPath.split(".")) {
    if (!isObject(current)) return void 0;
    current = current[key];
  }
  return current;
}
function pick(source, ...paths) {
  for (const p of paths) {
    const value = get(source, p);
    if (value !== void 0 && value !== null && value !== "") return value;
  }
  return void 0;
}
function text(value) {
  if (typeof value === "string") return value;
  return isObject(value) ? text(pick(value, "display_name", "displayName", "name", "level", "id")) : void 0;
}
function number(value) {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : void 0;
}
function percent(value) {
  const n = number(value);
  if (n === void 0) return void 0;
  return n > 0 && n < 1 && !Number.isInteger(n) ? n * 100 : n;
}
function date(value) {
  if (value === void 0 || value === null || value === "") return void 0;
  if (isObject(value)) return date(pick(value, "seconds", "iso", "time"));
  const n = number(value);
  if (n !== void 0) return new Date(n < 1e12 ? n * 1e3 : n);
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? void 0 : parsed;
}
function readJsonFile(file) {
  try {
    const value = JSON.parse(fs.readFileSync(file, "utf8"));
    return isObject(value) ? value : void 0;
  } catch {
    return void 0;
  }
}

// src/statusline/sources/antigravity.ts
import { spawn } from "child_process";
import fs3 from "fs";
import os from "os";
import path2 from "path";

// src/statusline/git.ts
import fs2 from "fs";
import path from "path";
function gitBranch(startDir) {
  let dir = path.resolve(startDir);
  for (; ; ) {
    const branch = readHead(dir);
    if (branch !== null) return branch;
    const parent = path.dirname(dir);
    if (parent === dir) return void 0;
    dir = parent;
  }
}
function readHead(dir) {
  const dotGit = path.join(dir, ".git");
  let stats;
  try {
    stats = fs2.statSync(dotGit);
  } catch {
    return null;
  }
  try {
    let gitDir = dotGit;
    if (stats.isFile()) {
      const target = /gitdir:\s*(.+)/.exec(fs2.readFileSync(dotGit, "utf8"))?.[1];
      if (!target) return void 0;
      gitDir = path.resolve(dir, target.trim());
    }
    const head = fs2.readFileSync(path.join(gitDir, "HEAD"), "utf8").trim();
    return /^ref:\s*refs\/heads\/(.+)$/.exec(head)?.[1] ?? head.slice(0, 7);
  } catch {
    return void 0;
  }
}

// src/statusline/sources/antigravity.ts
var BAIRNESS_HOME = process.env.BAIRNESS_HOME ?? path2.join(os.homedir(), ".bairness");
var USAGE_CACHE = path2.join(BAIRNESS_HOME, "cache", "agy-usage.json");
var USAGE_CACHE_TTL_MS = 12e4;
var WINDOW_LABELS = { weekly: "7j", daily: "24h", hourly: "1h", five_hour: "5h", monthly: "30j" };
function bucketsToLimits(raw, groupName) {
  const entries = Array.isArray(raw) ? raw.map((b, i) => [String(i), b]) : isObject(raw) ? Object.entries(raw) : [];
  return entries.flatMap(([key, bucket]) => {
    if (!isObject(bucket)) return [];
    const remaining2 = number(pick(bucket, "remaining_fraction", "remainingFraction"));
    const usedPercent = remaining2 !== void 0 ? (1 - remaining2) * 100 : percent(pick(bucket, "used_percentage", "used_fraction"));
    if (usedPercent === void 0) return [];
    const window = text(pick(bucket, "window"));
    const keyIsName = Number.isNaN(Number(key));
    const group = (groupName ?? text(pick(bucket, "group", "group_name", "groupName")) ?? (keyIsName ? key : void 0))?.replace(/\s*models?$/i, "").trim();
    const label = [group, window ? WINDOW_LABELS[window] ?? window : void 0].filter(Boolean).join(" ") || "quota";
    return [{ label, usedPercent, resetsAt: date(pick(bucket, "reset_time", "resetTime", "resets_at")) }];
  });
}
function isFresh() {
  try {
    return Date.now() - fs3.statSync(USAGE_CACHE).mtimeMs < USAGE_CACHE_TTL_MS;
  } catch {
    return false;
  }
}
var REFRESH_SCRIPT = `
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const [file] = process.argv.slice(1);
try {
  const out = execFileSync('agy', ['usage', '--json'], { timeout: 60000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], shell: process.platform === 'win32' });
  JSON.parse(out);
  fs.writeFileSync(file + '.tmp', out);
  fs.renameSync(file + '.tmp', file);
} catch {}
`;
function refreshInBackground() {
  try {
    fs3.mkdirSync(path2.dirname(USAGE_CACHE), { recursive: true });
    const now = /* @__PURE__ */ new Date();
    if (fs3.existsSync(USAGE_CACHE)) fs3.utimesSync(USAGE_CACHE, now, now);
    else fs3.writeFileSync(USAGE_CACHE, "{}");
    spawn(process.execPath, ["-e", REFRESH_SCRIPT, USAGE_CACHE], { detached: true, stdio: "ignore", windowsHide: true }).unref();
  } catch {
  }
}
function usageFromCli() {
  if (!isFresh()) refreshInBackground();
  const groups = get(readJsonFile(USAGE_CACHE), "command.data.groups");
  return Array.isArray(groups) ? groups.flatMap((g) => isObject(g) ? bucketsToLimits(g.buckets, text(g.name)) : []) : [];
}
function splitModel(raw) {
  const match = raw ? /^(.*?)\s*\(([^)]+)\)\s*$/.exec(raw) : null;
  return match ? { model: match[1], effort: match[2] } : { model: raw };
}
function contextPercent(input) {
  const direct = percent(pick(input, "context_window.used_percentage", "context_window.usedPercentage", "context_used_percentage"));
  if (direct !== void 0) return direct;
  const size = number(pick(input, "context_window.context_window_size", "context_window_size"));
  const used = number(pick(input, "context_window.used_tokens", "context_window.total_tokens", "context_tokens"));
  return size && used !== void 0 ? used / size * 100 : void 0;
}
function workingDir(input) {
  const cwd = pick(input, "workspace.current_dir", "cwd", "workspace_dir");
  if (typeof cwd === "string") return cwd;
  const uris = pick(input, "workspace_uris", "workspaces");
  if (Array.isArray(uris) && typeof uris[0] === "string") return uris[0].replace(/^file:\/\//, "");
  return process.cwd();
}
function fromAntigravity(input) {
  const settings = readJsonFile(path2.join(os.homedir(), ".gemini", "antigravity-cli", "settings.json"));
  const { model, effort: effortFromName } = splitModel(text(pick(input, "model.display_name", "model.displayName", "model", "model_name")) ?? text(settings?.model));
  const effort = text(pick(input, "effort", "reasoning_effort", "effort_level", "model.effort")) ?? effortFromName;
  const fromPayload = bucketsToLimits(pick(input, "quota_buckets", "quotaBuckets"));
  const dir = workingDir(input);
  return {
    model,
    effort: effort?.toLowerCase(),
    contextPercent: contextPercent(input),
    limits: fromPayload.length > 0 ? fromPayload : usageFromCli(),
    branch: text(pick(input, "git.branch", "branch")) ?? gitBranch(dir)
  };
}

// src/statusline/sources/claude.ts
import os2 from "os";
import path3 from "path";
var LIMIT_LABELS = {
  five_hour: "5h",
  seven_day: "7j",
  seven_day_opus: "7j opus",
  seven_day_sonnet: "7j sonnet",
  seven_day_oauth_apps: "7j apps"
};
function contextPercent2(input) {
  const direct = percent(pick(input, "context_window.used_percentage", "context_window.usedPercentage"));
  if (direct !== void 0) return direct;
  const size = number(get(input, "context_window.context_window_size"));
  const usage2 = get(input, "context_window.current_usage");
  if (!size || !isObject(usage2)) return void 0;
  const used = ["input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"].reduce((sum, key) => sum + (number(usage2[key]) ?? 0), 0);
  return used / size * 100;
}
function limits(input) {
  const rateLimits = pick(input, "rate_limits", "rateLimits");
  if (!isObject(rateLimits)) return [];
  return Object.entries(rateLimits).flatMap(([key, value]) => {
    if (!isObject(value)) return [];
    const usedPercent = percent(pick(value, "used_percentage", "usedPercentage", "utilization"));
    if (usedPercent === void 0) return [];
    return [{ label: LIMIT_LABELS[key] ?? key.replaceAll("_", " "), usedPercent, resetsAt: date(pick(value, "resets_at", "resetsAt")) }];
  });
}
function fromClaude(input) {
  const settings = readJsonFile(path3.join(os2.homedir(), ".claude", "settings.json"));
  return {
    model: text(pick(input, "model.display_name", "model.id", "model")),
    effort: text(pick(input, "effort.level", "effort", "reasoning_effort", "model.effort")) ?? text(settings?.effortLevel),
    contextPercent: contextPercent2(input),
    limits: limits(input),
    branch: gitBranch(String(pick(input, "workspace.current_dir", "cwd") ?? process.cwd()))
  };
}

// src/statusline/main.ts
var SOURCES = {
  claude: fromClaude,
  antigravity: fromAntigravity,
  agy: fromAntigravity
};
function readStdin() {
  try {
    return fs4.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}
function parsePayload(raw) {
  try {
    const value = JSON.parse(raw);
    return isObject(value) ? value : {};
  } catch {
    return {};
  }
}
function saveCapture(agent, raw) {
  try {
    const home = process.env.BAIRNESS_HOME ?? path4.join(os3.homedir(), ".bairness");
    fs4.mkdirSync(home, { recursive: true });
    fs4.writeFileSync(path4.join(home, `capture-${agent}.json`), raw);
  } catch {
  }
}
function main() {
  const args = process.argv.slice(2);
  const agentIndex = args.indexOf("--agent");
  const agent = (agentIndex >= 0 ? args[agentIndex + 1] : void 0) ?? "claude";
  const raw = readStdin();
  if (args.includes("--capture")) saveCapture(agent, raw);
  const source = SOURCES[agent] ?? fromClaude;
  process.stdout.write(formatStatus(source(parsePayload(raw))));
}
try {
  main();
} catch (error) {
  process.stdout.write(`bairness statusline: ${error.message}`);
}
