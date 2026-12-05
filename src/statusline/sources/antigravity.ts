import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gitBranch } from '../git.js';
import { date, get, isObject, number, percent, pick, readJsonFile, text } from '../json.js';
import type { Json, Limit, Status } from '../model.js';

const BAIRNESS_HOME = process.env.BAIRNESS_HOME ?? path.join(os.homedir(), '.bairness');
const USAGE_CACHE = path.join(BAIRNESS_HOME, 'cache', 'agy-usage.json');
const USAGE_CACHE_TTL_MS = 120_000;

const WINDOW_LABELS: Record<string, string> = { weekly: '7j', daily: '24h', hourly: '1h', five_hour: '5h', monthly: '30j' };

/** Quota buckets arrive as an array or as a map keyed by name. */
export function bucketsToLimits(raw: unknown, groupName?: string): Limit[] {
  const entries: [string, unknown][] = Array.isArray(raw) ? raw.map((b, i) => [String(i), b]) : isObject(raw) ? Object.entries(raw) : [];
  return entries.flatMap(([key, bucket]) => {
    if (!isObject(bucket)) return [];
    const remaining = number(pick(bucket, 'remaining_fraction', 'remainingFraction'));
    const usedPercent = remaining !== undefined ? (1 - remaining) * 100 : percent(pick(bucket, 'used_percentage', 'used_fraction'));
    if (usedPercent === undefined) return [];

    const window = text(pick(bucket, 'window'));
    const keyIsName = Number.isNaN(Number(key));
    const group = (groupName ?? text(pick(bucket, 'group', 'group_name', 'groupName')) ?? (keyIsName ? key : undefined))
      ?.replace(/\s*models?$/i, '')
      .trim();
    const label = [group, window ? (WINDOW_LABELS[window] ?? window) : undefined].filter(Boolean).join(' ') || 'quota';
    return [{ label, usedPercent, resetsAt: date(pick(bucket, 'reset_time', 'resetTime', 'resets_at')) }];
  });
}

function isFresh(): boolean {
  try {
    return Date.now() - fs.statSync(USAGE_CACHE).mtimeMs < USAGE_CACHE_TTL_MS;
  } catch {
    return false;
  }
}

// Runs detached: `agy usage` takes ~5 s, longer than agy lets a status line run.
const REFRESH_SCRIPT = `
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

/** Start a background refresh; touch the cache first so the next refreshes don't start another one. */
function refreshInBackground(): void {
  try {
    fs.mkdirSync(path.dirname(USAGE_CACHE), { recursive: true });
    const now = new Date();
    if (fs.existsSync(USAGE_CACHE)) fs.utimesSync(USAGE_CACHE, now, now);
    else fs.writeFileSync(USAGE_CACHE, '{}');
    spawn(process.execPath, ['-e', REFRESH_SCRIPT, USAGE_CACHE], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch {
    // never break the status line
  }
}

/** Fallback when the payload has no quotas: `agy usage --json`, cached, refreshed every 2 minutes in the background. */
function usageFromCli(): Limit[] {
  if (!isFresh()) refreshInBackground();
  const groups = get(readJsonFile(USAGE_CACHE), 'command.data.groups');
  return Array.isArray(groups) ? groups.flatMap((g) => (isObject(g) ? bucketsToLimits(g.buckets, text(g.name)) : [])) : [];
}

/** "Gemini 4 Hydrogen (Medium)" -> model and effort. */
function splitModel(raw: string | undefined): { model?: string; effort?: string } {
  const match = raw ? /^(.*?)\s*\(([^)]+)\)\s*$/.exec(raw) : null;
  return match ? { model: match[1], effort: match[2] } : { model: raw };
}

function contextPercent(input: Json): number | undefined {
  const direct = percent(pick(input, 'context_window.used_percentage', 'context_window.usedPercentage', 'context_used_percentage'));
  if (direct !== undefined) return direct;
  const size = number(pick(input, 'context_window.context_window_size', 'context_window_size'));
  const used = number(pick(input, 'context_window.used_tokens', 'context_window.total_tokens', 'context_tokens'));
  return size && used !== undefined ? (used / size) * 100 : undefined;
}

function workingDir(input: Json): string {
  const cwd = pick(input, 'workspace.current_dir', 'cwd', 'workspace_dir');
  if (typeof cwd === 'string') return cwd;
  const uris = pick(input, 'workspace_uris', 'workspaces');
  if (Array.isArray(uris) && typeof uris[0] === 'string') return uris[0].replace(/^file:\/\//, '');
  return process.cwd();
}

export function fromAntigravity(input: Json): Status {
  const settings = readJsonFile(path.join(os.homedir(), '.gemini', 'antigravity-cli', 'settings.json'));
  const { model, effort: effortFromName } = splitModel(text(pick(input, 'model.display_name', 'model.displayName', 'model', 'model_name')) ?? text(settings?.model));
  const effort = text(pick(input, 'effort', 'reasoning_effort', 'effort_level', 'model.effort')) ?? effortFromName;
  const fromPayload = bucketsToLimits(pick(input, 'quota_buckets', 'quotaBuckets'));
  const dir = workingDir(input);

  return {
    model,
    effort: effort?.toLowerCase(),
    contextPercent: contextPercent(input),
    limits: fromPayload.length > 0 ? fromPayload : usageFromCli(),
    branch: text(pick(input, 'git.branch', 'branch')) ?? gitBranch(dir),
  };
}
