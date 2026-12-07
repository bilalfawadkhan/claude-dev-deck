/**
 * Package manager detection and the shell commands behind the Next.js keys (Next.js 16):
 *   - scripts run through the project's package manager, picked from the lockfile;
 *   - lint runs `eslint .` directly, because `next lint` is gone in Next.js 16;
 *   - typecheck runs `next typegen && tsc --noEmit`;
 *   - Turbopack is the default, so no --turbopack flags.
 *
 * Plain erasable TypeScript with only Node imports, so tests can import it directly.
 */
import fs from "node:fs";
import path from "node:path";

export type Manager = "npm" | "pnpm" | "yarn" | "bun";

const LOCKFILES: [string, Manager][] = [
	["bun.lock", "bun"],
	["bun.lockb", "bun"],
	["pnpm-lock.yaml", "pnpm"],
	["yarn.lock", "yarn"],
	["package-lock.json", "npm"],
];

/** Picks the package manager from the nearest lockfile, walking up for monorepos. Defaults to npm. */
export function detectManager(dir: string): Manager {
	let current = path.resolve(dir);
	for (let i = 0; i < 6; i++) {
		for (const [file, manager] of LOCKFILES) if (fs.existsSync(path.join(current, file))) return manager;
		const parent = path.dirname(current);
		if (parent === current) break;
		current = parent;
	}
	return "npm";
}

/** Runs a package.json script, passing extra arguments through. */
export function scriptCommand(manager: Manager, script: string, args = ""): string {
	const extra = args ? (manager === "npm" ? ` -- ${args}` : ` ${args}`) : "";
	if (script === "install") return `${manager} install`;
	if (manager === "npm" && script === "test") return `npm test${extra}`;
	if (manager === "yarn") return `yarn ${script}${extra}`;
	return `${manager} run ${script}${extra}`;
}

/** Runs a binary installed in the project (next, eslint, tsc). */
export function execCommand(manager: Manager, bin: string): string {
	switch (manager) {
		case "pnpm":
			return `pnpm exec ${bin}`;
		case "yarn":
			return `yarn ${bin}`;
		case "bun":
			return `bun x ${bin}`;
		default:
			return `npx --no ${bin}`;
	}
}

export function readScripts(dir: string): Record<string, string> {
	try {
		const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
		return pkg && typeof pkg.scripts === "object" && pkg.scripts ? pkg.scripts : {};
	} catch {
		return {};
	}
}

export const NEXT_COMMANDS = ["dev", "start", "build", "typecheck", "lint", "test", "install", "clean", "open", "free-port", "analyze"] as const;
export type NextCommand = (typeof NEXT_COMMANDS)[number];

/** Commands whose process runs in Antigravity's terminal by default (the "Mix" option). */
export const TERMINAL_COMMANDS = new Set<NextCommand>(["dev", "start"]);

/**
 * The shell command for a Next.js key, or undefined when the command does not run a shell
 * command (clean, open, free-port) or cannot run here (test with no test script).
 */
export function nextShellCommand(cmd: NextCommand, manager: Manager, scripts: Record<string, string>, port = 3000): string | undefined {
	const portArg = port !== 3000 ? `-p ${port}` : "";
	const next = (sub: string, args = "") => `${execCommand(manager, `next ${sub}`)}${args ? ` ${args}` : ""}`;
	switch (cmd) {
		case "dev":
		case "start":
			return scripts[cmd] ? scriptCommand(manager, cmd, portArg) : next(cmd, portArg);
		case "build":
			return scripts.build ? scriptCommand(manager, "build") : next("build");
		case "typecheck":
			return `${next("typegen")} && ${execCommand(manager, "tsc --noEmit")}`;
		case "lint":
			return execCommand(manager, "eslint .");
		case "test":
			return scripts.test ? scriptCommand(manager, "test") : undefined;
		case "install":
			return `${manager} install`;
		case "analyze":
			// Turbopack bundle analyzer in Next.js 16.1+. (guess)
			return next("experimental-analyze");
		default:
			return undefined;
	}
}
