import type { Command } from 'commander';
import { failureReason, run } from '../../core/exec.js';
import { globalPrefixArgs } from '../../installers/npm-global.js';
import { applyGlobalOptions, log, type GlobalOptions } from '../ui.js';

const REPO = 'git+ssh://git@github.com/redyd/bairness.git';

interface SelfUpdateOptions extends GlobalOptions {
  ref?: string;
}

export function registerSelfUpdate(program: Command, withGlobalOptions: (c: Command) => Command): void {
  withGlobalOptions(program.command('self-update'))
    .description('update bairness itself from its git repository')
    .option('--ref <ref>', 'tag, branch or commit to install (default: main)')
    .action(async (options: SelfUpdateOptions) => {
      applyGlobalOptions(options);
      const source = options.ref ? `${REPO}#${options.ref}` : REPO;
      log.step(`Installing ${source}`);
      // --install-links: without it npm links to a temporary clone that it then deletes.
      const result = await run('npm', ['install', '-g', ...(await globalPrefixArgs()), '--install-links', '--allow-git=all', source]);
      if (!result.ok) {
        log.fail(failureReason(result));
        process.exitCode = 1;
        return;
      }
      const version = await run('bairness', ['--version'], { mutates: false });
      log.ok(`bairness ${version.stdout.trim() || 'updated'}`);
    });
}
