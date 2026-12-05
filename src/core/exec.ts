import { execa } from 'execa';
import pc from 'picocolors';

export interface RunOptions {
  /** Read-only commands still run in dry-run mode. Default: true. */
  mutates?: boolean;
  timeoutMs?: number;
  env?: Record<string, string>;
}

export interface RunResult {
  ok: boolean;
  stdout: string;
  stderr: string;
}

export const execSettings = { dryRun: false, verbose: false };

const DEFAULT_TIMEOUT_MS = 10 * 60_000;

function formatCommand(cmd: string, args: readonly string[]): string {
  return [cmd, ...args].map((a) => (/[\s"]/.test(a) ? JSON.stringify(a) : a)).join(' ');
}

/** Run an external command. Never throws: the result says whether it worked. */
export async function run(cmd: string, args: readonly string[], options: RunOptions = {}): Promise<RunResult> {
  const mutates = options.mutates ?? true;
  const skip = execSettings.dryRun && mutates;
  if (execSettings.verbose || skip) console.log(pc.dim(`  $ ${formatCommand(cmd, args)}`));
  if (skip) return { ok: true, stdout: '', stderr: '' };

  try {
    const result = await execa(cmd, args, {
      reject: false,
      stdin: 'ignore',
      timeout: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      env: { CI: '1', ...options.env },
    });
    const ok = result.exitCode === 0 && !result.failed;
    return { ok, stdout: String(result.stdout ?? ''), stderr: String(result.stderr ?? '') };
  } catch (error) {
    return { ok: false, stdout: '', stderr: (error as Error).message };
  }
}

export async function runJson<T>(cmd: string, args: readonly string[]): Promise<T | undefined> {
  const result = await run(cmd, args, { mutates: false });
  return result.ok ? parseJson<T>(result.stdout) : undefined;
}

export async function commandExists(cmd: string): Promise<boolean> {
  const finder = process.platform === 'win32' ? 'where' : 'which';
  return (await run(finder, [cmd], { mutates: false })).ok;
}

export function parseJson<T>(text: string): T | undefined {
  try {
    return JSON.parse(text) as T;
  } catch {
    return undefined;
  }
}

/** Last meaningful lines of a failed command, for error messages. */
export function failureReason(result: RunResult): string {
  const text = (result.stderr || result.stdout).trim();
  return text ? text.split('\n').slice(-3).join(' | ') : 'command failed';
}
