import assert from "node:assert/strict";
import { test } from "node:test";

import { rankSessions, slotOrder } from "../src/lib/claude-monitor.ts";
import { formatCost } from "../src/lib/shell.ts";

const s = (id, startedAt, state = "working", updatedAt = startedAt) => ({ sessionId: id, state, startedAt, stateSince: startedAt, updatedAt });

test("slots count running sessions from the oldest, whatever their state", () => {
	const a = s("a", 100, "idle");
	const b = s("b", 200, "waiting", 900);
	const c = s("c", 300, "working", 500);
	// Ranking puts the waiting session first; slots do not move when a state changes.
	assert.deepEqual(rankSessions([a, b, c]).map((x) => x.sessionId), ["b", "c", "a"]);
	assert.deepEqual(slotOrder([c, a, b]).map((x) => x.sessionId), ["a", "b", "c"]);
	assert.deepEqual(slotOrder([c, a, { ...b, state: "idle" }]).map((x) => x.sessionId), ["a", "b", "c"]);
});

test("when a session ends, the later ones move up a slot", () => {
	const all = [s("a", 100), s("b", 200), s("c", 300)];
	assert.deepEqual(slotOrder(all.filter((x) => x.sessionId !== "a")).map((x) => x.sessionId), ["b", "c"]);
});

test("sessions that started at the same moment keep a stable order", () => {
	assert.deepEqual(slotOrder([s("z", 5), s("m", 5)]).map((x) => x.sessionId), ["m", "z"]);
});

test("session cost fits a key", () => {
	assert.equal(formatCost(0.42), "$0.42");
	assert.equal(formatCost(3.4), "$3.40");
	assert.equal(formatCost(12.34), "$12.3");
	assert.equal(formatCost(140.2), "$140");
	assert.equal(formatCost(1234), "$1.2k");
	for (const v of [0, 9.999, 99.99, 999.4, 54321]) assert.ok(formatCost(v).length <= 5, formatCost(v));
});
