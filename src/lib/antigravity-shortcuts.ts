/**
 * Every Antigravity keyboard shortcut the plugin presses, in one table per OS, so they are
 * easy to correct (SPEC.md section 4). Entries marked (guess) have not been checked in the
 * Antigravity desktop app yet. Step 5 adds the Antigravity page shortcuts here.
 */
import type { AppTarget, Chord } from "./keystrokes";

/** Antigravity's macOS application name and Windows process name. (guess) */
export const ANTIGRAVITY_APP: AppTarget = { mac: "Antigravity", win: "Antigravity" };

type Os = "mac" | "win";

export type ShortcutId = "newTerminal";

const SHORTCUTS: Record<ShortcutId, Record<Os, Chord>> = {
	// Opens a new integrated terminal (VS Code's Ctrl+Shift+` on both OS). A new terminal,
	// rather than toggling the panel with Ctrl+`, so a dev server never gets typed into a
	// terminal that is already busy and the panel is never hidden by mistake. (guess)
	newTerminal: {
		mac: { key: "backtick", mods: ["ctrl", "shift"] },
		win: { key: "backtick", mods: ["ctrl", "shift"] },
	},
};

export function shortcut(id: ShortcutId, os: Os = process.platform === "darwin" ? "mac" : "win"): Chord {
	return SHORTCUTS[id][os];
}

/** How the shortcut reads on a key, e.g. "Ctrl+Shift+`". */
export function shortcutLabel(id: ShortcutId, os: Os = process.platform === "darwin" ? "mac" : "win"): string {
	const c = shortcut(id, os);
	const names: Record<string, string> = os === "mac" ? { ctrl: "Ctrl", shift: "Shift", alt: "Opt", cmd: "Cmd" } : { ctrl: "Ctrl", shift: "Shift", alt: "Alt", cmd: "Win" };
	const key = c.key === "backtick" ? "`" : c.key.length === 1 ? c.key.toUpperCase() : c.key[0].toUpperCase() + c.key.slice(1);
	return [...(c.mods ?? []).map((m) => names[m]), key].join("+");
}
