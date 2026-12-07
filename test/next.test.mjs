import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { shortcutLabel } from "../src/lib/antigravity-shortcuts.ts";
import { appleScript, escapeSendKeys, sendKeysList, sendToApp } from "../src/lib/keystrokes.ts";
import { detectManager, execCommand, nextShellCommand, scriptCommand } from "../src/lib/next-commands.ts";
import { freePort, isListening, parseNetstat } from "../src/lib/port.ts";
import { activeProject } from "../src/lib/project.ts";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "devdeck-next-"));

test("package manager comes from the nearest lockfile, walking up", () => {
	const root = tmp();
	const app = path.join(root, "apps", "web");
	fs.mkdirSync(app, { recursive: true });
	assert.equal(detectManager(app), "npm");
	fs.writeFileSync(path.join(root, "pnpm-lock.yaml"), "");
	assert.equal(detectManager(app), "pnpm");
	fs.writeFileSync(path.join(app, "bun.lock"), "");
	assert.equal(detectManager(app), "bun");
});

test("Next.js 16 commands", () => {
	const none = {};
	assert.equal(nextShellCommand("lint", "pnpm", none), "pnpm exec eslint .");
	assert.equal(nextShellCommand("typecheck", "npm", none), "npx --no next typegen && npx --no tsc --noEmit");
	assert.equal(nextShellCommand("build", "yarn", none), "yarn next build");
	assert.equal(nextShellCommand("build", "yarn", { build: "next build" }), "yarn build");
	assert.equal(nextShellCommand("dev", "npm", { dev: "next dev" }), "npm run dev");
	assert.equal(nextShellCommand("dev", "npm", { dev: "next dev" }, 3001), "npm run dev -- -p 3001");
	assert.equal(nextShellCommand("dev", "pnpm", { dev: "next dev" }, 3001), "pnpm run dev -p 3001");
	assert.equal(nextShellCommand("start", "bun", none, 4000), "bun x next start -p 4000");
	assert.equal(nextShellCommand("test", "npm", none), undefined);
	assert.equal(nextShellCommand("test", "npm", { test: "vitest" }), "npm test");
	assert.equal(nextShellCommand("install", "pnpm", none), "pnpm install");
	assert.equal(nextShellCommand("clean", "npm", none), undefined);
	assert.ok(!/next lint|--turbo/.test(Object.values({ a: nextShellCommand("lint", "npm", none), b: nextShellCommand("dev", "npm", none) }).join(" ")));
	assert.equal(scriptCommand("yarn", "test"), "yarn test");
	assert.equal(execCommand("bun", "tsc"), "bun x tsc");
});

test("active project: key folder, then newest Antigravity workspace, then Claude session", () => {
	const home = tmp();
	const agy = path.join(home, "agy"), claude = path.join(home, "claude");
	fs.mkdirSync(agy); fs.mkdirSync(claude);
	const [a, b, c] = ["shop-api", "web", "old"].map((n) => { const d = path.join(home, n); fs.mkdirSync(d); return d; });
	process.env.DEV_DECK_AGY_STATE_DIR = agy;
	process.env.DEV_DECK_STATE_DIR = claude;
	try {
		assert.equal(activeProject(), undefined);
		fs.writeFileSync(path.join(claude, "s1.json"), JSON.stringify({ cwd: c, updatedAt: 5 }));
		assert.deepEqual(activeProject(), { dir: c, source: "claude" });
		fs.writeFileSync(path.join(agy, "c1.json"), JSON.stringify({ workspacePaths: [a], updatedAt: 10 }));
		fs.writeFileSync(path.join(agy, "c2.json"), JSON.stringify({ workspacePaths: [`file://${b.startsWith("/") ? "" : "/"}${b.replace(/\\/g, "/")}`], updatedAt: 20 }));
		fs.writeFileSync(path.join(agy, "c3.json"), JSON.stringify({ workspacePaths: [path.join(home, "missing")], updatedAt: 30 }));
		fs.writeFileSync(path.join(agy, "bad.json"), "{not json");
		assert.equal(path.resolve(activeProject().dir), path.resolve(b));
		assert.equal(activeProject().source, "antigravity");
		assert.deepEqual(activeProject("  /my/app "), { dir: "/my/app", source: "key" });
	} finally {
		delete process.env.DEV_DECK_AGY_STATE_DIR;
		delete process.env.DEV_DECK_STATE_DIR;
	}
});

test("netstat parsing finds listeners on the port only", () => {
	const out = [
		"  Proto  Local Address          Foreign Address        State           PID",
		"  TCP    0.0.0.0:3000           0.0.0.0:0              LISTENING       4242",
		"  TCP    127.0.0.1:3000         127.0.0.1:51000        ESTABLISHED     4242",
		"  TCP    0.0.0.0:30000          0.0.0.0:0              LISTENING       99",
		"  TCP    [::]:3000              [::]:0                 LISTENING       4243",
	].join("\r\n");
	assert.deepEqual(parseNetstat(out, 3000), [4242, 4243]);
});

test("isListening and freePort against a real server", async () => {
	const port = 39000 + Math.floor(Math.random() * 1000);
	const child = spawn(process.execPath, ["-e", `require("http").createServer((q,r)=>r.end("ok")).listen(${port});setTimeout(()=>{},60000)`], { stdio: "ignore" });
	try {
		let up = false;
		for (let i = 0; i < 40 && !up; i++) { await new Promise((r) => setTimeout(r, 100)); up = await isListening(port); }
		assert.ok(up, "server came up");
		const pids = await freePort(port);
		assert.deepEqual(pids, [child.pid]);
		let down = false;
		for (let i = 0; i < 40 && !down; i++) { await new Promise((r) => setTimeout(r, 100)); down = !(await isListening(port)); }
		assert.ok(down, "port is free again");
	} finally {
		child.kill();
	}
});

test("keystroke scripts: text is passed as data, special keys are escaped", () => {
	const steps = [{ chord: { key: "backtick", mods: ["ctrl", "shift"] } }, { delayMs: 800 }, { text: `cd 'a"b' && pnpm dev` }, { chord: { key: "enter" } }];
	const mac = appleScript('Anti"gravity', steps);
	assert.deepEqual(mac.args, [`cd 'a"b' && pnpm dev`]);
	assert.ok(mac.script.includes("key code 50 using {control down, shift down}"));
	assert.ok(mac.script.includes("keystroke (item 1 of argv)"));
	assert.ok(mac.script.includes("key code 36"));
	assert.ok(mac.script.includes('application "Anti\\"gravity" is not running'));
	assert.ok(!mac.script.includes("pnpm dev"), "typed text never goes into the script");
	assert.deepEqual(sendKeysList(steps), ["^+`", "sleep:800", `cd 'a"b' && pnpm dev`, "{ENTER}"]);
	assert.equal(escapeSendKeys("a+b^c%d~(e){f}[g]"), "a{+}b{^}c{%}d{~}{(}e{)}{{}f{}}{[}g{]}");
	assert.equal(shortcutLabel("newTerminal", "mac"), "Ctrl+Shift+`");
});

test("keystrokes can be disabled for tests", async () => {
	process.env.DEV_DECK_NO_KEYSTROKES = "1";
	try {
		const r = await sendToApp({ mac: "X", win: "X" }, [{ text: "hi" }]);
		assert.equal(r.ok, false);
		assert.equal(r.reason, "disabled");
	} finally {
		delete process.env.DEV_DECK_NO_KEYSTROKES;
	}
});
