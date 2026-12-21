import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { describeTool, reduce } from "../hooks/claude-hook.mjs";
import { apply, HOOK_EVENTS, HOOK_MARKER, refresh, withOurHooks, withoutOurHooks } from "../hooks/install-hooks.mjs";
import { refresh as refreshAgy } from "../hooks/install-antigravity-hooks.mjs";

const base = { session_id: "abc", cwd: "/work/shop-api", transcript_path: "/t.jsonl" };

test("a turn goes idle -> working -> waiting -> working -> idle", () => {
	let s = reduce(undefined, { ...base, hook_event_name: "SessionStart", source: "startup", model: "claude-x" }, 1);
	assert.equal(s.state, "idle");
	assert.equal(s.project, "shop-api");
	s = reduce(s, { ...base, hook_event_name: "UserPromptSubmit", prompt: "fix the failing test" }, 2);
	assert.equal(s.state, "working");
	assert.equal(s.prompt, "fix the failing test");
	s = reduce(s, { ...base, hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "npm test" } }, 3);
	assert.equal(s.detail, "npm test");
	assert.equal(s.toolCount, 1);
	s = reduce(s, { ...base, hook_event_name: "PermissionRequest", tool_name: "Bash" }, 4);
	assert.equal(s.state, "waiting");
	assert.equal(s.stateSince, 4);
	s = reduce(s, { ...base, hook_event_name: "PostToolUse", tool_name: "Bash" }, 5);
	assert.equal(s.state, "working");
	s = reduce(s, { ...base, hook_event_name: "Stop", last_assistant_message: "All green." }, 6);
	assert.equal(s.state, "idle");
	assert.equal(s.lastMessage, "All green.");
	assert.equal(reduce(s, { ...base, hook_event_name: "SessionEnd" }, 7), null);
});

test("notifications: permission waits, idle_prompt stays idle, others ignored", () => {
	const s0 = reduce(undefined, { ...base, hook_event_name: "Stop" }, 1);
	assert.equal(reduce(s0, { ...base, hook_event_name: "Notification", notification_type: "permission_prompt", message: "Claude needs your permission to use Bash" }, 2).state, "waiting");
	assert.equal(reduce(s0, { ...base, hook_event_name: "Notification", notification_type: "idle_prompt" }, 2).detail, "Waiting for you");
	assert.equal(reduce(s0, { ...base, hook_event_name: "Notification", notification_type: "auth_success" }, 2).state, "idle");
});

test("tool descriptions are short", () => {
	assert.equal(describeTool("Edit", { file_path: "/a/b/cart.ts" }), "cart.ts");
	assert.equal(describeTool("Bash", { command: "x".repeat(200) }).length, 60);
	assert.equal(describeTool("SomethingNew", {}), "");
});

test("installer keeps user hooks and is idempotent", () => {
	const user = { model: "opus", hooks: { Stop: [{ hooks: [{ type: "command", command: "say done" }] }] } };
	const once = withOurHooks(user, "/h/.claude/streamdeck/claude-hook.mjs");
	const twice = withOurHooks(once, "/h/.claude/streamdeck/claude-hook.mjs");
	assert.deepEqual(once, twice);
	assert.equal(once.model, "opus");
	assert.equal(once.hooks.Stop.length, 2);
	assert.equal(Object.keys(once.hooks).length, HOOK_EVENTS.length);
	assert.deepEqual(withoutOurHooks(once), user);
});

test("installer end to end in a temp home, then the hook writes and removes a state file", () => {
	const home = fs.mkdtempSync(path.join(os.tmpdir(), "devdeck-home-"));
	fs.mkdirSync(path.join(home, ".claude"));
	fs.writeFileSync(path.join(home, ".claude", "settings.json"), JSON.stringify({ theme: "dark" }));
	apply({ home, hookSource: path.resolve("hooks/claude-hook.mjs") });
	const settings = JSON.parse(fs.readFileSync(path.join(home, ".claude", "settings.json"), "utf8"));
	assert.equal(settings.theme, "dark");
	assert.ok(settings.hooks.PreToolUse[0].hooks[0].command.includes(HOOK_MARKER));
	assert.ok(fs.existsSync(path.join(home, ".claude", "settings.json.devdeck-backup")));

	const hook = path.join(home, ".claude", "streamdeck", "claude-hook.mjs");
	const stateDir = path.join(home, "state");
	const run = (ev) => execFileSync("node", [hook], { input: JSON.stringify(ev), env: { ...process.env, DEV_DECK_STATE_DIR: stateDir } });
	assert.equal(run({ ...base, hook_event_name: "UserPromptSubmit", prompt: "hi" }).length, 0, "hook must not print");
	const state = JSON.parse(fs.readFileSync(path.join(stateDir, "abc.json"), "utf8"));
	assert.equal(state.state, "working");
	run({ ...base, hook_event_name: "SessionEnd" });
	assert.equal(fs.existsSync(path.join(stateDir, "abc.json")), false);
	run("not json"); // must not throw

	apply({ home, uninstall: true });
	const after = JSON.parse(fs.readFileSync(path.join(home, ".claude", "settings.json"), "utf8"));
	assert.deepEqual(after, { theme: "dark" });
});

test("refresh updates stale installed copies and nothing else", () => {
	const home = fs.mkdtempSync(path.join(os.tmpdir(), "devdeck-home-"));
	const hookSource = path.resolve("hooks/claude-hook.mjs");
	assert.deepEqual(refresh({ home, hookSource }), [], "nothing installed: nothing to refresh");

	apply({ home, hookSource });
	const settingsFile = path.join(home, ".claude", "settings.json");
	const settingsBefore = fs.readFileSync(settingsFile, "utf8");
	assert.deepEqual(refresh({ home, hookSource }), [], "fresh copies are left alone");

	const statusline = path.join(home, ".claude", "streamdeck", "claude-statusline.mjs");
	fs.writeFileSync(statusline, "// old version\n");
	assert.deepEqual(refresh({ home, hookSource }), ["claude-statusline.mjs"]);
	assert.equal(fs.readFileSync(statusline, "utf8"), fs.readFileSync(path.resolve("hooks/claude-statusline.mjs"), "utf8"));
	assert.equal(fs.readFileSync(settingsFile, "utf8"), settingsBefore, "settings.json is not touched");

	// Someone else's status line: our copy is not refreshed.
	fs.writeFileSync(settingsFile, JSON.stringify({ ...JSON.parse(settingsBefore), statusLine: { type: "command", command: "my-line" } }));
	fs.writeFileSync(statusline, "// old version\n");
	assert.deepEqual(refresh({ home, hookSource }), []);
});

test("antigravity refresh does nothing when the hook is not installed", () => {
	const home = fs.mkdtempSync(path.join(os.tmpdir(), "devdeck-home-"));
	assert.deepEqual(refreshAgy({ home, hookSource: path.resolve("hooks/antigravity-hook.mjs") }), []);
});
