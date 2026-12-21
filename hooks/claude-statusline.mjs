#!/usr/bin/env node
// Dev Deck for Claude Code: Claude Code status line.
//
// Claude Code runs the status line command after each assistant message and passes the
// session as JSON on stdin. For Pro and Max plans that JSON has `rate_limits` (the 5-hour
// and weekly windows), the only place Claude Code gives out plan usage. We save it for the
// Stream Deck plugin's Plan limit keys, and for each session its exact context use (with the
// real window size, 200k or 1M), lines added and removed, and cost, for the session keys:
//
//   ~/.claude/streamdeck/plan.json
//   ~/.claude/streamdeck/context/<session_id>.json
//
// and print a short status line (model, folder, context, 5-hour use). Like the hook it has
// no dependencies and always exits 0.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PLAN_FILE = process.env.DEV_DECK_PLAN_FILE || path.join(os.homedir(), ".claude", "streamdeck", "plan.json");
const CONTEXT_DIR = process.env.DEV_DECK_CONTEXT_DIR || path.join(os.homedir(), ".claude", "streamdeck", "context");
/** Context files of sessions not seen for this long are deleted. */
const CONTEXT_KEEP_MS = 24 * 60 * 60 * 1000;

/** Epoch ms from seconds, ms or an ISO string; undefined if unreadable. */
function toMs(v) {
	if (typeof v === "number" && Number.isFinite(v)) return v < 1e12 ? v * 1000 : v;
	if (typeof v === "string") {
		const n = Number(v);
		if (v.trim() && Number.isFinite(n)) return toMs(n);
		const t = Date.parse(v);
		return Number.isNaN(t) ? undefined : t;
	}
	return undefined;
}

function readWindow(w) {
	if (!w || typeof w !== "object") return null;
	const percent = Number(w.used_percentage ?? w.utilization);
	if (!Number.isFinite(percent)) return null;
	return { percent, resetsAt: toMs(w.resets_at) ?? null };
}

/** Plan usage from the status line input, or null when it has none. Exported for tests. */
export function planFrom(input, now = Date.now()) {
	const r = input?.rate_limits;
	if (!r || typeof r !== "object") return null;
	const fiveHour = readWindow(r.five_hour);
	const sevenDay = readWindow(r.seven_day);
	if (!fiveHour && !sevenDay) return null;
	return { fiveHour, sevenDay, updatedAt: now };
}

const num = (v) => (v === null || v === undefined || v === "" ? NaN : Number(v));

/**
 * What the status line knows about one session: context use (percent and window size),
 * lines added and removed, and the cost at API prices. Fields Claude Code did not send are
 * left out. Null without a safe session id, or when there is nothing to save. Exported for tests.
 */
export function contextFrom(input, now = Date.now()) {
	const id = input?.session_id;
	if (typeof id !== "string" || !/^[\w.-]+$/.test(id)) return null;
	const c = input?.context_window;
	const percent = num(c?.used_percentage);
	const size = num(c?.context_window_size);
	const cost = input?.cost;
	const added = num(cost?.total_lines_added);
	const removed = num(cost?.total_lines_removed);
	const usd = num(cost?.total_cost_usd);
	const out = { sessionId: id };
	if (Number.isFinite(percent)) {
		out.percent = percent;
		out.windowSize = Number.isFinite(size) && size > 0 ? size : null;
	}
	if (Number.isFinite(added) && Number.isFinite(removed)) {
		out.linesAdded = Math.max(0, added);
		out.linesRemoved = Math.max(0, removed);
	}
	if (Number.isFinite(usd)) out.costUsd = Math.max(0, usd);
	if (Object.keys(out).length === 1) return null;
	out.updatedAt = now;
	return out;
}

function writeJson(file, value) {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	const tmp = `${file}.${process.pid}.tmp`;
	fs.writeFileSync(tmp, JSON.stringify(value));
	fs.renameSync(tmp, file);
}

function pruneContext(now) {
	for (const f of fs.readdirSync(CONTEXT_DIR)) {
		const full = path.join(CONTEXT_DIR, f);
		try {
			if (now - fs.statSync(full).mtimeMs > CONTEXT_KEEP_MS) fs.rmSync(full, { force: true });
		} catch {}
	}
}

/** The text Claude Code shows under the prompt. Exported for tests. */
export function statusText(input) {
	const parts = [];
	const model = input?.model?.display_name || input?.model?.id;
	if (model) parts.push(model);
	const dir = input?.workspace?.current_dir || input?.cwd;
	if (dir) parts.push(path.basename(dir));
	const ctx = Number(input?.context_window?.used_percentage ?? NaN);
	if (Number.isFinite(ctx)) parts.push(`ctx ${Math.round(ctx)}%`);
	const five = readWindow(input?.rate_limits?.five_hour);
	if (five) parts.push(`5h ${Math.round(five.percent)}%`);
	return parts.join(" · ");
}

function readStdin() {
	return new Promise((resolve) => {
		let data = "";
		process.stdin.setEncoding("utf8");
		process.stdin.on("data", (c) => (data += c));
		process.stdin.on("end", () => resolve(data));
		process.stdin.on("error", () => resolve(data));
	});
}

async function main() {
	const input = JSON.parse(await readStdin());
	// The line is printed whatever happens to the files.
	process.stdout.write(statusText(input));
	const now = Date.now();
	try {
		const plan = planFrom(input, now);
		if (plan) writeJson(PLAN_FILE, plan);
	} catch {}
	try {
		const ctx = contextFrom(input, now);
		if (ctx) {
			writeJson(path.join(CONTEXT_DIR, `${ctx.sessionId}.json`), ctx);
			pruneContext(now);
		}
	} catch {}
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
	main()
		.catch(() => {})
		.finally(() => process.exit(0));
}
