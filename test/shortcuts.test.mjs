import assert from "node:assert/strict";
import { test } from "node:test";

import { ANTIGRAVITY_APP, chordLabel, parseChord, shortcut, shortcutLabel, SHORTCUT_IDS, SHORTCUTS } from "../src/lib/antigravity-shortcuts.ts";
import { CLAUDE_KEY_IDS, claudeSteps, terminalApp } from "../src/lib/claude-keys.ts";
import { appleScript, cdAndRun, NAMED_KEYS, noticeFor, oneAtATime, sendKeysList, winNames } from "../src/lib/keystrokes.ts";
import { ICONS } from "../src/lib/render.ts";

test("every Antigravity shortcut has keys for both OS (except bring to front) and a source note", () => {
	for (const id of SHORTCUT_IDS) {
		const e = SHORTCUTS[id];
		assert.ok(e.note, id);
		if (id === "front") {
			assert.equal(shortcut(id, "mac"), undefined);
			continue;
		}
		for (const os of ["mac", "win"]) {
			const c = shortcut(id, os);
			assert.ok(c, `${id} ${os}`);
			assert.ok(c.key.length === 1 || c.key in NAMED_KEYS, `${id}: ${c.key}`);
			// Windows has no Cmd key: a Cmd shortcut there would press Ctrl by accident.
			if (os === "win") assert.ok(!c.mods?.includes("cmd"), `${id} uses Cmd on Windows`);
		}
	}
});

test("shortcut labels read like the app's menus", () => {
	assert.equal(shortcutLabel("newChat", "mac"), "Cmd+N");
	assert.equal(shortcutLabel("newChat", "win"), "Ctrl+N");
	assert.equal(shortcutLabel("prevChat", "mac"), "Opt+↑");
	assert.equal(shortcutLabel("newTerminal", "win"), "Ctrl+Shift+`");
	assert.equal(shortcutLabel("model", "win"), "Ctrl+Alt+.");
	assert.equal(shortcutLabel("front", "win"), "");
});

test("custom keys parse, and junk falls back to the table", () => {
	assert.deepEqual(parseChord("Cmd+Shift+L"), { key: "l", mods: ["cmd", "shift"] });
	assert.deepEqual(parseChord(" ctrl + ` "), { key: "backtick", mods: ["ctrl"] });
	assert.deepEqual(parseChord("Esc"), { key: "esc" });
	assert.deepEqual(parseChord("Option+Up"), { key: "up", mods: ["alt"] });
	assert.deepEqual(parseChord("Ctrl++"), { key: "+", mods: ["ctrl"] });
	assert.equal(parseChord(""), undefined);
	assert.equal(parseChord("Hyper+K"), undefined);
	assert.equal(parseChord("Ctrl+F13"), undefined);
	assert.equal(chordLabel(parseChord("shift+cmd+k"), "mac"), "Shift+Cmd+K");
});

test("chords become AppleScript key codes and SendKeys strings", () => {
	assert.match(appleScript("Antigravity", [{ chord: shortcut("prevChat", "mac") }]).script, /key code 126 using \{option down\}/);
	assert.match(appleScript("Antigravity", [{ chord: shortcut("newChat", "mac") }]).script, /keystroke "n" using \{command down\}/);
	assert.deepEqual(sendKeysList([{ chord: shortcut("newChat", "win") }, { chord: shortcut("approveAll", "win") }, { chord: shortcut("model", "win") }]), ["^n", "^{ENTER}", "^%."]);
});

test("Claude keys: keys, slash commands, start/resume and the saved prompt", () => {
	for (const id of CLAUDE_KEY_IDS) assert.ok(id === "start" || id === "resume" || id === "prompt" || claudeSteps(id, { os: "mac" }), id);
	assert.deepEqual(claudeSteps("approve", { os: "win" }), [{ chord: { key: "enter" } }]);
	assert.deepEqual(claudeSteps("mode", { os: "win" }), [{ chord: { key: "tab", mods: ["shift"] } }]);
	assert.deepEqual(sendKeysList(claudeSteps("compact", { os: "win" })), ["/compact", "sleep:300", "{ENTER}"]);

	const line = cdAndRun("C:\\code\\it's", "claude --resume", "win");
	assert.equal(line, "cd 'C:\\code\\it''s'; claude --resume");
	assert.equal(cdAndRun("/w/it's", "claude", "mac"), "cd '/w/it'\\''s' && claude");
	assert.equal(cdAndRun(undefined, "claude", "mac"), "claude");
	// Typed into the focused terminal, then Enter: no new terminal is opened, whatever the app.
	const typed = [{ text: line }, { delayMs: 300 }, { chord: { key: "enter" } }];
	assert.deepEqual(claudeSteps("start", { terminal: "antigravity", os: "win", line }), typed);
	assert.deepEqual(claudeSteps("resume", { terminal: "terminal", os: "mac", line }), typed);
	// Every key that types text presses Enter after it.
	for (const id of ["compact", "clear", "model", "usage"]) assert.deepEqual(claudeSteps(id, { os: "win" }).at(-1), { chord: { key: "enter" } }, id);
	assert.equal(claudeSteps("start", { os: "mac" }), undefined);

	assert.equal(claudeSteps("prompt", { os: "mac", prompt: "  " }), undefined);
	assert.deepEqual(claudeSteps("prompt", { os: "mac", prompt: "review\n  this diff", submit: false }), [{ text: "review this diff" }]);
	assert.equal(claudeSteps("prompt", { os: "mac", prompt: "go" }).length, 3);
});

test("terminal targets and failure notices", () => {
	assert.equal(terminalApp(undefined).name, "Antigravity");
	assert.deepEqual(terminalApp("custom", "Warp.exe").app, { mac: "Warp", win: "Warp" });
	assert.equal(terminalApp("custom", "").name, "Antigravity");
	assert.equal(terminalApp("terminal").app.win, "WindowsTerminal");
	assert.equal(noticeFor({ ok: false, reason: "not-running", message: "" }, "iTerm"), "Open iTerm");
	assert.equal(noticeFor({ ok: false, reason: "permission", message: "" }, "x"), "Allow access");
});

test("every icon a shortcut key uses exists in the renderer", async () => {
	const { CLAUDE_KEYS } = await import("../src/lib/claude-keys.ts");
	for (const k of Object.values(CLAUDE_KEYS)) assert.ok(k.icon in ICONS, k.icon);
});

test("Antigravity is found by its Windows process name, Antigravity IDE first", () => {
	assert.deepEqual(winNames(ANTIGRAVITY_APP), ["Antigravity IDE", "Antigravity"]);
	assert.deepEqual(winNames(terminalApp("antigravity").app), winNames(ANTIGRAVITY_APP), "Claude keys in Antigravity use the same names");
	assert.deepEqual(winNames({ mac: "Code", win: "Code" }), ["Code"]);
});

test("sends run one at a time, so a double press can't interleave keystrokes", async () => {
	const serial = oneAtATime();
	const log = [];
	const task = (name, ms, fail) => () =>
		new Promise((resolve, reject) => {
			log.push(`start ${name}`);
			setTimeout(() => {
				log.push(`end ${name}`);
				fail ? reject(new Error(name)) : resolve(name);
			}, ms);
		});
	// The first is slowest and the second fails: the order still holds and the queue goes on.
	const results = await Promise.allSettled([serial(task("a", 30)), serial(task("b", 5, true)), serial(task("c", 1))]);
	assert.deepEqual(log, ["start a", "end a", "start b", "end b", "start c", "end c"]);
	assert.deepEqual(results.map((r) => r.status), ["fulfilled", "rejected", "fulfilled"]);
});
