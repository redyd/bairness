import { failureReason, run } from '../core/exec.js';

/** Run commands in order; stop at the first failure and describe it. */
export async function runSteps(steps: string[][]): Promise<string | undefined> {
  for (const [cmd, ...args] of steps) {
    if (!cmd) continue;
    const result = await run(cmd, args);
    if (!result.ok) return `${[cmd, ...args].join(' ')}: ${failureReason(result)}`;
  }
  return undefined;
}
