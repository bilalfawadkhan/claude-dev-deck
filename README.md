# Antigravity Dev Deck

A free, open source (MIT) Elgato Stream Deck plugin for developers. Put your everyday commands on keys, and see what Claude Code is doing at a glance: which session is working, which one is waiting for you to approve something, and how full its context window is.

![Key previews](docs/key-preview.png)

## Look

Every key has a dark background. Its glyph floats above a frosted glass panel on a soft glow, a nod to the anti-gravity name, and the label and live details sit on the glass panel. The two families are easy to tell apart:

- **Dev keys** (Git, Package Script, Run Command) use cool deep-space tones: indigo, violet, cyan and blue.
- **Claude keys** (Status, Usage, Overview) use warm tones: espresso, coral, peach and amber.

When a key needs you, or a server is running, its glass panel fills with the accent colour while the background stays dark. The blur is made with gradients rather than SVG filters, so it looks the same on the device. `npm run images` regenerates the PNG artwork in `imgs/` from the same renderer the live keys use.

![Icons](docs/icons-preview.png)

## Actions

| Action | On the key | On press |
| --- | --- | --- |
| **Git** | Branch, `↑` commits ahead, `↓` behind, `●` changed files (refreshed every 10 s) | Status, pull (ff-only), push, fetch + prune, sync (pull --rebase, push), stash, pop stash, or switch to main |
| **Package Script** | Script name and project, then `OK` / `E<code>` with the run time | Runs `dev`, `build`, `test`, `lint`, `format`, `typecheck`, `install` or any script. npm, pnpm, yarn or bun, detected from the lockfile. `dev`, `start`, `watch` and `serve` are start/stop toggles |
| **Run Command** | Your label and glyph, live timer, result | Any shell command in any folder (docker compose, make, terraform, open the editor...). "Start / stop" mode for servers and watchers. Press again to stop a running command |
| **Claude Code Status** | `WORK` / `WAIT` / `IDLE` / `ERR`, the project, what it is doing now (e.g. `2m cart.ts`, `Approve Bash`) and a badge with the session count. Turns solid amber when Claude needs you | Cycles through sessions |
| **Claude Code Usage** | Context window used (%), total tokens, tool calls or session time | Cycles the metric |
| **Claude Code Overview** | Number of sessions and how many are working. Solid amber with "Need you" when any session waits for approval or input | Refresh |

Every Claude key has an optional **Project filter** (part of the folder path), so you can give each repo its own key.

The output of each command key is written to `<temp dir>/antigravity-dev-deck/<key id>.log`, so you can see why something failed.

## How live Claude Code status works

Claude Code [hooks](https://code.claude.com/docs/en/hooks) run a tiny script (`hooks/claude-hook.mjs`, no dependencies) on session events: prompt submitted, tool started, permission requested, notification, stop, compaction, session end. The script writes one small JSON file per session to `~/.claude/streamdeck/sessions/`, and the plugin watches that folder. Token and context numbers are read from the session transcript that Claude Code already writes.

The hook never prints anything and always exits 0, so it cannot block or change Claude Code.

### Install the hooks

Either:

- Press any Claude key while it shows **Setup**, or use **Install / repair hooks** in the key's settings, or
- From this repo: `npm run hooks:install` (and `npm run hooks:uninstall` to remove).

This copies the hook script to `~/.claude/streamdeck/claude-hook.mjs` and adds one entry per event to `~/.claude/settings.json`. Your existing settings and hooks are kept, and a backup is saved as `settings.json.devdeck-backup`. Restart any open Claude Code sessions afterwards.

## Requirements

- Stream Deck 7.1 or later, macOS 12+ or Windows 10+
- Node.js 24 for development (Stream Deck ships its own Node runtime for the plugin)
- `node` on your PATH for the Claude Code hook (Claude Code users already have it)

## Develop

```bash
npm install
npm install -g @elgato/cli   # the `streamdeck` command
streamdeck link dev.antigravity.devdeck.sdPlugin
npm run watch                # rebuilds and restarts the plugin on save
```

Other scripts:

- `npm test`: unit tests for the hook state machine and the settings installer
- `npm run build && npm run test:e2e`: runs the built plugin against a fake Stream Deck app (no hardware needed) and saves every key image to `test/out/`
- `npm run pack`: validates and builds `dist/dev.antigravity.devdeck.streamDeckPlugin`, the file you double-click to install

## Notes and known limits

- Commands run in your login shell (`$SHELL -l -c`) on macOS so Homebrew, nvm and friends are on the PATH. On Windows they run in `cmd.exe`.
- "Waiting" comes from Claude Code's `PermissionRequest` hook (immediate) and its `permission_prompt` / `elicitation_*` notifications. "Idle" after a turn comes from the `Stop` hook.
- Context % assumes a 200k window unless you pick 1M in the key's settings.
- Sessions with no hook activity for 6 hours are dropped from the keys.

## License

MIT. Free to use, fork and share.
