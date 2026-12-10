# Antigravity Dev Deck

A free, open source (MIT) Elgato Stream Deck plugin for developers. Put your everyday commands on keys, drive Antigravity and Claude Code from the deck, and see at a glance which agent is working, which one is waiting for you to approve something, and how full its context window is.

![Key previews](docs/key-preview.png)

## Install

1. Build the plugin with `npm install && npm run pack`, or download `dev.antigravity.devdeck.streamDeckPlugin` from a release.
2. Double-click the file. Stream Deck asks to install the plugin, then offers the four **Dev Deck** profiles (see [Profiles](#profiles)).
3. For live status, press a Claude Code or Antigravity status key while it shows **Setup** (or run `npm run hooks:install` from this repo). This installs the hooks; each installer merges into your settings and keeps a backup. Details in the two hook sections below.
4. macOS only: when a key first presses keys in another app, allow **Elgato Stream Deck** under Privacy & Security, Accessibility.

To remove it, uninstall the plugin under Stream Deck's Preferences, Plugins, and remove the hooks with `npm run hooks:uninstall` from this repo.

## Look

Every key is black inside a frosted glass bezel with a neon ring (the "B1 glass bezel" theme in SPEC.md). The families are easy to tell apart by colour:

- **Antigravity keys:** logo blue, with a light blue glass edge.
- **Claude Code keys:** coral.
- **Dev keys** (Git, Next.js, Package Script, Run Command): a cool neutral accent.
- **Needs you:** amber on every key, whichever family.

Status keys show a spinner while an agent works, **!** when it needs you, and a check when it is done. Gauges are green under 70%, yellow to 89% and red from 90%. The art is drawn with gradients rather than SVG filters, so it looks the same on the device. `npm run images` regenerates the PNG artwork in `imgs/` from the same renderer the live keys use.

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
| **Next.js** | Command, port or project, live timer, result. `next dev` / `next start` show on while the port answers | `next dev` and `next start` open a new terminal in Antigravity and type the command (press again to stop the server). Build, typecheck, lint, test, install, clean `.next`, open the site, free the port and bundle analysis run in the background in the active project |
| **Antigravity Status** / **Need You** | Working, needs you, done or error with what the agent is doing; the number of conversations that need you | Cycles conversations / refresh |
| **Antigravity Shortcut** | The shortcut's icon and the keys it presses | Brings Antigravity to the front (starting it if needed), then presses: new chat, agent panel, chats, previous / next chat, review artifacts, approve all, interrupt, model, Editor / Agent Manager or new terminal |
| **Show More** / **Back** | Folder or back arrow in the page's colours | Opens the Antigravity, Claude Code or Next.js page, or returns to the Overview |
| **Claude Code Key** | The key's icon and what it sends | In the terminal running Claude Code (Antigravity, Terminal, iTerm, VS Code or any app): approve (Enter), interrupt (Esc), mode (Shift+Tab), or types `/compact`, `/clear`, `/model`, `/usage` or a saved prompt and presses Enter. Start Claude and Resume type `cd` to the active project and `claude` / `claude --resume`, then Enter. Everything goes to the terminal that has focus in the app, so click into it once |

Every Claude key has an optional **Project filter** (part of the folder path), so you can give each repo its own key.

The output of each command key is written to `<temp dir>/antigravity-dev-deck/<key id>.log`, so you can see why something failed.

## How live Claude Code status works

Claude Code [hooks](https://code.claude.com/docs/en/hooks) run a tiny script (`hooks/claude-hook.mjs`, no dependencies) on session events: prompt submitted, tool started, permission requested, notification, stop, compaction, session end. The script writes one small JSON file per session to `~/.claude/streamdeck/sessions/`, and the plugin watches that folder. Token and context numbers are read from the session transcript that Claude Code already writes.

The hook never prints anything and always exits 0, so it cannot block or change Claude Code.

### Install the hooks

Either:

- Press any Claude key while it shows **Setup**, or use **Install / repair hooks** in the key's settings, or
- From this repo: `npm run hooks:install` (and `npm run hooks:uninstall` to remove). This installs both the Claude Code and the Antigravity hooks; `node hooks/install.mjs --antigravity` does only Antigravity.

This copies the hook script to `~/.claude/streamdeck/claude-hook.mjs` and adds one entry per event to `~/.claude/settings.json`. Your existing settings and hooks are kept, and a backup is saved as `settings.json.devdeck-backup`. Restart any open Claude Code sessions afterwards.

## How live Antigravity status works

Antigravity [hooks](https://antigravity.google/docs/hooks/) run `hooks/antigravity-hook.mjs` (no dependencies) on agent events: session start, invocation start and end, tool started and finished, and stop. It writes one small JSON file per conversation to `~/.gemini/streamdeck/sessions/`, which the plugin watches. The Antigravity desktop app, the IDE and the `agy` CLI all read the same hooks file.

The hook only watches. For tool calls it always answers `allow`, which Antigravity defines as handing over to the next hook or the default policy, so your own approval settings still apply. It answers every event within 2 seconds and always exits 0, even on bad input.

**"Needs you" is a guess.** Antigravity has no hook event for "waiting for your approval". The keys show **needs you** when a tool call has started and not finished after 3 seconds. A long-running command (a test run, a build) looks the same, so it can show "needs you" while the agent is just busy.

Some Antigravity versions skip the stop or tool-finished events (reported for IDE 1.107 on Windows). So a conversation with no events for 5 minutes goes back to idle, and "needs you" clears after 15 minutes, instead of staying stuck.

### Install the Antigravity hooks

Press the Antigravity Status or Need You key while it shows **Setup**, or use **Install / repair hooks** in its settings. This copies the hook script to `~/.gemini/streamdeck/antigravity-hook.mjs` and adds one group named `antigravity-dev-deck` to `~/.gemini/config/hooks.json`. Your other hook groups are kept, and a backup is saved as `hooks.json.devdeck-backup`. Start a new Antigravity conversation afterwards.

The installer needs Node.js. It looks up `node` (on macOS, the absolute path from your login shell, because apps started from the Dock get a minimal PATH), runs the hook once with it, and changes nothing if that fails. If you later move or remove that Node.js (for example by switching versions with nvm), press **Install / repair hooks** again.

## Profiles

The plugin comes with four ready-made profiles for the 15-key Stream Deck: **Dev Deck Overview** (Antigravity, Claude Code and Dev rows) and one page each for **Antigravity**, **Claude Code** and **Next.js**. Stream Deck offers to install them with the plugin. The last key of each Overview row (**Show more**) opens that page, and **Back** on each page returns to the Overview. You can rearrange the keys like any profile.

The profile files are generated from `src/lib/profiles.ts` with `npm run profiles` (also run by `npm run pack`).

The **Plan limit** gauge shows how much of your Claude Pro or Max plan you have used: the 5-hour limit, or the weekly one (press the key to switch, or pick one in its settings), with the time to the next reset. Claude Code only shares this with its status line, so installing the hooks also sets Claude Code's status line to a small Dev Deck script (`~/.claude/streamdeck/claude-statusline.mjs`) that saves the numbers and shows model, folder, context and 5-hour use under the prompt. It also saves each session's exact context use and window size, so the **Context** gauge is right for 200k and 1M models alike (without it, the gauge reads the transcript and switches to a 1M window once a session holds more than 200k tokens). If you already have a status line it is never replaced, and the key shows **see README**: to have both, make your script also pipe its input to `node ~/.claude/streamdeck/claude-statusline.mjs` and ignore that output. The numbers update after each Claude reply; until the first one the key shows **no data yet**. With an API key there are no plan limits, so it stays that way.

The **Antigravity Quota** gauge shows **?** for now: Antigravity gives the plugin no reliable number yet, and the key doesn't guess.

## Keys that press keys in other apps

The Antigravity Shortcut, Claude Code Key and `next dev` / `next start` keys bring an app to the front and press keys in it.

- **macOS:** this needs Accessibility permission for Stream Deck: System Settings, Privacy & Security, Accessibility, turn on **Elgato Stream Deck**. Until then the key shows **Allow access**, and the first time it also opens that page.
- **Windows:** Windows sometimes refuses to let a background app take focus. The key then shows **Click Antigravity**: click the window once and press again.
- A key never fails silently: it shows what to do for 15 seconds, and Stream Deck shows its alert triangle.

All Antigravity shortcuts are in one table, `src/lib/antigravity-shortcuts.ts`, with where each one comes from. New chat (Cmd/Ctrl+N), chats (Cmd/Ctrl+K), previous / next chat (Opt/Alt+↑/↓) and Editor / Agent Manager (Cmd/Ctrl+E) are from Antigravity's docs. Review artifacts, approve all, interrupt, model and new terminal are not documented, so they are guesses. If one does the wrong thing, type the right keys in the key's **Custom keys** setting (for example `Cmd+Shift+L`).

## Requirements

- Stream Deck 7.1 or later, macOS 12+ or Windows 10+
- Node.js 24 for development (Stream Deck ships its own Node runtime for the plugin)
- Node.js installed for the hooks: `node` on your PATH for the Claude Code hook (Claude Code users already have it), and found by the installer for the Antigravity hook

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
