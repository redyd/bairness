import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getTomlKey, setTomlKey, tomlKey } from '../src/core/files/toml.js';

const CONFIG = `# my codex config
model = "gpt-6"

[tui]
theme = "dark" # keep me
status_line = [
  "model-name",
  "git-branch",
]

[mcp_servers.context7]
command = "npx"
`;

test('reads a multi-line array value', () => {
  assert.equal(getTomlKey(CONFIG, 'tui', 'status_line'), 'status_line = [\n  "model-name",\n  "git-branch",\n]');
});

test('replaces a multi-line value and keeps everything else', () => {
  const out = setTomlKey(CONFIG, 'tui', 'status_line', 'status_line = ["git-branch"]');
  assert.match(out, /theme = "dark" # keep me/);
  assert.match(out, /# my codex config/);
  assert.match(out, /status_line = \["git-branch"\]\n\n\[mcp_servers.context7\]/);
  assert.doesNotMatch(out, /model-name/);
});

test('deletes a key', () => {
  const out = setTomlKey(CONFIG, 'tui', 'status_line', undefined);
  assert.equal(getTomlKey(out, 'tui', 'status_line'), undefined);
  assert.match(out, /theme = "dark"/);
});

test('inserts into an existing table, or creates the table', () => {
  const inserted = setTomlKey(CONFIG, 'mcp_servers.context7', 'env_http_headers', 'env_http_headers = { "x" = "Y" }');
  assert.match(inserted, /\[mcp_servers.context7\]\nenv_http_headers = \{ "x" = "Y" \}\ncommand = "npx"/);

  const created = setTomlKey('model = "a"\n', 'tui', 'status_line', 'status_line = []');
  assert.equal(created, 'model = "a"\n\n[tui]\nstatus_line = []\n');
});

test('does not match keys of another table', () => {
  const text = '[other]\nstatus_line = []\n\n[tui]\ntheme = "x"\n';
  assert.equal(getTomlKey(text, 'tui', 'status_line'), undefined);
});

test('refuses to produce invalid TOML', () => {
  assert.throws(() => setTomlKey(CONFIG, 'tui', 'status_line', 'status_line = ['));
});

test('quotes table keys only when needed', () => {
  assert.equal(tomlKey('21st'), '21st');
  assert.equal(tomlKey('my.server'), '"my.server"');
});
