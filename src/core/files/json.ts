import fs from 'node:fs';
import path from 'node:path';
import { execSettings } from '../exec.js';
import { backupFile } from './backup.js';

export type JsonObject = Record<string, unknown>;

export function readJsonObject(file: string): JsonObject {
  if (!fs.existsSync(file)) return {};
  const text = fs.readFileSync(file, 'utf8').trim();
  if (!text) return {};
  try {
    const value = JSON.parse(text) as unknown;
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as JsonObject) : {};
  } catch (error) {
    throw new Error(`${file} is not valid JSON (${(error as Error).message}). Fix it, then run bairness again.`);
  }
}

/** Set a top-level key, or delete it when value is undefined. Backs up the file first. */
export function setJsonKey(file: string, key: string, value: unknown): void {
  const data = readJsonObject(file);
  if (value === undefined) delete data[key];
  else data[key] = value;
  if (execSettings.dryRun) return;

  backupFile(file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}
