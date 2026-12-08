/**
 * Every Antigravity keyboard shortcut the plugin presses, in one table per OS, so they are
 * easy to correct (SPEC.md section 4). Each key can also override its shortcut in the
 * property inspector ("Custom keys"), so a wrong guess can be fixed without a new build.
 *
 * Sources (checked December 2026):
 *   - official: https://antigravity.google/docs/getting-started (App navigation table)
 *   - cheat sheets: agentpedia.codes/blog/antigravity-cheat-sheet, fastshortcuts.com/shortcuts/antigravity
 * Entries marked `guess: true` have no documented shortcut; they use the VS Code default for
 * the closest command, because Antigravity is a VS Code fork. Check them in the app.
 *
 * Plain erasable TypeScript with only type imports, so tests can import it directly.
 */
import type { AppTarget, Chord, Mod } from "./keystrokes";

/**
 * Antigravity's macOS application name and Windows process names. On Windows the installer
 * names it "Antigravity IDE" (%LOCALAPPDATA%\Programs\Antigravity IDE\Antigravity IDE.exe,
 * seen December 2026); plain "Antigravity" is kept for other builds. The macOS name is a guess.
 */
export const ANTIGRAVITY_APP: AppTarget = { mac: "Antigravity", win: ["Antigravity IDE", "Antigravity"] };

export type Os = "mac" | "win";

export const currentOs = (): Os => (process.platform === "darwin" ? "mac" : "win");

export type ShortcutId =
	| "front"
	| "newChat"
	| "agentPanel"
	| "chats"
	| "prevChat"
	| "nextChat"
	| "reviewArtifacts"
	| "approveAll"
	| "interrupt"
	| "model"
	| "editorManager"
	| "newTerminal";

type Entry = {
	/** Key label. */
	label: string;
	/** Undefined: only bring Antigravity to the front. */
	keys?: Record<Os, Chord>;
	/** Not documented anywhere; check in the app. */
	guess?: boolean;
	/** Where the shortcut comes from, for whoever corrects it. */
	note: string;
};

const both = (key: string, mac: Mod[], win: Mod[]): Record<Os, Chord> => ({ mac: { key, mods: mac }, win: { key, mods: win } });

export const SHORTCUTS: Record<ShortcutId, Entry> = {
	front: { label: "Antigravity", note: "No keystroke: focuses the window, or starts the app." },
	newChat: { label: "New chat", keys: both("n", ["cmd"], ["ctrl"]), note: "Official App table: start a fresh agent session." },
	agentPanel: { label: "Agent panel", keys: both("l", ["cmd"], ["ctrl"]), note: "Official: focus the agent input; cheat sheets: toggle the agent panel." },
	chats: { label: "Chats", keys: both("k", ["cmd"], ["ctrl"]), note: "Official App table: conversation picker." },
	prevChat: { label: "Prev chat", keys: both("up", ["alt"], ["alt"]), note: "Official App table: previous conversation in the sidebar." },
	nextChat: { label: "Next chat", keys: both("down", ["alt"], ["alt"]), note: "Official App table: next conversation in the sidebar." },
	reviewArtifacts: { label: "Review", keys: both("r", ["ctrl"], ["ctrl"]), guess: true, note: "Ctrl+R opens Artifact Review in the agy CLI; the app's key is not documented." },
	approveAll: { label: "Approve all", keys: both("enter", ["cmd"], ["ctrl"]), guess: true, note: "VS Code's accept-all-edits key; not documented for Antigravity." },
	interrupt: { label: "Interrupt", keys: { mac: { key: "esc" }, win: { key: "esc" } }, guess: true, note: "Esc stops generation in most agent panels; the CLI uses Ctrl+C." },
	model: { label: "Model", keys: both(".", ["cmd", "alt"], ["ctrl", "alt"]), guess: true, note: "VS Code's chat model picker key; not documented for Antigravity." },
	editorManager: { label: "Editor ⇄ Mgr", keys: both("e", ["cmd"], ["ctrl"]), note: "Official getting-started and cheat sheets: toggle Editor and Agent Manager." },
	// A new terminal, rather than toggling the panel with Ctrl+`, so a dev server never gets
	// typed into a terminal that is already busy. Cheat sheets disagree on Ctrl vs Cmd on macOS.
	newTerminal: { label: "Terminal", keys: both("backtick", ["ctrl", "shift"], ["ctrl", "shift"]), guess: true, note: "VS Code's new-terminal key; cheat sheets disagree on macOS." },
};

export const SHORTCUT_IDS = Object.keys(SHORTCUTS) as ShortcutId[];

/** The chord for a shortcut, or undefined for bring-to-front. */
export function shortcut(id: ShortcutId, os: Os = currentOs()): Chord | undefined {
	return SHORTCUTS[id]?.keys?.[os];
}

const MOD_ORDER: Mod[] = ["ctrl", "alt", "shift", "cmd"];
const MOD_NAMES: Record<Os, Record<Mod, string>> = {
	mac: { ctrl: "Ctrl", shift: "Shift", alt: "Opt", cmd: "Cmd" },
	// SendKeys cannot press the Windows key, so Cmd is sent as Ctrl there.
	win: { ctrl: "Ctrl", shift: "Shift", alt: "Alt", cmd: "Ctrl" },
};
const KEY_NAMES: Record<string, string> = { backtick: "`", up: "↑", down: "↓", left: "←", right: "→", enter: "Enter", esc: "Esc", tab: "Tab", space: "Space", backspace: "⌫" };

/** How a chord reads on a key, e.g. "Ctrl+Shift+`" or "Cmd+N". */
export function chordLabel(c: Chord, os: Os = currentOs()): string {
	const mods = [...(c.mods ?? [])].sort((a, b) => MOD_ORDER.indexOf(a) - MOD_ORDER.indexOf(b));
	const key = KEY_NAMES[c.key] ?? (c.key.length === 1 ? c.key.toUpperCase() : c.key);
	return [...mods.map((m) => MOD_NAMES[os][m]), key].join("+");
}

export function shortcutLabel(id: ShortcutId, os: Os = currentOs()): string {
	const c = shortcut(id, os);
	return c ? chordLabel(c, os) : "";
}

const MOD_ALIASES: Record<string, Mod> = {
	ctrl: "ctrl", control: "ctrl", ctl: "ctrl",
	shift: "shift",
	alt: "alt", opt: "alt", option: "alt",
	cmd: "cmd", command: "cmd", meta: "cmd", win: "cmd", super: "cmd",
};
const KEY_ALIASES: Record<string, string> = {
	"`": "backtick", backtick: "backtick", grave: "backtick",
	enter: "enter", return: "enter", esc: "esc", escape: "esc", tab: "tab", space: "space",
	backspace: "backspace", up: "up", down: "down", left: "left", right: "right",
	"↑": "up", "↓": "down", "←": "left", "→": "right",
};

/**
 * Parses a user-typed shortcut such as "Cmd+Shift+L", "ctrl+`" or "Esc". Returns undefined
 * for anything it can't read, so a typo falls back to the table instead of pressing junk.
 */
export function parseChord(text: string | undefined): Chord | undefined {
	const parts = (text ?? "").trim().split(/\s*\+\s*/).filter(Boolean);
	// "Ctrl++" means Ctrl and the plus key.
	if (/\+\s*\+$/.test(text ?? "")) parts.push("+");
	if (!parts.length) return undefined;
	const keyPart = parts.pop()!;
	const mods: Mod[] = [];
	for (const p of parts) {
		const m = MOD_ALIASES[p.toLowerCase()];
		if (!m) return undefined;
		if (!mods.includes(m)) mods.push(m);
	}
	const named = KEY_ALIASES[keyPart.toLowerCase()];
	const key = named ?? (keyPart.length === 1 ? keyPart.toLowerCase() : undefined);
	if (!key) return undefined;
	return mods.length ? { key, mods } : { key };
}
