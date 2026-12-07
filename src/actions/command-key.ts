import streamDeck, { type KeyDownEvent } from "@elgato/streamdeck";
import type { JsonObject } from "@elgato/utils";
import type { ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { activeProject } from "../lib/project";
import { COLORS, type KeyImage } from "../lib/render";
import { formatDuration, formatElapsed, killTree, startCommand } from "../lib/shell";
import { LiveAction } from "./live-action";

/** Work done inside the plugin instead of a shell (delete a folder, free a port...). Returns an exit code. */
export type Task = (log: (line: string) => void) => Promise<number>;

export type CommandSpec = {
	/** Shell command. Either this or `task`. */
	command?: string;
	task?: Task;
	label: string;
	glyph: string;
	accent: string;
	/** Runs in the project folder; without one the key asks for a folder instead of using ~. */
	needsProject?: boolean;
	/** Long-running (dev server, watch): press starts, press again stops. */
	toggle?: boolean;
	/** Skip the OK face after success (the live idle face already shows the result). */
	quietSuccess?: boolean;
	/** Give up after this long (ignored for toggle commands). */
	timeoutMs?: number;
};

type RunState = {
	child?: ChildProcess;
	startedAt?: number;
	stopping?: boolean;
	result?: { ok: boolean; code: number | null; ms: number; at: number; stopped?: boolean };
};

const RESULT_OK_MS = 10_000;
const RESULT_FAIL_MS = 60_000;

/** Where the last output of each key is written, so you can open it after a failure. */
export const LOG_DIR = path.join(os.tmpdir(), "antigravity-dev-deck");

type FolderSettings = { cwd?: string };

/**
 * A key that runs a shell command (or an in-plugin task) on press and shows live progress
 * and the result. Subclasses turn their settings into a CommandSpec.
 *
 * Commands run in the active project folder: the key's folder setting, else the latest
 * Antigravity conversation's workspace, else the latest Claude Code session's folder.
 */
export abstract class CommandKey<T extends JsonObject & FolderSettings> extends LiveAction<T> {
	protected runs = new Map<string, RunState>();
	private ticker?: NodeJS.Timeout;

	/** `dir` is the resolved project folder, or undefined when none is known. */
	protected abstract spec(settings: T, dir: string | undefined): CommandSpec | undefined;

	/** The project folder for a key's settings. */
	protected folder(settings: T): string | undefined {
		return activeProject(typeof settings.cwd === "string" ? settings.cwd : undefined)?.dir;
	}

	/** Extra live info for the idle key, e.g. git branch. */
	protected idleSubtitle(_id: string, _settings: T, _dir: string | undefined): string | undefined {
		return undefined;
	}

	/** Called after a run finishes (e.g. refresh git status). */
	protected afterRun(_id: string, _settings: T): void {}

	protected override view(id: string, settings: T): KeyImage {
		const dir = this.folder(settings);
		const spec = this.spec(settings, dir);
		if (!spec) return { accent: COLORS.off, glyph: "?", title: "Set up", subtitle: "Open settings" };
		const run = this.runs.get(id);
		if (run?.startedAt) {
			const elapsed = formatElapsed(Date.now() - run.startedAt);
			// Toggles (dev servers) show a lit switch; one-off commands spin with a live timer.
			return spec.toggle
				? { kind: "toggle", on: true, accent: spec.accent, title: spec.label, subtitle: `On · ${elapsed}` }
				: { kind: "status", state: "working", accent: spec.accent, title: spec.label, subtitle: elapsed };
		}
		const r = run?.result;
		// Show the result for a while (failures longer), then go back to the live idle face.
		if (r && !(r.ok && spec.quietSuccess) && Date.now() - r.at < (r.ok ? RESULT_OK_MS : RESULT_FAIL_MS)) {
			if (r.stopped) {
				return spec.toggle
					? { kind: "toggle", on: false, accent: spec.accent, title: spec.label, subtitle: "Stopped" }
					: { accent: spec.accent, glyph: spec.glyph, title: spec.label, subtitle: "Stopped" };
			}
			return {
				accent: r.ok ? COLORS.idle : COLORS.error,
				glyph: r.ok ? "OK" : `E${r.code ?? "?"}`,
				title: spec.label,
				subtitle: formatDuration(r.ms),
			};
		}
		if (spec.needsProject && !dir) return { accent: COLORS.off, glyph: spec.glyph, title: spec.label, subtitle: "Set folder" };
		const subtitle = this.idleSubtitle(id, settings, dir);
		if (spec.toggle) return { kind: "toggle", on: false, accent: spec.accent, title: spec.label, subtitle: subtitle ?? "Off" };
		return { accent: spec.accent, glyph: spec.glyph, title: spec.label, subtitle };
	}

	override async onKeyDown(ev: KeyDownEvent<T>): Promise<void> {
		const id = ev.action.id;
		this.settingsById.set(id, ev.payload.settings);
		const run = this.runs.get(id) ?? {};
		if (run.startedAt) {
			// Second press stops a running command (dev server, stuck test run...). Tasks just finish.
			if (run.child) {
				run.stopping = true;
				killTree(run.child);
			}
			return;
		}
		const dir = this.folder(ev.payload.settings);
		const spec = this.spec(ev.payload.settings, dir);
		if (!spec || (spec.needsProject && !dir)) {
			streamDeck.logger.warn(`[${spec?.label ?? "command"}] ${spec ? "no project folder: set one in the key settings" : "not set up"}`);
			await ev.action.showAlert();
			return;
		}
		this.start(id, spec, ev.payload.settings, dir);
	}

	protected start(id: string, spec: CommandSpec, settings: T, dir: string | undefined): void {
		const logFile = path.join(LOG_DIR, `${id}.log`);
		fs.mkdirSync(LOG_DIR, { recursive: true });
		const log = fs.createWriteStream(logFile);
		log.write(`$ ${spec.command ?? spec.label}\n# cwd: ${dir || "~"}\n# ${new Date().toISOString()}\n\n`);
		const state: RunState = { startedAt: Date.now() };
		this.runs.set(id, state);
		streamDeck.logger.info(`run [${spec.label}] ${spec.command ?? "(task)"} in ${dir || "~"} (log: ${logFile})`);

		let finished = false;
		const finish = (code: number | null, signal?: NodeJS.Signals | null) => {
			if (finished) return;
			finished = true;
			clearTimeout(timer);
			const ms = Date.now() - (state.startedAt ?? Date.now());
			const stopped = !!state.stopping;
			log.end(`\n# exit ${code ?? signal} after ${formatDuration(ms)}\n`);
			this.runs.set(id, { result: { ok: code === 0, code, ms, at: Date.now(), stopped } });
			this.afterRun(id, settings);
			this.refresh(id);
			this.flash(id, code === 0 || !!stopped);
		};
		let timer: NodeJS.Timeout | undefined;

		if (spec.task) {
			spec
				.task((line) => log.write(`${line}\n`))
				.then((code) => finish(code))
				.catch((err) => {
					log.write(`\n# ${err}\n`);
					finish(-1);
				});
		} else {
			const child = startCommand(spec.command ?? "", dir);
			state.child = child;
			child.stdout?.pipe(log, { end: false });
			child.stderr?.pipe(log, { end: false });
			if (!spec.toggle && spec.timeoutMs) {
				timer = setTimeout(() => {
					log.write(`\n# timed out after ${formatDuration(spec.timeoutMs!)}\n`);
					killTree(child);
				}, spec.timeoutMs);
			}
			child.on("error", (err) => {
				log.write(`\n# ${err}\n`);
				finish(-1);
			});
			child.on("close", (code, signal) => finish(code, signal));
		}

		this.ensureTicker();
		this.refresh(id);
	}

	protected flash(id: string, ok: boolean): void {
		for (const a of this.actions) {
			if (a.id === id && a.isKey()) void (ok ? a.showOk() : a.showAlert());
		}
	}

	/** Redraw once a second while something is running or a result is showing. */
	protected ensureTicker(): void {
		if (this.ticker) return;
		this.ticker = setInterval(() => {
			const busy = [...this.runs.values()].some((r) => r.startedAt || (r.result && Date.now() - r.result.at < RESULT_FAIL_MS + 1000));
			this.refreshAll();
			if (!busy) {
				clearInterval(this.ticker);
				this.ticker = undefined;
			}
		}, 1000);
	}

	/** Stops everything this action started (used on plugin shutdown). */
	stopAll(): void {
		for (const r of this.runs.values()) if (r.child) killTree(r.child);
	}
}
