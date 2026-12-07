import { action, type KeyDownEvent } from "@elgato/streamdeck";

import { ANTIGRAVITY_APP, chordLabel, parseChord, shortcut, SHORTCUTS, type ShortcutId } from "../lib/antigravity-shortcuts";
import type { Step } from "../lib/keystrokes";
import { DANGER, type IconName, type KeyImage, type Theme } from "../lib/render";
import { ShortcutKey } from "./shortcut-key";

type Settings = {
	shortcut?: ShortcutId;
	/** Overrides the table, e.g. "Cmd+Shift+L". Empty: use the table. */
	keys?: string;
	label?: string;
};

const ICON: Record<ShortcutId, IconName> = {
	front: "front",
	newChat: "plus",
	agentPanel: "panel",
	chats: "list",
	prevChat: "up",
	nextChat: "down",
	reviewArtifacts: "doc",
	approveAll: "checks",
	interrupt: "stop",
	model: "chip",
	editorManager: "swap",
	newTerminal: "terminal",
};

const TARGET = { name: "Antigravity", app: ANTIGRAVITY_APP };

function idOf(s: Settings): ShortcutId {
	return s.shortcut && s.shortcut in SHORTCUTS ? s.shortcut : "front";
}

/** The chord this key presses: the custom keys if they parse, else the table's. */
function chordOf(s: Settings) {
	return parseChord(s.keys) ?? shortcut(idOf(s));
}

/**
 * Antigravity page shortcut keys (SPEC.md section 4): bring Antigravity to the front, then
 * press the shortcut from src/lib/antigravity-shortcuts.ts. "Bring to front" only focuses,
 * and starts Antigravity if it is not running.
 */
@action({ UUID: "dev.antigravity.devdeck.agy-shortcut" })
export class AntigravityShortcutAction extends ShortcutKey<Settings> {
	protected override theme: Theme = "antigravity";

	protected view(id: string, s: Settings): KeyImage {
		const sid = idOf(s);
		const chord = chordOf(s);
		const hint = sid === "front" ? "bring to front" : chord ? chordLabel(chord) : "";
		return {
			kind: "shortcut",
			icon: ICON[sid],
			accent: sid === "interrupt" ? DANGER : undefined,
			title: s.label?.trim() || SHORTCUTS[sid].label,
			subtitle: this.notice(id) ?? hint,
		};
	}

	override async onKeyDown(ev: KeyDownEvent<Settings>): Promise<void> {
		const s = ev.payload.settings;
		this.settingsById.set(ev.action.id, s);
		const sid = idOf(s);
		const chord = sid === "front" ? undefined : chordOf(s);
		const steps: Step[] = chord ? [{ chord }] : [];
		await this.press(ev, TARGET, steps, `agy ${sid}`, { launch: sid === "front" || sid === "newChat" });
	}
}
