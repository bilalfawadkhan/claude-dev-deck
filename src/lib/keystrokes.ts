/**
 * Brings a desktop app to the front and sends it keystrokes and typed text.
 *
 *   macOS:   AppleScript through /usr/bin/osascript and System Events. The plugin runs as a
 *            child of the Stream Deck app, so macOS asks for Accessibility permission for
 *            "Elgato Stream Deck". Until it is granted, sends fail with reason "permission".
 *   Windows: PowerShell restores and focuses the app's main window (skipped when it is
 *            already in front; otherwise SetForegroundWindow with AttachThreadInput, so a
 *            background process may take focus), then uses WScript.Shell SendKeys. No Alt
 *            tap: in VS Code based apps it focuses the menu bar and eats the typed text.
 *
 * Full paths are used for osascript and powershell.exe because Stream Deck starts plugins
 * with a minimal environment. Set DEV_DECK_NO_KEYSTROKES=1 to disable sending (tests).
 *
 * Plain erasable TypeScript with only Node imports, so tests can import it directly.
 */
import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

export type Mod = "ctrl" | "shift" | "alt" | "cmd";
/** A key with modifiers. `key` is one character or a name from NAMED_KEYS. */
export type Chord = { key: string; mods?: Mod[] };
export type Step = { chord: Chord } | { text: string } | { delayMs: number };
/**
 * Names of the app per OS: macOS application name, and Windows process name (no .exe) or
 * several to try in order, for apps whose name differs between builds.
 */
export type AppTarget = { mac: string; win: string | string[] };

/** The Windows process names to try, in order. */
export function winNames(app: AppTarget): string[] {
	return (Array.isArray(app.win) ? app.win : [app.win]).filter(Boolean);
}

export type SendResult =
	| { ok: true }
	| { ok: false; reason: "not-running" | "permission" | "no-focus" | "disabled" | "unsupported" | "failed"; message: string };

/** Named keys: macOS key code and Windows SendKeys token. */
export const NAMED_KEYS: Record<string, { mac: number; win: string }> = {
	enter: { mac: 36, win: "{ENTER}" },
	esc: { mac: 53, win: "{ESC}" },
	tab: { mac: 48, win: "{TAB}" },
	space: { mac: 49, win: " " },
	backspace: { mac: 51, win: "{BACKSPACE}" },
	up: { mac: 126, win: "{UP}" },
	down: { mac: 125, win: "{DOWN}" },
	left: { mac: 123, win: "{LEFT}" },
	right: { mac: 124, win: "{RIGHT}" },
	// The ` key by position (US layout), so it works with Ctrl or Shift held.
	backtick: { mac: 50, win: "`" },
};

// ---------- macOS ----------

function asString(text: string): string {
	return `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

const MAC_MODS: Record<Mod, string> = { ctrl: "control down", shift: "shift down", alt: "option down", cmd: "command down" };

function macChord(c: Chord): string {
	const using = c.mods?.length ? ` using {${c.mods.map((m) => MAC_MODS[m]).join(", ")}}` : "";
	const named = NAMED_KEYS[c.key];
	return named ? `key code ${named.mac}${using}` : `keystroke ${asString(c.key)}${using}`;
}

/**
 * AppleScript for the steps. Typed text is passed as arguments (item N of argv), so it never
 * has to be escaped into the script. Exported for tests.
 */
export function appleScript(app: string, steps: Step[]): { script: string; args: string[] } {
	const args: string[] = [];
	const body = steps.map((s) => {
		if ("delayMs" in s) return `delay ${(s.delayMs / 1000).toFixed(2)}`;
		if ("text" in s) {
			args.push(s.text);
			return `keystroke (item ${args.length} of argv)`;
		}
		return macChord(s.chord);
	});
	const script = [
		"on run argv",
		`if application ${asString(app)} is not running then error "not running" number 1001`,
		`tell application ${asString(app)} to activate`,
		"delay 0.3",
		'tell application "System Events"',
		...body.map((l) => `  ${l}`),
		"end tell",
		"end run",
	].join("\n");
	return { script, args };
}

// ---------- Windows ----------

/** Escapes text for SendKeys: + ^ % ~ ( ) { } [ ] are special. Newlines become Enter. */
export function escapeSendKeys(text: string): string {
	return text.replace(/[+^%~(){}[\]]/g, (c) => `{${c}}`).replace(/\r?\n/g, "{ENTER}");
}

const WIN_MODS: Record<Mod, string> = { ctrl: "^", shift: "+", alt: "%", cmd: "^" };

/** SendKeys strings for the steps, with "sleep:<ms>" entries for delays. Exported for tests. */
export function sendKeysList(steps: Step[]): string[] {
	return steps.map((s) => {
		if ("delayMs" in s) return `sleep:${Math.round(s.delayMs)}`;
		if ("text" in s) return escapeSendKeys(s.text);
		const mods = (s.chord.mods ?? []).map((m) => WIN_MODS[m]).join("");
		const named = NAMED_KEYS[s.chord.key];
		return mods + (named ? named.win : escapeSendKeys(s.chord.key));
	});
}

const WIN_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class DevDeckWin {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, IntPtr p);
  [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a, uint b, bool attach);
}
"@
$p = $null
foreach ($name in ($env:DD_PROCESS -split [char]10)) {
  if ($name -eq '') { continue }
  $p = Get-Process -Name $name -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
  if ($p) { break }
}
if (-not $p) { exit 3 }
$h = $p.MainWindowHandle
if ([DevDeckWin]::IsIconic($h)) { [DevDeckWin]::ShowWindow($h, 9) | Out-Null }
if ([DevDeckWin]::GetForegroundWindow() -ne $h) {
  # Share input with the foreground window's thread so Windows lets us take focus. No Alt tap:
  # in VS Code based apps a lone Alt focuses the menu bar and swallows the first typed keys.
  $fg = [DevDeckWin]::GetForegroundWindow()
  $me = [DevDeckWin]::GetCurrentThreadId()
  $them = [DevDeckWin]::GetWindowThreadProcessId($fg, [IntPtr]::Zero)
  $attached = ($them -ne 0) -and ($them -ne $me) -and [DevDeckWin]::AttachThreadInput($me, $them, $true)
  [DevDeckWin]::BringWindowToTop($h) | Out-Null
  [DevDeckWin]::SetForegroundWindow($h) | Out-Null
  if ($attached) { [DevDeckWin]::AttachThreadInput($me, $them, $false) | Out-Null }
  # Give the app time to put focus back on its focused pane before typing.
  Start-Sleep -Milliseconds 300
  if ([DevDeckWin]::GetForegroundWindow() -ne $h) { exit 4 }
}
$ws = New-Object -ComObject WScript.Shell
foreach ($k in ($env:DD_KEYS -split [char]10)) {
  if ($k -like 'sleep:*') { Start-Sleep -Milliseconds ([int]$k.Substring(6)) }
  elseif ($k -ne '') { $ws.SendKeys($k) }
}
exit 0
`;

// ---------- sending ----------

function exec(file: string, args: string[], env?: NodeJS.ProcessEnv): Promise<{ code: number; out: string }> {
	return new Promise((resolve) => {
		execFile(file, args, { windowsHide: true, timeout: 15_000, env: env ?? process.env }, (err, stdout, stderr) => {
			const code = err ? (typeof (err as { code?: unknown }).code === "number" ? ((err as { code: number }).code) : -1) : 0;
			resolve({ code, out: `${stdout ?? ""}${stderr ?? ""}`.trim() });
		});
	});
}

/** Returns a runner that starts each task only after the previous one has settled. */
export function oneAtATime(): <R>(task: () => Promise<R>) => Promise<R> {
	let last: Promise<unknown> = Promise.resolve();
	return (task) => {
		const run = last.then(task);
		last = run.catch(() => undefined);
		return run;
	};
}

const serial = oneAtATime();

/**
 * Focuses the app (without launching it) and sends the steps.
 *
 * Sends run one at a time. Two at once (a double press, or two keys pressed quickly) each
 * start their own PowerShell or osascript, and their keystrokes interleave: two "/model"
 * presses became "/model/model" in Claude Code. Queued, each send finishes, Enter included,
 * before the next starts.
 */
export function sendToApp(app: AppTarget, steps: Step[]): Promise<SendResult> {
	return serial(() => sendNow(app, steps));
}

async function sendNow(app: AppTarget, steps: Step[]): Promise<SendResult> {
	if (process.env.DEV_DECK_NO_KEYSTROKES) return { ok: false, reason: "disabled", message: "Keystrokes are disabled (DEV_DECK_NO_KEYSTROKES)." };

	if (process.platform === "darwin") {
		const { script, args } = appleScript(app.mac, steps);
		const r = await exec("/usr/bin/osascript", ["-e", script, ...args]);
		if (r.code === 0) return { ok: true };
		if (/1001|not running/.test(r.out)) return { ok: false, reason: "not-running", message: `${app.mac} is not running.` };
		if (/not allowed|assistive|-1719|-25211|1002/i.test(r.out)) {
			return { ok: false, reason: "permission", message: "Stream Deck needs Accessibility permission to press keys in other apps." };
		}
		return { ok: false, reason: "failed", message: r.out || `osascript exited with ${r.code}` };
	}

	if (process.platform === "win32") {
		const ps = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
		const encoded = Buffer.from(WIN_SCRIPT, "utf16le").toString("base64");
		const names = winNames(app);
		const env = { ...process.env, DD_PROCESS: names.join("\n"), DD_KEYS: sendKeysList(steps).join("\n") };
		const r = await exec(ps, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encoded], env);
		if (r.code === 0) return { ok: true };
		if (r.code === 3) return { ok: false, reason: "not-running", message: `No window of ${names.join(" or ")} is open.` };
		if (r.code === 4) return { ok: false, reason: "no-focus", message: `Windows did not let Stream Deck bring ${names[0]} to the front.` };
		return { ok: false, reason: "failed", message: r.out || `PowerShell exited with ${r.code}` };
	}

	return { ok: false, reason: "unsupported", message: `Sending keys is not supported on ${process.platform}.` };
}

/** Opens the macOS Accessibility settings pane, so the user can allow Stream Deck. */
export function openAccessibilitySettings(): void {
	if (process.platform !== "darwin") return;
	execFile("/usr/bin/open", ["x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"], () => {});
}

/** What the user should do after a failed send, in a few words for the key. */
export function noticeFor(r: Exclude<SendResult, { ok: true }>, appName: string): string {
	switch (r.reason) {
		case "permission":
			return "Allow access";
		case "not-running":
			return `Open ${appName}`;
		case "no-focus":
			return `Click ${appName}`;
		case "disabled":
			return "Keys disabled";
		case "unsupported":
			return "Not supported";
		default:
			return "Send failed";
	}
}

let askedForAccess = false;

/**
 * First time a send fails for lack of Accessibility permission (macOS), opens the settings
 * pane where the user can allow Stream Deck. Only once per plugin run, so it never nags.
 * Returns true when it opened the pane.
 */
export function explainPermissionOnce(r: SendResult): boolean {
	if (r.ok || r.reason !== "permission" || askedForAccess) return false;
	askedForAccess = true;
	openAccessibilitySettings();
	return true;
}

/**
 * Starts an app that is not running. macOS: `open -a`. Windows: the per-user install folder
 * that Electron apps use (%LOCALAPPDATA%\Programs\<name>\<name>.exe), if it exists.
 * Resolves true when a launch was started.
 */
export async function launchApp(app: AppTarget): Promise<boolean> {
	if (process.env.DEV_DECK_NO_KEYSTROKES) return false;
	if (process.platform === "darwin") return (await exec("/usr/bin/open", ["-a", app.mac])).code === 0;
	if (process.platform === "win32") {
		const candidates = winNames(app)
			.flatMap((n) => [
				process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs", n, `${n}.exe`),
				process.env.ProgramFiles && path.join(process.env.ProgramFiles, n, `${n}.exe`),
			])
			.filter((p): p is string => !!p && existsSync(p));
		if (!candidates.length) return false;
		spawn(candidates[0], [], { detached: true, stdio: "ignore", windowsHide: false }).unref();
		return true;
	}
	return false;
}

/**
 * A line that changes to `dir` and runs `command`, for typing into a new terminal.
 * Single quotes work in PowerShell (the Windows default) and POSIX shells; `;` separates
 * commands in PowerShell, `&&` stops a POSIX shell if the folder is gone.
 */
export function cdAndRun(dir: string | undefined, command: string, os: "mac" | "win" = process.platform === "darwin" ? "mac" : "win"): string {
	if (!dir) return command;
	const quoted = `'${dir.replace(/'/g, os === "win" ? "''" : "'\\''")}'`;
	return `cd ${quoted}${os === "win" ? ";" : " &&"} ${command}`;
}
