import type { Command } from 'commander';
import { failureReason, run } from '../../core/exec.js';
import { globalPrefixArgs } from '../../installers/npm-global.js';
import { applyGlobalOptions, log, type GlobalOptions } from '../ui.js';

export function registerSelfUpdate(program: Command, withGlobalOptions: (c: Command) => Command): void {
  withGlobalOptions(program.command('self-update [version]'))
    .description('update bairness itself from npm (default: latest)')
    .action(async (version: string | undefined, options: GlobalOptions) => {
      applyGlobalOptions(options);
      const spec = `bairness@${version ?? 'latest'}`;
      log.step(`Installing ${spec}`);
      const result = await run('npm', ['install', '-g', ...(await globalPrefixArgs()), spec]);
      if (!result.ok) {
        log.fail(failureReason(result));
        process.exitCode = 1;
        return;
      }
      const installed = await run('bairness', ['--version'], { mutates: false });
      log.ok(`bairness ${installed.stdout.trim() || 'updated'}`);
    });
}
