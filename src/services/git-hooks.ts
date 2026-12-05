/**
 * Global git hooks (core.hooksPath) that strip AI attribution from commit messages.
 * Every other hook only delegates to the repository's own hook, so repo hooks keep working.
 * Repos that set their own core.hooksPath (e.g. husky) are not covered.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSettings, run } from '../core/exec.js';
import { BAIRNESS_HOME, PACKAGE_ROOT } from '../core/paths.js';

export const HOOKS_DIR = path.join(BAIRNESS_HOME, 'git-hooks');
const COMMIT_MSG_TEMPLATE = path.join(PACKAGE_ROOT, 'templates', 'git-hooks', 'commit-msg');

/** Client-side hooks git may run; each one delegates to .git/hooks/<name>. */
const DELEGATED_HOOKS = [
  'applypatch-msg', 'pre-applypatch', 'post-applypatch', 'pre-commit', 'pre-merge-commit',
  'prepare-commit-msg', 'post-commit', 'pre-rebase', 'post-checkout', 'post-merge', 'pre-push',
  'pre-auto-gc', 'post-rewrite', 'sendemail-validate', 'reference-transaction', 'push-to-checkout',
  'post-index-change',
];

// --git-common-dir, not --git-path: the latter follows core.hooksPath and would call us again.
const DELEGATE_SCRIPT = `#!/bin/sh
# bairness: run the repository's own hook, if any.
repo_hook="$(git rev-parse --git-common-dir)/hooks/$(basename "$0")"
if [ -x "$repo_hook" ]; then exec "$repo_hook" "$@"; fi
exit 0
`;

export type HooksInstallResult =
  | { status: 'installed'; previous: string | null }
  | { status: 'skipped'; reason: string };

async function currentHooksPath(): Promise<string | null> {
  const result = await run('git', ['config', '--global', '--get', 'core.hooksPath'], { mutates: false });
  return result.ok ? result.stdout.trim() : null;
}

function writeHooks(): void {
  if (execSettings.dryRun) return;
  fs.mkdirSync(HOOKS_DIR, { recursive: true });
  const write = (name: string, content: string) => fs.writeFileSync(path.join(HOOKS_DIR, name), content, { mode: 0o755 });
  write('commit-msg', fs.readFileSync(COMMIT_MSG_TEMPLATE, 'utf8'));
  for (const hook of DELEGATED_HOOKS) write(hook, DELEGATE_SCRIPT);
}

export async function installGitHooks(): Promise<HooksInstallResult> {
  const previous = await currentHooksPath();
  if (previous && path.resolve(previous) !== HOOKS_DIR) {
    return { status: 'skipped', reason: `git core.hooksPath is already set to ${previous}; left untouched` };
  }
  writeHooks();
  const set = await run('git', ['config', '--global', 'core.hooksPath', HOOKS_DIR]);
  return set.ok ? { status: 'installed', previous } : { status: 'skipped', reason: set.stderr.trim() };
}

export async function removeGitHooks(previous: string | null): Promise<void> {
  if ((await currentHooksPath()) !== HOOKS_DIR) return; // changed since: not ours anymore
  if (previous) await run('git', ['config', '--global', 'core.hooksPath', previous]);
  else await run('git', ['config', '--global', '--unset', 'core.hooksPath']);
  if (!execSettings.dryRun) fs.rmSync(HOOKS_DIR, { recursive: true, force: true });
}
