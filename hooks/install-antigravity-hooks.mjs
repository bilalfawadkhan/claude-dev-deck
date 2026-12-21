// Installs (or removes) the Dev Deck for Claude Code hooks in ~/.gemini/config/hooks.json, the
// user-global hooks file that the Antigravity desktop app, IDE and agy CLI all read.
// Library used by the plugin's Antigravity keys and by hooks/install.mjs (CLI).
//
// hooks.json maps hook group names to groups (there is no "hooks" wrapper). We own exactly
// one group, GROUP, and never touch the others. Tool events take matcher groups; the other
// events take a flat list of handlers:
//
//   { "claude-dev-deck": {
//       "SessionStart": [ { "type": "command", "command": "node \".../antigravity-hook.mjs\" SessionStart", "timeout": 5 } ],
//       "PreToolUse":   [ { "matcher": "*", "hooks": [ { "type": "command", "command": "...", "timeout": 5 } ] } ],
//       ... } }
//
// The hook script is copied to ~/.gemini/streamdeck/antigravity-hook.mjs so the command path
// stays stable across plugin updates. A backup of hooks.json is written before any change.
//
// A failing PreToolUse hook may block the agent's tool calls, so the installer only writes a
// command whose node it has found, and runs the hook once with it before saving anything.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const GROUP = "claude-dev-deck";
/** Group names used by older versions: removed on install or uninstall, and still count as installed. */
export const LEGACY_GROUPS = ["antigravity-dev-deck"];
export const HOOK_MARKER = "streamdeck/antigravity-hook.mjs";
export const TOOL_EVENTS = ["PreToolUse", "PostToolUse"];
export const HOOK_EVENTS = ["SessionStart", "PreInvocation", "PreToolUse", "PostToolUse", "PostInvocation", "Stop"];

function paths(home = os.homedir()) {
	return {
		hooksFile: path.join(home, ".gemini", "config", "hooks.json"),
		hookTarget: path.join(home, ".gemini", "streamdeck", "antigravity-hook.mjs"),
	};
}

/**
 * How the hook command should start node.
 *   Windows: plain `node` when it is on PATH (GUI apps inherit the user's PATH, and an
 *            unquoted program name works in cmd, PowerShell and bash alike).
 *   macOS/Linux: the absolute path from the user's login shell, because apps started from
 *            the Dock get a minimal PATH without Homebrew, nvm or volta.
 * Returns { program, binary } (program goes in the command, binary is used for the check),
 * or undefined when no node was found.
 */
export function findNode() {
	try {
		if (process.platform === "win32") {
			const out = execFileSync("where", ["node"], { encoding: "utf8", windowsHide: true, timeout: 10_000 });
			const first = out.split(/\r?\n/).find((l) => l.trim().toLowerCase().endsWith("node.exe"));
			return first ? { program: "node", binary: first.trim() } : undefined;
		}
		const shell = process.env.SHELL || (process.platform === "darwin" ? "/bin/zsh" : "/bin/bash");
		const out = execFileSync(shell, ["-l", "-c", "command -v node"], { encoding: "utf8", timeout: 10_000 });
		const bin = out.trim().split("\n").pop()?.trim();
		return bin && path.isAbsolute(bin) ? { program: `"${bin}"`, binary: bin } : undefined;
	} catch {
		return undefined;
	}
}

/** The command line for one event. Forward slashes keep HOOK_MARKER matchable on Windows. */
export function hookCommand(program, hookPath, event) {
	return `${program} "${hookPath.replace(/\\/g, "/")}" ${event}`;
}

/** Our group for the given node program and hook path. */
export function ourGroup(program, hookPath) {
	const group = {};
	for (const event of HOOK_EVENTS) {
		const handler = { type: "command", command: hookCommand(program, hookPath, event), timeout: 5 };
		group[event] = TOOL_EVENTS.includes(event) ? [{ matcher: "*", hooks: [handler] }] : [handler];
	}
	return group;
}

/** Returns a copy of the hooks config without our group. */
export function withoutOurHooks(config) {
	const out = structuredClone(config ?? {});
	for (const g of [GROUP, ...LEGACY_GROUPS]) delete out[g];
	return out;
}

/** Returns a copy of the hooks config with our group (replacing an older copy of it). */
export function withOurHooks(config, program, hookPath) {
	return { ...withoutOurHooks(config), [GROUP]: ourGroup(program, hookPath) };
}

export function isInstalled(home) {
	try {
		const config = JSON.parse(fs.readFileSync(paths(home).hooksFile, "utf8"));
		return [GROUP, ...LEGACY_GROUPS].some((g) => JSON.stringify(config?.[g] ?? "").includes(HOOK_MARKER));
	} catch {
		return false;
	}
}

/** Runs the installed hook once with a fake PreToolUse event; throws unless it answers "allow". */
function checkHook(binary, hookPath) {
	const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "devdeck-agy-check-"));
	try {
		const out = execFileSync(binary, [hookPath, "PreToolUse"], {
			input: JSON.stringify({ conversationId: "install-check", toolCall: { id: "1", name: "check", args: {} } }),
			env: { ...process.env, DEV_DECK_AGY_STATE_DIR: stateDir },
			encoding: "utf8",
			windowsHide: true,
			timeout: 10_000,
		});
		if (out.trim() !== '{"decision":"allow"}') throw new Error(`unexpected output: ${out.trim().slice(0, 80)}`);
	} finally {
		fs.rmSync(stateDir, { recursive: true, force: true });
	}
}

/**
 * Install or uninstall. `hookSource` is the antigravity-hook.mjs to copy. `node` overrides
 * node detection ({ program, binary }), for tests. Returns a short message.
 */
export function apply({ uninstall = false, hookSource, home, node } = {}) {
	const p = paths(home);
	let config = {};
	let rawBefore = null;
	if (fs.existsSync(p.hooksFile)) {
		rawBefore = fs.readFileSync(p.hooksFile, "utf8");
		try {
			config = rawBefore.trim() ? JSON.parse(rawBefore) : {};
		} catch (err) {
			throw new Error(`Could not parse ${p.hooksFile}: ${err.message}. Fix it and try again; nothing was changed.`);
		}
		if (!config || typeof config !== "object" || Array.isArray(config)) {
			throw new Error(`${p.hooksFile} is not a JSON object; nothing was changed.`);
		}
	}

	let next;
	if (uninstall) {
		next = withoutOurHooks(config);
	} else {
		const found = node ?? findNode();
		if (!found) {
			throw new Error("Node.js was not found, so the Antigravity hook could not be installed. Install Node.js (nodejs.org) and try again.");
		}
		fs.mkdirSync(path.dirname(p.hookTarget), { recursive: true });
		fs.copyFileSync(hookSource, p.hookTarget);
		try {
			checkHook(found.binary, p.hookTarget);
		} catch (err) {
			throw new Error(`The Antigravity hook did not run correctly with ${found.binary} (${err.message}); hooks.json was not changed.`);
		}
		next = withOurHooks(config, found.program, p.hookTarget);
	}

	fs.mkdirSync(path.dirname(p.hooksFile), { recursive: true });
	if (rawBefore !== null) fs.writeFileSync(`${p.hooksFile}.devdeck-backup`, rawBefore);
	fs.writeFileSync(p.hooksFile, `${JSON.stringify(next, null, 2)}\n`);

	return uninstall
		? `Removed Dev Deck hooks from ${p.hooksFile}`
		: `Installed Dev Deck hooks for ${HOOK_EVENTS.length} Antigravity events in ${p.hooksFile}. Start a new Antigravity conversation to pick them up.`;
}

/**
 * Brings the copied hook in ~/.gemini/streamdeck/ up to date with the plugin's own, so a
 * plugin update reaches a hook installed by an older version. Only an existing copy is
 * replaced; hooks.json is never touched. Returns the names of the files that were updated.
 */
export function refresh({ hookSource, home } = {}) {
	const { hookTarget } = paths(home);
	if (!hookSource || !isInstalled(home) || !fs.existsSync(hookSource) || !fs.existsSync(hookTarget)) return [];
	const want = fs.readFileSync(hookSource);
	if (want.equals(fs.readFileSync(hookTarget))) return [];
	fs.writeFileSync(hookTarget, want);
	return ["antigravity-hook.mjs"];
}
