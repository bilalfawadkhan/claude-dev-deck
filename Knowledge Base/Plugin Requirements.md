# Plugin Requirements

The requirements for Antigravity Dev Deck, taken from `SPEC.md`, with where each one stands, followed by every function built so far. Open problems are tracked in [Open Issues](Open%20Issues.md).

Last updated 2026-12-10, at commit `5d88008` + the Alt-tap fix.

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
| Common Antigravity and Claude Code shortcuts on keys | Done **`[NEEDS CHECK]`** (some shortcuts are guesses, see section 4) |
| Next.js commands on keys | Done |

## 2. Platform

| Requirement | Status |
| --- | --- |
| `@elgato/streamdeck` 3.0.7, SDKVersion 3, Stream Deck 7.1+ | Done |
| Node 24, ESM, TypeScript, rollup, `@elgato/cli` | Done |
| Plugin UUID `dev.antigravity.devdeck` | Done |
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
| Key types: live status, shortcut, toggle, gauge, counter, folder, back | Done |
| Gauge fills the key; name, percentage and reset time or amount inside the ring | Done. Percentage made smaller and the detail line larger on request (2026-12-08) |
| Gauge colours: green under 70%, yellow 70 to 89%, red 90%+, faint three-zone track | Done |

## 4. Profiles and layout

| Requirement | Status |
| --- | --- |
| Four profiles (Overview, Antigravity, Claude Code, Next.js), 3 rows of 5 | Done. Imported into the Stream Deck app on the real machine |
| Profiles shipped in the manifest | Done |
| "Show more" (last key of each Overview row) opens the tool's profile | Done **`[NEEDS CHECK]`** (switch works in e2e; not yet confirmed by pressing on the device) |
| Every sub-page starts with Back, which returns to Overview | Done **`[NEEDS CHECK]`** (same as above) |
| Overview Dev row uses the Next.js keys (git, test, `next dev`, Run command) | Done |
| Bring to front icon | Done with a generic icon **`[NEEDS CHECK]`** (Hunter hasn't confirmed the icon) |

### Antigravity page

| Key | Status |
| --- | --- |
| Back, Status, Need you | Done |
| Quota gauge | **`[NOT YET]`** Shows "?" because Antigravity exposes no quota the plugin can read |
| Editor / Manager (Ctrl/Cmd+E) | Done (from the official docs) **`[NEEDS CHECK]`** |
| New chat (Ctrl/Cmd+N), Agent panel (Ctrl/Cmd+L), Chats (Ctrl/Cmd+K), Prev / Next chat (Alt+Up/Down) | Done (from the official docs) **`[NEEDS CHECK]`** on the device |
| Review artifacts (Ctrl+R) | Done **`[NEEDS CHECK]`** (guess) |
| Approve all (Ctrl/Cmd+Enter) | Done **`[NEEDS CHECK]`** (guess) |
| Interrupt (Esc) | Done **`[NEEDS CHECK]`** (guess) |
| Model (Ctrl/Cmd+Alt+.) | Done **`[NEEDS CHECK]`** (guess) |
| Bring to front | Done |
| Every shortcut key brings Antigravity to the front first, then sends the keys | Done. Windows process name fixed to "Antigravity IDE" (2026-12-09) |
| macOS Accessibility permission explained on first use; never fail silently | Done **`[NEEDS CHECK]`** (macOS untested) |
| All shortcuts in one table, `src/lib/antigravity-shortcuts.ts`, per OS | Done. Each key also has a "Custom keys" setting to override |

### Claude Code page

| Key | Status |
| --- | --- |
| Back, Status, Need you, Context gauge | Done |
| Plan limit gauge | Done **`[NEEDS CHECK]`** (no real plan data seen yet, see section 6) |
| Approve (Enter), Interrupt (Esc), Mode (Shift+Tab) | Done |
| Compact, Clear, Model, Usage: type the slash command and press Enter | Done **`[NEEDS CHECK]`** (see Open Issues 1: the start of the typed text was lost on Windows, fixed 2026-12-10) |
| Start Claude / Resume run `claude` / `claude --resume` in the active project | Done. **Changed on request (2026-12-09):** typed into the focused terminal instead of opening a new one |
| Saved prompt types a configured prompt (and Enter, unless turned off) | Done |

### Next.js Dev page

| Key | Status |
| --- | --- |
| Back, `next dev` (toggle), `next build`, typecheck, lint | Done |
| `next start` (toggle), Open localhost:3000, Clean .next, install, test | Done |
| git status, Pull, Push, Free port 3000, Analyze bundle | Done |
| Next.js 16: lint runs `eslint .` | Done |
| Next.js 16: typecheck runs `next typegen && tsc --noEmit` | Done |
| Turbopack is the default (no flag added) | Done |
| Scripts run through the package manager detected from the lockfile | Done |

## 5. Where commands run ("Mix")

| Requirement | Status |
| --- | --- |
| `next dev` / `next start`: bring Antigravity forward, open its terminal (Ctrl+Shift+`), type the command | Done **`[NEEDS CHECK]`** (terminal shortcut is a guess) |
| Everything else runs in the background, with live timer and pass/fail on the key | Done |
| Folder from the Antigravity hooks' `workspacePaths`, most recent conversation | Done |
| Per-key folder setting overrides it | Done |
| Output logged to `<tmp>/antigravity-dev-deck/<key id>.log` | Done |

## 6. Live status sources

### Claude Code

| Requirement | Status |
| --- | --- |
| `hooks/claude-hook.mjs` installed into `~/.claude/settings.json`, merged, with a backup | Done. Installed on the real machine |
| Writes `~/.claude/streamdeck/sessions/<id>.json`, watched by `claude-monitor.ts` | Done |
| Token and context numbers from the transcript JSONL | Done |
| Hook is silent and always exits 0 | Done |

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
| Antigravity quota | **`[NOT YET]`** No source found; shows "?" |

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

## 8. Open questions from the spec

| Question | Answer |
| --- | --- |
| Is the device a 15-key Stream Deck? | Yes: Stream Deck MK.2, found in the installed Stream Deck profiles |
| Which icon should Bring to front use? | **`[NOT YET]`** Still waiting on Hunter |
| Check each guess (terminal shortcut, Quota, Editor/Manager, Review artifacts, Model) in the app | **`[NOT YET]`** |

---

## Functions implemented so far

### Stream Deck actions (keys)

| Action (UUID `dev.antigravity.devdeck.*`) | Class | What it does |
| --- | --- | --- |
| `git` | `GitAction` | Git status, pull, push, fetch, sync, stash, unstash, switch to main, with branch, ahead/behind and changed count on the key |
| `script` | `PackageScriptAction` | Runs a `package.json` script through the detected package manager |
| `run` | `RunCommandAction` | Runs any shell command, with timer and pass/fail |
| `next` | `NextAction` | Next.js keys: dev, start, build, typecheck, lint, test, install, clean, open site, free port, analyze |
| `agy-status` | `AntigravityStatusAction` | Live Antigravity status (working, needs you, done) per conversation |
| `agy-needyou` | `AntigravityNeedYouAction` | Count of Antigravity conversations that need you |
| `agy-quota` | `AntigravityQuotaAction` | Quota gauge placeholder ("?") |
| `agy-shortcut` | `AntigravityShortcutAction` | Brings Antigravity forward and presses one of the table shortcuts, or custom keys |
| `claude-status` | `ClaudeStatusAction` | Live Claude Code session status; press to cycle sessions |
| `claude-usage` | `ClaudeUsageAction` | Context gauge, tokens, tool calls, session time, or plan limit (5-hour / weekly; press switches) |
| `claude-overview` | `ClaudeOverviewAction` | Count of Claude Code sessions that need you |
| `claude-key` | `ClaudeKeyAction` | Approve, Interrupt, Mode, Start, Resume, Compact, Clear, Model, Usage, Saved prompt |
| `page` | `ShowMoreAction` | Show more: switches to a tool's profile |
| `back` | `BackAction` | Back: switches to the Overview profile |

Shared bases: `LiveAction` (redraws only when the image changes), `CommandKey` (runs commands with timer, result and log), `ShortcutKey` (sends keys and shows what to do when it fails, for 15 s).

### Hooks and installers (`hooks/`)

| File | Functions |
| --- | --- |
| `claude-hook.mjs` | `reduce` (session state machine), `describeTool` (short text for a tool call) |
| `claude-statusline.mjs` | `planFrom` (5-hour and weekly limits from the status line JSON), `statusText` (the line shown under the prompt); saves `~/.claude/streamdeck/plan.json` |
| `install-hooks.mjs` | `apply`, `withOurHooks`, `withoutOurHooks`, `isInstalled`, `statusLineState`: merges the hooks and status line into `~/.claude/settings.json`, keeps a backup, never replaces someone else's status line |
| `antigravity-hook.mjs` | `reduce`, `describeTool`, `responseFor` (the reply Antigravity expects) |
| `install-antigravity-hooks.mjs` | `apply`, `withOurHooks`, `withoutOurHooks`, `isInstalled`, `ourGroup`, `hookCommand`, `findNode`: merges into `~/.gemini/config/hooks.json` with a backup |
| `install.mjs` | Command line: `npm run hooks:install` / `hooks:uninstall` |

### Libraries (`src/lib/`)

| Module | Functions |
| --- | --- |
| `render.ts` | `renderKey`, `renderKeySvg`, `bezel`, `gaugeColor`, `statusColor`, plus the colour tables and `ICONS` |
| `claude-monitor.ts` | `ClaudeMonitor` (watches session files and `plan.json`), `applyTranscriptLines` (token and context counts), `rankSessions`, `currentWindow` (treats a passed reset as 0%), `untilReset` |
| `antigravity-monitor.ts` | `AntigravityMonitor` (watches Antigravity session files) |
| `antigravity-state.ts` | `effective` (needs-you and staleness rules), `rank`, `folderOf`, timing constants |
| `antigravity-shortcuts.ts` | `SHORTCUTS` table, `shortcut`, `shortcutLabel`, `chordLabel`, `parseChord`, `currentOs`, `ANTIGRAVITY_APP` |
| `claude-keys.ts` | `CLAUDE_KEYS`, `TERMINALS`, `claudeSteps` (keys to send for each Claude key), `terminalApp` |
| `keystrokes.ts` | `sendToApp` (focus an app and send keys: AppleScript on macOS, PowerShell SendKeys on Windows), `launchApp`, `cdAndRun`, `winNames`, `noticeFor`, `explainPermissionOnce`, `openAccessibilitySettings`, `appleScript`, `sendKeysList`, `escapeSendKeys` |
| `next-commands.ts` | `NEXT_COMMANDS`, `nextShellCommand`, `scriptCommand`, `execCommand`, `detectManager`, `readScripts` |
| `port.ts` | `isListening`, `listeningPids`, `freePort`, `parseNetstat` |
| `project.ts` | `activeProject` (folder from the latest Antigravity or Claude session), `expandHome`, state folder helpers |
| `profiles.ts` | `LAYOUTS`, `PROFILE_NAMES`, `PAGE_IDS`, `PAGE_LABELS` |
| `shell.ts` | `runCommand`, `startCommand`, `killTree`, `resolveCwd`, `formatDuration`, `formatElapsed`, `formatCount` |

### Scripts and commands

| Command | What it does |
| --- | --- |
| `npm run build` | Bundles the plugin into `dev.antigravity.devdeck.sdPlugin/bin` |
| `npm run pack` | Build, regenerate profiles, validate, and write `dist/dev.antigravity.devdeck.streamDeckPlugin` |
| `npm run profiles` | Writes the four `.streamDeckProfile` files (`scripts/make-profiles.mjs`: `profileEntries`, `zip`) |
| `npm run images` | Regenerates the action and key PNGs from the renderer |
| `npm test` | Unit tests (47) |
| `npm run test:e2e` | Runs the built plugin against a fake Stream Deck and saves every key image to `test/out/` |
| `npm run hooks:install` / `hooks:uninstall` | Installs or removes the Claude Code and Antigravity hooks |
