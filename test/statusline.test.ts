import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatStatus, timeLeft } from '../src/statusline/format.js';
import { bucketsToLimits, fromAntigravity } from '../src/statusline/sources/antigravity.js';
import { fromClaude } from '../src/statusline/sources/claude.js';

process.env.NO_COLOR = '1';
const NOW = new Date('2026-12-05T10:00:00Z');
const inSeconds = (s: number) => Math.floor(NOW.getTime() / 1000) + s;

test('time left formats', () => {
  assert.equal(timeLeft(new Date(NOW.getTime() + 42 * 60_000), NOW), '42m');
  assert.equal(timeLeft(new Date(NOW.getTime() + 130 * 60_000), NOW), '2h10');
  assert.equal(timeLeft(new Date(NOW.getTime() + (3 * 24 + 4) * 3_600_000), NOW), '3j4h');
  assert.equal(timeLeft(new Date(NOW.getTime() - 1000), NOW), '0m');
});

test('Claude payload: model, effort, context and every limit with its reset', () => {
  const status = fromClaude({
    model: { display_name: 'Opus 5.5' },
    effort: { level: 'high' },
    workspace: { current_dir: '/nonexistent' },
    context_window: { used_percentage: 34.4 },
    rate_limits: {
      five_hour: { used_percentage: 42, resets_at: inSeconds(130 * 60) },
      seven_day: { used_percentage: 18, resets_at: inSeconds((3 * 24 + 4) * 3600) },
    },
  });
  assert.equal(
    formatStatus({ ...status, branch: 'main' }, NOW),
    'Opus 5.5 · high │ main │ ctx 66% left │ 5h 42% (2h10) │ 7j 18% (3j4h)',
  );
});

test('Claude payload: context computed from token usage when no percentage', () => {
  const status = fromClaude({
    context_window: { context_window_size: 200_000, current_usage: { input_tokens: 50_000, cache_read_input_tokens: 50_000 } },
  });
  assert.equal(status.contextPercent, 50);
});

test('Antigravity: model "(Effort)" suffix and quota buckets as a map', () => {
  const status = fromAntigravity({
    model: 'Gemini 4 Hydrogen (Medium)',
    cwd: '/nonexistent',
    quota_buckets: {
      'Gemini Models': { remaining_fraction: 0.7, window: 'weekly', reset_time: '2026-12-12T10:00:00Z' },
      'Claude Models': { remaining_fraction: 0.1, window: 'weekly', reset_time: '2026-12-06T12:00:00Z' },
    },
  });
  assert.equal(status.model, 'Gemini 4 Hydrogen');
  assert.equal(status.effort, 'medium');
  assert.equal(formatStatus({ ...status, branch: undefined }, NOW), 'Gemini 4 Hydrogen · medium │ Gemini 7j 30% (7j0h) │ Claude 7j 90% (1j2h)');
});

test('Antigravity: buckets from `agy usage --json` groups', () => {
  const limits = bucketsToLimits([{ id: 'gemini-weekly', window: 'weekly', remaining_fraction: 1, reset_time: '2026-12-12T10:00:10Z' }], 'Gemini Models');
  assert.deepEqual(limits.map((l) => [l.label, l.usedPercent]), [['Gemini 7j', 0]]);
});

test('empty payload renders nothing rather than crashing', () => {
  assert.equal(formatStatus({ limits: [] }, NOW), '');
});
