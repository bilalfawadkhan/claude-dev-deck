# Antigravity Dev Deck: build spec

Decisions agreed with Hunter on 2026-12-04. Build exactly this. Anything marked **(guess)** must be checked on a real machine before it is relied on. Reference images are in `docs/design/`.

## 1. Goal

A free, open source (MIT) Elgato Stream Deck plugin for developers who use:

- **Google Antigravity** (the desktop app, plus its `agy` CLI). This is the main editor.
- **Claude Code**, run in a terminal.
- **Next.js** projects.

It shows live status for both agents (working, needs you, done, usage) and puts common shortcuts and Next.js commands on keys.

## 2. Platform

- `@elgato/streamdeck` 3.0.7, SDKVersion 3, Stream Deck 7.1+, macOS 12+ and Windows 10+.
- Node 24, ESM, TypeScript, rollup. `@elgato/cli` for `validate`, `pack`, `link` and `restart`.
- Plugin UUID `dev.antigravity.devdeck`. Keep it.
- Target device: 15-key Stream Deck (5 columns, 3 rows). **(assumed, not confirmed by Hunter)**

## 3. Visual theme: "B1 glass bezel"

See `docs/design/neon-ring-glass-corners.png` and `docs/design/key-types-b1.png`.

- Black key inside a frosted glass frame (bezel) with a neon ring.
- All key art is SVG drawn at runtime (144x144), set with `setImage`. Use gradients only, no SVG filters, so it renders the same on the device.
- Gradient ids must be unique per SVG if several are ever inlined together.
- Colours:
  - **Claude Code keys:** coral `#e8875f`.
  - **Antigravity keys:** logo blue `#3186FF`, glass edge light blue (`#e3ecff` to `#a9c4ff`) so they read as Antigravity at a glance. Not the four logo colours.
  - **Needs you:** amber `#f5b041` on every key, both families.
  - **Dev keys:** keep the neutral or cool accent from the B1 previews.
- Replace `src/lib/render.ts` (the old frosted-panel style) with the B1 renderer. `npm run images` must still produce the static PNGs from the same renderer.

### Key types

| Type | Look | Used for |
| --- | --- | --- |
| Live status | Neon ring with a spinner (working), "!" (needs you, amber) or a check (done) | Agent status |
| Shortcut | Icon in a small glass chip | One-press app shortcuts |
| Toggle | Shows on or off state in the ring | Start/stop commands, mode switches |
| Gauge | See below | Context, plan limit, quota |
| Counter / alert | Big number; turns solid amber when above 0 | "Need you" keys |
| Folder / Show more | Folder style | Opens another profile |
| Back | Back arrow | Returns to Overview |

### Gauge

See `docs/design/gauge-full-ring.png`.

- The ring fills the whole key. The name, the percentage and the reset time or amount sit inside the ring.
- Colour by usage: **green under 70%, yellow 70 to 89%, red 90% and over.**
- A faint track behind the ring shows the three zones.

## 4. Profiles and layout

There are four profiles, each three rows of five keys. The last key in each Overview row is "Show more", which opens that tool's profile. Every sub-page starts with Back. Ship the profiles in the manifest (`Profiles`) and switch with `streamDeck.profiles.switchToProfile`.

### Overview (`docs/design/overview-profile.png`)

| | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Antigravity | Status | Need you (counter) | Bring to front | New chat | Show more |
| Claude Code | Status | Need you (counter) | Context gauge | Plan limit gauge | Show more |
| Dev | git | test | dev | Run command | Show more |

- The Dev row should use the Next.js keys from section 4.3 (`next dev` toggle, test, git).
- Bring to front uses a generic icon. **(Hunter hasn't confirmed the icon)**

### Antigravity page (`docs/design/show-more-pages.png`)

| | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Top | Back | Status | Need you | Quota gauge **(guess)** | Editor / Manager **(guess)** |
| Middle | New chat | Agent panel | Chats | Prev chat | Next chat |
| Bottom | Review artifacts **(guess)** | Approve all | Interrupt | Model **(guess)** | Bring to front |

Every Antigravity shortcut key first brings the Antigravity window to the front, then sends the keystroke. On macOS this needs Accessibility permission. Explain that on first use, and don't fail silently. Keep the shortcuts in one table (`src/lib/antigravity-shortcuts.ts`) so they're easy to correct per OS.

### Claude Code page

| | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Top | Back | Status | Need you | Context gauge | Plan limit gauge |
| Middle | Approve | Interrupt | Mode | Start Claude | Resume |
| Bottom | Compact | Clear | Model | Usage | Saved prompt |

- Approve, Interrupt, Mode, Compact, Clear, Model and Usage send keys or slash commands to the terminal running Claude Code.
- Start Claude and Resume open a terminal in the active project and run `claude` / `claude --resume`.
- Saved prompt types a user-configured prompt.

### Next.js Dev page (`docs/design/nextjs-page.png`)

| | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Top | Back | next dev (toggle) | next build | typecheck | lint |
| Middle | next start (toggle) | Open localhost:3000 | Clean .next | install | test |
| Bottom | git (status) | Pull | Push | Free port 3000 | Analyze bundle |

The commands assume Next.js 16:

- Lint runs `eslint .` directly, because `next lint` is removed.
- Typecheck runs `next typegen && tsc --noEmit`.
- Turbopack is the default.
- Run each script through the project's package manager, detected from the lockfile.

## 5. Where commands run ("Mix" option, chosen by Hunter)

- **`next dev` and `next start`:** bring Antigravity to the front, open its integrated terminal (Ctrl+` **(guess)**), and type the command so the output is visible there.
- **Everything else** runs in the background in the active Antigravity project's folder, with a live timer and pass or fail on the key.
  - The folder comes from the Antigravity hooks' `workspacePaths`, for the most recently active conversation.
  - A per-key folder setting overrides it.
  - Output is logged to `<tmp>/antigravity-dev-deck/<key id>.log`. This already exists in `src/actions/command-key.ts`.

## 6. Live status sources

### Claude Code (already built)

- `hooks/claude-hook.mjs` is installed into `~/.claude/settings.json`.
- It writes `~/.claude/streamdeck/sessions/<id>.json`, and `src/lib/claude-monitor.ts` watches that folder.
- Token and context numbers come from the transcript JSONL.
- The hook is silent and always exits 0.

### Antigravity (to build)

- Hooks are configured in `~/.gemini/config/hooks.json`, or per workspace in `.agents/hooks.json`.
  - Events: `SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop`.
  - Input is camelCase JSON: `conversationId`, `workspacePaths`, `cwd`, `toolCall`, `hookEventName`, `fullyIdle`.
- Add `hooks/antigravity-hook.mjs` on the same pattern as the Claude hook. It writes `~/.gemini/streamdeck/sessions/<conversationId>.json`, with an installer that merges into the hooks file and keeps a backup.
- There is no event for "waiting for approval." Infer "needs you" when `PreToolUse` fired with no `PostToolUse` after about 3 s (tunable), and call it out in the README as a heuristic.
- A forum post reports that `Stop` and `PostToolUse` don't fire in IDE 1.107 on Windows. Add a staleness timeout so keys don't stick on WORK.
- Verify the exact hook file format against the current Antigravity docs before writing the installer.

### Gauges

- **Claude context %:** from the transcript, with a 200k window by default and 1M as an option.
- **Claude plan limit:** find a reliable source (for example `/usage` or the statusline JSON). If none exists, show "?" rather than guess.
- **Antigravity quota:** **(guess)** check whether the app exposes it at all.

## 7. Build order

1. B1 renderer: replace `render.ts`, add the gauge, counter, folder and back drawing, regenerate the images, and update the e2e snapshots.
2. Restyle the existing actions (Claude Status, Usage → Context gauge, Overview → Need you counter, Git, Package Script, Run Command).
3. Next.js Dev page actions and the "Mix" command routing.
4. Antigravity hook, installer, monitor, and the Status and Need you keys.
5. Bring-to-front and shortcut sending (macOS and Windows), plus the Antigravity and Claude Code page shortcut keys.
6. Profiles: Overview plus three Show more pages, the Folder and Back keys, and the manifest entries.
7. Package with `npm run pack`, update the README, and test on real hardware.

Finish each step with `npm run typecheck`, `npm test` and `npm run build && npm run test:e2e` passing, then commit.

## 8. Open questions

- Is the device a 15-key Stream Deck?
- Which icon should Bring to front use?
- Check each **(guess)** above in the Antigravity desktop app: the terminal shortcut, Quota, Editor/Manager, Review artifacts, and Model.
