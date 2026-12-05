import type { RunResult } from '../core/exec.js';
import { IS_WINDOWS } from '../core/paths.js';

/** Treat "already added/installed" as success, so installs are idempotent. */
export function okIfAlreadyDone(result: RunResult): RunResult {
  return !result.ok && /already/i.test(result.stderr + result.stdout) ? { ...result, ok: true } : result;
}

/** On Windows, `npx`-style launchers are .cmd files that some agents can only start through cmd. */
export function windowsSafeCommand(command: string, args: string[]): [string, string[]] {
  const needsShell = IS_WINDOWS && ['npx', 'npm', 'pnpm', 'bunx', 'yarn'].includes(command);
  return needsShell ? ['cmd', ['/c', command, ...args]] : [command, args];
}

export const envFlags = (flag: string, env: Record<string, string>): string[] =>
  Object.entries(env).flatMap(([key, value]) => [flag, `${key}=${value}`]);

export const headerFlags = (flag: string, headers: Record<string, string>): string[] =>
  Object.entries(headers).flatMap(([key, value]) => [flag, `${key}: ${value}`]);
