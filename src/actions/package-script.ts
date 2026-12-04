import { action } from "@elgato/streamdeck";
import fs from "node:fs";
import path from "node:path";

import { COLORS } from "../lib/render";
import { resolveCwd } from "../lib/shell";
import { CommandKey, type CommandSpec } from "./command-key";

type Manager = "npm" | "pnpm" | "yarn" | "bun";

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

/** Picks the package manager from the lockfile in the project folder. */
export function detectManager(dir: string): Manager {
	const has = (f: string) => fs.existsSync(path.join(dir, f));
	if (has("bun.lockb") || has("bun.lock")) return "bun";
	if (has("pnpm-lock.yaml")) return "pnpm";
	if (has("yarn.lock")) return "yarn";
	return "npm";
}

export function scriptCommand(manager: Manager, script: string): string {
	if (script === "install") return `${manager} install`;
	if (manager === "npm" && script === "test") return "npm test";
	if (manager === "yarn") return `yarn ${script}`;
	return `${manager} run ${script}`;
}

/** One-press package.json scripts: dev, build, test, lint... with pass/fail on the key. */
@action({ UUID: "dev.antigravity.devdeck.script" })
export class PackageScriptAction extends CommandKey<Settings> {
	protected spec(s: Settings): CommandSpec | undefined {
		const script = s.script === "custom" ? s.customScript?.trim() : (s.script ?? "test");
		if (!script || !/^[\w:.@/-]+$/.test(script)) return undefined;
		const dir = resolveCwd(s.cwd);
		const manager = !s.manager || s.manager === "auto" ? detectManager(dir) : s.manager;
		return {
			command: scriptCommand(manager, script),
			cwd: s.cwd,
			label: s.label?.trim() || script,
			glyph: GLYPHS[script] ?? manager,
			accent: COLORS.npm,
			toggle: LONG_RUNNING.has(script),
			timeoutMs: 30 * 60 * 1000,
		};
	}

	protected override idleSubtitle(_id: string, s: Settings): string | undefined {
		return s.cwd ? path.basename(resolveCwd(s.cwd)) : undefined;
	}
}
