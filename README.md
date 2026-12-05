# bairness

One CLI to set up AI coding agents the same way: **Claude Code**, **Codex** and **Antigravity CLI**.
It installs skills, plugins, MCP servers, tools and a shared status line, and can update, uninstall or reset all of it.
Works on Linux and Windows (Node.js 20+).

```bash
npm install -g --prefix ~/.local --install-links --allow-git=all git+ssh://git@github.com/redyd/bairness.git   # then: bairness <command>
```

No sudo: it goes to `~/.local` (`~/.local/bin` must be on your PATH) and uses your own SSH key. `--install-links` is required: without it npm links to a temporary clone that it then deletes. `--allow-git=all` is required from npm 12, which blocks git installs by default. The built `dist/` is committed, so nothing is built at install time.

### Updating bairness

```bash
bairness self-update                # latest main
bairness self-update --ref v0.2.0   # a tag, branch or commit
bairness --version
```

`self-update` reinstalls from the git repo, into `~/.local` when npm's global folder needs root.

To publish a release: bump `version` in `package.json`, run `npm run bundle` (dist/ is committed), commit, `git tag v0.2.0 && git push --tags`.
`bairness update` updates what bairness installed (skills, plugins, tools), not bairness itself.

Your own skills (`bairness new-skill`) live in the `skills/` folder of the installed package, which a reinstall replaces:
write them in a clone of this repo and push them, or work from a clone (`npm install && npm link`).

## Commands

| Command | What it does |
|---|---|
| `bairness install` | Menu: pick agents and items, then installs them and the status line |
| `bairness install -y` | Same, non-interactive, with the defaults from `catalog.toml` |
| `bairness install --reset` | Wipe the current local setup first, then install |
| `bairness update` | Update everything bairness installed |
| `bairness self-update [--ref v0.2.0]` | Update bairness itself from the git repo |
| `bairness uninstall [--items a,b] [--purge-memory]` | Remove what bairness installed, restore the original status line |
| `bairness reset` | Remove local skills, plugins, MCP servers and status lines (see below) |
| `bairness statusline [--capture] [--remove]` | Install or remove only the status line |
| `bairness status` | What bairness installed, per agent |
| `bairness list` | The catalog |
| `bairness new-skill <name>` | Create `skills/<name>/SKILL.md` from the template |
| `bairness remove-skill [name]` | Uninstall one of your skills and move its folder to `~/.bairness/backups/` |

Common options: `-a claude,codex,antigravity`, `-y`, `--dry-run` (print commands, change nothing), `-v`.

## Catalog

Everything installable lives in [`catalog.toml`](catalog.toml). Four item types:

| Type | Installed with |
|---|---|
| `skill` | `npx skills add <source> -g -a <agents>` (symlinks; copies on Windows when symlinks fail, or with `--copy`) |
| `plugin` | Native plugin commands, for items that ship hooks |
| `mcp` | `claude mcp add -s user`, `codex mcp add`, `agy mcp add` |
| `tool` | `npm install -g` (into `~/.local` when the global folder needs root), a post-install step, then its skill |

Secrets such as `${API_KEY_21ST}` are read from the environment, or asked for; an MCP server whose secret is missing is skipped. Codex reads them from the environment at launch, so they are never written to its config.

## Your own skills

```bash
bairness new-skill clean-architecture   # creates skills/clean-architecture/SKILL.md
bairness install --items my-skills
```

Skills are symlinked, so edits in `skills/` apply right away.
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
npm run bundle     # dist/cli.js + dist/statusline.mjs (not "build": npm would then rebuild on git installs)
npm test           # unit tests (TOML editing, status line, catalog)
npm run typecheck
```
