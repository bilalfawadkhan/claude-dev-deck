# Open Issues

Problems and unknowns in Antigravity Dev Deck that are not solved yet. Requirements and what is built are in [Plugin Requirements](Plugin%20Requirements.md).

Last updated 2026-12-10, at commit `6a8b518`.

---

## Bugs seen on the real device

### 1. Slash-command keys may not submit (Model, and probably Compact, Clear, Usage) — fixed, needs a device check

- **Seen:** pressing Model on the deck (Windows, focus in Claude Code inside Antigravity IDE) made the text `/model/model` arrive as a chat message, instead of opening the model picker.
- **Cause (found 2026-12-10):** a double press. The plugin log has two Model sends finishing 109 ms apart (00:06:29.229 and 00:06:29.338), and Claude Code's transcript has `/model/model` submitted at 00:06:29.225, between them. Each send starts its own PowerShell, so the two ran at the same time and their keystrokes interleaved: `/model`, `/model`, then Enter. A send takes about a second to start, which makes the key feel slow and invites the second press.
- **Fix:** sends now run one at a time (`oneAtATime` in `src/lib/keystrokes.ts`), and a second press of the same key while its send is running is ignored (`ShortcutKey.press`). The pause before Enter was also raised from 150 to 300 ms, so Claude Code's slash-command menu has opened before Enter arrives (a precaution).
- **Still to check:** press Model, Compact, Clear and Usage on the device, including a quick double press.

### 2. Updates to the plugin don't install over the old one

- The plugin version is still `0.1.0`. On 2026-12-09 three opened updates were not picked up, and the device kept the first build from 2026-12-07 until the package was installed again. The cause isn't confirmed; the unchanged version number is a likely one.
- **Fix:** raise the version in `manifest.json` (and `package.json`) with every package, or develop with `streamdeck link` plus `npm run watch`.
- Reinstalling may offer the four profiles again, and accepting could create duplicates.

## Not confirmed yet

### 3. Plan limit has never shown real data

- It reads `rate_limits` from Claude Code's status line JSON. Only Pro and Max plans get it, and only after the first reply in a session.
- One report says `rate_limits` was missing on Claude Code v2.1.96 ([anthropics/claude-code#45133](https://github.com/anthropics/claude-code/issues/45133)).
- To check on the real machine: press the Plan limit key while it says **Set up**, restart Claude Code, send a message, and see if `~/.claude/streamdeck/plan.json` appears.
- Anyone with their own status line gets no data (the key says **see README**) unless their script passes its input on to ours.

### 4. Guessed Antigravity shortcuts

These have no documented shortcut and are guesses. Each needs testing in Antigravity IDE (each key's **Custom keys** setting can override it):

| Key | Guess |
| --- | --- |
| Review artifacts | Ctrl+R |
| Approve all | Ctrl/Cmd+Enter |
| Interrupt | Esc |
| Model | Ctrl/Cmd+Alt+. |
| New terminal (used by `next dev` / `next start`) | Ctrl+Shift+` |

The documented ones (New chat, Agent panel, Chats, Prev/Next chat, Editor/Manager) also still need a press-test on the device.

### 5. Show more and Back on the device

The profiles imported into the Stream Deck app, and switching works against the fake Stream Deck, but nobody has yet pressed Show more and Back on the real device.

### 6. Antigravity hooks in the real app

- Not yet confirmed that Antigravity IDE runs the hooks and the Status and Need you keys change.
- "Needs you" is a guess from timing: a tool call with no result after about 3 seconds. A long-running tool can look like "needs you".
- A forum post says `Stop` and `PostToolUse` don't fire in IDE 1.107 on Windows. The staleness timeout covers it, but keys may then sit on "working" for a while.

### 7. macOS has never been tested

- The macOS app name "Antigravity" is a guess (on Windows it turned out to be "Antigravity IDE").
- The Accessibility permission flow, the AppleScript key sending and `open -a` app launching are untested.

## Missing features

### 8. Antigravity Quota

No source found. The key shows "?".

### 9. Bring to front icon

Uses a generic icon. Hunter hasn't confirmed which icon to use.

## Limits by design (worth knowing)

### 10. Keys type into whatever has focus

The Claude Code keys type into whichever pane has focus in Antigravity IDE (on request, they assume the Claude Code terminal is focused). If the editor or the agent chat has focus, the text goes there instead.

### 11. Start Claude and Resume in a busy terminal

They now type `cd '<project>'; claude` into the focused terminal. If Claude Code is already running there, that line is sent to Claude as a message.

### 12. `next dev` / `next start` still open a new terminal

Unlike the Claude Code keys, these still press Ctrl+Shift+` to open a new terminal in Antigravity first. Decide whether they should also type into the focused terminal.

### 13. Windows focus can be refused

Windows sometimes stops a background app from taking focus. The key then shows **Click Antigravity**, and you click the window and press again.

### 14. Windows has no Cmd key

SendKeys cannot press the Windows key, so every Cmd shortcut is sent as Ctrl on Windows.

### 15. Starting Antigravity when it's closed (Windows)

The plugin only looks for the app in `%LOCALAPPDATA%\Programs\<name>` and `%ProgramFiles%\<name>`. Other install locations won't be started by the Bring to front key.

### 16. Context gauge doesn't follow a chosen session

The gauge shows the top-ranked session (needs you first, then working, then most recently active; optional Project filter), not a particular terminal or chat. With several sessions it jumps between them, and it doesn't follow the session picked on the Status key. Idea: make it follow the Status key's choice.

### 17. Context window size is a setting, not detected — fixed

- **Seen (2026-12-10):** the gauge stayed at 100% in a session using 227.7k of a 1M window (Opus 5.5), because it divided by the 200k default.
- **Fix:** the status line now also saves each session's exact context percentage and window size (`~/.claude/streamdeck/context/<session_id>.json`), and the gauge uses them first. Without the status line, a session holding more than the set window size is read as a 1M window instead of pinning at 100% (`contextReading` in `src/lib/claude-monitor.ts`).
- **Still to check:** on the device, after the status line is installed (press the Plan limit key while it shows **Set up**).

## Housekeeping

- `npm run images` changes `imgs/plugin/marketplace@2x.png` slightly on every run; it is reverted before each commit.
