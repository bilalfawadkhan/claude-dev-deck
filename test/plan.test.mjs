import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { planFrom, statusText } from "../hooks/claude-statusline.mjs";
import { apply, statusLineState, STATUSLINE_MARKER, withOurHooks, withoutOurHooks } from "../hooks/install-hooks.mjs";
import { currentWindow, untilReset } from "../src/lib/claude-monitor.ts";

const HOOK = "/h/.claude/streamdeck/claude-hook.mjs";
const LINE = "/h/.claude/streamdeck/claude-statusline.mjs";

const input = {
	model: { id: "claude-opus-5-5", display_name: "Opus 5.5" },
	workspace: { current_dir: "/work/shop-api" },
	context_window: { used_percentage: 41.6 },
	rate_limits: {
		five_hour: { used_percentage: 23.4, resets_at: 1_800_000_000 },
		seven_day: { used_percentage: 61, resets_at: "2027-01-01T00:00:00Z" },
	},
};

test("planFrom reads both windows, with seconds or ISO reset times", () => {
	const p = planFrom(input, 5);
	assert.deepEqual(p, {
		fiveHour: { percent: 23.4, resetsAt: 1_800_000_000_000 },
		sevenDay: { percent: 61, resetsAt: Date.parse("2027-01-01T00:00:00Z") },
		updatedAt: 5,
	});
});

test("planFrom is null without rate limits, and keeps a window that is missing as null", () => {
	assert.equal(planFrom({ model: {} }), null);
	assert.equal(planFrom({ rate_limits: {} }), null);
	const p = planFrom({ rate_limits: { seven_day: { used_percentage: 5 } } }, 1);
	assert.deepEqual(p, { fiveHour: null, sevenDay: { percent: 5, resetsAt: null }, updatedAt: 1 });
});

test("statusText is short and skips what is missing", () => {
	assert.equal(statusText(input), "Opus 5.5 · shop-api · ctx 42% · 5h 23%");
	assert.equal(statusText({ model: { display_name: "Sonnet" }, context_window: { used_percentage: null } }), "Sonnet");
});

test("the status line script saves plan.json and prints the line", () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "devdeck-plan-"));
	const file = path.join(dir, "plan.json");
	const out = execFileSync(process.execPath, ["hooks/claude-statusline.mjs"], {
		input: JSON.stringify(input),
		env: { ...process.env, DEV_DECK_PLAN_FILE: file },
	}).toString();
	assert.equal(out, "Opus 5.5 · shop-api · ctx 42% · 5h 23%");
	assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).fiveHour.percent, 23.4);
	// Bad input: still exits 0, prints nothing, leaves the file alone.
	const bad = execFileSync(process.execPath, ["hooks/claude-statusline.mjs"], { input: "not json", env: { ...process.env, DEV_DECK_PLAN_FILE: file } });
	assert.equal(bad.toString(), "");
	assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).fiveHour.percent, 23.4);
});

test("installer adds our status line only when there is none, and removes only ours", () => {
	const ours = withOurHooks({}, HOOK, LINE);
	assert.match(ours.statusLine.command, new RegExp(STATUSLINE_MARKER));
	assert.deepEqual(withOurHooks(ours, HOOK, LINE).statusLine, ours.statusLine, "idempotent");
	assert.equal(withoutOurHooks(ours).statusLine, undefined);

	const mine = { type: "command", command: "bash ~/my-line.sh" };
	const kept = withOurHooks({ statusLine: mine, theme: "dark" }, HOOK, LINE);
	assert.deepEqual(kept.statusLine, mine);
	assert.equal(kept.theme, "dark");
	assert.deepEqual(withoutOurHooks(kept).statusLine, mine);

	assert.equal(withOurHooks({}, HOOK).statusLine, undefined, "no status line path, no status line");
});

test("apply copies the status line script and reports it", () => {
	const home = fs.mkdtempSync(path.join(os.tmpdir(), "devdeck-home-"));
	assert.equal(statusLineState(home), "none");
	const msg = apply({ hookSource: path.resolve("hooks/claude-hook.mjs"), home });
	assert.match(msg, /status line/);
	assert.equal(statusLineState(home), "ours");
	assert.ok(fs.existsSync(path.join(home, ".claude", "streamdeck", "claude-statusline.mjs")));
	apply({ uninstall: true, home });
	assert.equal(statusLineState(home), "none");

	const settings = path.join(home, ".claude", "settings.json");
	fs.writeFileSync(settings, JSON.stringify({ statusLine: { type: "command", command: "my-line" } }));
	assert.match(apply({ hookSource: path.resolve("hooks/claude-hook.mjs"), home }), /own status line was kept/);
	assert.equal(statusLineState(home), "other");
	assert.ok(fs.existsSync(`${settings}.devdeck-backup`));
});

test("a window whose reset time has passed counts as reset", () => {
	assert.deepEqual(currentWindow({ percent: 80, resetsAt: 100 }, 200), { percent: 0, resetsAt: null });
	assert.deepEqual(currentWindow({ percent: 80, resetsAt: 300 }, 200), { percent: 80, resetsAt: 300 });
	assert.equal(currentWindow(null), null);
});

test("untilReset is short", () => {
	assert.equal(untilReset(30_000), "1m");
	assert.equal(untilReset(45 * 60_000), "45m");
	assert.equal(untilReset(2.5 * 3600_000), "2h");
	assert.equal(untilReset(3 * 86400_000 + 5), "3d");
});
