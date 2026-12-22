# Plugin Requirements

The requirements for Dev Deck for Claude Code, taken from `SPEC.md`, with where each one stands, followed by every function built so far. Open problems are tracked in [Open Issues](Open%20Issues.md).

Last updated 2026-12-22, README images from `Publication/`.

> **Status-keys-only rework (2026-12-20).** The deck now only shows status. Every key that sent keystrokes or ran commands is removed: Git, Package Script, Run Command, Antigravity Shortcut, Antigravity Quota, Claude Code Key and Show More. The Next.js key is now a server status key (port up or down, uptime; a press opens the site). The four profiles are replaced by one, **Dev Deck**. Rows below about removed keys are marked **`[REMOVED]`**. Old images are in `archive/`. Plan: step 1 removal (done), step 2 Back to the previous profile (done early, in step 1), step 3 per-session Claude keys (done), step 4 single profile (done early, in step 1), step 5 docs (done), then version 0.1.1 (done).

**Tags**

- **`[NOT YET]`**: not achieved yet.
- **`[NEEDS CHECK]`**: built, but relies on a guess or hasn't been confirmed on real hardware or in the real app.
- No tag: done and tested (typecheck, unit tests and the e2e run against a fake Stream Deck).

---

## 1. Goal

| Requirement | Status |
| --- | --- |
| Free, open source (MIT) Stream Deck plugin | Done |
| Live status for Antigravity and Claude Code: working, needs you, done, usage | Done |
| Status keys only: no key sends keystrokes or runs commands (changed 2026-12-20) | Done |
| Two Claude Code sessions side by side (Session 1 / 2), each with its own Need you | Done (step 3). **`[NEEDS CHECK]`** on the device |
| Next.js server status (port up or down, uptime) | Done |
| ~~Common Antigravity and Claude Code shortcuts on keys~~ | **`[REMOVED]`** 2026-12-20 |
| ~~Next.js commands on keys~~ | **`[REMOVED]`** 2026-12-20 |

## 2. Platform

| Requirement | Status |
| --- | --- |
| `@elgato/streamdeck` 3.0.7, SDKVersion 3, Stream Deck 7.1+ | Done |
| Node 24, ESM, TypeScript, rollup, `@elgato/cli` | Done |
| Plugin UUID `io.github.bilalfawadkhan.claude-dev-deck` | Done |
| Windows 10+ | Done. Installed and partly tested on a real Stream Deck |
| macOS 12+ | **`[NEEDS CHECK]`** Code is written but has never run on a Mac |
| Target device: 15-key Stream Deck (5x3) | Done. Confirmed: the device is a Stream Deck MK.2 (model `20GAA9902`) |

## 3. Visual theme: "B1 glass bezel"

| Requirement | Status |
| --- | --- |
| Black key in a frosted glass bezel with a neon ring | Done |
| SVG drawn at runtime, 144x144, gradients only, no SVG filters | Done |
| Unique gradient ids per SVG | Done |
| Colours: Claude coral `#e8875f`, Antigravity blue `#3186FF` with light blue edge, Needs-you amber `#f5b041`, Dev keys neutral/cool | Done |
| `npm run images` builds the static PNGs from the same renderer | Done |
| README opens with a cover image and five gallery images from `Publication/` (2026-12-22) | Done |
| Section outlines: each product's keys share one rounded outline (Claude coral, Antigravity a smooth sweep through its four logo colours, Next.js green `#22c55e` with a green switch; Back none). Each key draws its piece from its `section` setting. Approved 2026-12-21 | Done: `section` in `render.ts` (`SECTIONS`, `SECTION_COLORS`), passed by `live-action.ts`, Section outline setting on every settings page. **`[NEEDS CHECK]`** on the device |
| Marketplace gallery images (3 profile variations, 2 labelled key guides, a Stream Deck MK.2 product-photo mockup and 2 lamp-lit desk scenes, one with a monitor showing Claude Code in Antigravity's terminal and one with the plugin name, plus the same two with the device standing on the desk, and 3 more (hero and both desk scenes) from a straight-on 2000x2000 MK.2 photo, plus image 1 again in the Dev Deck Outlined profile with each section labelled, 1920x960) in `Publication/`, drawn with the same renderer | Done (2026-12-21; MK.2 mockup and desk scenes added 2026-12-21; outlined image 14 added 2026-12-22) |
| Key types: live status, toggle, gauge, counter, back, glyph (shortcut and folder removed 2026-12-20) | Done |
| Lines changed key: "split halves" design, green top half (+added), red bottom half (−removed), folder name in a coral pill. Approved 2026-12-20; design files in `docs/design/lines-changed/` | Done (step 3): `kind: "lines"` in `render.ts` |
| Gauge fills the key; name, percentage and reset time or amount inside the ring | Done. Percentage made smaller and the detail line larger on request (2026-12-08) |
| Gauge colours: green under 70%, yellow 70 to 89%, red 90%+, faint three-zone track | Done |

## 4. Profile and layout

Two profiles with the same keys, 3 rows of 5 (`src/lib/profiles.ts`): **Dev Deck** (no outlines; replaced the four profiles Overview, Antigravity, Claude Code, Next.js on 2026-12-20) and **Dev Deck Outlined** (2026-12-21, section outlines; `DontAutoSwitchWhenInstalled`, so installing still opens Dev Deck).

| | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Row 1 | Back | Antigravity Status | Antigravity Need you | Next.js server :3000 | Port :3001 |
| Row 2 | Claude Status 1 | Context 1 | Claude Status 2 | Context 2 | 5-hour limit |
| Row 3 | Tokens 1 | Need you 1 | Tokens 2 | Need you 2 | Weekly limit |

| Requirement | Status |
| --- | --- |
| One profile shipped in the manifest | Done |
| Back returns to the previous profile (`switchToProfile` with no name) | Done **`[NEEDS CHECK]`** on the device |
| Next.js server and Port keys: one action, port and label settings; press opens the site | Done |
| 5-hour and weekly limit as two fixed keys (`planWindow` setting) | Done. A press re-reads the files (or sets up the status line); it no longer switches the window |
| Keys numbered 1 and 2 follow sessions 1 and 2 (`session` setting: Auto or 1 to 4, counted from the oldest running session; when one ends the later ones move up) | Done (step 3). Settings pages have a Session picker |
| Need you 1 / 2: per-session flag, green "OK" or amber "!" with the folder and what it is asking for | Done (step 3) |
| Tokens keys switch between Tokens, Lines changed, Mode, Tool calls, Session time, Session cost | Done (step 3). A press moves a Tokens key through these six. Changed 2026-12-20: Context keys no longer switch on press, and Context is not in the Tokens cycle. Lines and Cost come from the status line: **`[NEEDS CHECK]`** with real Claude Code data |
| ~~Antigravity, Claude Code and Next.js pages, Show more, all shortcut and command keys~~ | **`[REMOVED]`** 2026-12-20, images in `archive/` |
| ~~Where commands run ("Mix"), project folder detection, command logs~~ | **`[REMOVED]`** 2026-12-20 |

## 6. Live status sources

### Claude Code

| Requirement | Status |
| --- | --- |
| `hooks/claude-hook.mjs` installed into `~/.claude/settings.json`, merged, with a backup | Done. Installed on the real machine |
| Writes `~/.claude/streamdeck/sessions/<id>.json`, watched by `claude-monitor.ts` | Done |
| Token and context numbers from the transcript JSONL | Done |
| Status line saves per session: exact context use, lines added and removed, cost (`~/.claude/streamdeck/context/<session_id>.json`) | Done (lines and cost added in step 3). Confirmed on the device (2026-12-21) |
| Permission mode from the hook (`permission_mode`) for the Mode key; Bypass shows red | Done |
| Hook is silent and always exits 0 | Done |
| Plugin updates reach the installed hook copies: at load, copies in `~/.claude/streamdeck/` and `~/.gemini/streamdeck/` that differ from the plugin's own are replaced; config files are not touched | Done (2026-12-21) |

### Antigravity

| Requirement | Status |
| --- | --- |
| `hooks/antigravity-hook.mjs` on the Claude hook pattern, writing `~/.gemini/streamdeck/sessions/<conversationId>.json` | Done |
| Installer merges into `~/.gemini/config/hooks.json` and keeps a backup | Done |
| Events: SessionStart, PreToolUse, PostToolUse, PreInvocation, PostInvocation, Stop | Done |
| "Needs you" inferred when PreToolUse has no PostToolUse after ~3 s (tunable), called out in README as a heuristic | Done |
| Staleness timeout so keys don't stick on WORK (Stop/PostToolUse may not fire in IDE 1.107 on Windows) | Done |
| Hooks firing in the real Antigravity app | **`[NEEDS CHECK]`** Not yet confirmed on the device |

### Gauges

| Requirement | Status |
| --- | --- |
| Claude context %: 200k window by default, 1M as an option | Done |
| Claude plan limit from a reliable source, else "?" | Done via the Claude Code status line `rate_limits` (5-hour and weekly) **`[NEEDS CHECK]`** (not yet seen with real data) |
| ~~Antigravity quota~~ | **`[REMOVED]`** 2026-12-20: no source, the key only ever showed "?" |

## 7. Build order

| Step | Status |
| --- | --- |
| 1. B1 renderer | Done (`c6260e2` and earlier) |
| 2. Restyle existing actions | Done (`c6260e2`) |
| 3. Next.js page and Mix routing | Done (`3936c91`) |
| 4. Antigravity hook, installer, monitor, Status and Need you keys | Done (`cbad835`) |
| 5. Bring-to-front and shortcut sending, Antigravity and Claude page keys | Done (`b3a7c07`) |
| 6. Profiles, Show more and Back keys, manifest entries | Done (`894dbf2`) |
| 7. `npm run pack`, README, test on real hardware | Packaging and README done (`8f14463`). **`[NOT YET]`** Hardware test not finished (see Open Issues) |

### Status-keys-only rework (2026-12-20)

| Step | Status |
| --- | --- |
| 1. Remove keystroke and command keys, Next.js server status, archive old images (Back and the single profile came forward into this step) | Done |
| 2. Back to the previous profile | Done in step 1 |
| 3. Per-session Claude keys, Need you per session, Lines changed, Mode, Session cost | Done |
| 4. Single profile | Done in step 1 |
| 5. SPEC.md and README | Done: SPEC.md rewritten for the one profile, README rewritten, new `docs/profile-preview.png`, CLAUDE.md and manifest tooltips updated |
| Version 0.1.1 after all five steps | Done (manifest 0.1.1.0, package.json 0.1.1). Holds here until the open bugs are fixed |

## 8. Open questions from the spec

| Question | Answer |
| --- | --- |
| Is the device a 15-key Stream Deck? | Yes: Stream Deck MK.2, found in the installed Stream Deck profiles |
| ~~Which icon should Bring to front use?~~ | **`[REMOVED]`** with the key |
| Check each guess (terminal shortcut, Quota, Editor/Manager, Review artifacts, Model) in the app | **`[REMOVED]`** 2026-12-20: only the removed keys used them |

---

## Functions implemented so far

### Stream Deck actions (keys)

| Action (UUID `io.github.bilalfawadkhan.claude-dev-deck.*`) | Class | What it does |
| --- | --- | --- |
| `agy-status` | `AntigravityStatusAction` | Live Antigravity status (working, needs you, done) per conversation; press goes to the next one |
| `agy-needyou` | `AntigravityNeedYouAction` | Count of Antigravity conversations that need you |
| `claude-status` | `ClaudeStatusAction` | Live Claude Code session status. A numbered key stays on its session; an Auto key follows the one that needs you most, and a press cycles sessions |
| `claude-usage` | `ClaudeUsageAction` | Context gauge, tokens, lines changed, permission mode, tool calls, session time, session cost, or a fixed plan limit (`planWindow` 5h / 7d) |
| `claude-overview` | `ClaudeOverviewAction` | Auto: count of Claude Code sessions that need you. Numbered: a flag for that one session |
| `next` | `NextAction` | Next.js server status: is something answering on the port, for how long; press opens `localhost:<port>` |
| `back` | `BackAction` | Back to the previous profile |

Removed 2026-12-20: `git`, `script`, `run`, `agy-shortcut`, `agy-quota`, `claude-key`, `page`.

Shared base: `LiveAction` (redraws only when the image changes). `CommandKey` and `ShortcutKey` were removed with their keys.

### Hooks and installers (`hooks/`)

| File | Functions |
| --- | --- |
| `claude-hook.mjs` | `reduce` (session state machine), `describeTool` (short text for a tool call) |
| `claude-statusline.mjs` | `planFrom` (5-hour and weekly limits from the status line JSON), `contextFrom` (per-session context use, lines changed and cost), `statusText` (the line shown under the prompt); saves `~/.claude/streamdeck/plan.json` and `context/<session_id>.json` |
| `install-hooks.mjs` | `apply`, `refresh`, `withOurHooks`, `withoutOurHooks`, `isInstalled`, `statusLineState`: merges the hooks and status line into `~/.claude/settings.json`, keeps a backup, never replaces someone else's status line |
| `antigravity-hook.mjs` | `reduce`, `describeTool`, `responseFor` (the reply Antigravity expects) |
| `install-antigravity-hooks.mjs` | `apply`, `refresh`, `withOurHooks`, `withoutOurHooks`, `isInstalled`, `ourGroup`, `hookCommand`, `findNode`: merges into `~/.gemini/config/hooks.json` with a backup |
| `install.mjs` | Command line: `npm run hooks:install` / `hooks:uninstall` |

### Libraries (`src/lib/`)

| Module | Functions |
| --- | --- |
| `render.ts` | `renderKey`, `renderKeySvg`, `bezel`, `gaugeColor`, `statusColor`, `shortCount`, the `lines` key kind, section outlines (`SECTIONS`, `SECTION_COLORS`, `sectionOutline`, the `nextjs` family), plus the colour tables (`ICONS` removed with the shortcut keys) |
| `claude-monitor.ts` | `ClaudeMonitor` (watches session files and `plan.json`), `applyTranscriptLines` (token and context counts), `rankSessions`, `slotOrder` (sessions oldest first, for numbered keys), `currentWindow` (treats a passed reset as 0%), `untilReset` |
| `antigravity-monitor.ts` | `AntigravityMonitor` (watches Antigravity session files) |
| `antigravity-state.ts` | `effective` (needs-you and staleness rules), `rank`, `folderOf`, timing constants |
| `port.ts` | `isListening` |
| `project.ts` | `antigravityStateDir`, `claudeStateDir` |
| `profiles.ts` | `LAYOUTS`, `PROFILE_NAMES`, `PAGE_IDS` (`deck`, `outlined`) |
| `shell.ts` | `formatDuration`, `formatElapsed`, `formatCount`, `formatCost` |

Removed 2026-12-20: `antigravity-shortcuts.ts`, `claude-keys.ts`, `keystrokes.ts`, `next-commands.ts`, and the command and port-freeing helpers in `shell.ts`, `port.ts` and `project.ts`.

### Scripts and commands

| Command | What it does |
| --- | --- |
| `npm run build` | Bundles the plugin into `io.github.bilalfawadkhan.claude-dev-deck.sdPlugin/bin` |
| `npm run pack` | Build, regenerate profiles, validate, and write `dist/claude-dev-deck.streamDeckPlugin` |
| `npm run profiles` | Writes `Dev Deck.streamDeckProfile` and `Dev Deck Outlined.streamDeckProfile` (`scripts/make-profiles.mjs`: `profileEntries`, `zip`) |
| `npm run images` | Regenerates the action and key PNGs from the renderer |
| `node scripts/make-mk2-cutout.mjs [photo] [out-stem]` | Cuts the white background out of an MK.2 photo and fits the key grid, writing `<out-stem>-cutout.png` and `<out-stem>-keys.json`. Defaults to `docs/design/mk2.webp` (3/4 view); also run with `docs/design/mk2-straight.png docs/design/mk2-straight` (straight-on) (key grid fit and the device's ground contour, used for desk shadows) for `npm run marketing`. Run again only if the photo changes |
| `npm run marketing` | Rebuilds the fourteen gallery images in `Publication/` (`scripts/make-marketing.mjs`) |
| `npm test` | Unit tests (49) |
| `npm run test:e2e` | Runs the built plugin against a fake Stream Deck and saves every key image to `test/out/` |
| `npm run hooks:install` / `hooks:uninstall` | Installs or removes the Claude Code and Antigravity hooks |
