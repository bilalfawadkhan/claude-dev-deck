#!/usr/bin/env node
// Antigravity Dev Deck: Claude Code status line.
//
// Claude Code runs the status line command after each assistant message and passes the
// session as JSON on stdin. For Pro and Max plans that JSON has `rate_limits` (the 5-hour
// and weekly windows), the only place Claude Code gives out plan usage. We save it for the
// Stream Deck plugin's Plan limit key:
//
//   ~/.claude/streamdeck/plan.json
//
// and print a short status line (model, folder, context, 5-hour use). Like the hook it has
// no dependencies and always exits 0.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PLAN_FILE = process.env.DEV_DECK_PLAN_FILE || path.join(os.homedir(), ".claude", "streamdeck", "plan.json");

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
	try {
		const plan = planFrom(input);
		if (plan) {
			fs.mkdirSync(path.dirname(PLAN_FILE), { recursive: true });
			const tmp = `${PLAN_FILE}.${process.pid}.tmp`;
			fs.writeFileSync(tmp, JSON.stringify(plan));
			fs.renameSync(tmp, PLAN_FILE);
		}
	} finally {
		process.stdout.write(statusText(input));
	}
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
	main()
		.catch(() => {})
		.finally(() => process.exit(0));
}
