/**
 * Global npm installs without root.
 * When npm's global folder is not writable (system Node on Linux), packages go
 * to ~/.local instead, whose bin/ folder is usually on PATH.
 */
import fs from 'node:fs';
import path from 'node:path';
import { run } from '../core/exec.js';
import { HOME, IS_WINDOWS } from '../core/paths.js';

const USER_PREFIX = path.join(HOME, '.local');

function isWritable(dir: string): boolean {
  try {
    fs.accessSync(dir, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

/** Extra npm arguments to install globally: [] or ['--prefix', '~/.local']. */
export async function globalPrefixArgs(): Promise<string[]> {
  if (IS_WINDOWS) return []; // %APPDATA%\npm is per-user
  const result = await run('npm', ['prefix', '-g'], { mutates: false });
  const prefix = result.stdout.trim();
  const target = path.join(prefix, 'lib', 'node_modules');
  if (prefix && isWritable(fs.existsSync(target) ? target : prefix)) return [];
  return ['--prefix', USER_PREFIX];
}

/** Full path to a global bin when installed under ~/.local, or the bare name otherwise. */
export function globalBinCommand(bin: string, prefixArgs: string[]): string {
  return prefixArgs.length > 0 ? path.join(USER_PREFIX, 'bin', bin) : bin;
}

/** A note when packages went to ~/.local but ~/.local/bin is not on PATH. */
export function pathNote(prefixArgs: string[]): string | undefined {
  if (prefixArgs.length === 0) return undefined;
  const bin = path.join(USER_PREFIX, 'bin');
  const onPath = (process.env.PATH ?? '').split(path.delimiter).includes(bin);
  return onPath ? undefined : `Installed in ${USER_PREFIX}: add ${bin} to your PATH.`;
}

export async function npmInstallGlobal(pkg: string, prefixArgs: string[]) {
  return run('npm', ['install', '-g', ...prefixArgs, `${pkg}@latest`]);
}

export async function npmUninstallGlobal(pkg: string, prefixArgs: string[]) {
  return run('npm', ['uninstall', '-g', ...prefixArgs, pkg]);
}
