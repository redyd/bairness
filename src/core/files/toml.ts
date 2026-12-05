/**
 * Minimal text-level TOML editing: change one key inside one table and leave
 * every other byte (comments, ordering, formatting) untouched.
 * Multi-line array values are supported. The result is re-parsed to make sure
 * it is still valid TOML.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'smol-toml';
import { execSettings } from '../exec.js';
import { backupFile } from './backup.js';

interface KeyLocation {
  start: number;
  end: number;
}

export function readText(file: string): string {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
}

/** Raw text of `key = ...` inside [table], or undefined. */
export function getTomlKey(text: string, table: string, key: string): string | undefined {
  const lines = text.split('\n');
  const location = findKey(lines, table, key);
  return location ? lines.slice(location.start, location.end + 1).join('\n') : undefined;
}

/** Replace, insert or (with rawLine undefined) delete `key = ...` inside [table]. */
export function setTomlKey(text: string, table: string, key: string, rawLine: string | undefined): string {
  const lines = text.split('\n');
  const location = findKey(lines, table, key);
  const replacement = rawLine === undefined ? [] : [rawLine];

  if (location) {
    lines.splice(location.start, location.end - location.start + 1, ...replacement);
  } else if (rawLine !== undefined) {
    const header = lines.findIndex((line) => isTableHeader(line, table));
    if (header >= 0) {
      lines.splice(header + 1, 0, rawLine);
    } else {
      while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
      lines.push('', `[${table}]`, rawLine, '');
    }
  }

  const result = lines.join('\n');
  parse(result); // throws rather than writing broken TOML
  return result;
}

export function writeTomlFile(file: string, text: string): void {
  if (execSettings.dryRun) return;
  backupFile(file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

/** Bare keys stay bare; anything else is quoted (e.g. mcp_servers."my.server"). */
export function tomlKey(name: string): string {
  return /^[A-Za-z0-9_-]+$/.test(name) ? name : JSON.stringify(name);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isTableHeader(line: string, table: string): boolean {
  return new RegExp(`^\\s*\\[\\s*${escapeRegExp(table)}\\s*\\]\\s*(#.*)?$`).test(line);
}

function findKey(lines: string[], table: string, key: string): KeyLocation | undefined {
  const header = lines.findIndex((line) => isTableHeader(line, table));
  if (header < 0) return undefined;

  const keyPattern = new RegExp(`^\\s*${escapeRegExp(key)}\\s*=`);
  for (let i = header + 1; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (/^\s*\[/.test(line)) return undefined; // reached the next table
    if (!keyPattern.test(line)) continue;

    let end = i;
    let depth = bracketBalance(line);
    while (depth > 0 && end + 1 < lines.length) {
      end++;
      depth += bracketBalance(lines[end] ?? '');
    }
    return { start: i, end };
  }
  return undefined;
}

function bracketBalance(line: string): number {
  const code = line.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, '').replace(/#.*/, '');
  const count = (c: string) => code.split(c).length - 1;
  return count('[') + count('{') - count(']') - count('}');
}
