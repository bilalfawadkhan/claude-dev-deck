// Installs (or removes) the Dev Deck for Claude Code hooks in ~/.claude/settings.json.
// Library used by the plugin's "Install hooks" key and by hooks/install.mjs (CLI).
//
// The hook script is copied to ~/.claude/streamdeck/claude-hook.mjs so the command
// path stays stable when the plugin is updated or moved. Existing hooks are kept;
// only entries whose command contains HOOK_MARKER are added or removed.
// A backup of settings.json is written next to it before any change.
//
// It also sets Claude Code's status line to claude-statusline.mjs, which passes plan usage
// (the 5-hour and weekly limits) to the Plan limit key, but only when no status line is set:
// someone else's status line is never replaced.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const HOOK_MARKER = "streamdeck/claude-hook.mjs";
export const STATUSLINE_MARKER = "streamdeck/claude-statusline.mjs";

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
		statuslineTarget: path.join(claudeDir, "streamdeck", "claude-statusline.mjs"),
	};
}

const isOurStatusLine = (settings) => String(settings?.statusLine?.command ?? "").includes(STATUSLINE_MARKER);

/** Returns a copy of `settings` with our hooks and status line removed. */
export function withoutOurHooks(settings) {
	const out = structuredClone(settings ?? {});
	if (isOurStatusLine(out)) delete out.statusLine;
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

/** Forward slashes so the command contains the marker on Windows too (node accepts them). */
const nodeCommand = (file) => `node "${file.replace(/\\/g, "/")}"`;

/**
 * Returns a copy of `settings` with our hooks present exactly once per event, plus our
 * status line when `statuslinePath` is given and no other status line is set.
 */
export function withOurHooks(settings, hookPath, statuslinePath) {
	const keepOther = settings?.statusLine && !isOurStatusLine(settings);
	const out = withoutOurHooks(settings);
	if (statuslinePath && !keepOther) out.statusLine = { type: "command", command: nodeCommand(statuslinePath), padding: 0 };
	out.hooks ??= {};
	const command = nodeCommand(hookPath);
	for (const event of HOOK_EVENTS) {
		out.hooks[event] ??= [];
		out.hooks[event].push({ hooks: [{ type: "command", command, timeout: 5 }] });
	}
	return out;
}

/** "ours", "other" (someone else's status line, left alone) or "none". */
export function statusLineState(home) {
	try {
		const settings = JSON.parse(fs.readFileSync(paths(home).settings, "utf8"));
		if (!settings?.statusLine) return "none";
		return isOurStatusLine(settings) ? "ours" : "other";
	} catch {
		return "none";
	}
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
 * Install or uninstall. `hookSource` is the path of claude-hook.mjs to copy;
 * claude-statusline.mjs is taken from the same folder.
 * Returns a short message describing what happened.
 */
export function apply({ uninstall = false, hookSource, home } = {}) {
	const p = paths(home);
	const statuslineSource = hookSource && path.join(path.dirname(hookSource), "claude-statusline.mjs");
	const withStatusLine = !!statuslineSource && fs.existsSync(statuslineSource);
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

	const next = uninstall ? withoutOurHooks(settings) : withOurHooks(settings, p.hookTarget, withStatusLine ? p.statuslineTarget : undefined);

	if (!uninstall) {
		fs.mkdirSync(path.dirname(p.hookTarget), { recursive: true });
		fs.copyFileSync(hookSource, p.hookTarget);
		if (withStatusLine) fs.copyFileSync(statuslineSource, p.statuslineTarget);
	}
	fs.mkdirSync(path.dirname(p.settings), { recursive: true });
	if (rawBefore !== null) fs.writeFileSync(`${p.settings}.devdeck-backup`, rawBefore);
	fs.writeFileSync(p.settings, `${JSON.stringify(next, null, 2)}\n`);

	if (uninstall) return `Removed Dev Deck hooks from ${p.settings}`;
	const plan = !withStatusLine
		? ""
		: isOurStatusLine(next)
			? " Plan usage comes from the Dev Deck status line."
			: " Your own status line was kept, so the Plan limit key has no data.";
	return `Installed Dev Deck hooks for ${HOOK_EVENTS.length} events in ${p.settings}.${plan} Restart open Claude Code sessions to pick them up.`;
}

/** Copies `source` over `target` when the target exists and its bytes differ. */
function refreshCopy(source, target) {
	if (!source || !fs.existsSync(source) || !fs.existsSync(target)) return false;
	const want = fs.readFileSync(source);
	if (want.equals(fs.readFileSync(target))) return false;
	fs.writeFileSync(target, want);
	return true;
}

/**
 * Brings the copied scripts in ~/.claude/streamdeck/ up to date with the plugin's own, so a
 * plugin update reaches hooks that were installed by an older version. Only copies that
 * already exist are replaced (the status line only while it is ours); settings.json is
 * never touched. Returns the names of the files that were updated.
 */
export function refresh({ hookSource, home } = {}) {
	const p = paths(home);
	if (!hookSource || !isInstalled(home)) return [];
	const updated = [];
	if (refreshCopy(hookSource, p.hookTarget)) updated.push("claude-hook.mjs");
	if (statusLineState(home) === "ours" && refreshCopy(path.join(path.dirname(hookSource), "claude-statusline.mjs"), p.statuslineTarget)) updated.push("claude-statusline.mjs");
	return updated;
}
