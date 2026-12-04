// Regenerates the static PNG artwork (default key faces and the marketplace icon) from the
// same glass renderer the live keys use. Needs Playwright with Chromium.
//   node scripts/make-images.mjs
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { CLAUDE_COLORS, COLORS, darkBackground, glassPanel, renderKey } from "../src/lib/render.ts";

const require = createRequire(import.meta.url);
let chromium;
try {
	({ chromium } = require("playwright"));
} catch {
	({ chromium } = require(path.join(process.env.NODE_PATH ?? "", "playwright")));
}

const out = "dev.antigravity.devdeck.sdPlugin/imgs";
const keys = {
	git: { accent: COLORS.git, glyph: "git", title: "Git" },
	script: { accent: COLORS.npm, glyph: "npm", title: "Script" },
	run: { accent: COLORS.run, glyph: ">_", title: "Command" },
	"claude-status": { theme: "claude", accent: CLAUDE_COLORS.working, glyph: "CC", title: "Claude" },
	"claude-usage": { theme: "claude", accent: CLAUDE_COLORS.usage, glyph: "%", title: "Usage" },
	"claude-overview": { theme: "claude", accent: CLAUDE_COLORS.idle, glyph: "0", title: "Sessions" },
};

// Marketplace icon: a glass tile with an "A" that floats above its shadow, dev and Claude light.
const marketplace = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">${darkBackground("#22d3ee", "dev", false, 60)}
<defs><radialGradient id="warm" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#f2a65a" stop-opacity="0.75"/><stop offset="1" stop-color="#d97757" stop-opacity="0"/></radialGradient></defs>
<circle cx="118" cy="112" r="40" fill="url(#warm)"/>
${glassPanel(14, 104, 116, 30, "#22d3ee")}
<text x="72" y="125" font-family="'SF Pro Display', 'Segoe UI', Helvetica, Arial, sans-serif" font-weight="800" font-size="15" letter-spacing="2" fill="#f5f7ff" text-anchor="middle">DEV DECK</text>
<path d="M46 90 L72 30 L98 90" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M57 70 H87" stroke="#f2a65a" stroke-width="9" stroke-linecap="round"/>
<circle cx="72" cy="16" r="4" fill="#22d3ee"/></svg>`;

const browser = await chromium.launch();
async function png(svg, file, size) {
	const page = await browser.newPage({ viewport: { width: size, height: size } });
	const src = svg.startsWith("data:") ? svg : `data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`;
	await page.setContent(`<html><body style="margin:0"><img src="${src}" width="${size}" height="${size}"></body></html>`);
	await page.screenshot({ path: file });
	await page.close();
}
for (const [name, img] of Object.entries(keys)) {
	const svg = renderKey(img);
	await png(svg, `${out}/actions/${name}-key.png`, 72);
	await png(svg, `${out}/actions/${name}-key@2x.png`, 144);
	fs.rmSync(`${out}/actions/${name}-key.svg`, { force: true });
}
await png(marketplace, `${out}/plugin/marketplace.png`, 288);
await png(marketplace, `${out}/plugin/marketplace@2x.png`, 512);
await browser.close();
console.log("images written to", out);
