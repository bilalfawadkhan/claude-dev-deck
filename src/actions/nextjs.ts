import streamDeck, { action, type KeyDownEvent } from "@elgato/streamdeck";
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { ANTIGRAVITY_APP, shortcut, shortcutLabel } from "../lib/antigravity-shortcuts";
import { openAccessibilitySettings, sendToApp, type SendResult } from "../lib/keystrokes";
import { detectManager, nextShellCommand, readScripts, TERMINAL_COMMANDS, type Manager, type NextCommand } from "../lib/next-commands";
import { freePort, isListening } from "../lib/port";
import { COLORS, type KeyImage } from "../lib/render";
import { formatElapsed } from "../lib/shell";
import { CommandKey, type CommandSpec } from "./command-key";

type Settings = {
	command?: NextCommand;
	cwd?: string;
	port?: string;
	/** dev and start only: type into Antigravity's terminal (default) or run in the background. */
	runIn?: "terminal" | "background";
	manager?: "auto" | Manager;
	label?: string;
};

const FREE_PORT = "#fb7185";
const LONG_MS = 30 * 60 * 1000;

const LOOK: Record<NextCommand, { label: string; glyph: string; accent: string }> = {
	dev: { label: "next dev", glyph: "DEV", accent: COLORS.npm },
	start: { label: "next start", glyph: "RUN", accent: COLORS.npm },
	build: { label: "next build", glyph: "BLD", accent: COLORS.npm },
	typecheck: { label: "typecheck", glyph: "TSC", accent: COLORS.npm },
	lint: { label: "lint", glyph: "LNT", accent: COLORS.npm },
	test: { label: "test", glyph: "TST", accent: COLORS.npm },
	install: { label: "install", glyph: "INS", accent: COLORS.npm },
	clean: { label: "clean", glyph: "CLR", accent: COLORS.run },
	open: { label: "Open site", glyph: "WWW", accent: COLORS.npm },
	"free-port": { label: "Free port", glyph: "3000", accent: FREE_PORT },
	analyze: { label: "Analyze", glyph: "MB", accent: COLORS.run },
};

/** Short messages shown on a key after a failed press, e.g. missing permission. */
const NOTICE_MS = 15_000;

function portOf(s: Settings): number {
	const n = Number(s.port);
	return Number.isInteger(n) && n > 0 && n < 65536 ? n : 3000;
}

function commandOf(s: Settings): NextCommand {
	return s.command && s.command in LOOK ? s.command : "dev";
}

function inTerminal(s: Settings): boolean {
	return TERMINAL_COMMANDS.has(commandOf(s)) && s.runIn !== "background";
}

function managerFor(s: Settings, dir: string | undefined): Manager {
	return s.manager && s.manager !== "auto" ? s.manager : dir ? detectManager(dir) : "npm";
}

function openUrl(url: string): void {
	if (process.platform === "darwin") execFile("/usr/bin/open", [url], () => {});
	else if (process.platform === "win32") execFile("cmd.exe", ["/c", "start", "", url], { windowsHide: true }, () => {});
	else execFile("xdg-open", [url], () => {});
}

/** What the user should do after a failed keystroke send, in a few words for the key. */
function noticeFor(r: Exclude<SendResult, { ok: true }>): string {
	switch (r.reason) {
		case "permission":
			return "Allow access";
		case "not-running":
			return "Open Antigravity";
		case "no-focus":
			return "Click Antigravity";
		case "disabled":
			return "Keys disabled";
		default:
			return "Send failed";
	}
}

/**
 * Next.js 16 commands for the project (SPEC.md section 4, Next.js Dev page).
 *
 * Where commands run (SPEC.md section 5, "Mix"):
 *   - `next dev` and `next start` bring Antigravity to the front, open a new integrated
 *     terminal and type the command, so the output is visible there. The key shows "on"
 *     while the port answers, and pressing it again stops whatever listens on the port.
 *   - Everything else runs in the background in the active project folder, with a live
 *     timer and pass or fail on the key.
 */
@action({ UUID: "dev.antigravity.devdeck.next" })
export class NextAction extends CommandKey<Settings> {
	/** Port -> when it started answering (undefined while down). */
	private portUp = new Map<number, number | undefined>();
	/** Port -> the command whose key started it in the terminal, and when. */
	private launched = new Map<number, { command: NextCommand; at: number }>();
	private notices = new Map<string, { text: string; at: number }>();
	private portPoll?: NodeJS.Timeout;
	private askedForAccess = false;

	protected spec(s: Settings, dir: string | undefined): CommandSpec | undefined {
		const cmd = commandOf(s);
		const look = LOOK[cmd];
		const port = portOf(s);
		const base = { label: s.label?.trim() || look.label, glyph: look.glyph, accent: look.accent, needsProject: true, timeoutMs: LONG_MS };
		switch (cmd) {
			case "clean":
				return {
					...base,
					task: async (log) => {
						const target = path.join(dir ?? "", ".next");
						log(`delete ${target}`);
						await fs.promises.rm(target, { recursive: true, force: true });
						return 0;
					},
				};
			case "free-port":
				return {
					...base,
					glyph: String(port),
					needsProject: false,
					task: async (log) => {
						this.markStopping(port);
						const pids = await freePort(port);
						log(pids.length ? `stopped ${pids.join(", ")} on port ${port}` : `nothing was listening on port ${port}`);
						void this.checkPorts();
						return 0;
					},
				};
			case "open":
				// Handled in onKeyDown; this spec only names the key.
				return { ...base, needsProject: false, task: async () => 0 };
			default: {
				const scripts = dir ? readScripts(dir) : {};
				const command = nextShellCommand(cmd, managerFor(s, dir), scripts, port);
				if (!command) {
					return { ...base, task: async (log) => (log("package.json has no test script"), 1) };
				}
				return { ...base, command, toggle: cmd === "dev" || cmd === "start" || cmd === "analyze" };
			}
		}
	}

	protected override idleSubtitle(_id: string, s: Settings, dir: string | undefined): string | undefined {
		const cmd = commandOf(s);
		switch (cmd) {
			case "dev":
				return `:${portOf(s)}`;
			case "start":
				return "production";
			case "typecheck":
				return "tsc";
			case "lint":
				return "eslint";
			case "install":
				return managerFor(s, dir);
			case "clean":
				return "delete .next";
			case "free-port":
				return "kill process";
			case "analyze":
				return "bundle size";
			case "test":
				return dir && !readScripts(dir).test ? "no test script" : dir ? path.basename(dir) : undefined;
			default:
				return dir ? path.basename(dir) : undefined;
		}
	}

	protected override view(id: string, s: Settings): KeyImage {
		const cmd = commandOf(s);
		const port = portOf(s);
		const notice = this.notices.get(id);
		const note = notice && Date.now() - notice.at < NOTICE_MS ? notice.text : undefined;
		const label = s.label?.trim() || LOOK[cmd].label;

		if (cmd === "open") {
			const up = this.portUp.get(port) !== undefined;
			return { kind: "shortcut", icon: "front", accent: up ? COLORS.npm : COLORS.off, title: label, subtitle: up ? `localhost:${port}` : `:${port} not running` };
		}
		if (cmd === "free-port" && !this.runs.get(id)?.result) {
			const up = this.portUp.get(port) !== undefined;
			if (!up) return { accent: COLORS.off, glyph: String(port), title: label, subtitle: "port is free" };
		}
		if (!inTerminal(s)) return super.view(id, s);

		// Terminal mode: the process lives in Antigravity, so the port says whether it is on.
		const since = this.portUp.get(port);
		const owner = this.launched.get(port);
		const mine = !owner || owner.command === cmd;
		if (since !== undefined && mine) {
			return { kind: "toggle", on: true, accent: LOOK[cmd].accent, title: label, subtitle: note ?? `:${port} · ${formatElapsed(Date.now() - since)}` };
		}
		if (owner && owner.command === cmd && Date.now() - owner.at < 90_000) {
			return { kind: "toggle", on: true, accent: LOOK[cmd].accent, title: label, subtitle: note ?? "Starting…" };
		}
		const busy = since !== undefined ? `:${port} in use` : undefined;
		return { kind: "toggle", on: false, accent: LOOK[cmd].accent, title: label, subtitle: note ?? busy ?? this.idleSubtitle(id, s, undefined) };
	}

	override async onKeyDown(ev: KeyDownEvent<Settings>): Promise<void> {
		const s = ev.payload.settings;
		this.settingsById.set(ev.action.id, s);
		const cmd = commandOf(s);
		if (cmd === "open") {
			openUrl(`http://localhost:${portOf(s)}`);
			return void (await ev.action.showOk());
		}
		if (!inTerminal(s)) return super.onKeyDown(ev);

		const port = portOf(s);
		if (await isListening(port)) {
			// On: stop whatever serves the port. No keystrokes needed, and it works even if the
			// terminal was closed or the server was started some other way.
			this.markStopping(port);
			const pids = await freePort(port);
			streamDeck.logger.info(`[${cmd}] stopped ${pids.join(", ") || "nothing"} on port ${port}`);
			this.launched.delete(port);
			await this.checkPorts();
			await (pids.length ? ev.action.showOk() : ev.action.showAlert());
			return;
		}

		const dir = this.folder(s);
		const command = nextShellCommand(cmd, managerFor(s, dir), dir ? readScripts(dir) : {}, port);
		if (!command) return void (await ev.action.showAlert());
		// Antigravity's terminal opens in the workspace, but cd anyway in case another folder is active.
		// PowerShell (the Windows default) and POSIX shells both accept `;` as a separator.
		const quoted = dir ? `'${dir.replace(/'/g, process.platform === "win32" ? "''" : "'\\''")}'` : "";
		const line = dir ? `cd ${quoted}${process.platform === "win32" ? ";" : " &&"} ${command}` : command;
		const result = await sendToApp(ANTIGRAVITY_APP, [
			{ chord: shortcut("newTerminal") },
			{ delayMs: 800 },
			{ text: line },
			{ chord: { key: "enter" } },
		]);
		if (result.ok) {
			streamDeck.logger.info(`[${cmd}] typed into Antigravity's terminal (${shortcutLabel("newTerminal")}): ${line}`);
			this.launched.set(port, { command: cmd, at: Date.now() });
			this.notices.delete(ev.action.id);
		} else {
			streamDeck.logger.warn(`[${cmd}] could not type into Antigravity: ${result.message}`);
			this.notices.set(ev.action.id, { text: noticeFor(result), at: Date.now() });
			if (result.reason === "permission" && !this.askedForAccess) {
				// Explain on first use: open the pane where the user can allow Stream Deck.
				this.askedForAccess = true;
				openAccessibilitySettings();
			}
			await ev.action.showAlert();
		}
		this.ensureTicker();
		this.refresh(ev.action.id);
	}

	/** Background servers on this port are about to be stopped on purpose: show "Stopped", not an error. */
	private markStopping(port: number): void {
		for (const [id, run] of this.runs) {
			if (run.child && portOf(this.settings(id)) === port) run.stopping = true;
		}
	}

	protected override onFirstAppear(): void {
		void this.checkPorts();
		this.portPoll = setInterval(() => void this.checkPorts(), 2000);
	}

	protected override onLastDisappear(): void {
		clearInterval(this.portPoll);
		this.portPoll = undefined;
	}

	/** Probes the ports the visible keys care about and redraws when one changes. */
	private async checkPorts(): Promise<void> {
		const ports = new Set([...this.settingsById.values()].map(portOf));
		let changed = false;
		await Promise.all(
			[...ports].map(async (port) => {
				const up = await isListening(port);
				const was = this.portUp.get(port);
				if (up && was === undefined) {
					this.portUp.set(port, Date.now());
					changed = true;
				} else if (!up && was !== undefined) {
					this.portUp.set(port, undefined);
					changed = true;
				}
			}),
		);
		// Forget terminal launches that never came up (typo, crash) or have stopped since.
		for (const [port, l] of this.launched) {
			if (this.portUp.get(port) === undefined && Date.now() - l.at > 90_000) this.launched.delete(port);
		}
		// Keep the live "on" timers and "Starting…" faces moving.
		if (changed || [...this.portUp.values()].some((v) => v !== undefined) || this.launched.size) this.refreshAll();
	}
}
