import assert from "node:assert/strict";
import { test } from "node:test";

import { AMBER, GAUGE_COLORS, gaugeColor, renderKey, renderKeySvg, statusColor } from "../src/lib/render.ts";

const all = [
	{ accent: "#a78bfa", glyph: "git", title: "main", subtitle: "↑1", badge: "3" },
	{ kind: "status", state: "working", theme: "claude", title: "shop-api" },
	{ kind: "status", state: "off", theme: "antigravity" },
	{ kind: "shortcut", icon: "plus", theme: "antigravity", title: "New chat" },
	{ kind: "toggle", on: true, title: "next dev" },
	{ kind: "toggle", on: false, title: "next dev" },
	{ kind: "gauge", percent: 42, theme: "claude", title: "Context" },
	{ kind: "gauge", title: "Plan limit" },
	{ kind: "counter", count: 3, theme: "claude" },
	{ kind: "folder", theme: "antigravity" },
	{ kind: "back", theme: "claude" },
];

test("every key kind is a 144x144 SVG with no filters", () => {
	for (const k of all) {
		const svg = renderKeySvg(k);
		assert.match(svg, /^<svg [^>]*width="144" height="144" viewBox="0 0 144 144">/);
		assert.ok(svg.endsWith("</svg>"));
		assert.doesNotMatch(svg, /<filter|filter=|NaN|undefined/, JSON.stringify(k));
	}
});

test("gradient ids are unique per image and stable for the same image", () => {
	const ids = (svg) => [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
	const seen = new Set();
	for (const k of all) {
		const svg = renderKeySvg(k);
		assert.equal(svg, renderKeySvg(k), "same input gives the same SVG");
		for (const id of ids(svg)) {
			assert.ok(!seen.has(id), `id ${id} reused across images`);
			seen.add(id);
		}
	}
});

test("gauge colour follows the zones", () => {
	assert.equal(gaugeColor(0), GAUGE_COLORS.green);
	assert.equal(gaugeColor(69.9), GAUGE_COLORS.green);
	assert.equal(gaugeColor(70), GAUGE_COLORS.yellow);
	assert.equal(gaugeColor(89), GAUGE_COLORS.yellow);
	assert.equal(gaugeColor(90), GAUGE_COLORS.red);
	assert.equal(gaugeColor(100), GAUGE_COLORS.red);
});

test("gauge shows ? when the value is unknown, and clamps out-of-range values", () => {
	assert.match(renderKeySvg({ kind: "gauge", title: "Plan limit" }), />\?</);
	assert.match(renderKeySvg({ kind: "gauge", percent: Number.NaN }), />\?</);
	assert.match(renderKeySvg({ kind: "gauge", percent: 140 }), />100%</);
	assert.match(renderKeySvg({ kind: "gauge", percent: -5 }), />0%</);
});

test("needs you is amber in every family, and counters turn amber above 0", () => {
	for (const f of ["claude", "antigravity", "dev"]) assert.equal(statusColor("waiting", f), AMBER);
	assert.ok(renderKeySvg({ kind: "counter", count: 1 }).includes(`fill="${AMBER}"`));
	assert.ok(!renderKeySvg({ kind: "counter", count: 0 }).includes(`fill="${AMBER}"`));
	assert.match(renderKeySvg({ kind: "counter", count: 250 }), />99\+</);
});

test("family accents: Claude coral, Antigravity blue with the light blue edge", () => {
	assert.ok(renderKeySvg({ kind: "status", state: "working", theme: "claude" }).includes("#e8875f"));
	const ag = renderKeySvg({ kind: "status", state: "working", theme: "antigravity" });
	assert.ok(ag.includes("#3186FF") && ag.includes("#e3ecff") && ag.includes("#a9c4ff"));
});

test("text is escaped and the data URL decodes back to the SVG", () => {
	const k = { kind: "shortcut", icon: "plus", title: `<a & "b">` };
	const svg = renderKeySvg(k);
	assert.ok(svg.includes("&lt;a &amp; &quot;b&quot;&gt;"));
	const url = renderKey(k);
	assert.ok(url.startsWith("data:image/svg+xml;charset=utf8,"));
	assert.equal(decodeURIComponent(url.split(",")[1]), svg);
});
