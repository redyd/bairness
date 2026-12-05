import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { removeManagedBlock, setManagedBlock } from '../src/core/files/managed-block.js';

const HOOK = path.resolve('templates/git-hooks/commit-msg');
const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'bairness-'));

function runHook(message: string, repoHook?: string): string {
  const repo = tempDir();
  execFileSync('git', ['init', '-q', repo]);
  if (repoHook) fs.writeFileSync(path.join(repo, '.git', 'hooks', 'commit-msg'), repoHook, { mode: 0o755 });
  const file = path.join(repo, '.git', 'COMMIT_EDITMSG');
  fs.writeFileSync(file, message);
  execFileSync('sh', [HOOK, file], { cwd: repo });
  return fs.readFileSync(file, 'utf8');
}

test('commit-msg hook strips AI co-authors and "generated with" lines', () => {
  const out = runHook(
    'feat: add login\n\nBody stays.\n\nCo-authored-by: Codex <noreply@openai.com>\nCo-Authored-By: Claude <noreply@anthropic.com>\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\n',
  );
  assert.equal(out, 'feat: add login\n\nBody stays.\n');
});

test('commit-msg hook keeps human co-authors', () => {
  const out = runHook('fix: typo\n\nCo-authored-by: Jane Doe <jane@example.com>\n');
  assert.equal(out, 'fix: typo\n\nCo-authored-by: Jane Doe <jane@example.com>\n');
});

test("commit-msg hook still runs the repository's own hook", () => {
  const out = runHook('chore: x\n', '#!/bin/sh\necho "Signed-off-by: Me" >> "$1"\n');
  assert.equal(out, 'chore: x\nSigned-off-by: Me\n');
});

test('managed block is added, replaced and removed without touching user text', () => {
  const file = path.join(tempDir(), 'AGENTS.md');
  fs.writeFileSync(file, '# My rules\n\nBe concise.\n');

  setManagedBlock(file, 'rule v1');
  setManagedBlock(file, 'rule v2');
  const text = fs.readFileSync(file, 'utf8');
  assert.match(text, /^# My rules\n\nBe concise\.\n\n<!-- bairness:start -->\nrule v2\n<!-- bairness:end -->\n$/);
  assert.doesNotMatch(text, /rule v1/);

  removeManagedBlock(file);
  assert.equal(fs.readFileSync(file, 'utf8'), '# My rules\n\nBe concise.\n');
});

test('a file holding only the managed block is deleted on removal', () => {
  const file = path.join(tempDir(), 'rule.md');
  setManagedBlock(file, 'only bairness');
  removeManagedBlock(file);
  assert.equal(fs.existsSync(file), false);
});
