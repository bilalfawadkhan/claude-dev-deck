/**
 * Claude Code page keys (SPEC.md section 4): what each key presses or types in the terminal
 * where Claude Code runs, and which app that terminal lives in.
 *
 * Claude Code's own keys (https://code.claude.com/docs/en/interactive-mode):
 *   Enter confirms the highlighted choice of a permission prompt ("Yes" is highlighted first),
 *   Esc interrupts, Shift+Tab cycles permission modes. Compact, Clear, Model and Usage are
 *   slash commands, typed and submitted.
 *
 * Plain erasable TypeScript with only type imports, so tests can import it directly.
 */
import type { Os } from "./antigravity-shortcuts";
import type { AppTarget, Step } from "./keystrokes";
import type { IconName } from "./render";

export type ClaudeKeyId = "approve" | "interrupt" | "mode" | "start" | "resume" | "compact" | "clear" | "model" | "usage" | "prompt";

export type ClaudeKeyLook = { label: string; icon: IconName; hint: string; danger?: boolean };

export const CLAUDE_KEYS: Record<ClaudeKeyId, ClaudeKeyLook> = {
	approve: { label: "Approve", icon: "check", hint: "Enter" },
	interrupt: { label: "Interrupt", icon: "stop", hint: "Esc", danger: true },
	mode: { label: "Mode", icon: "cycle", hint: "Shift+Tab" },
	start: { label: "Start Claude", icon: "play", hint: "claude" },
	resume: { label: "Resume", icon: "history", hint: "claude --resume" },
	compact: { label: "Compact", icon: "compress", hint: "/compact" },
	clear: { label: "Clear", icon: "clear", hint: "/clear" },
	model: { label: "Model", icon: "chip", hint: "/model" },
	usage: { label: "Usage", icon: "bars", hint: "/usage" },
	prompt: { label: "Prompt", icon: "quote", hint: "saved prompt" },
};

export const CLAUDE_KEY_IDS = Object.keys(CLAUDE_KEYS) as ClaudeKeyId[];

/** Where Claude Code runs. */
export type TerminalId = "antigravity" | "terminal" | "iterm" | "vscode" | "custom";

export const TERMINALS: Record<Exclude<TerminalId, "custom">, { name: string; app: AppTarget }> = {
	// Same names as ANTIGRAVITY_APP (antigravity-shortcuts.ts); only type imports are allowed here.
	antigravity: { name: "Antigravity", app: { mac: "Antigravity", win: ["Antigravity IDE", "Antigravity"] } },
	terminal: { name: "Terminal", app: { mac: "Terminal", win: "WindowsTerminal" } },
	iterm: { name: "iTerm", app: { mac: "iTerm", win: "WindowsTerminal" } },
	vscode: { name: "VS Code", app: { mac: "Code", win: "Code" } },
};

/** The app for a terminal setting; "custom" uses the typed app/process name. */
export function terminalApp(id: TerminalId | undefined, custom?: string): { name: string; app: AppTarget } {
	if (id === "custom" && custom?.trim()) {
		const n = custom.trim().replace(/\.exe$/i, "");
		return { name: n, app: { mac: n, win: n } };
	}
	return TERMINALS[id && id !== "custom" ? id : "antigravity"];
}

/** Keys that open a new terminal tab or window in each app before typing `claude`. */
function newTerminalSteps(id: TerminalId, os: Os): Step[] {
	switch (id) {
		case "antigravity":
		case "vscode":
			return [{ chord: { key: "backtick", mods: ["ctrl", "shift"] } }, { delayMs: 800 }];
		case "terminal":
			// Terminal.app: new window. Windows Terminal: new tab.
			return [os === "mac" ? { chord: { key: "n", mods: ["cmd"] } } : { chord: { key: "t", mods: ["ctrl", "shift"] } }, { delayMs: 700 }];
		case "iterm":
			return [os === "mac" ? { chord: { key: "t", mods: ["cmd"] } } : { chord: { key: "t", mods: ["ctrl", "shift"] } }, { delayMs: 700 }];
		default:
			// Unknown app: type into whatever has focus.
			return [];
	}
}

const slash = (cmd: string): Step[] => [{ text: cmd }, { delayMs: 150 }, { chord: { key: "enter" } }];

/**
 * The keystrokes for a key. `line` is the shell line for start/resume (already with `cd`),
 * `prompt` the saved prompt text.
 */
export function claudeSteps(
	id: ClaudeKeyId,
	opts: { terminal?: TerminalId; os: Os; line?: string; prompt?: string; submit?: boolean },
): Step[] | undefined {
	switch (id) {
		case "approve":
			return [{ chord: { key: "enter" } }];
		case "interrupt":
			return [{ chord: { key: "esc" } }];
		case "mode":
			return [{ chord: { key: "tab", mods: ["shift"] } }];
		case "compact":
		case "clear":
		case "model":
		case "usage":
			return slash(`/${id}`);
		case "start":
		case "resume":
			if (!opts.line) return undefined;
			return [...newTerminalSteps(opts.terminal ?? "antigravity", opts.os), { text: opts.line }, { chord: { key: "enter" } }];
		case "prompt": {
			// Newlines would submit early, so a multi-line prompt is typed as one line.
			const text = (opts.prompt ?? "").replace(/\s*\r?\n\s*/g, " ").trim();
			if (!text) return undefined;
			return opts.submit === false ? [{ text }] : [{ text }, { delayMs: 150 }, { chord: { key: "enter" } }];
		}
	}
}
