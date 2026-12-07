import { action } from "@elgato/streamdeck";
import path from "node:path";

import { detectManager, scriptCommand, type Manager } from "../lib/next-commands";
import { COLORS } from "../lib/render";
import { CommandKey, type CommandSpec } from "./command-key";

export { detectManager, scriptCommand };

type Settings = {
	cwd?: string;
	script?: "dev" | "build" | "test" | "lint" | "format" | "typecheck" | "install" | "custom";
	customScript?: string;
	manager?: "auto" | Manager;
	label?: string;
};

const LONG_RUNNING = new Set(["dev", "start", "watch", "serve"]);

const GLYPHS: Record<string, string> = {
	dev: "DEV",
	build: "BLD",
	test: "TST",
	lint: "LNT",
	format: "FMT",
	typecheck: "TSC",
	install: "INS",
};

/** One-press package.json scripts: dev, build, test, lint... with pass/fail on the key. */
@action({ UUID: "dev.antigravity.devdeck.script" })
export class PackageScriptAction extends CommandKey<Settings> {
	protected spec(s: Settings, dir: string | undefined): CommandSpec | undefined {
		const script = s.script === "custom" ? s.customScript?.trim() : (s.script ?? "test");
		if (!script || !/^[\w:.@/-]+$/.test(script)) return undefined;
		const manager = !s.manager || s.manager === "auto" ? (dir ? detectManager(dir) : "npm") : s.manager;
		return {
			command: scriptCommand(manager, script),
			needsProject: true,
			label: s.label?.trim() || script,
			glyph: GLYPHS[script] ?? manager,
			accent: COLORS.npm,
			toggle: LONG_RUNNING.has(script),
			timeoutMs: 30 * 60 * 1000,
		};
	}

	protected override idleSubtitle(_id: string, _s: Settings, dir: string | undefined): string | undefined {
		return dir ? path.basename(dir) : undefined;
	}
}
