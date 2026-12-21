import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { describeTool, reduce, responseFor } from "../hooks/antigravity-hook.mjs";
import { apply, GROUP, HOOK_EVENTS, isInstalled, LEGACY_GROUPS, withOurHooks, withoutOurHooks } from "../hooks/install-antigravity-hooks.mjs";
import { effective, NEEDS_YOU_AFTER_MS, rank, STALE_WAITING_MS, STALE_WORKING_MS } from "../src/lib/antigravity-state.ts";

const HOOK = path.resolve("hooks/antigravity-hook.mjs");
const base = { conversationId: "c1", workspacePaths: ["/work/shop-api"], cwd: "/work/shop-api", modelName: "gemini-x" };
const call = (id, name, args) => ({ toolCall: { id, name, args } });

test("a turn: idle -> working -> tool -> done", () => {
	let s = reduce(undefined, "SessionStart", base, 1);
	assert.equal(s.state, "idle");
	assert.equal(s.project, "shop-api");
	s = reduce(s, "PreInvocation", { ...base, lastUserInput: "fix the cart" }, 2);
	assert.equal(s.state, "working");
	assert.equal(s.prompt, "fix the cart");
	s = reduce(s, "PreToolUse", { ...base, ...call("t1", "run_command", { CommandLine: "npm test" }) }, 3);
	assert.equal(s.detail, "npm test");
	assert.deepEqual(s.pendingTool, { id: "t1", name: "run_command", detail: "npm test", at: 3 });
	s = reduce(s, "PostToolUse", { ...base, ...call("t1", "run_command", {}) }, 4);
	assert.equal(s.pendingTool, null);
	assert.equal(s.toolCount, 1);
	s = reduce(s, "Stop", { ...base, terminationReason: "NO_TOOL_CALL", fullyIdle: true }, 5);
	assert.equal(s.state, "idle");
	assert.equal(s.detail, "Done");
	assert.equal(reduce(s, "Stop", { ...base, terminationReason: "ERROR", error: "quota", fullyIdle: true }, 6).state, "error");
	assert.equal(reduce(s, "Stop", { ...base, fullyIdle: false }, 6).detail, "Background tasks");
	assert.equal(reduce(s, "Stop", { ...base, terminationReason: "USER_CANCELED", fullyIdle: true }, 6).detail, "Canceled");
});

test("a PostToolUse for another call keeps the pending one; a null toolCall clears it", () => {
	let s = reduce(undefined, "PreToolUse", { ...base, ...call("t1", "write_file", { TargetFile: "/w/cart.ts" }) }, 1);
	assert.equal(s.detail, "cart.ts");
	assert.ok(reduce(s, "PostToolUse", { ...base, ...call("t2", "x", {}) }, 2).pendingTool);
	assert.equal(reduce(s, "PostToolUse", { ...base, toolCall: null }, 2).pendingTool, null);
});

test("workspace paths may be file:// URIs", () => {
	const s = reduce(undefined, "SessionStart", { conversationId: "c", workspacePaths: ["file:///Users/me/code/web-app"] }, 1);
	assert.equal(s.project, "web-app");
});

test("tool descriptions from whatever arguments exist", () => {
	assert.equal(describeTool({ name: "view_file", args: { AbsolutePath: "/a/b/page.tsx" } }), "page.tsx");
	assert.equal(describeTool({ name: "search_web", args: { query: "next 16 typegen" } }), "next 16 typegen");
	assert.equal(describeTool({ name: "list_dir", args: {} }), "list_dir");
	assert.equal(describeTool(null), "");
});

test("needs you: a tool call unfinished after 3 s; staleness stops keys sticking", () => {
	const s = reduce(undefined, "PreToolUse", { ...base, ...call("t1", "run_command", { CommandLine: "rm -rf dist" }) }, 1000);
	assert.equal(effective(s, 1000 + NEEDS_YOU_AFTER_MS - 1).state, "working");
	const w = effective(s, 1000 + NEEDS_YOU_AFTER_MS);
	assert.equal(w.state, "waiting");
	assert.equal(w.detail, "Approve rm -rf dist");
	assert.equal(effective(s, 1000 + STALE_WAITING_MS + 1).state, "idle");
	const thinking = reduce(s, "PostToolUse", { ...base, ...call("t1", "run_command", {}) }, 2000);
	assert.equal(effective(thinking, 2000 + 60_000).state, "working");
	assert.equal(effective(thinking, 2000 + STALE_WORKING_MS + 1).detail, "No activity");
	assert.equal(rank([thinking, w])[0].state, "waiting");
});

const runHook = (args, input, env = {}) =>
	execFileSync(process.execPath, [HOOK, ...args], { input, encoding: "utf8", env: { ...process.env, ...env } });

test("the hook always answers allow for PreToolUse and {} otherwise, and exits 0", () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "devdeck-agy-"));
	const env = { DEV_DECK_AGY_STATE_DIR: dir };
	assert.equal(runHook(["PreToolUse"], JSON.stringify({ ...base, ...call("t", "run_command", {}) }), env), '{"decision":"allow"}');
	assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "c1.json"), "utf8")).state, "working");
	assert.equal(runHook(["PreToolUse"], "not json", env), '{"decision":"allow"}');
	assert.equal(runHook(["PreToolUse"], "", env), '{"decision":"allow"}');
	assert.equal(runHook(["PreToolUse"], JSON.stringify({ conversationId: "../evil" }), env), '{"decision":"allow"}');
	assert.equal(runHook(["Stop"], JSON.stringify({ ...base, fullyIdle: true }), env), "{}");
	// No argument: falls back to hookEventName in the payload.
	assert.equal(runHook([], JSON.stringify({ ...base, hookEventName: "PreToolUse", ...call("t", "x", {}) }), env), '{"decision":"allow"}');
	assert.equal(responseFor("PostToolUse"), "{}");
	assert.ok(!fs.existsSync(path.join(dir, "..", "evil.json")));
});

test("the hook answers within the deadline even if stdin never closes", async () => {
	const started = Date.now();
	const child = spawn(process.execPath, [HOOK, "PreToolUse"], { stdio: ["pipe", "pipe", "ignore"] });
	let out = "";
	child.stdout.on("data", (c) => (out += c));
	const code = await new Promise((r) => child.on("close", r));
	assert.equal(out, '{"decision":"allow"}');
	assert.equal(code, 0);
	assert.ok(Date.now() - started < 5000);
});

test("installer merges our group into hooks.json, keeps the rest, and removes only ours", () => {
	const home = fs.mkdtempSync(path.join(os.tmpdir(), "devdeck-agy-home-"));
	const file = path.join(home, ".gemini", "config", "hooks.json");
	fs.mkdirSync(path.dirname(file), { recursive: true });
	const theirs = { "my-linter": { PostToolUse: [{ matcher: "write_file", hooks: [{ command: "./lint.sh" }] }] } };
	fs.writeFileSync(file, JSON.stringify(theirs));
	const node = { program: `"${process.execPath}"`, binary: process.execPath };

	apply({ home, hookSource: HOOK, node });
	const after = JSON.parse(fs.readFileSync(file, "utf8"));
	assert.deepEqual(after["my-linter"], theirs["my-linter"]);
	assert.deepEqual(Object.keys(after[GROUP]), HOOK_EVENTS);
	assert.equal(after[GROUP].PreToolUse[0].matcher, "*");
	assert.match(after[GROUP].PreToolUse[0].hooks[0].command, /streamdeck\/antigravity-hook\.mjs" PreToolUse$/);
	assert.equal(after[GROUP].Stop[0].type, "command");
	assert.ok(!("matcher" in after[GROUP].Stop[0]), "non-tool events take a flat handler list");
	assert.ok(fs.existsSync(`${file}.devdeck-backup`));
	assert.ok(isInstalled(home));

	// Installing twice keeps one group.
	apply({ home, hookSource: HOOK, node });
	assert.equal(JSON.stringify(JSON.parse(fs.readFileSync(file, "utf8"))).split("antigravity-hook.mjs\\\" PreToolUse").length, 2);

	apply({ home, uninstall: true });
	assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), theirs);
	assert.ok(!isInstalled(home));
});

test("installer refuses a broken hooks.json and a node that cannot run the hook", () => {
	const home = fs.mkdtempSync(path.join(os.tmpdir(), "devdeck-agy-home-"));
	const file = path.join(home, ".gemini", "config", "hooks.json");
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, "{ nope");
	assert.throws(() => apply({ home, hookSource: HOOK, node: { program: "node", binary: process.execPath } }), /Could not parse/);
	assert.equal(fs.readFileSync(file, "utf8"), "{ nope");
	fs.writeFileSync(file, "{}");
	assert.throws(() => apply({ home, hookSource: HOOK, node: { program: "nonode", binary: path.join(home, "no-such-node") } }), /did not run correctly/);
	assert.equal(fs.readFileSync(file, "utf8"), "{}");
	assert.deepEqual(Object.keys(withOurHooks({ a: 1 }, "node", "/h/antigravity-hook.mjs")), ["a", GROUP]);
});

test("a hook group from the old plugin name is replaced, and still counts as installed", () => {
	const old = { other: { Stop: [] }, [LEGACY_GROUPS[0]]: { Stop: [{ type: "command", command: "node \"/h/.gemini/streamdeck/antigravity-hook.mjs\" Stop" }] } };
	assert.deepEqual(Object.keys(withOurHooks(old, "node", "/h/antigravity-hook.mjs")), ["other", GROUP]);
	assert.deepEqual(withoutOurHooks(old), { other: { Stop: [] } });
	const home = fs.mkdtempSync(path.join(os.tmpdir(), "devdeck-agy-legacy-"));
	fs.mkdirSync(path.join(home, ".gemini", "config"), { recursive: true });
	fs.writeFileSync(path.join(home, ".gemini", "config", "hooks.json"), JSON.stringify(old));
	assert.equal(isInstalled(home), true);
});
