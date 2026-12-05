import fs from 'node:fs';
import path from 'node:path';

/**
 * Current branch, read straight from .git/HEAD (no `git` process: the status
 * line runs on every refresh). Supports worktrees and detached HEADs.
 */
export function gitBranch(startDir: string): string | undefined {
  let dir = path.resolve(startDir);
  for (;;) {
    const branch = readHead(dir);
    if (branch !== null) return branch;
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

/** null: no repository here. undefined: repository, but HEAD unreadable. */
function readHead(dir: string): string | undefined | null {
  const dotGit = path.join(dir, '.git');
  let stats: fs.Stats;
  try {
    stats = fs.statSync(dotGit);
  } catch {
    return null;
  }
  try {
    let gitDir = dotGit;
    if (stats.isFile()) {
      const target = /gitdir:\s*(.+)/.exec(fs.readFileSync(dotGit, 'utf8'))?.[1];
      if (!target) return undefined;
      gitDir = path.resolve(dir, target.trim());
    }
    const head = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
    return /^ref:\s*refs\/heads\/(.+)$/.exec(head)?.[1] ?? head.slice(0, 7);
  } catch {
    return undefined;
  }
}
