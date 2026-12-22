# Dev Deck for Claude Code

![Dev Deck for Claude Code on a Stream Deck MK.2](Publication/13-desk-name-front.png)

![The Dev Deck Outlined profile, with each product's keys in its own outlined section](Publication/14-live-status-outlined.png)

*The **Dev Deck Outlined** profile. Each product's keys share one outline: Antigravity in its logo colours, the Next.js dev servers in green and Claude Code in coral. Claude Code session 1 (`shop-api`) is working, session 2 (`web-app`) is waiting for you to approve a Bash command, the dev server on :3000 has been up for 12 minutes, and 72% of the 5-hour plan limit is used.*

![An amber key shows the moment an agent needs you](Publication/2-needs-you.png)

![When a session is done: lines changed, session cost and plan limits](Publication/3-session-wrap-up.png)

![Quick guide 1 of 2: the Dev Deck profile, key by key](Publication/4-guide-every-key.png)

![Quick guide 2 of 2: what each key can show](Publication/5-guide-key-states.png)

A free, open source (MIT) Elgato Stream Deck plugin for developers who use Antigravity, Claude Code and Next.js. It is a status deck: see at a glance which agent is working, which Claude Code session is waiting for you, how full each context window is, how much of your plan you have used, and whether your dev servers are up.

*Dev Deck for Claude Code is an independent project. It is not made, endorsed or supported by Anthropic or Elgato. Claude and Claude Code are trademarks of Anthropic.*

## Install

1. Build the plugin with `npm install && npm run pack`, or download `claude-dev-deck.streamDeckPlugin` from a release.
2. Double-click the file. Stream Deck asks to install the plugin, then offers the **Dev Deck** profile (see [Profile](#profile)).
3. For live status, press a Claude Code or Antigravity key while it shows **Setup** (or run `npm run hooks:install` from this repo). This installs the hooks; each installer merges into your settings and keeps a backup. Details in the two hook sections below.

To remove it, uninstall the plugin under Stream Deck's Preferences, Plugins, and remove the hooks with `npm run hooks:uninstall` from this repo.

**Updating from 0.1.0:** uninstall the old plugin and delete the four old Dev Deck profiles (Overview, Antigravity, Claude Code, Next.js) in the Stream Deck app before installing. Their keystroke and command keys no longer exist and would show as broken.

## Look

Every key is black inside a frosted glass bezel with a neon ring (the "B1 glass bezel" theme in SPEC.md). The families are easy to tell apart by colour:

- **Antigravity keys:** logo blue, with a light blue glass edge.
- **Claude Code keys:** coral.
- **Dev keys** (Next.js server, Back): a cool neutral accent.
- **Needs you:** amber on every key, whichever family.

Status keys show a spinner while an agent works, **!** when it needs you, and a check when it is done. Gauges are green under 70%, yellow to 89% and red from 90%. The art is drawn with gradients rather than SVG filters, so it looks the same on the device. `npm run images` regenerates the PNG artwork in `imgs/` from the same renderer the live keys use.

## Profile

Two profiles for the 15-key Stream Deck, with the same keys: **Dev Deck**, and **Dev Deck Outlined**, which puts each product's keys inside one shared outline (Claude Code in coral, Antigravity in its logo colours, Next.js in green):

| | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Row 1 | Back | Antigravity Status | Antigravity Need you | Next.js server :3000 | Port :3001 |
| Row 2 | Claude Status 1 | Context 1 | Claude Status 2 | Context 2 | 5-hour limit |
| Row 3 | Tokens 1 | Need you 1 | Tokens 2 | Need you 2 | Weekly limit |

You can rearrange the keys like any profile. Each key draws its own piece of the outline, set by **Section outline** in its settings (a corner, an edge, the end of a row, or a single key), so set it again if you move a key. The profile file is generated from `src/lib/profiles.ts` with `npm run profiles` (also run by `npm run pack`).

### Two Claude Code sessions side by side

Every Claude key has a **Session** setting: Auto, or 1 to 4. Numbered keys count your running Claude Code sessions from the oldest one, so with sessions in two folders, the "1" keys always show the first and the "2" keys the second, whatever state they are in. When a session ends, the later ones move up a number. Give a Status, Context, Tokens and Need you key the same number to follow one session across them.

**Need you 1 / 2** shows a green **OK** while that session is fine, and an amber **!** with the folder and what it is asking for (for example `Approve Bash`) when it needs you. On Auto, Need you counts every session that needs you instead.

## Actions

| Action | On the key | On press |
| --- | --- | --- |
| **Claude Code Status** | Working, needs you, done or error, the folder, and what it is doing now (e.g. `2m · cart.ts`, `Approve Bash`). A numbered key shows its number in a badge | Numbered: refresh. Auto: next session |
| **Claude Code Usage** | One of: **Context** gauge, **Tokens**, **Lines changed** (green +added over red −removed), **Mode** (asks first, plan, accept edits, auto, or **Bypass** in red), **Tool calls**, **Session time**, **Session cost** (at API prices), or a **5-hour / weekly plan limit** gauge | Tokens keys move to the next one (Tokens, Lines changed, Mode, Tool calls, Session time, Session cost). Context and plan limit keys always stay gauges; a press refreshes them |
| **Claude Code Need You** | Auto: how many sessions need you. Numbered: OK or ! for that session | Refresh |
| **Antigravity Status** / **Need You** | Working, needs you, done or error with what the agent is doing; the number of conversations that need you | Next conversation / refresh |
| **Next.js Server** | On with how long it has been up, or off, for a port (3000 by default) and a label | Opens the site in your browser when it is up |
| **Back** | Back arrow | Returns to the profile you were on before |

Every Claude key also has an optional **Project filter** (part of the folder path).

## How live Claude Code status works

Claude Code [hooks](https://code.claude.com/docs/en/hooks) run a tiny script (`hooks/claude-hook.mjs`, no dependencies) on session events: prompt submitted, tool started, permission requested, notification, stop, compaction, session end. The script writes one small JSON file per session to `~/.claude/streamdeck/sessions/`, and the plugin watches that folder. Token and context numbers are read from the session transcript that Claude Code already writes.

The hook never prints anything and always exits 0, so it cannot block or change Claude Code.

### Install the hooks

Either:

- Press any Claude key while it shows **Setup**, or use **Install / repair hooks** in the key's settings, or
- From this repo: `npm run hooks:install` (and `npm run hooks:uninstall` to remove). This installs both the Claude Code and the Antigravity hooks; `node hooks/install.mjs --antigravity` does only Antigravity.

This copies the hook script to `~/.claude/streamdeck/claude-hook.mjs` and adds one entry per event to `~/.claude/settings.json`. Your existing settings and hooks are kept, and a backup is saved as `settings.json.devdeck-backup`. Restart any open Claude Code sessions afterwards.

### Plan limits, lines changed and cost: the status line

Some numbers Claude Code only gives to its status line: the plan limits (Pro and Max), each session's exact context use and window size, lines added and removed, and cost. So installing the hooks also sets Claude Code's status line to a small Dev Deck script (`~/.claude/streamdeck/claude-statusline.mjs`) that saves them, and shows model, folder, context and 5-hour use under the prompt.

- The numbers update after each Claude reply. Until then the keys show **no data yet**.
- With the status line, the **Context** gauge is exact for 200k and 1M models alike. Without it, the gauge reads the transcript and switches to a 1M window once a session holds more than 200k tokens.
- **Session cost** is what the session would cost at API prices. On a Pro or Max plan it is a measure of how heavy a session is, not money you pay.
- If you already have a status line, it is never replaced, and the plan keys show **see README**. To have both, make your script also pipe its input to `node ~/.claude/streamdeck/claude-statusline.mjs` and ignore that output.
- With an API key there are no plan limits, so those keys show **not on plan**.

## How live Antigravity status works

Antigravity [hooks](https://antigravity.google/docs/hooks/) run `hooks/antigravity-hook.mjs` (no dependencies) on agent events: session start, invocation start and end, tool started and finished, and stop. It writes one small JSON file per conversation to `~/.gemini/streamdeck/sessions/`, which the plugin watches. The Antigravity desktop app, the IDE and the `agy` CLI all read the same hooks file.

The hook only watches. For tool calls it always answers `allow`, which Antigravity defines as handing over to the next hook or the default policy, so your own approval settings still apply. It answers every event within 2 seconds and always exits 0, even on bad input.

**"Needs you" is a guess.** Antigravity has no hook event for "waiting for your approval". The keys show **needs you** when a tool call has started and not finished after 3 seconds. A long-running command (a test run, a build) looks the same, so it can show "needs you" while the agent is just busy.

Some Antigravity versions skip the stop or tool-finished events (reported for IDE 1.107 on Windows). So a conversation with no events for 5 minutes goes back to idle, and "needs you" clears after 15 minutes, instead of staying stuck.

### Install the Antigravity hooks

Press the Antigravity Status or Need You key while it shows **Setup**, or use **Install / repair hooks** in its settings. This copies the hook script to `~/.gemini/streamdeck/antigravity-hook.mjs` and adds one group named `claude-dev-deck` to `~/.gemini/config/hooks.json`. Your other hook groups are kept, and a backup is saved as `hooks.json.devdeck-backup`. Start a new Antigravity conversation afterwards.

The installer needs Node.js. It looks up `node` (on macOS, the absolute path from your login shell, because apps started from the Dock get a minimal PATH), runs the hook once with it, and changes nothing if that fails. If you later move or remove that Node.js (for example by switching versions with nvm), press **Install / repair hooks** again.

## Requirements

- Stream Deck 7.1 or later, macOS 12+ or Windows 10+
- Node.js 24 for development (Stream Deck ships its own Node runtime for the plugin)
- Node.js installed for the hooks: `node` on your PATH for the Claude Code hook (Claude Code users already have it), and found by the installer for the Antigravity hook

## Develop

```bash
npm install
npm install -g @elgato/cli   # the `streamdeck` command
streamdeck link io.github.bilalfawadkhan.claude-dev-deck.sdPlugin
npm run watch                # rebuilds and restarts the plugin on save
```

Other scripts:

- `npm test`: unit tests (hook state machines, settings installers, renderer, session slots, profile)
- `npm run build && npm run test:e2e`: runs the built plugin against a fake Stream Deck app (no hardware needed) and saves every key image to `test/out/`
- `npm run pack`: validates and builds `dist/claude-dev-deck.streamDeckPlugin`, the file you double-click to install

Images of removed keys and old designs are kept for reference in `archive/`.

## Notes and known limits

- "Waiting" comes from Claude Code's `PermissionRequest` hook (immediate) and its `permission_prompt` / `elicitation_*` notifications. "Idle" after a turn comes from the `Stop` hook.
- Session numbers count from the oldest running session, so an old idle session keeps slot 1. Close it, or set the keys to Auto, to bring a busier one forward.
- The Next.js keys only check that something answers on the port: any server on port 3000 shows as `next dev`.
- Sessions with no hook activity for 6 hours are dropped from the keys.

## License

MIT. Free to use, fork and share.
