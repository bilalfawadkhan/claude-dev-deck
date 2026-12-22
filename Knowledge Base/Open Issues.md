# Open Issues

Problems and unknowns in Dev Deck for Claude Code that are not solved yet. Requirements and what is built are in [Plugin Requirements](Plugin%20Requirements.md).

Last updated 2026-12-22, README images from `Publication/`.

> On 2026-12-20 every key that sent keystrokes or ran commands was removed. Issues that only concerned those keys are marked **Removed** below and kept for the record.

---

## Bugs seen on the real device

### 1. Claude Code keys lose typed text or don't submit (Model, Usage, Resume, ...) — Removed (2026-12-20)

- **Seen:** pressing Model on the deck (Windows, focus in Claude Code inside Antigravity IDE) made the text `/model/model` arrive as a chat message, instead of opening the model picker.
- **Cause (found 2026-12-10):** a double press. The plugin log has two Model sends finishing 109 ms apart (00:06:29.229 and 00:06:29.338), and Claude Code's transcript has `/model/model` submitted at 00:06:29.225, between them. Each send starts its own PowerShell, so the two ran at the same time and their keystrokes interleaved: `/model`, `/model`, then Enter. A send takes about a second to start, which makes the key feel slow and invites the second press.
- **Fix:** sends now run one at a time (`oneAtATime` in `src/lib/keystrokes.ts`), and a second press of the same key while its send is running is ignored (`ShortcutKey.press`). The pause before Enter was also raised from 150 to 300 ms, so Claude Code's slash-command menu has opened before Enter arrives (a precaution).
- **Second cause (found 2026-12-10, 07:21):** Usage sent `/usage` + Enter, and Claude Code got the message `ge`. The first keys were eaten by Antigravity's menu bar: before focusing the window, the Windows send tapped Alt (a trick that lets a background process take focus), and in VS Code based apps a lone Alt focuses the menu bar (`window.customMenuBarAltFocus`, on by default). This was probably also why Resume (07:21:13) never reached Claude.
- **Fix:** no more Alt tap. If the app is already in front, which is normal when pressing a deck key, the send doesn't touch focus at all. Otherwise it uses `AttachThreadInput` + `SetForegroundWindow` and waits 300 ms before typing (`WIN_SCRIPT` in `src/lib/keystrokes.ts`).
- **Still to check:** press Model, Compact, Clear, Usage, Resume and Saved prompt on the device with Claude Code's terminal focused (including a quick double press), and once with another app in front.

### 2. Updates to the plugin don't install over the old one

- The plugin version was `0.1.0` until 2026-12-20. On 2026-12-09 three opened updates were not picked up, and the device kept the first build from 2026-12-07 until the package was installed again. The cause isn't confirmed; the unchanged version number is a likely one.
- **Fix:** raise the version in `manifest.json` (and `package.json`) with every package, or develop with `streamdeck link` plus `npm run watch`.
- **Decided 2026-12-20:** the version moved to 0.1.1 once the status-keys-only rework was done (2026-12-20). It now holds at 0.1.1 until the open bugs are fixed, so for later test builds uninstall before installing again.
- The new package has one profile, **Dev Deck**. Delete the four old Dev Deck profiles in the Stream Deck app before installing, or their removed keys show as broken.
- Reinstalling may offer the four profiles again, and accepting could create duplicates.

## Not confirmed yet

### 3. Plan limit has never shown real data

- It reads `rate_limits` from Claude Code's status line JSON. Only Pro and Max plans get it, and only after the first reply in a session.
- One report says `rate_limits` was missing on Claude Code v2.1.96 ([anthropics/claude-code#45133](https://github.com/anthropics/claude-code/issues/45133)).
- To check on the real machine: press the Plan limit key while it says **Set up**, restart Claude Code, send a message, and see if `~/.claude/streamdeck/plan.json` appears.
- Anyone with their own status line gets no data (the key says **see README**) unless their script passes its input on to ours.

### 4. Guessed Antigravity shortcuts — Removed (2026-12-20)

These have no documented shortcut and are guesses. Each needs testing in Antigravity IDE (each key's **Custom keys** setting can override it):

| Key | Guess |
| --- | --- |
| Review artifacts | Ctrl+R |
| Approve all | Ctrl/Cmd+Enter |
| Interrupt | Esc |
| Model | Ctrl/Cmd+Alt+. |
| New terminal (used by `next dev` / `next start`) | Ctrl+Shift+` |

The documented ones (New chat, Agent panel, Chats, Prev/Next chat, Editor/Manager) also still need a press-test on the device.

### 5. Show more and Back on the device — Show more removed (2026-12-20)

Show more is gone. Back now returns to the previous profile (`switchToProfile` with no name). It works against the fake Stream Deck; press it on the real device once the new package is installed.

### 6. Antigravity hooks in the real app

- Not yet confirmed that Antigravity IDE runs the hooks and the Status and Need you keys change.
- "Needs you" is a guess from timing: a tool call with no result after about 3 seconds. A long-running tool can look like "needs you".
- A forum post says `Stop` and `PostToolUse` don't fire in IDE 1.107 on Windows. The staleness timeout covers it, but keys may then sit on "working" for a while.

### 7. macOS has never been tested

- The macOS app name "Antigravity" is a guess (on Windows it turned out to be "Antigravity IDE").
- The Accessibility permission flow, the AppleScript key sending and `open -a` app launching are untested.

## Missing features

### 8. Antigravity Quota — Removed (2026-12-20)

No source found. The key shows "?".

### 9. Bring to front icon — Removed (2026-12-20)

Uses a generic icon. Hunter hasn't confirmed which icon to use.

## Limits by design (worth knowing)

### 10. Keys type into whatever has focus — Removed (2026-12-20)

The Claude Code keys type into whichever pane has focus in Antigravity IDE (on request, they assume the Claude Code terminal is focused). If the editor or the agent chat has focus, the text goes there instead.

### 11. Start Claude and Resume in a busy terminal — Removed (2026-12-20)

They now type `cd '<project>'; claude` into the focused terminal. If Claude Code is already running there, that line is sent to Claude as a message.

### 12. `next dev` / `next start` still open a new terminal — Removed (2026-12-20)

Unlike the Claude Code keys, these still press Ctrl+Shift+` to open a new terminal in Antigravity first. Decide whether they should also type into the focused terminal.

### 13. Windows focus can be refused — Removed (2026-12-20)

Windows sometimes stops a background app from taking focus. The key then shows **Click Antigravity**, and you click the window and press again.

### 14. Windows has no Cmd key — Removed (2026-12-20)

SendKeys cannot press the Windows key, so every Cmd shortcut is sent as Ctrl on Windows.

### 15. Starting Antigravity when it's closed (Windows) — Removed (2026-12-20)

The plugin only looks for the app in `%LOCALAPPDATA%\Programs\<name>` and `%ProgramFiles%\<name>`. Other install locations won't be started by the Bring to front key.

### 16. Context gauge doesn't follow a chosen session — fixed (2026-12-20, step 3)

The gauge showed the top-ranked session, so with several sessions it jumped between them. **Fix:** every Claude key has a Session setting (Auto, or 1 to 4). Numbered keys count sessions from the oldest running one, so Status 2, Context 2, Tokens 2 and Need you 2 always show the same session. Auto keys keep the old behaviour.

### 17. Context window size is a setting, not detected — fixed

- **Seen (2026-12-10):** the gauge stayed at 100% in a session using 227.7k of a 1M window (Opus 5.5), because it divided by the 200k default.
- **Fix:** the status line now also saves each session's exact context percentage and window size (`~/.claude/streamdeck/context/<session_id>.json`), and the gauge uses them first. Without the status line, a session holding more than the set window size is read as a 1M window instead of pinning at 100% (`contextReading` in `src/lib/claude-monitor.ts`).
- **Still to check:** on the device, after the status line is installed (press the Plan limit key while it shows **Set up**).

## New with the status-keys-only rework

### 18. Session 1 / 2 keys are not wired up yet — fixed (2026-12-20, step 3)

The keys now read the `session` setting. Checked in the e2e run with two sessions in different folders, and after the first one ends (the second moves up to slot 1). **Still to check:** on the device.

### 20. Lines changed and Session cost need the status line — fixed, confirmed on the device (2026-12-21)

**Found on the device (2026-12-21):** the Tokens keys stayed on "no data yet" after installing 0.1.1. The copy of the status line that Claude Code runs (`~/.claude/streamdeck/claude-statusline.mjs`) was still the Dec 10 version: the installer copied the scripts only when "Install hooks" was pressed, so plugin updates never reached them. **Fixed:** at load the plugin now replaces installed copies (Claude hook, Dev Deck status line, Antigravity hook) that differ from its own. It never touches `settings.json` or `hooks.json`, and leaves the status line alone when someone else's is set. After the refresh, the session's context file showed `linesAdded`, `linesRemoved` and `costUsd`. Device test: a Tokens key in row 3 cycled through all six views and showed the lines and cost of a live session, `+2 −0`, then `+2 −2` after the test line was removed.

Claude Code only gives lines added and removed, and the cost, to a status line command. The Dev Deck status line now saves them per session. Until Claude Code restarts with the updated status line, or if someone else's status line is installed, these keys show **no data yet**. The cost is at API prices: on Pro and Max plans it is a measure of how heavy a session is, not money paid.

### 21. Slots count from the oldest session

A session that started earlier is always Session 1, even if it is idle in another folder. If an old idle session sits in slot 1, close it (or set the keys to Auto) to bring the busy one into slot 1.

### 19. Something on port 3000 shows as "next dev" running

The Next.js key only checks that the port answers. Any other server on that port reads as on.

### 22. Renamed to Claude Dev Deck (2026-12-21) — needs a clean reinstall

The plugin ID changed from `dev.antigravity.devdeck` to `io.github.bilalfawadkhan.claude-dev-deck` (reverse of a domain the owner controls, as Stream Deck asks), the display name to **Claude Dev Deck**, and the install file to `dist/claude-dev-deck.streamDeckPlugin` (`npm run pack` renames the file Stream Deck writes). Stream Deck sees a new plugin: uninstall **Antigravity Dev Deck**, delete its Dev Deck profile, then install the new file and let it add the new profile. Keys don't carry over.

The hook files and their paths are unchanged, so Claude Code's settings need nothing. The Antigravity hook group in `~/.gemini/config/hooks.json` is now `claude-dev-deck`; an existing `antigravity-dev-deck` group still counts as installed and keeps working, and is replaced the next time the hooks are installed.

### 23. Display name is now Dev Deck for Claude Code (2026-12-21)

The display name changed from **Claude Dev Deck** to **Dev Deck for Claude Code**, so it reads as a tool for Claude Code and not as an Anthropic product. Elgato's product guidelines bar names that infringe trademarks. The README now says the project is independent and not endorsed by Anthropic or Elgato. The manifest `Name` and `Category`, the profile, the gallery images and the docs were updated.

The manifest `Author` and the LICENSE copyright are now **Bilal Fawad Khan**, to match the Maker Console organization name.

The plugin UUID (`io.github.bilalfawadkhan.claude-dev-deck`) and the install file name (`claude-dev-deck.streamDeckPlugin`) are unchanged, so no reinstall is needed. Elgato says UUIDs must not change after publishing, so if `claude` should come out of the UUID, it must happen before the first Marketplace upload, and it needs a clean reinstall like issue 22.

### 24. Section outlines not checked on the device (2026-12-21)

The **Dev Deck Outlined** profile draws one outline around each product's keys. Each key is its own screen, so each draws its own piece; the gaps between the buttons break the line, and the device's rounded key corners may clip the line near each corner. Checked only in a browser and in the e2e harness. Also check on the device:

- that the line is thick enough to read and sits clear of the key edge (inset 7 px, 4 px wide, in `sectionOutline`),
- that the Section outline dropdown, which uses `<optgroup>`, shows its groups in the Stream Deck settings panel,
- that installing still opens **Dev Deck**, not Dev Deck Outlined.

A key moved in the profile keeps its old outline piece until its Section outline setting is changed. `14-live-status-outlined.png` shows the outlined profile (image 1's situation, with labels for Home, Antigravity, Next.js, Claude session 1, Claude session 2 and Plan limits); its section places are copied from `OUTLINE_SECTIONS` in `src/lib/profiles.ts` into `scripts/make-marketing.mjs`, so change both together.

## Housekeeping

- `npm run images` changes `imgs/plugin/marketplace@2x.png` slightly on every run; it is reverted before each commit.
- On 2026-12-20 one `npm test` run, straight after typecheck, had 1 failure that did not repeat in 10 later runs. The name was not captured. The likely suspects are the two timing tests: `next.test.mjs` (a server on a random port must start within 4 s) and the Antigravity hook's 5 s answer test. If it happens again, note which one.
- The profile file embeds the plugin version, so it changes whenever the version does.
- The README (2026-12-22) opens with gallery images from `Publication/`: the cover `13-desk-name-front.png`, then `14-live-status-outlined.png` with its description, `2-needs-you.png`, `3-session-wrap-up.png`, `4-guide-every-key.png` and `5-guide-key-states.png`. All of `Publication/` is committed. `7-desk-setup.png`, `9-desk-setup-on-table.png` and `10-desk-name-on-table.png` were removed from the folder on 2026-12-22, but `npm run marketing` still writes them; delete them again after a rebuild, or drop them from the script. Rebuilding them with `npm run marketing` changes the README pictures, so commit them again after a rebuild. `docs/profile-preview.png` is no longer in the README but SPEC.md still points to it.
- The marketplace gallery images in `Publication/` (`npm run marketing`) are 1920x960, the size assumed for the Elgato Marketplace gallery. Check it in the Maker Console before uploading. They use made-up example data (folders `shop-api`, `web-app`, `landing`), and must be rebuilt after any change to the key art or the profile layout. `6-stream-deck-mk2.png`, `7-desk-setup.png` and `8-desk-name.png` use a Stream Deck MK.2 product photo (`docs/design/mk2.webp`, supplied 2026-12-21) with our 15 key images laid onto its keys in the photo's perspective (`scripts/make-mk2-cutout.mjs`). That photo is only 318x284, so the enlarged device looks soft. `11-stream-deck-mk2-front.png`, `12-desk-setup-front.png` and `13-desk-name-front.png` use a sharp straight-on 2000x2000 photo (`docs/design/mk2-straight.png`, supplied 2026-12-21) instead; pick one set for the gallery (Marketplace takes 3 to 10 items). Confirm the photo's source allows Marketplace use. 7 and 8 put the device on a lamp-lit desk; 9 and 10 are the same scenes with the device standing on the desk (contact and cast shadows traced from the photo's bottom edge), and replace 7 and 8 if preferred; 7 also shows a monitor with an Antigravity-style editor and Claude Code in its terminal, drawn by hand (no logos). Check Elgato's Marketplace guidelines on showing other products' interfaces before uploading.
