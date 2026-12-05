import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { loadCatalog, targetAgents } from '../src/core/catalog.js';

function catalogFrom(toml: string): string {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bairness-')), 'catalog.toml');
  fs.writeFileSync(file, toml);
  return file;
}

test('the shipped catalog is valid', () => {
  const items = loadCatalog();
  assert.ok(items.length > 0);
  const tool = items.find((i) => i.id === 'agent-browser');
  assert.equal(tool?.type === 'tool' && tool.skillSource, 'vercel-labs/agent-browser'); // snake_case mapped
});

test('rejects duplicate ids, unknown agents and ambiguous MCP entries', () => {
  assert.throws(() => loadCatalog(catalogFrom('[[item]]\nid="a"\ntype="skill"\nname="A"\nsource="x"\n[[item]]\nid="a"\ntype="skill"\nname="B"\nsource="y"\n')), /duplicate/);
  assert.throws(() => loadCatalog(catalogFrom('[[item]]\nid="a"\ntype="skill"\nname="A"\nsource="x"\nagents=["cursor"]\n')), /unknown agent/);
  assert.throws(() => loadCatalog(catalogFrom('[[item]]\nid="m"\ntype="mcp"\nname="M"\n')), /exactly one/);
});

test('targets respect agent restrictions and per-agent plugin targets', () => {
  const [restricted, plugin] = loadCatalog(
    catalogFrom(
      '[[item]]\nid="s"\ntype="skill"\nname="S"\nsource="x"\nagents=["codex"]\n' +
        '[[item]]\nid="p"\ntype="plugin"\nname="P"\n  [item.claude]\n  plugin="p@m"\n',
    ),
  );
  assert.deepEqual(targetAgents(restricted!, ['claude', 'codex', 'antigravity']), ['codex']);
  assert.deepEqual(targetAgents(plugin!, ['claude', 'codex']), ['claude']);
});
