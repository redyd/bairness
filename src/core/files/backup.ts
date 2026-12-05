import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../paths.js';
import { execSettings } from '../exec.js';

export const timestamp = (): string => new Date().toISOString().replace(/[:.]/g, '-');

/** Copy a file into ~/.bairness/backups before changing it. */
export function backupFile(file: string): string | undefined {
  if (execSettings.dryRun || !fs.existsSync(file)) return undefined;
  fs.mkdirSync(PATHS.backups, { recursive: true });
  const name = `${path.basename(path.dirname(file))}-${path.basename(file)}.${timestamp()}`;
  const destination = path.join(PATHS.backups, name);
  fs.copyFileSync(file, destination);
  return destination;
}

/** Move a file or folder into ~/.bairness/backups/<group>/ instead of deleting it. */
export function moveToBackup(target: string, group: string): string | undefined {
  if (!pathExists(target)) return undefined;
  const destination = path.join(PATHS.backups, group, `${path.basename(path.dirname(target))}__${path.basename(target)}`);
  if (execSettings.dryRun) return destination;

  fs.mkdirSync(path.dirname(destination), { recursive: true });
  try {
    fs.renameSync(target, destination);
  } catch {
    // Different device: copy, then remove.
    fs.cpSync(target, destination, { recursive: true, verbatimSymlinks: true });
    fs.rmSync(target, { recursive: true, force: true });
  }
  return destination;
}

/** True for files, folders and dangling symlinks. */
function pathExists(target: string): boolean {
  try {
    fs.lstatSync(target);
    return true;
  } catch {
    return false;
  }
}
