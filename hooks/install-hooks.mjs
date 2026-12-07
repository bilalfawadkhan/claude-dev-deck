// Installs (or removes) the Antigravity Dev Deck hooks in ~/.claude/settings.json.
// Library used by the plugin's "Install hooks" key and by hooks/install.mjs (CLI).
//
// The hook script is copied to ~/.claude/streamdeck/claude-hook.mjs so the command
// path stays stable when the plugin is updated or moved. Existing hooks are kept;
// only entries whose command contains HOOK_MARKER are added or removed.
// A backup of settings.json is written next to it before any change.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const HOOK_MARKER = "streamdeck/claude-hook.mjs";

export const HOOK_EVENTS = [
	"SessionStart",
	"UserPromptSubmit",
	"PreToolUse",
	"PermissionRequest",
	"PermissionDenied",
	"PostToolUse",
	"PostToolUseFailure",
	"Notification",
	"Elicitation",
	"ElicitationResult",
	"SubagentStart",
	"SubagentStop",
	"PreCompact",
	"PostCompact",
	"Stop",
	"StopFailure",
	"SessionEnd",
];

function paths(home = os.homedir()) {
	const claudeDir = path.join(home, ".claude");
	return {
		settings: path.join(claudeDir, "settings.json"),
		hookTarget: path.join(claudeDir, "streamdeck", "claude-hook.mjs"),
	};
}

/** Returns a copy of `settings` with our hooks removed. */
export function withoutOurHooks(settings) {
	const out = structuredClone(settings ?? {});
	if (!out.hooks) return out;
	for (const [event, groups] of Object.entries(out.hooks)) {
		if (!Array.isArray(groups)) continue;
		const kept = groups
			.map((g) => ({ ...g, hooks: (g.hooks ?? []).filter((h) => !String(h.command ?? "").includes(HOOK_MARKER)) }))
			.filter((g) => g.hooks.length > 0);
		if (kept.length) out.hooks[event] = kept;
		else delete out.hooks[event];
	}
	if (Object.keys(out.hooks).length === 0) delete out.hooks;
	return out;
}

/** Returns a copy of `settings` with our hooks present exactly once per event. */
export function withOurHooks(settings, hookPath) {
	const out = withoutOurHooks(settings);
	out.hooks ??= {};
	// Forward slashes so the command contains HOOK_MARKER on Windows too (node accepts them).
	const command = `node "${hookPath.replace(/\\/g, "/")}"`;
	for (const event of HOOK_EVENTS) {
		out.hooks[event] ??= [];
		out.hooks[event].push({ hooks: [{ type: "command", command, timeout: 5 }] });
	}
	return out;
}

export function isInstalled(home) {
	try {
		const { settings } = paths(home);
		return fs.readFileSync(settings, "utf8").includes(HOOK_MARKER);
	} catch {
		return false;
	}
}

/**
 * Install or uninstall. `hookSource` is the path of claude-hook.mjs to copy.
 * Returns a short message describing what happened.
 */
export function apply({ uninstall = false, hookSource, home } = {}) {
	const p = paths(home);
	let settings = {};
	let rawBefore = null;
	if (fs.existsSync(p.settings)) {
		rawBefore = fs.readFileSync(p.settings, "utf8");
		try {
			settings = rawBefore.trim() ? JSON.parse(rawBefore) : {};
		} catch (err) {
			throw new Error(`Could not parse ${p.settings}: ${err.message}. Fix it and try again; nothing was changed.`);
		}
	}

	const next = uninstall ? withoutOurHooks(settings) : withOurHooks(settings, p.hookTarget);

	if (!uninstall) {
		fs.mkdirSync(path.dirname(p.hookTarget), { recursive: true });
		fs.copyFileSync(hookSource, p.hookTarget);
	}
	fs.mkdirSync(path.dirname(p.settings), { recursive: true });
	if (rawBefore !== null) fs.writeFileSync(`${p.settings}.devdeck-backup`, rawBefore);
	fs.writeFileSync(p.settings, `${JSON.stringify(next, null, 2)}\n`);

	return uninstall
		? `Removed Dev Deck hooks from ${p.settings}`
		: `Installed Dev Deck hooks for ${HOOK_EVENTS.length} events in ${p.settings}. Restart open Claude Code sessions to pick them up.`;
}
