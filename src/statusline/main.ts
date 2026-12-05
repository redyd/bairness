/**
 * bairness status line, shared by Claude Code and Antigravity CLI.
 * Reads the agent's JSON on stdin and prints one line. Node builtins only.
 *
 *   node statusline.mjs --agent claude|antigravity [--capture]
 *
 * --capture saves the raw payload to ~/.bairness/capture-<agent>.json for debugging.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { formatStatus } from './format.js';
import { isObject } from './json.js';
import type { Json, Status } from './model.js';
import { fromAntigravity } from './sources/antigravity.js';
import { fromClaude } from './sources/claude.js';

const SOURCES: Record<string, (input: Json) => Status> = {
  claude: fromClaude,
  antigravity: fromAntigravity,
  agy: fromAntigravity,
};

function readStdin(): string {
  try {
    return fs.readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function parsePayload(raw: string): Json {
  try {
    const value = JSON.parse(raw) as unknown;
    return isObject(value) ? value : {};
  } catch {
    return {};
  }
}

function saveCapture(agent: string, raw: string): void {
  try {
    const home = process.env.BAIRNESS_HOME ?? path.join(os.homedir(), '.bairness');
    fs.mkdirSync(home, { recursive: true });
    fs.writeFileSync(path.join(home, `capture-${agent}.json`), raw);
  } catch {
    // never break the status line
  }
}

function main(): void {
  const args = process.argv.slice(2);
  const agentIndex = args.indexOf('--agent');
  const agent = (agentIndex >= 0 ? args[agentIndex + 1] : undefined) ?? 'claude';
  const raw = readStdin();
  if (args.includes('--capture')) saveCapture(agent, raw);

  const source = SOURCES[agent] ?? fromClaude;
  process.stdout.write(formatStatus(source(parsePayload(raw))));
}

try {
  main();
} catch (error) {
  process.stdout.write(`bairness statusline: ${(error as Error).message}`);
}
