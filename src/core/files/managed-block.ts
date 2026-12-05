/**
 * A block of text that bairness owns inside a file the user also edits
 * (e.g. ~/.codex/AGENTS.md). Only the text between the markers is touched.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSettings } from '../exec.js';
import { backupFile } from './backup.js';

const START = '<!-- bairness:start -->';
const END = '<!-- bairness:end -->';
const BLOCK = new RegExp(`\\n*${START}[\\s\\S]*?${END}\\n?`);

function write(file: string, text: string): void {
  if (execSettings.dryRun) return;
  backupFile(file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

export function setManagedBlock(file: string, content: string): void {
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const block = `${START}\n${content.trim()}\n${END}\n`;
  const base = current.replace(BLOCK, '\n').trimEnd();
  write(file, base ? `${base}\n\n${block}` : block);
}

export function removeManagedBlock(file: string): void {
  if (!fs.existsSync(file)) return;
  const current = fs.readFileSync(file, 'utf8');
  if (!BLOCK.test(current)) return;
  const rest = current.replace(BLOCK, '\n').trim();
  if (rest) write(file, `${rest}\n`);
  else if (!execSettings.dryRun) fs.rmSync(file);
}
