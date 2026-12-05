import type { Status } from './model.js';

const colorEnabled = () => !process.env.NO_COLOR;
const ansi = (code: number, s: string) => (colorEnabled() ? `\x1b[${code}m${s}\x1b[0m` : s);
const dim = (s: string) => ansi(2, s);
const bold = (s: string) => ansi(1, s);

const WARN_AT = 50;
const DANGER_AT = 80;

/** Green below 50% used, yellow below 80%, red above. */
function colorByUsage(usedPercent: number, text: string): string {
  if (usedPercent >= DANGER_AT) return ansi(31, text);
  if (usedPercent >= WARN_AT) return ansi(33, text);
  return ansi(32, text);
}

/** "42%" */
export function usage(usedPercent: number): string {
  return colorByUsage(usedPercent, `${Math.round(usedPercent)}%`);
}

/** "66% left", colored by the share used. */
export function remaining(usedPercent: number): string {
  return colorByUsage(usedPercent, `${Math.round(Math.max(0, 100 - usedPercent))}% left`);
}

/** Time left: 42m, 2h10, 3j4h. */
export function timeLeft(until: Date, now: Date = new Date()): string {
  const minutes = Math.max(0, Math.round((until.getTime() - now.getTime()) / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h${String(minutes % 60).padStart(2, '0')}`;
  return `${Math.floor(hours / 24)}j${hours % 24}h`;
}

/** Opus 5.5 · high │ main │ ctx 66% left │ 5h 42% (2h10) │ 7j 18% (3j4h) */
export function formatStatus(status: Status, now: Date = new Date()): string {
  const parts: string[] = [];
  if (status.model) parts.push(bold(status.model) + (status.effort ? `${dim(' · ')}${status.effort}` : ''));
  if (status.branch) parts.push(status.branch);
  if (status.contextPercent !== undefined) parts.push(`ctx ${remaining(status.contextPercent)}`);
  for (const limit of status.limits) {
    const reset = limit.resetsAt ? dim(` (${timeLeft(limit.resetsAt, now)})`) : '';
    parts.push(`${limit.label} ${usage(limit.usedPercent)}${reset}`);
  }
  return parts.join(dim(' │ '));
}
