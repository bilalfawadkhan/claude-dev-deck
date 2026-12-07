import { action, type KeyDownEvent } from "@elgato/streamdeck";
import path from "node:path";

import { currentOs } from "../lib/antigravity-shortcuts";
import { CLAUDE_KEYS, claudeSteps, terminalApp, type ClaudeKeyId, type TerminalId } from "../lib/claude-keys";
import { cdAndRun } from "../lib/keystrokes";
import { activeProject } from "../lib/project";
import { DANGER, type KeyImage, type Theme } from "../lib/render";
import { ShortcutKey } from "./shortcut-key";

type Settings = {
	key?: ClaudeKeyId;
	/** Which app Claude Code runs in. */
	terminal?: TerminalId;
	/** App (macOS) or process (Windows) name when terminal is "custom". */
	app?: string;
	/** Start / Resume: folder to open (empty: the active project). */
	cwd?: string;
	/** Saved prompt text. */
	prompt?: string;
	/** Saved prompt: press Enter after typing (default true). */
	submit?: boolean;
	label?: string;
};

function idOf(s: Settings): ClaudeKeyId {
	return s.key && s.key in CLAUDE_KEYS ? s.key : "approve";
}

/**
 * Claude Code page keys (SPEC.md section 4): Approve, Interrupt, Mode, Compact, Clear, Model,
 * Usage and Saved prompt bring the terminal running Claude Code to the front and press keys
 * or type a slash command. Start Claude and Resume open a new terminal there and run
 * `claude` / `claude --resume` in the active project.
 */
@action({ UUID: "dev.antigravity.devdeck.claude-key" })
export class ClaudeKeyAction extends ShortcutKey<Settings> {
	protected override theme: Theme = "claude";

	protected view(id: string, s: Settings): KeyImage {
		const kid = idOf(s);
		const look = CLAUDE_KEYS[kid];
		let hint = look.hint;
		if (kid === "prompt") hint = s.prompt?.trim() ? s.prompt.trim().replace(/\s+/g, " ") : "Set prompt";
		if (kid === "start" || kid === "resume") {
			const dir = activeProject(s.cwd)?.dir;
			hint = dir ? path.basename(dir) || dir : "Set folder";
		}
		return {
			kind: "shortcut",
			icon: look.icon,
			accent: look.danger ? DANGER : undefined,
			title: s.label?.trim() || look.label,
			subtitle: this.notice(id) ?? hint,
		};
	}

	override async onKeyDown(ev: KeyDownEvent<Settings>): Promise<void> {
		const s = ev.payload.settings;
		this.settingsById.set(ev.action.id, s);
		const kid = idOf(s);
		const target = terminalApp(s.terminal, s.app);
		const dir = activeProject(s.cwd)?.dir;
		// Without a project the new terminal opens wherever the app puts it; still useful.
		const line = kid === "start" || kid === "resume" ? cdAndRun(dir, kid === "start" ? "claude" : "claude --resume") : undefined;
		const steps = claudeSteps(kid, { terminal: s.terminal ?? "antigravity", os: currentOs(), line, prompt: s.prompt, submit: s.submit });
		if (!steps) {
			await ev.action.showAlert();
			return;
		}
		await this.press(ev, target, steps, `claude ${kid}`, { launch: kid === "start" || kid === "resume" });
	}
}
