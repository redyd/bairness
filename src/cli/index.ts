import fs from 'node:fs';
import path from 'node:path';
import { Command } from 'commander';
import pc from 'picocolors';
import { PACKAGE_ROOT } from '../core/paths.js';
import { registerInstall } from './commands/install.js';
import { registerLocalSkills } from './commands/local-skills.js';
import { registerList, registerStatus, registerStatusline } from './commands/misc.js';
import { registerReset } from './commands/reset.js';
import { registerUninstall } from './commands/uninstall.js';
import { registerSelfUpdate } from './commands/self-update.js';
import { registerUpdate } from './commands/update.js';
import { registerPrompt } from './commands/prompt.js';

const withGlobalOptions = (command: Command): Command =>
  command
    .option('-a, --agents <list>', 'agents to target: claude,codex,antigravity (default: installed ones)')
    .option('-y, --yes', 'no questions, use defaults')
    .option('--dry-run', 'print the commands without changing anything')
    .option('-v, --verbose', 'print every command that runs');

const program = new Command()
  .name('bairness')
  .description('Set up AI coding agents (Claude Code, Codex, Antigravity): skills, plugins, MCP servers, tools, status line')
  .version((JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8')) as { version: string }).version);

registerInstall(program, withGlobalOptions);
registerUpdate(program, withGlobalOptions);
registerSelfUpdate(program, withGlobalOptions);
registerUninstall(program, withGlobalOptions);
registerReset(program, withGlobalOptions);
registerStatusline(program, withGlobalOptions);
registerStatus(program);
registerList(program);
registerLocalSkills(program, withGlobalOptions);
registerPrompt(program);

program.parseAsync().catch((error: Error) => {
  console.error(pc.red(`Error: ${error.message}`));
  process.exit(1);
});
