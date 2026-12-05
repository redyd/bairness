import os from 'node:os';
import path from 'node:path';
import { gitBranch } from '../git.js';
import { date, get, isObject, number, percent, pick, readJsonFile, text } from '../json.js';
import type { Json, Limit, Status } from '../model.js';

const LIMIT_LABELS: Record<string, string> = {
  five_hour: '5h',
  seven_day: '7j',
  seven_day_opus: '7j opus',
  seven_day_sonnet: '7j sonnet',
  seven_day_oauth_apps: '7j apps',
};

function contextPercent(input: Json): number | undefined {
  const direct = percent(pick(input, 'context_window.used_percentage', 'context_window.usedPercentage'));
  if (direct !== undefined) return direct;

  const size = number(get(input, 'context_window.context_window_size'));
  const usage = get(input, 'context_window.current_usage');
  if (!size || !isObject(usage)) return undefined;
  const used = ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens'].reduce((sum, key) => sum + (number(usage[key]) ?? 0), 0);
  return (used / size) * 100;
}

function limits(input: Json): Limit[] {
  const rateLimits = pick(input, 'rate_limits', 'rateLimits');
  if (!isObject(rateLimits)) return [];
  return Object.entries(rateLimits).flatMap(([key, value]) => {
    if (!isObject(value)) return [];
    const usedPercent = percent(pick(value, 'used_percentage', 'usedPercentage', 'utilization'));
    if (usedPercent === undefined) return [];
    return [{ label: LIMIT_LABELS[key] ?? key.replaceAll('_', ' '), usedPercent, resetsAt: date(pick(value, 'resets_at', 'resetsAt')) }];
  });
}

export function fromClaude(input: Json): Status {
  const settings = readJsonFile(path.join(os.homedir(), '.claude', 'settings.json'));
  return {
    model: text(pick(input, 'model.display_name', 'model.id', 'model')),
    effort: text(pick(input, 'effort.level', 'effort', 'reasoning_effort', 'model.effort')) ?? text(settings?.effortLevel),
    contextPercent: contextPercent(input),
    limits: limits(input),
    branch: gitBranch(String(pick(input, 'workspace.current_dir', 'cwd') ?? process.cwd())),
  };
}
