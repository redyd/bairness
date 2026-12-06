import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HOME = os.homedir();
export const IS_WINDOWS = process.platform === 'win32';

/** Where bairness keeps its state, backups and the status line script. Override with BAIRNESS_HOME. */
export const BAIRNESS_HOME = process.env.BAIRNESS_HOME ?? path.join(HOME, '.bairness');

/** Nearest folder holding package.json, so this works from dist/ (bundled) and src/ (tests). */
function findPackageRoot(start: string): string {
  let dir = start;
  while (!fs.existsSync(path.join(dir, 'package.json'))) {
    const parent = path.dirname(dir);
    if (parent === dir) return start;
    dir = parent;
  }
  return dir;
}

export const PACKAGE_ROOT = findPackageRoot(path.dirname(fileURLToPath(import.meta.url)));

export const PATHS = {
  state: path.join(BAIRNESS_HOME, 'state.json'),
  backups: path.join(BAIRNESS_HOME, 'backups'),
  statuslineScript: path.join(BAIRNESS_HOME, 'statusline.mjs'),
  statuslineBuild: path.join(PACKAGE_ROOT, 'dist', 'statusline.mjs'),
  catalog: path.join(PACKAGE_ROOT, 'catalog.toml'),
  localSkills: path.join(BAIRNESS_HOME, 'skills'),
  prompts: path.join(PACKAGE_ROOT, 'templates', 'prompts'),
  skillTemplate: path.join(PACKAGE_ROOT, 'templates', 'skill', 'SKILL.md'),
} as const;
