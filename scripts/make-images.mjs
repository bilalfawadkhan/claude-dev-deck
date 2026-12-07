// Regenerates the static PNG artwork (default key faces and the marketplace icon) from the
// same B1 renderer the live keys use, and writes test/out/key-gallery.png with every key kind
// for a visual check. Needs Playwright (or playwright-core) with a Chromium browser.
//   node scripts/make-images.mjs
// Uses Playwright's Chromium if installed, else an installed Chrome or Edge.
// Set PLAYWRIGHT_CHANNEL=msedge or chrome to pick one.
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { AMBER, COLORS, CLAUDE_COLORS, FAMILY_ACCENT, bezel, renderKeySvg } from "../src/lib/render.ts";

const require = createRequire(import.meta.url);
function load() {
	for (const name of ["playwright", "playwright-core"]) {
		for (const base of [undefined, process.env.NODE_PATH]) {
			try {
				return require(base ? path.join(base, name) : name);
			} catch {}
		}
	}
	throw new Error("Playwright not found. Install it, or set NODE_PATH to a folder that has it.");
}
const { chromium } = load();

const out = "dev.antigravity.devdeck.sdPlugin/imgs";
const keys = {
	git: { accent: COLORS.git, glyph: "git", title: "Git", subtitle: "status" },
	script: { accent: COLORS.npm, glyph: "npm", title: "Script", subtitle: "package.json" },
	run: { accent: COLORS.run, glyph: ">_", title: "Command", subtitle: "run" },
	next: { kind: "toggle", on: false, accent: COLORS.npm, title: "next dev", subtitle: ":3000" },
	"agy-status": { theme: "antigravity", kind: "status", state: "working", title: "Antigravity", subtitle: "status" },
	"agy-needyou": { theme: "antigravity", kind: "counter", count: 0, title: "Need you", subtitle: "all clear" },
	"agy-shortcut": { theme: "antigravity", kind: "shortcut", icon: "front", title: "Antigravity", subtitle: "bring to front" },
	"agy-quota": { theme: "antigravity", kind: "gauge", title: "Quota", subtitle: "not available" },
	page: { theme: "antigravity", kind: "folder", title: "Show more", subtitle: "Antigravity" },
	back: { kind: "back" },
	"claude-key": { theme: "claude", kind: "shortcut", icon: "check", title: "Approve", subtitle: "Enter" },
	"claude-status": { theme: "claude", kind: "status", state: "working", title: "Claude", subtitle: "status" },
	"claude-usage": { theme: "claude", kind: "gauge", percent: 42, title: "Context", subtitle: "84k / 200k" },
	"claude-overview": { theme: "claude", kind: "counter", count: 0, title: "Need you", subtitle: "all clear" },
};

// Marketplace icon: the B1 bezel with an "A" lifted off the screen, in Antigravity blue and Claude coral.
const F = `font-family="'SF Pro Display', 'Segoe UI', Helvetica, Arial, sans-serif"`;
const marketplace = bezel(
	"antigravity",
	FAMILY_ACCENT.antigravity,
	`<defs><radialGradient id="mcoral" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${CLAUDE_COLORS.working}" stop-opacity=".55"/><stop offset="1" stop-color="${CLAUDE_COLORS.working}" stop-opacity="0"/></radialGradient></defs>
<circle cx="72" cy="58" r="52" fill="url(#mhalo)"/><circle cx="104" cy="92" r="34" fill="url(#mcoral)"/>
<path d="M48 86 L72 30 L96 86" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M58 68 H86" stroke="${CLAUDE_COLORS.working}" stroke-width="8" stroke-linecap="round"/>
<text x="72" y="118" ${F} font-weight="800" font-size="14" letter-spacing="2" fill="#ffffff" text-anchor="middle">DEV DECK</text>`,
	{ halo: "mhalo", glass: "mglass", edge: "medge" },
);

// Every key kind in every family, for a visual check.
const families = ["claude", "antigravity", "dev"];
const gallery = [
	["Live status", (t) => ["working", "waiting", "idle", "error", "off"].map((state) => ({ theme: t, kind: "status", state, title: "shop-api", subtitle: { working: "2m · cart.ts", waiting: "Approve Bash", idle: "4m ago", error: "hook error", off: "no session" }[state] }))],
	["Shortcut / toggle", (t) => [
		{ theme: t, kind: "shortcut", icon: "plus", title: "New chat", subtitle: "Cmd+N" },
		{ theme: t, kind: "shortcut", icon: "stop", accent: "#ef5b4b", title: "Interrupt", subtitle: "Esc" },
		{ theme: t, kind: "shortcut", icon: "front", title: "Antigravity", subtitle: "bring to front" },
		{ theme: t, kind: "toggle", on: true, title: t === "claude" ? "Auto mode" : "Dev server", subtitle: "On · 12m" },
		{ theme: t, kind: "toggle", on: false, title: t === "claude" ? "Auto mode" : "Dev server", subtitle: "Off" },
	]],
	["Gauge", (t) => [
		{ theme: t, kind: "gauge", percent: 0, title: "Context", subtitle: "0 / 200k" },
		{ theme: t, kind: "gauge", percent: 42, title: "Context", subtitle: "84k / 200k" },
		{ theme: t, kind: "gauge", percent: 78, title: "Plan limit", subtitle: "resets 3h" },
		{ theme: t, kind: "gauge", percent: 94, title: "Quota", subtitle: "resets 2h" },
		{ theme: t, kind: "gauge", title: "Plan limit", subtitle: "unknown" },
	]],
	["Counter / folder / back", (t) => [
		{ theme: t, kind: "counter", count: 0, title: "Need you", subtitle: "all clear" },
		{ theme: t, kind: "counter", count: 2, title: "Need you", subtitle: "shop-api" },
		{ theme: t, kind: "folder", title: "Show more", subtitle: { claude: "Claude Code", antigravity: "Antigravity", dev: "Next.js" }[t] },
		{ theme: t, kind: "back" },
		{ theme: t, accent: t === "dev" ? COLORS.git : AMBER, glyph: t === "dev" ? "git" : "WAIT", solid: t !== "dev", title: t === "dev" ? "main" : "Glyph", subtitle: t === "dev" ? "↑1 ●3" : "solid", badge: "3" },
	]],
];

async function launch() {
	const channels = process.env.PLAYWRIGHT_CHANNEL ? [process.env.PLAYWRIGHT_CHANNEL] : [undefined, "chrome", "msedge"];
	for (const channel of channels) {
		try {
			return await chromium.launch({ channel });
		} catch (err) {
			if (channel === channels.at(-1)) throw err;
		}
	}
}
const browser = await launch();
const dataUrl = (svg) => `data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`;
async function png(svg, file, size) {
	const page = await browser.newPage({ viewport: { width: size, height: size } });
	await page.setContent(`<html><body style="margin:0;background:#000"><img src="${dataUrl(svg)}" width="${size}" height="${size}"></body></html>`);
	await page.screenshot({ path: file });
	await page.close();
}
for (const [name, img] of Object.entries(keys)) {
	const svg = renderKeySvg(img);
	await png(svg, `${out}/actions/${name}-key.png`, 72);
	await png(svg, `${out}/actions/${name}-key@2x.png`, 144);
	fs.rmSync(`${out}/actions/${name}-key.svg`, { force: true });
}
await png(marketplace, `${out}/plugin/marketplace.png`, 288);
await png(marketplace, `${out}/plugin/marketplace@2x.png`, 512);

// Gallery: one block per family, one row per group, plus the default action icons at real size.
const tile = (img, size = 120) => `<img width="${size}" height="${size}" style="border-radius:${size / 5}px" src="${dataUrl(renderKeySvg(img))}">`;
let html = `<body style="margin:0;padding:24px;background:#1c1c1f;color:#e8e8ea;font:14px 'Segoe UI',Helvetica,sans-serif;width:${families.length * 680}px"><div style="display:flex;gap:40px">`;
for (const t of families) {
	html += `<div><div style="font-size:20px;font-weight:700;margin-bottom:10px">${t}</div>`;
	for (const [name, make] of gallery) html += `<div style="opacity:.6;margin:8px 0 4px">${name}</div><div style="display:flex;gap:10px">${make(t).map((k) => tile(k)).join("")}</div>`;
	html += `</div>`;
}
html += `</div><div style="opacity:.6;margin:18px 0 6px">Default action icons at real size (72px)</div><div style="display:flex;gap:10px">${Object.values(keys).map((k) => tile(k, 72)).join("")}</div></body>`;
fs.mkdirSync("test/out", { recursive: true });
const page = await browser.newPage({ viewport: { width: families.length * 680 + 48, height: 400 } });
await page.setContent(html);
await page.screenshot({ path: "test/out/key-gallery.png", fullPage: true });
await browser.close();
console.log("images written to", out, "and test/out/key-gallery.png");
