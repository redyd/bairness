# bairness

One CLI to set up AI coding agents the same way: **Claude Code**, **Codex** and **Antigravity CLI**.
It installs skills, plugins, MCP servers, tools and a shared status line, and can update, uninstall or reset all of it.
Works on Linux and Windows (Node.js 20+).

```bash
npx bairness install          # one-off, nothing to install
npm install -g bairness       # or keep it: then bairness <command>
```

### Updating bairness

```bash
bairness self-update          # latest version from npm
bairness self-update 0.2.0    # a given version
bairness --version
```

`self-update` installs into `~/.local` when npm's global folder needs root.
`bairness update` updates what bairness installed (skills, plugins, tools), not bairness itself.

## Commands

| Command | What it does |
|---|---|
| `bairness install` | Menu: pick agents and items, then installs them and the status line |
| `bairness install -y` | Same, non-interactive, with the defaults from `catalog.toml` |
| `bairness install --reset` | Wipe the current local setup first, then install |
| `bairness update` | Update everything bairness installed |
| `bairness self-update [version]` | Update bairness itself from npm |
| `bairness uninstall [--items a,b] [--purge-memory]` | Remove what bairness installed, restore the original status line |
| `bairness reset` | Remove local skills, plugins, MCP servers and status lines (see below) |
| `bairness statusline [--capture] [--remove]` | Install or remove only the status line |
| `bairness status` | What bairness installed, per agent |
| `bairness list` | The catalog |
| `bairness new-skill <name>` | Create `~/.bairness/skills/<name>/SKILL.md` from the template |
| `bairness prompt [template]` | Build a ready-to-paste prompt (security audit, feature, bug fix, ...) |
| `bairness remove-skill [name]` | Uninstall one of your skills and move its folder to `~/.bairness/backups/` |

Common options: `-a claude,codex,antigravity`, `-y`, `--dry-run` (print commands, change nothing), `-v`.

## Catalog

Everything installable lives in [`catalog.toml`](catalog.toml). Four item types:

| Type | Installed with |
|---|---|
| `skill` | `npx skills add <source> -g -a <agents>` (symlinks; copies on Windows when symlinks fail, or with `--copy`) |
| `plugin` | Native plugin commands, for items that ship hooks |
| `mcp` | Optional `npm install -g` (into `~/.local` when needed), then `claude mcp add -s user`, `codex mcp add`, `agy mcp add` |
| `tool` | `npm install -g` (into `~/.local` when the global folder needs root), a post-install step, then its skill |

Secrets such as `${API_KEY_21ST}` are read from the environment, or asked for; an MCP server whose secret is missing is skipped. Codex reads them from the environment at launch, so they are never written to its config.

## Your own skills

```bash
bairness new-skill my-rules   # creates ~/.bairness/skills/my-rules/SKILL.md
bairness install --items my-skills
```

They live in `~/.bairness/skills`, outside the package, so updates and `npx` keep them.
Skills are symlinked, so edits apply right away.
The skills in this repository's `skills/` folder (clean-architecture, tdd, ui-composition) install as `bairness-skills`, straight from GitHub.

## Prompt templates

```bash
bairness prompt                  # menu
bairness prompt bugfix           # one template
bairness prompt --list
```

It asks a few questions and prints a prompt to paste into your agent. Each template names the skills and tools bairness installs
(security-audit, tdd, clean-architecture, impeccable, agent-browser, context7, opensrc...), so the agent uses them.
Templates: `security-audit`, `feature`, `bugfix`, `review`, `edge-cases`, `refactor`, `ui`. Add one: a Markdown file in [`templates/prompts/`](templates/prompts).
`bairness remove-skill <name>` (or no name, for a menu) uninstalls it from every agent and moves the folder to `~/.bairness/backups/`.

## Status line

```
Opus 5.5 · high │ main │ ctx 66% left │ 5h 42% (2h10) │ 7j 18% (3j4h)
```

Model and effort, git branch, context left, and every usage limit with the time left before it resets.
Colors: green below 50%, yellow below 80%, red above.

- **Claude Code, Antigravity CLI**: `~/.bairness/statusline.mjs` (Node builtins only, about 75 ms).
- **Codex**: it has no custom-command status line, so bairness sets its built-in items in `config.toml`.

`bairness statusline --capture` also saves the raw JSON each agent sends to `~/.bairness/capture-<agent>.json`.

## No AI attribution

`bairness install` keeps AI attribution out of commits and PRs/MRs (`--no-attribution` to skip):

- **Claude Code**: `attribution.commit` and `attribution.pr` set to `""` in settings.json.
- **Codex**: a rule in `~/.codex/AGENTS.md` (inside a bairness block). Codex has no setting for its `Co-authored-by: Codex` trailer.
- **Antigravity CLI**: a rule in `~/.gemini/config/rules/`.
- **git**: a global `commit-msg` hook (`core.hooksPath` = `~/.bairness/git-hooks`) strips AI `Co-authored-by` and "Generated with" lines, whatever wrote them. Repository hooks still run. Repos that set their own `core.hooksPath` (husky) are not covered, and PR/MR descriptions rely on the rules above.

`bairness uninstall` restores the previous settings and git config.

## Reset

`bairness reset` removes local skills, plugins, user MCP servers and status lines.
It keeps plugins and connectors synced from claude.ai, built-in plugins, Codex default plugins, auth and history.
Skill folders are moved to `~/.bairness/backups/`, not deleted. Every config file is backed up there before it changes.

## Layout

```
src/
  agents/        one adapter per agent (plugins, MCP, status line, reset)
  installers/    one installer per item type
  services/      status line setup, reset, item loop
  core/          catalog, state, paths, command runner, JSON/TOML editing
  cli/           commands and prompts
  statusline/    the status line script (bundled separately)
```

Adding an agent means writing one adapter in `src/agents/` and registering it in `src/agents/index.ts`.

## Development

```bash
npm install && npm link   # run your clone as `bairness`
npm run bundle     # dist/cli.js + dist/statusline.mjs
npm test           # unit tests (TOML editing, status line, catalog)
npm run typecheck
```

## Publishing

Bump `version` in `package.json`, then `npm publish` (it type-checks, tests and bundles first), and `git tag v0.2.0 && git push --tags`.

## License

MIT
