import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadPrompts, renderPrompt } from '../src/services/prompts.js';

test('every shipped prompt template renders with no leftover placeholder', () => {
  const templates = loadPrompts();
  assert.ok(templates.length > 0);
  for (const t of templates) {
    const out = renderPrompt(t, Object.fromEntries(Object.keys(t.fields).map((k) => [k, `<${k}>`])));
    assert.doesNotMatch(out, /\{\{/, t.id);
    for (const key of Object.keys(t.fields)) assert.ok(out.includes(`<${key}>`), `${t.id}: field ${key} unused`);
  }
});

test('empty answers become "(not specified)"', () => {
  const t = { id: 't', name: 'T', description: '', fields: { a: 'A?' }, body: 'x {{a}}' };
  assert.equal(renderPrompt(t, { a: '  ' }), 'x (not specified)');
  assert.throws(() => renderPrompt({ ...t, body: '{{b}}' }, {}), /not declared/);
});
