# Dev Deck for Claude Code: build spec

Decisions agreed with Hunter on 2026-12-04, changed by the status-keys-only rework on 2026-12-20 (every key that pressed keys or ran commands was removed; the old pages are kept for reference in `archive/`). Build exactly this. Anything marked **(guess)** must be checked on a real machine before it is relied on. Reference images are in `docs/design/`.

## 1. Goal

A free, open source (MIT) Elgato Stream Deck plugin for developers who use:

- **Google Antigravity** (the desktop app, plus its `agy` CLI). This is the main editor.
- **Claude Code**, run in a terminal, often two sessions at once in different folders.
- **Next.js** projects.

It only shows status: which agent is working, which session needs you, context and plan limits, what a session has changed, and whether the dev servers are up. No key presses keys in another app or runs a command.

## 2. Platform

- `@elgato/streamdeck` 3.0.7, SDKVersion 3, Stream Deck 7.1+, macOS 12+ and Windows 10+.
- Node 24, ESM, TypeScript, rollup. `@elgato/cli` for `validate`, `pack`, `link` and `restart`.
- Plugin UUID `io.github.bilalfawadkhan.claude-dev-deck`. Keep it.
- Target device: 15-key Stream Deck (5 columns, 3 rows). **(assumed, not confirmed by Hunter)**

## 3. Visual theme: "B1 glass bezel"

See `docs/design/neon-ring-glass-corners.png` and `docs/design/key-types-b1.png`.

- Black key inside a frosted glass frame (bezel) with a neon ring.
- All key art is SVG drawn at runtime (144x144), set with `setImage`. Use gradients only, no SVG filters, so it renders the same on the device.
- Gradient ids must be unique per SVG if several are ever inlined together.
- Colours:
  - **Claude Code keys:** coral `#e8875f`.
  - **Antigravity keys:** logo blue `#3186FF`, glass edge light blue (`#e3ecff` to `#a9c4ff`) so they read as Antigravity at a glance. Not the four logo colours, except in the section outline below.
  - **Needs you:** amber `#f5b041` on every key, both families.
  - **Dev keys** (Next.js server status, Back): keep the neutral or cool accent from the B1 previews.
- **Section outlines** (agreed 2026-12-21, only in the **Dev Deck Outlined** profile): each product's keys share one rounded outline, so the deck splits into sections. Claude Code keys: coral `#e8875f`. Antigravity keys: one smooth sweep through its logo colours (`#3186FF`, `#FC413D`, `#FFCC00`, `#00B95C`); this is the one place the four logo colours are used. Next.js keys: green `#22c55e`, and their switch lights green. Back has no outline.
  - Every key is its own screen, so each key draws its piece of the outline from its **Section outline** setting (`section`: corner, edge, row end, column end, single or inside). The outline follows the product, never the state, and the key's own glass edge turns neutral.
  - A key with no section looks exactly as before.
- Replace `src/lib/render.ts` (the old frosted-panel style) with the B1 renderer. `npm run images` must still produce the static PNGs from the same renderer.

### Key types

| Type | Look | Used for |
| --- | --- | --- |
| Live status | Neon ring with a spinner (working), "!" (needs you, amber) or a check (done). A numbered key shows its slot in a badge | Agent status |
| Toggle | Switch pill, lit when on | Server status (port answers or not) |
| Gauge | See below | Context, 5-hour and weekly plan limits |
| Counter / alert | Big number; turns amber above 0 | Need you (all sessions) |
| Glyph | Big word or number with a label; `solid` for a stronger amber or red glow | Need you flag (OK / !), tokens, mode, tool calls, session time, cost |
| Lines changed | Screen split in two lit halves: green "+added" on top, red "−removed" below, folder in a coral pill on the seam (`docs/design/lines-changed/`, design B) | Lines changed in a session |
| Back | Back arrow in a glass chip | Returns to the previous profile |

### Gauge

See `docs/design/gauge-full-ring.png`.

- The ring fills the whole key. The name, the percentage and the reset time or amount sit inside the ring.
- Colour by usage: **green under 70%, yellow 70 to 89%, red 90% and over.**
- A faint track behind the ring shows the three zones.

## 4. Profile and layout

Two profiles with the same keys, three rows of five, shipped in the manifest (`Profiles`) and generated from `src/lib/profiles.ts` by `npm run profiles`:

- **Dev Deck**: no outlines. The design was approved on 2026-12-20 (`docs/profile-preview.png`). Stream Deck switches to it on install.
- **Dev Deck Outlined** (2026-12-21): the same layout with section outlines (section 3). Antigravity and Next.js are a row of two keys each; the Claude keys are one block of five by two. Installing does not switch to it.

| | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Row 1 | Back | Antigravity Status | Antigravity Need you | Next.js server :3000 | Port :3001 |
| Row 2 | Claude Status 1 | Context 1 | Claude Status 2 | Context 2 | 5-hour limit |
| Row 3 | Tokens 1 | Need you 1 | Tokens 2 | Need you 2 | Weekly limit |

### Sessions 1 and 2

- Every Claude key has a **Session** setting: Auto, or 1 to 4.
- Numbered keys count running Claude Code sessions from the oldest (`slotOrder` in `claude-monitor.ts`). A key stays on its session while that session changes state. When a session ends, the later ones move up a slot. An empty slot shows "No session", dimmed.
- Auto keys follow the session that needs you most (needs you, then working, then most recently active), and a press on the Status key cycles sessions.
- **Need you 1 / 2** is a flag for one session: green "OK" with the folder, or amber "!" with the folder and what it is asking for. Need you on Auto counts all sessions.

### What a press does

| Key | Press |
| --- | --- |
| Back | Returns to the previous profile (`switchToProfile` with no profile name) |
| Antigravity Status / Need you | Next conversation / refresh |
| Next.js server, Port | Opens `http://localhost:<port>` when something answers; an alert when nothing does. Never starts or stops a server |
| Claude Status | Numbered: refresh. Auto: next session |
| Context 1 / 2 | Always the context gauge. A press refreshes it |
| Tokens 1 / 2 | Moves through Tokens, Lines changed, Mode, Tool calls, Session time, Session cost (never Context) |
| 5-hour and weekly limit | Fixed window. Sets up the status line if it is missing, otherwise refreshes |
| Need you | Refresh |

Any key that shows **Setup** installs the hooks when pressed.

## 5. Live status sources

### Claude Code

- `hooks/claude-hook.mjs` is installed into `~/.claude/settings.json`.
- It writes `~/.claude/streamdeck/sessions/<id>.json`, and `src/lib/claude-monitor.ts` watches that folder. It records the state, what the session is doing, the permission mode, tool calls and start time.
- Token and context numbers come from the transcript JSONL.
- The Dev Deck status line (`hooks/claude-statusline.mjs`) saves what Claude Code only gives a status line: the 5-hour and weekly plan limits (`plan.json`), and per session the exact context use and window size, lines added and removed, and the cost at API prices (`context/<session_id>.json`). It never replaces someone else's status line.
- The hook and the status line are silent and always exit 0.

### Antigravity

- Hooks are configured in `~/.gemini/config/hooks.json`, or per workspace in `.agents/hooks.json`.
  - Events: `SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop`.
  - Input is camelCase JSON: `conversationId`, `workspacePaths`, `cwd`, `toolCall`, `hookEventName`, `fullyIdle`.
- Add `hooks/antigravity-hook.mjs` on the same pattern as the Claude hook. It writes `~/.gemini/streamdeck/sessions/<conversationId>.json`, with an installer that merges into the hooks file and keeps a backup.
- There is no event for "waiting for approval." Infer "needs you" when `PreToolUse` fired with no `PostToolUse` after about 3 s (tunable), and call it out in the README as a heuristic.
- A forum post reports that `Stop` and `PostToolUse` don't fire in IDE 1.107 on Windows. Add a staleness timeout so keys don't stick on WORK.
- Verify the exact hook file format against the current Antigravity docs before writing the installer.

### Next.js

- The server keys only check whether something answers on the port (`isListening` in `src/lib/port.ts`) and show how long it has been up. Any server on that port reads as on.

## 6. Build order

The first build (B1 renderer, Antigravity hooks, profiles, packaging) is in git history. The status-keys-only rework:

1. Remove the keystroke and command keys, their code, settings pages and tests. Archive their images.
2. Back returns to the previous profile.
3. Per-session Claude keys: Session setting, Need you flag, Lines changed, Mode, Session cost, fixed plan windows.
4. One Dev Deck profile.
5. SPEC.md, README and Knowledge Base.

Then set the version to 0.1.1 once, and hold it there until the open bugs are fixed.

Finish each step with `npm run typecheck`, `npm test` and `npm run build && npm run test:e2e` passing, then commit.

## 7. Open questions

- Is the device a 15-key Stream Deck?
- Do the Antigravity hooks fire in the real desktop app?
- Lines changed and Session cost: check them with real status line data on the device.
