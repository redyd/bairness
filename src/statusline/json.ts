/** Defensive readers: agents change their payloads, so every field is optional and several names are tried. */
import fs from 'node:fs';
import type { Json } from './model.js';

export const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);

/** get(obj, 'a.b.c') */
export function get(source: unknown, dottedPath: string): unknown {
  let current: unknown = source;
  for (const key of dottedPath.split('.')) {
    if (!isObject(current)) return undefined;
    current = current[key];
  }
  return current;
}

/** First path that holds a non-empty value. */
export function pick(source: unknown, ...paths: string[]): unknown {
  for (const p of paths) {
    const value = get(source, p);
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

/** A string, or the display name / id of an object. */
export function text(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  return isObject(value) ? text(pick(value, 'display_name', 'displayName', 'name', 'level', 'id')) : undefined;
}

export function number(value: unknown): number | undefined {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
}

/** Percent from either 0..100 or a 0..1 fraction. */
export function percent(value: unknown): number | undefined {
  const n = number(value);
  if (n === undefined) return undefined;
  return n > 0 && n < 1 && !Number.isInteger(n) ? n * 100 : n;
}

/** Epoch seconds, epoch milliseconds or an ISO string. */
export function date(value: unknown): Date | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (isObject(value)) return date(pick(value, 'seconds', 'iso', 'time'));
  const n = number(value);
  if (n !== undefined) return new Date(n < 1e12 ? n * 1000 : n);
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export function readJsonFile(file: string): Json | undefined {
  try {
    const value = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
    return isObject(value) ? value : undefined;
  } catch {
    return undefined;
  }
}
