import { BAIRNESS_HOME, HOME, PACKAGE_ROOT } from './paths.js';

/** Replace {bairness_home}, {home} and {repo} in a catalog string. */
export function expandPaths(value: string): string {
  return value.replaceAll('{bairness_home}', BAIRNESS_HOME).replaceAll('{home}', HOME).replaceAll('{repo}', PACKAGE_ROOT);
}

const ENV_REF = /\$\{([A-Z0-9_]+)\}/g;

/** Names of the ${VAR} references in a string. */
export function envRefs(value: string): string[] {
  return [...value.matchAll(ENV_REF)].map((m) => m[1]!);
}

/** If the whole string is a single ${VAR} reference, return VAR. */
export function soleEnvRef(value: string): string | undefined {
  return /^\$\{([A-Z0-9_]+)\}$/.exec(value)?.[1];
}

export function fillEnvRefs(value: string, values: Record<string, string>): string {
  return value.replace(ENV_REF, (_, name: string) => values[name] ?? '');
}
