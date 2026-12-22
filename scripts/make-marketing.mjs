// Builds the marketplace gallery images in "Publication/" from the same B1 renderer the
// live keys use, so the pictures always match what the device shows.
//   node scripts/make-marketing.mjs   (or npm run marketing)
// 1-3: the Dev Deck profile in three situations. 4-5: labelled "manual" images.
// 6: the profile on a Stream Deck MK.2 (15 keys, 5x3) device mockup. 7-8: the MK.2 on a lamp-lit desk. 9-10: the same, standing on the desk.
// 11-13: 6, 9 and 10 again with the straight-on MK.2 photo.
// 14: image 1 with the Dev Deck Outlined profile, each section labelled.
// Needs Playwright (or playwright-core) with a Chromium browser, like make-images.mjs.
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { AMBER, CLAUDE_COLORS, DANGER, DONE, FAMILY_ACCENT, OFF, SECTION_COLORS, renderKeySvg } from "../src/lib/render.ts";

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

const OUT = "Publication";
const W = 1920;
const H = 960;
const CORAL = "#e8875f";
const BLUE = "#3186FF";

// ---------- key faces (same shapes the actions build) ----------
const C = CLAUDE_COLORS;
const k = {
	back: { kind: "back", title: "Back", subtitle: "Home" },
	agy: (state, subtitle, title = "shop-api") => ({ theme: "antigravity", kind: "status", state, title, subtitle }),
	agyNeed: (count, subtitle) => ({ theme: "antigravity", kind: "counter", count, title: "Need you", subtitle }),
	next: (on, sub) => ({ kind: "toggle", on, ...(on ? {} : { accent: OFF }), title: "next dev", subtitle: sub }),
	port: (on, sub) => ({ kind: "toggle", on, ...(on ? {} : { accent: OFF }), title: "Port", subtitle: sub }),
	status: (slot, state, title, subtitle) => ({ theme: "claude", kind: "status", state, title, subtitle, badge: String(slot) }),
	ctx: (slot, percent, subtitle) => ({ theme: "claude", kind: "gauge", percent, title: `Context ${slot}`, subtitle }),
	plan: (which, percent, subtitle) => ({ theme: "claude", kind: "gauge", percent, title: which === "5h" ? "5h limit" : "Week limit", subtitle }),
	tokens: (slot, glyph, subtitle) => ({ theme: "claude", accent: C.tokens, glyph, title: `Tokens ${slot}`, subtitle }),
	lines: (title, added, removed) => ({ theme: "claude", kind: "lines", title, added, removed }),
	mode: (slot) => ({ theme: "claude", accent: C.tools, glyph: "AUTO", title: `Mode ${slot}`, subtitle: "auto mode" }),
	tools: (slot, n, sub) => ({ theme: "claude", accent: C.tools, glyph: String(n), title: `Tool calls ${slot}`, subtitle: sub }),
	time: (slot, glyph, sub) => ({ theme: "claude", accent: C.time, glyph, title: `Session ${slot}`, subtitle: sub }),
	cost: (slot, glyph) => ({ theme: "claude", accent: C.usage, glyph, title: `Cost ${slot}`, subtitle: "API price" }),
	needOk: (slot, project) => ({ theme: "claude", accent: DONE, glyph: "OK", title: `Need you ${slot}`, subtitle: project }),
	needBang: (project, ask) => ({ theme: "claude", accent: AMBER, glyph: "!", solid: true, title: project, subtitle: ask }),
	empty: (title) => ({ theme: "claude", accent: C.off, glyph: "–", title, subtitle: "No session" }),
};

// ---------- the three situations (rows of the Dev Deck profile, SPEC.md section 4) ----------
const decks = {
	working: [
		[k.back, k.agy("working", "1m · Thinking"), k.agyNeed(0, "1 working"), k.next(true, ":3000 · 12m"), k.port(false, ":3001 off")],
		[k.status(1, "working", "shop-api", "2m · cart.ts"), k.ctx(1, 63, "125k/200k"), k.status(2, "waiting", "web-app", "Approve Bash"), k.ctx(2, 28, "56k/200k"), k.plan("5h", 72, "resets 2h")],
		[k.tokens(1, "126k", "shop-api"), k.needOk(1, "shop-api"), k.lines("shop-api", 412, 87), k.needBang("web-app", "Approve Bash"), k.plan("7d", 41, "resets 3d")],
	],
	alert: [
		[k.back, k.agy("waiting", "Approve edit", "landing"), k.agyNeed(3, "landing"), k.next(true, ":3000 · 2h 5m"), k.port(true, ":3001 · 40m")],
		[k.status(1, "waiting", "shop-api", "Approve Bash"), k.ctx(1, 91, "182k/200k"), k.status(2, "waiting", "web-app", "Pick an option"), k.ctx(2, 76, "152k/200k"), k.plan("5h", 94, "resets 38m")],
		[k.tokens(1, "1.8M", "shop-api"), k.needBang("shop-api", "Approve Bash"), k.tokens(2, "940k", "web-app"), k.needBang("web-app", "Pick an option"), k.plan("7d", 83, "resets 1d")],
	],
	done: [
		[k.back, k.agy("idle", "done · 3m ago", "landing"), k.agyNeed(0, "all clear"), k.next(true, ":3000 · 3h 10m"), k.port(true, ":3001 · 1h 2m")],
		[k.status(1, "idle", "shop-api", "done · 1m ago"), k.ctx(1, 47, "94k/200k"), k.status(2, "idle", "web-app", "done · 6m ago"), k.ctx(2, 35, "70k/200k"), k.plan("5h", 34, "resets 4h")],
		[k.lines("shop-api", 1284, 316), k.needOk(1, "shop-api"), k.cost(2, "$3.42"), k.needOk(2, "web-app"), k.plan("7d", 58, "resets 2d")],
	],
};

// ---------- html helpers ----------
const dataUrl = (svg) => `data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`;
const key = (img, size) => `<img class="key" width="${size}" height="${size}" style="border-radius:${size * 0.2}px" src="${dataUrl(renderKeySvg(img))}">`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function device(rows, size = 150, gap = 16) {
	const grid = rows.map((r) => r.map((img) => key(img, size)).join("")).join("");
	return `<div class="device"><div class="grid" style="grid-template-columns:repeat(5,${size}px);gap:${gap}px">${grid}</div></div>`;
}

const BASE_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{width:${W}px;height:${H}px;overflow:hidden;color:#f2f2f4;font-family:'Segoe UI Variable Display','Segoe UI','SF Pro Display',Helvetica,Arial,sans-serif;
 background:#07080b;position:relative}
.bg{position:absolute;inset:0;background:
 radial-gradient(900px 600px at 12% 8%, rgba(232,135,95,.18), transparent 60%),
 radial-gradient(900px 650px at 92% 95%, rgba(49,134,255,.18), transparent 60%),
 radial-gradient(1200px 800px at 50% 50%, #10121a, #07080b 70%)}
.bg::after{content:"";position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.025) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.025) 1px,transparent 1px);background-size:48px 48px;mask-image:radial-gradient(circle at 50% 50%,#000 30%,transparent 80%)}
.wrap{position:absolute;inset:0}
.device{display:inline-block;padding:30px;border-radius:44px;background:linear-gradient(160deg,#2a2c33,#121318 55%,#0b0c10);
 box-shadow:0 0 0 2px rgba(255,255,255,.07) inset,0 2px 0 rgba(255,255,255,.12) inset,0 40px 90px rgba(0,0,0,.65),0 0 120px rgba(232,135,95,.10)}
.grid{display:grid}
.key{display:block;background:#000}
.eyebrow{display:inline-flex;align-items:center;gap:10px;font-size:20px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:#c9cbd3}
.eyebrow .dot{width:10px;height:10px;border-radius:50%}
h1{font-size:68px;line-height:1.04;font-weight:800;letter-spacing:-1.5px}
h1 .c{color:${CORAL}} h1 .b{color:#6ea8ff} h1 .a{color:${AMBER}} h1 .g{color:#34d399}
p.lead{font-size:26px;line-height:1.45;color:#b8bbc6}
ul.pts{list-style:none;display:flex;flex-direction:column;gap:16px}
ul.pts li{display:flex;gap:14px;align-items:flex-start;font-size:23px;line-height:1.35;color:#dadce3}
ul.pts li i{flex:none;width:12px;height:12px;border-radius:50%;margin-top:10px}
.brand{position:absolute;display:flex;align-items:center;gap:14px;font-size:22px;font-weight:700;color:#e9e9ee}
.brand b{font-weight:800}.brand span{color:#8b8f9c;font-weight:500}
.pill{display:inline-block;padding:6px 14px;border-radius:999px;font-size:17px;font-weight:700;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:#cfd2da}
`;

function brand(pos) {
	return `<div class="brand" style="${pos}"><b>Dev Deck for Claude Code</b><span>· Free &amp; open source · Stream Deck plugin</span></div>`;
}

function page(body, extraCss = "") {
	return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}${extraCss}</style></head><body><div class="bg"></div><div class="wrap">${body}</div></body></html>`;
}

const bullet = (color, text) => `<li><i style="background:${color};box-shadow:0 0 12px ${color}"></i><span>${text}</span></li>`;

// ---------- 1: two sessions at work (text left, deck right) ----------
const img1 = page(`
<div style="position:absolute;left:110px;top:0;bottom:0;width:760px;display:flex;flex-direction:column;justify-content:center;gap:30px">
 <div class="eyebrow"><span class="dot" style="background:${CORAL}"></span>Claude Code · Antigravity · Next.js</div>
 <h1>Every AI agent,<br><span class="c">live on your</span><br><span class="c">Stream Deck.</span></h1>
 <p class="lead">Watch two Claude Code sessions side by side, plus Antigravity and your dev servers, without leaving your editor.</p>
 <ul class="pts">
  ${bullet(CORAL, "Working, needs you or done, for every session")}
  ${bullet("#34d399", "Context, 5-hour and weekly limits as live gauges")}
  ${bullet(BLUE, "Next.js server up or down, with uptime")}
 </ul>
</div>
<div style="position:absolute;right:100px;top:50%;transform:translateY(-50%)">${device(decks.working, 150, 16)}</div>
${brand("left:110px;bottom:46px")}
`);

// ---------- 14: image 1 again, Dev Deck Outlined profile with labelled sections ----------
// Section places as src/lib/profiles.ts OUTLINE_SECTIONS gives them; Next.js keys take the
// nextjs theme and light green, as nextjs.ts does when a section is set.
const OUTLINE_SECTIONS = [
	[undefined, "row-left", "row-right", "row-left", "row-right"],
	["top-left", "top", "top", "top", "top-right"],
	["bottom-left", "bottom", "bottom", "bottom", "bottom-right"],
];
const outlinedWorking = decks.working.map((row, r) =>
	row.map((img, c) => {
		// Column 2 is session 2 in the profile, so its usage key shows web-app here.
		if (r === 2 && c === 2) img = k.tokens(2, "58k", "web-app");
		const section = OUTLINE_SECTIONS[r][c];
		if (!section) return img;
		if (r === 0 && c >= 3) return { ...img, theme: "nextjs", ...(img.on ? { accent: FAMILY_ACCENT.nextjs } : {}), section };
		return { ...img, section };
	}),
);
const AGY_SWEEP = `linear-gradient(90deg,${SECTION_COLORS.antigravity.join(",")})`;
const KS = 150, KG = 16, KP = 30; // key size, gap, device padding
const colX = (c) => KP + c * (KS + KG);
const rowY = (r) => KP + r * (KS + KG);
// A label tab with a bracket that spans columns c0..c1, above (top) or below the device.
function secLabel(c0, c1, side, text, color, sub = "") {
	const x = colX(c0) + 6, w = colX(c1) + KS - colX(c0) - 12;
	const line = color.startsWith("linear") ? color : color;
	const pos = side === "top" ? `bottom:calc(100% + 14px)` : `top:calc(100% + 14px)`;
	const br = side === "top" ? "border-width:2px 2px 0 2px;border-radius:10px 10px 0 0" : "border-width:0 2px 2px 2px;border-radius:0 0 10px 10px";
	const isGrad = color.startsWith("linear");
	return `<div class="slab" style="left:${x}px;width:${w}px;${pos};flex-direction:${side === "top" ? "column" : "column-reverse"}">
 <div class="stxt"${isGrad ? ` style="background:${color};-webkit-background-clip:text;background-clip:text;color:transparent"` : ` style="color:${color}"`}>${text}${sub ? `<span>${sub}</span>` : ""}</div>
 <div class="sbr" style="${br};${isGrad ? `border-image:${line} 1;border-radius:0` : `border-color:${color}`}"></div>
</div>`;
}
const img14 = page(`
<div style="position:absolute;left:110px;top:0;bottom:0;width:700px;display:flex;flex-direction:column;justify-content:center;gap:30px">
 <div class="eyebrow"><span class="dot" style="background:${CORAL}"></span>Dev Deck Outlined profile</div>
 <h1>Every AI agent,<br><span class="c">in its own</span><br><span class="c">section.</span></h1>
 <p class="lead">Each product's keys share one outline, so you can tell Claude Code, Antigravity and Next.js apart at a glance.</p>
 <ul class="pts">
  ${bullet(CORAL, "Claude Code: two sessions, their context and the plan limits")}
  ${bullet("#6ea8ff", "Antigravity: agent status and who needs you")}
  ${bullet(FAMILY_ACCENT.nextjs, "Next.js: dev servers up or down, with uptime")}
 </ul>
</div>
<div style="position:absolute;right:100px;top:50%;transform:translateY(-52%)"><div style="position:relative">
 ${device(outlinedWorking, KS, KG)}
 ${secLabel(0, 0, "top", "Home", "#9ea2ad")}
 ${secLabel(1, 2, "top", "Antigravity", AGY_SWEEP)}
 ${secLabel(3, 4, "top", "Next.js", FAMILY_ACCENT.nextjs, "dev servers")}
 ${secLabel(0, 1, "bottom", "Claude session 1", CORAL)}
 ${secLabel(2, 3, "bottom", "Claude session 2", CORAL)}
 ${secLabel(4, 4, "bottom", "Plan limits", CORAL)}
</div></div>
${brand("left:110px;bottom:46px")}
`, `
.slab{position:absolute;display:flex;align-items:stretch;gap:8px}
.sbr{height:14px;border-style:solid;opacity:.9}
.stxt{align-self:center;font-size:21px;font-weight:800;letter-spacing:.3px;text-align:center;white-space:nowrap}
.stxt span{font-weight:600;color:#8b8f9c;margin-left:8px;font-size:17px}
`);

// ---------- 2: needs you (deck left, text right) ----------
const img2 = page(`
<div style="position:absolute;left:100px;top:50%;transform:translateY(-50%)">${device(decks.alert, 150, 16)}</div>
<div style="position:absolute;right:110px;top:0;bottom:0;width:700px;display:flex;flex-direction:column;justify-content:center;gap:30px">
 <div class="eyebrow"><span class="dot" style="background:${AMBER}"></span>Never miss a prompt</div>
 <h1>Know the moment<br>an agent <span class="a">needs you.</span></h1>
 <p class="lead">A permission prompt or a question lights the key amber, with the folder and what it is asking for.</p>
 <ul class="pts">
  ${bullet(AMBER, "Amber “!” on every key that is waiting on you")}
  ${bullet(DANGER, "Gauges turn yellow at 70% and red at 90%")}
  ${bullet(BLUE, "Antigravity counts every conversation that needs you")}
 </ul>
</div>
${brand("right:110px;bottom:46px")}
`, `.device{box-shadow:0 0 0 2px rgba(255,255,255,.07) inset,0 2px 0 rgba(255,255,255,.12) inset,0 40px 90px rgba(0,0,0,.65),0 0 160px rgba(245,176,65,.16)}
.bg{background:radial-gradient(900px 650px at 28% 50%, rgba(245,176,65,.14), transparent 60%),radial-gradient(800px 600px at 95% 5%, rgba(239,91,75,.10), transparent 60%),radial-gradient(1200px 800px at 50% 50%, #10121a, #07080b 70%)}`);

// ---------- 3: session wrap-up (headline on top, deck centred, stat chips) ----------
const img3 = page(`
<div style="position:absolute;left:0;right:0;top:64px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:16px">
 <div class="eyebrow"><span class="dot" style="background:#34d399"></span>When the work is done</div>
 <h1 style="font-size:60px">See what each session <span class="g">changed</span>, <span class="c">cost</span> and used.</h1>
</div>
<div style="position:absolute;left:50%;top:252px;transform:translateX(-50%)">${device(decks.done, 166, 16)}</div>
<div style="position:absolute;left:96px;top:330px;width:300px;display:flex;flex-direction:column;gap:22px">
 ${["Lines changed: +added / −removed", "Session cost at API prices", "Tokens, tool calls, session time"].map((t, i) => `<div class="card"><b style="color:${["#34d399", C.usage, CORAL][i]}">0${i + 1}</b><span>${t}</span></div>`).join("")}
</div>
<div style="position:absolute;right:96px;top:330px;width:300px;display:flex;flex-direction:column;gap:22px">
 ${["Press a Tokens key to cycle what it shows", "Plan limits with time to reset", "Status only: never types or runs anything"].map((t, i) => `<div class="card"><b style="color:${["#d9a0c4", "#facc15", BLUE][i]}">0${i + 4}</b><span>${t}</span></div>`).join("")}
</div>
`, `.card{display:flex;flex-direction:column;gap:6px;padding:20px 22px;border-radius:20px;background:linear-gradient(160deg,rgba(255,255,255,.07),rgba(255,255,255,.02));border:1px solid rgba(255,255,255,.10);font-size:22px;line-height:1.35;color:#dadce3}
.card b{font-size:18px;letter-spacing:2px}
.bg{background:radial-gradient(900px 600px at 50% 0%, rgba(52,211,153,.12), transparent 60%),radial-gradient(900px 650px at 10% 100%, rgba(232,135,95,.14), transparent 60%),radial-gradient(900px 650px at 92% 95%, rgba(49,134,255,.14), transparent 60%),radial-gradient(1200px 800px at 50% 50%, #10121a, #07080b 70%)}`);

// ---------- 4: manual, every key of the profile labelled ----------
const FAM = { claude: CORAL, antigravity: BLUE, dev: "#9aa3b2" };
const manual = [
	[
		[k.back, "Back", "Returns to the profile you came from.", "dev"],
		[k.agy("working", "1m · Thinking"), "Antigravity status", "Working, needs you or done. Press for the next conversation.", "antigravity"],
		[k.agyNeed(0, "1 working"), "Antigravity Need you", "How many conversations wait on you. Amber above 0.", "antigravity"],
		[k.next(true, ":3000 · 12m"), "Next.js server :3000", "On when the port answers, with uptime. Press to open it.", "dev"],
		[k.port(false, ":3001 off"), "Port :3001", "A second server or port to watch. Set any port.", "dev"],
	],
	[
		[k.status(1, "working", "shop-api", "2m · cart.ts"), "Claude status 1", "Session 1: folder, state and what it is doing now.", "claude"],
		[k.ctx(1, 63, "125k/200k"), "Context 1", "How full session 1's context window is.", "claude"],
		[k.status(2, "waiting", "web-app", "Approve Bash"), "Claude status 2", "Session 2, in a second folder. Amber when it waits.", "claude"],
		[k.ctx(2, 28, "56k/200k"), "Context 2", "How full session 2's context window is.", "claude"],
		[k.plan("5h", 72, "resets 2h"), "5-hour limit", "Plan usage in the current 5-hour window.", "claude"],
	],
	[
		[k.tokens(1, "126k", "shop-api"), "Tokens 1", "Press to cycle: tokens, lines, mode, tools, time, cost.", "claude"],
		[k.needOk(1, "shop-api"), "Need you 1", "Green OK, or amber “!” with what session 1 asks.", "claude"],
		[k.lines("shop-api", 412, 87), "Tokens 2", "Same as Tokens 1 for session 2. Shown: lines changed.", "claude"],
		[k.needBang("web-app", "Approve Bash"), "Need you 2", "Green OK, or amber “!” with what session 2 asks.", "claude"],
		[k.plan("7d", 41, "resets 3d"), "Weekly limit", "Plan usage in the current week, with time to reset.", "claude"],
	],
];
const cell = ([img, name, text, fam], size) => `<div class="cell">${key(img, size)}<div class="lbl"><div class="nm"><i style="background:${FAM[fam]}"></i>${esc(name)}</div><div class="tx">${esc(text)}</div></div></div>`;
const img4 = page(`
<div style="position:absolute;left:0;right:0;top:44px;text-align:center">
 <div class="eyebrow">Quick guide · 1 of 2</div>
 <h2>The Dev Deck profile, key by key</h2>
 <div class="legend"><span><i style="background:${CORAL}"></i>Claude Code</span><span><i style="background:${BLUE}"></i>Antigravity</span><span><i style="background:#9aa3b2"></i>Dev servers</span><span><i style="background:${AMBER}"></i>Needs you</span></div>
</div>
<div class="mgrid">${manual.flat().map((c) => cell(c, 132)).join("")}</div>
`, `h2{font-size:44px;font-weight:800;letter-spacing:-.5px;margin-top:6px}
.legend{display:flex;justify-content:center;gap:30px;margin-top:12px;font-size:18px;color:#b8bbc6}
.legend i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:8px;vertical-align:1px}
.mgrid{position:absolute;left:70px;right:70px;top:212px;display:grid;grid-template-columns:repeat(5,1fr);grid-auto-rows:218px;gap:16px 22px}
.cell{display:flex;gap:16px;align-items:center;padding:14px;border-radius:24px;background:linear-gradient(160deg,rgba(255,255,255,.06),rgba(255,255,255,.015));border:1px solid rgba(255,255,255,.09)}
.cell .key{flex:none}
.lbl{display:flex;flex-direction:column;gap:8px}
.nm{font-size:19px;font-weight:800;line-height:1.2;color:#f4f4f6}
.nm i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px;vertical-align:2px}
.tx{font-size:16px;line-height:1.4;color:#aeb2bd}`);

// ---------- 5: manual, what each key can show ----------
const group = (title, sub, items, size = 116) =>
	`<div class="grp"><div class="gh"><b>${esc(title)}</b><span>${esc(sub)}</span></div><div class="gk">${items
		.map(([img, label, note], i) => `${i && items.arrows ? '<div class="arr">›</div>' : ""}<div class="it">${key(img, size)}<div class="il">${esc(label)}</div>${note ? `<div class="in">${esc(note)}</div>` : ""}</div>`)
		.join("")}</div></div>`;
const cycle = [
	[k.tokens(1, "126k", "shop-api"), "Tokens", "in + out + cache"],
	[k.lines("shop-api", 412, 87), "Lines changed", "+added / −removed"],
	[k.mode(1), "Mode", "permission mode"],
	[k.tools(1, 58, "shop-api"), "Tool calls", "this session"],
	[k.time(1, "48m", "since 14:05"), "Session time", "since it started"],
	[k.cost(1, "$3.42"), "Cost", "at API prices"],
];
cycle.arrows = true;
const img5 = page(`
<div style="position:absolute;left:0;right:0;top:44px;text-align:center">
 <div class="eyebrow">Quick guide · 2 of 2</div>
 <h2>What each key can show</h2>
</div>
<div style="position:absolute;left:70px;right:70px;top:170px;display:flex;flex-direction:column;gap:18px">
 <div class="row">
  ${group("Claude & Antigravity status", "The ring tells you the state", [
		[k.status(1, "working", "shop-api", "2m · cart.ts"), "Working", "spinner"],
		[k.status(1, "waiting", "shop-api", "Approve Bash"), "Needs you", "amber “!”"],
		[k.status(1, "idle", "shop-api", "done · 1m ago"), "Done", "check"],
		[k.status(1, "off", "Claude 1", "No session"), "No session", "dimmed"],
	])}
  ${group("Context & plan gauges", "Colour by how much is used", [
		[k.ctx(1, 42, "84k/200k"), "Under 70%", "green"],
		[k.plan("5h", 78, "resets 3h"), "70 to 89%", "yellow"],
		[k.plan("7d", 94, "resets 6h"), "90% and over", "red"],
	])}
 </div>
 ${group("Tokens keys: press to cycle", "One key, six readings for its session", cycle)}
 <div class="row">
  ${group("Need you 1 / 2", "One flag per session", [
		[k.needOk(1, "shop-api"), "All good", "folder shown"],
		[k.needBang("web-app", "Approve Bash"), "Waiting on you", "and what it asks"],
	])}
  ${group("Antigravity Need you", "Counts every conversation", [
		[k.agyNeed(0, "all clear"), "All clear", ""],
		[k.agyNeed(2, "landing"), "2 waiting", "amber above 0"],
	])}
  ${group("Dev servers", "Does the port answer?", [
		[k.next(true, ":3000 · 12m"), "Up", "with uptime"],
		[k.port(false, ":3001 off"), "Down", "nothing answers"],
	])}
 </div>
</div>
`, `h2{font-size:44px;font-weight:800;letter-spacing:-.5px;margin-top:6px}
.row{display:flex;gap:18px}
.row>.grp{flex:1 1 auto}
.grp{padding:14px 20px 12px;border-radius:24px;background:linear-gradient(160deg,rgba(255,255,255,.06),rgba(255,255,255,.015));border:1px solid rgba(255,255,255,.09)}
.gh{display:flex;align-items:baseline;gap:12px;margin-bottom:10px}
.gh b{font-size:20px;font-weight:800}.gh span{font-size:16px;color:#9ea2ae}
.gk{display:flex;gap:18px;align-items:flex-start;justify-content:space-around}
.it{display:flex;flex-direction:column;align-items:center;gap:4px;width:150px}
.il{font-size:17px;font-weight:800;margin-top:4px}
.in{font-size:14px;color:#9ea2ae}
.arr{align-self:center;margin-top:-40px;font-size:44px;color:${CORAL};opacity:.8}`);

// ---------- 6: the profile on a Stream Deck MK.2 (15 LCD keys, 5x3, on its stand) ----------
// Uses the product photo docs/design/mk2.webp, cut out by scripts/make-mk2-cutout.mjs. That script
// also fits a homography from key-grid space (key c,r centred on (c,r)) to photo pixels, so our key
// art is laid onto the 15 photographed key faces with the photo's own perspective.
// Two photos: ANGLED (docs/design/mk2.webp, 3/4 view on its stand) and FRONT (docs/design/mk2-straight.png,
// straight on, lying flat). Each has its own cutout and key fit from make-mk2-cutout.mjs.
const loadPhoto = (stem, grow) => {
	const j = JSON.parse(fs.readFileSync(`${stem}-keys.json`, "utf8"));
	return { ...j, src: `data:image/png;base64,${fs.readFileSync(j.cutout).toString("base64")}`, faceSize: j.face + grow };
};
const ANGLED = loadPhoto("docs/design/mk2", 0.06);
const FRONT = loadPhoto("docs/design/mk2-straight", 0.13);
const MK2_U = 100; // px per key pitch in the overlay's own space
// faceSize is a little larger than the measured face, so no photo icon shows at the edges;
// a dark cap (.pu) behind each face hides the photo's coloured key sides
// The MK.2 photo at `scale` times its pixel size, keys from `rows`, warm lamp light from `light` (0 to 1).
function mk2Photo(scale, rows = decks.working, light = 0, P = ANGLED) {
	const [[a, b, c], [d, e, f], [g, h, i]] = P.H;
	const m = [(scale * a) / MK2_U, (scale * d) / MK2_U, 0, g / MK2_U, (scale * b) / MK2_U, (scale * e) / MK2_U, 0, h / MK2_U, 0, 0, 1, 0, scale * c, scale * f, 0, i];
	const s = P.faceSize * MK2_U;
	const keys = rows
		.flatMap((row, r) => row.map((img, col) => `<div class="pu" style="left:${col * MK2_U - s / 2 - 8}px;top:${r * MK2_U - s / 2 - 6}px;width:${s + 16}px;height:${s + 22}px"></div><div class="pk" style="left:${col * MK2_U - s / 2}px;top:${r * MK2_U - s / 2}px;width:${s}px;height:${s}px"><img src="${dataUrl(renderKeySvg(img))}"><i></i></div>`))
		.join("");
	const w = P.width * scale;
	const ht = P.height * scale;
	const lit = light
		? `<div class="plit" style="opacity:${light};-webkit-mask-image:url(${P.src});mask-image:url(${P.src})"></div>`
		: "";
	return `<div class="ph" style="width:${w}px;height:${ht}px"><img class="pimg" src="${P.src}"><div class="pgrid" style="transform:matrix3d(${m.join(",")})">${keys}</div>${lit}</div>`;
}
const MK2_CSS = `
.ph{position:relative}
.pimg{position:absolute;inset:0;width:100%;height:100%}
.pgrid{position:absolute;left:0;top:0;width:1px;height:1px;transform-origin:0 0}
.pu{position:absolute;border-radius:${MK2_U * 0.16}px;background:linear-gradient(180deg,#1c1d21,#0b0b0d)}
.pk{position:absolute;border-radius:${MK2_U * 0.12}px;overflow:hidden;background:#000}
.pk img{display:block;width:100%;height:100%}
.pk i{position:absolute;inset:0;background:linear-gradient(150deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 35%,transparent 55%,rgba(0,0,0,.12));box-shadow:0 0 0 1px rgba(0,0,0,.35) inset}
.plit{position:absolute;inset:0;-webkit-mask-size:100% 100%;mask-size:100% 100%;mix-blend-mode:screen;
 background:radial-gradient(80% 70% at 70% 10%, rgba(255,190,120,.35), rgba(255,170,100,.08) 60%, transparent)}`;
const img6 = page(`
<div style="position:absolute;left:0;right:0;top:56px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:14px">
 <div class="eyebrow"><span class="dot" style="background:${CORAL}"></span>Made for Stream Deck MK.2</div>
 <h1 style="font-size:56px">All 15 keys, <span class="c">one live profile.</span></h1>
</div>
<div style="position:absolute;left:50%;top:222px;transform:translateX(-50%)">${mk2Photo(2.3)}</div>
${brand("left:50%;transform:translateX(-50%);bottom:40px;white-space:nowrap")}
`, `${MK2_CSS}
.bg{background:radial-gradient(1000px 520px at 50% 62%, rgba(232,135,95,.13), transparent 65%),radial-gradient(900px 650px at 8% 0%, rgba(49,134,255,.12), transparent 60%),radial-gradient(1200px 800px at 50% 50%, #10121a, #07080b 70%)}`);

// ---------- 7-8: the MK.2 on a desk at night, lit by a desk lamp ----------
// 7: with a monitor showing Antigravity, Claude Code open in its terminal. 8: no computer, name on the left.
// CSS blur keeps the room soft so the desk is in focus (filters are fine here: this is not key art).
const ide = () => {
	const code = [
		['<b class="kw">import</b> { <b class="ty">Cart</b>, <b class="ty">Discount</b> } <b class="kw">from</b> <b class="st">"./types"</b>;'],
		[""],
		['<b class="kw">export function</b> <b class="fn">applyDiscount</b>(cart: <b class="ty">Cart</b>, code: <b class="ty">string</b>) {'],
		['  <b class="kw">const</b> d = <b class="fn">findDiscount</b>(code);'],
		['  <b class="kw">if</b> (!d) <b class="kw">return</b> { ...cart, error: <b class="st">"Unknown code"</b> };'],
		['  <b class="kw">const</b> off = <b class="fn">Math.round</b>(cart.subtotal * d.percent) / <b class="nu">100</b>;'],
		['  <b class="kw">return</b> { ...cart, discount: off, total: cart.subtotal - off };'],
		["}"],
		[""],
		['<b class="kw">export function</b> <b class="fn">cartTotal</b>(cart: <b class="ty">Cart</b>) {'],
		['  <b class="kw">return</b> cart.items.<b class="fn">reduce</b>((s, i) =&gt; s + i.price * i.qty, <b class="nu">0</b>);'],
		["}"],
	];
	const files = ["src", "  api", "  cart.ts", "  checkout.ts", "  types.ts", "tests", "package.json", "README.md"];
	return `<div class="ide">
 <div class="tb"><span class="dots"><i></i><i></i><i></i></span><span>shop-api — Antigravity</span></div>
 <div class="body">
  <div class="act"><i></i><i></i><i></i><i></i></div>
  <div class="tree"><div class="th">EXPLORER</div>${files.map((f) => `<div class="${f.trim() === "cart.ts" ? "sel" : ""}">${f.replace(/ /g, "&nbsp;")}</div>`).join("")}</div>
  <div class="main">
   <div class="tabs"><span class="on">cart.ts</span><span>checkout.ts</span></div>
   <div class="code">${code.map((l, i) => `<div><em>${i + 1}</em>${l[0] || "&nbsp;"}</div>`).join("")}</div>
   <div class="term">
    <div class="tt"><span>PROBLEMS</span><span>OUTPUT</span><span class="on">TERMINAL</span></div>
    <div class="tx">
     <div class="box"><span class="cc">✻</span> Welcome to <b>Claude Code</b><br><span class="dim">&nbsp;&nbsp;cwd: ~/projects/shop-api</span></div>
     <div><span class="dim">&gt;</span> add a discount code field to the cart</div>
     <div><span class="ok">●</span> Read(<b>src/cart.ts</b>)</div>
     <div><span class="ok">●</span> Update(<b>src/cart.ts</b>)</div>
     <div class="dim">&nbsp;&nbsp;⎿ Updated src/cart.ts with <span class="ok">24 additions</span> and <span class="rm">3 removals</span></div>
     <div><span class="cc">✻ Thinking…</span> <span class="dim">(2m · esc to interrupt)</span></div>
    </div>
   </div>
  </div>
 </div>
</div>`;
};
const room = (withComputer, deskTop = 620) => `
<div class="wall"></div>
<div class="far">
 <div class="window"><i></i><i></i></div>
 <div class="shelf" style="left:${withComputer ? 1560 : 120}px"><div class="books">${["#7a4b3a", "#2f4f6f", "#a08550", "#4b5d3a", "#6a3d5a", "#2c2f38", "#8a5a3a"].map((c, i) => `<i style="background:${c};height:${70 + ((i * 23) % 40)}px"></i>`).join("")}</div><div class="board"></div></div>
 <div class="plant" style="left:${withComputer ? 1740 : 1780}px"><i></i><i></i><i></i><i></i><b></b></div>
</div>
<div class="desk" style="top:${deskTop}px"></div>
<div class="pool" style="left:${withComputer ? 1080 : 1180}px"></div>`;
// A desk lamp in local coordinates (x = base centre, y = page top): base, two arms, head over the deck.
const rod = (x1, y1, x2, y2) =>
	`<div class="rod" style="left:${x1}px;top:${y1 - 6}px;width:${Math.hypot(x2 - x1, y2 - y1)}px;transform:rotate(${(Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI}deg)"></div>`;
const lamp = (x) => `<div class="lamp" style="left:${x}px">
 <div class="beamw"><div class="beam"></div></div>
 <div class="base"></div>${rod(0, 646, 70, 390)}${rod(70, 390, -250, 214)}<div class="joint" style="left:62px;top:382px"></div><div class="joint" style="left:-8px;top:636px"></div>
 <div class="head"><div class="bulb"></div></div>
</div>`;
// The MK.2 photo centred on (x, y) of the page, lit by the lamp.
const deskDeck = (x, y, scale) =>
	`<div style="position:absolute;left:${x}px;top:${y}px;transform:translate(-50%,-50%)"><div class="cshadow" style="left:${ANGLED.width * scale * 0.12}px;right:${ANGLED.width * scale * 0.02}px;bottom:${ANGLED.height * scale * 0.03}px;height:${ANGLED.height * scale * 0.2}px"></div>${mk2Photo(scale, decks.working, 1)}</div>`;
// The MK.2 photo standing on the desk: top-left of the photo at (x, y). Shadows follow the photo's own
// ground contour (MK2.base): a tight dark contact line where the body and stand touch the desk, and a
// soft shadow cast away from the lamp (towards the lower left).
function onTable(x, y, scale, P = ANGLED, cast = [-0.19, 0.07]) {
	const W = P.width;
	const dw = W * scale; // width on the page; shadow sizes follow it
	const pts = P.base;
	const line = pts.map((p) => p.join(",")).join(" ");
	const band = [...pts, ...pts.map(([px, py]) => [px + cast[0] * W, py + cast[1] * W]).reverse()].map((p) => p.join(",")).join(" ");
	const svg = (body, blur) =>
		`<svg class="gs" style="filter:blur(${blur}px)" width="${dw}" height="${P.height * scale}" viewBox="0 0 ${W} ${P.height}">${body}</svg>`;
	return `<div style="position:absolute;left:${x}px;top:${y}px">
 ${svg(`<polygon points="${band}" fill="#000" opacity=".55"/>`, dw * 0.038)}
 ${svg(`<polygon points="${band}" fill="#000" opacity=".35" transform="translate(${-0.019 * W} ${0.006 * W})"/>`, dw * 0.012)}
 ${svg(`<polyline points="${line}" fill="none" stroke="#000" stroke-width="${W * 0.0126}" stroke-linejoin="round" opacity=".95"/>`, dw * 0.004)}
 ${mk2Photo(scale, decks.working, 1, P)}
</div>`;
}
const DESK_CSS = `${MK2_CSS}
.wall{position:absolute;inset:0 0 340px 0;background:
 radial-gradient(700px 520px at 74% 40%, rgba(255,176,104,.20), transparent 70%),
 radial-gradient(900px 600px at 15% 20%, rgba(70,110,180,.16), transparent 70%),
 linear-gradient(180deg,#0c0d12,#16161b 70%,#1d1a18)}
.far{position:absolute;inset:0;filter:blur(7px);opacity:.9}
.window{position:absolute;left:90px;top:70px;width:330px;height:420px;border-radius:6px;background:linear-gradient(170deg,#1a2a48,#0c1424 70%);box-shadow:0 0 0 14px #121318,0 0 90px rgba(70,120,210,.25)}
.window i{position:absolute;background:#121318}.window i:first-child{left:158px;top:0;bottom:0;width:14px}.window i:last-child{left:0;right:0;top:200px;height:14px}
.shelf{position:absolute;top:150px;width:260px}.books{display:flex;align-items:flex-end;gap:5px;height:110px}
.books i{width:24px;border-radius:2px}.board{height:12px;background:#2a2119;margin-top:0}
.plant{position:absolute;top:330px;width:150px;height:300px}
.plant i{position:absolute;bottom:90px;left:65px;width:26px;height:190px;border-radius:50%;background:linear-gradient(#2e5a3a,#1b3524);transform-origin:50% 100%}
.plant i:nth-child(1){transform:rotate(-34deg)}.plant i:nth-child(2){transform:rotate(-10deg)}.plant i:nth-child(3){transform:rotate(14deg)}.plant i:nth-child(4){transform:rotate(38deg)}
.plant b{position:absolute;bottom:0;left:38px;width:80px;height:95px;border-radius:6px 6px 18px 18px;background:linear-gradient(#5b4a3e,#3a2f27)}
.desk{position:absolute;left:0;right:0;top:620px;bottom:0;background:
 repeating-linear-gradient(179.3deg,rgba(0,0,0,.0) 0 9px,rgba(0,0,0,.10) 9px 11px,rgba(255,255,255,.02) 11px 15px),
 linear-gradient(180deg,#2a1e16,#3b2a1e 45%,#4a3424)}
.desk::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:rgba(255,210,170,.12)}
.desk::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 60%,rgba(0,0,0,.55))}
.pool{position:absolute;top:560px;width:1100px;height:520px;transform:translateX(-50%);border-radius:50%;
 background:radial-gradient(closest-side,rgba(255,190,120,.34),rgba(255,170,100,.12) 55%,transparent);mix-blend-mode:screen}
.lamp{position:absolute;top:0;width:10px;height:10px}
.lamp .base{position:absolute;left:-90px;top:634px;width:180px;height:36px;border-radius:50%;background:radial-gradient(ellipse at 40% 30%,#4a4b52,#17181c 70%);box-shadow:0 12px 20px rgba(0,0,0,.6)}
.lamp .rod{position:absolute;height:12px;border-radius:6px;transform-origin:0 50%;background:linear-gradient(180deg,#1c1d22,#5a5b63,#1c1d22)}
.lamp .joint{position:absolute;width:16px;height:16px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#6a6b72,#1d1e22)}
.lamp .head{position:absolute;left:-360px;top:150px;width:200px;height:100px;border-radius:100px 100px 16px 16px;transform:rotate(16deg);
 background:linear-gradient(170deg,#44454c,#141519 70%);box-shadow:0 2px 0 rgba(255,255,255,.14) inset}
.lamp .bulb{position:absolute;left:20px;right:20px;bottom:-7px;height:20px;border-radius:50%;background:radial-gradient(closest-side,#fff8ec,#ffd59a 60%,rgba(255,190,120,0));box-shadow:0 0 46px 18px rgba(255,200,130,.5)}
.lamp .beamw{position:absolute;left:-700px;top:236px;width:720px;height:540px;filter:blur(26px);mix-blend-mode:screen}
.lamp .beam{position:absolute;inset:0;clip-path:polygon(380px 0,470px 0,700px 540px,20px 540px);
 background:linear-gradient(180deg,rgba(255,205,150,.22),rgba(255,190,120,.06) 75%,rgba(255,190,120,0))}
.gs{position:absolute;left:0;top:0;overflow:visible}
.cshadow{position:absolute;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.75),rgba(0,0,0,.35) 60%,transparent);transform:rotate(14deg)}
.monitor{position:absolute;left:250px;top:40px;width:1080px;height:612px;filter:blur(1.4px)}
.monitor .scr{position:absolute;inset:0 0 40px 0;border-radius:14px;background:#050506;padding:14px;box-shadow:0 0 0 2px #1d1e23,0 30px 80px rgba(0,0,0,.6),0 0 120px rgba(80,120,255,.18)}
.monitor .neck{position:absolute;left:470px;bottom:-14px;width:140px;height:60px;background:linear-gradient(90deg,#17181c,#34353b,#17181c)}
.monitor .foot{position:absolute;left:380px;bottom:-34px;width:320px;height:26px;border-radius:50%;background:radial-gradient(ellipse at 50% 30%,#3a3b41,#121316 70%)}
.ide{width:100%;height:100%;border-radius:6px;overflow:hidden;background:#1a1b20;font:13px/1.55 'Cascadia Code',Consolas,monospace;color:#c9ccd4;display:flex;flex-direction:column}
.ide b{font-weight:400}
.ide .tb{height:30px;flex:none;display:flex;align-items:center;gap:330px;padding:0 12px;background:#121317;color:#9aa0ac;font:12px 'Segoe UI',sans-serif}
.ide .dots i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px;background:#3a3c44}
.ide .body{flex:1;display:flex;min-height:0}
.ide .act{width:44px;background:#141519;display:flex;flex-direction:column;align-items:center;gap:16px;padding-top:14px}
.ide .act i{width:20px;height:20px;border-radius:5px;background:#33353d}.ide .act i:first-child{background:${BLUE}}
.ide .tree{width:200px;background:#17181d;padding:8px 0;font:13px/1.9 'Segoe UI',sans-serif;color:#aab0bc}
.ide .tree div{padding-left:14px}.ide .tree .th{font-size:11px;letter-spacing:1px;color:#7a808c}
.ide .tree .sel{background:#24324d;color:#fff}
.ide .main{flex:1;display:flex;flex-direction:column;min-width:0}
.ide .tabs{height:32px;display:flex;background:#141519;font:12.5px 'Segoe UI',sans-serif}
.ide .tabs span{padding:7px 18px;color:#808692}.ide .tabs .on{background:#1a1b20;color:#e6e8ee;box-shadow:0 -2px 0 ${BLUE} inset}
.ide .code{padding:10px 0;flex:1}.ide .code em{display:inline-block;width:42px;padding-right:14px;text-align:right;color:#4c515c;font-style:normal}
.ide .kw{color:#c792ea}.ide .ty{color:#7fd0c8}.ide .st{color:#c3e88d}.ide .fn{color:#82aaff}.ide .nu{color:#f78c6c}
.ide .term{height:236px;flex:none;border-top:1px solid #2a2c33;background:#121317}
.ide .tt{display:flex;gap:22px;padding:6px 16px;font:11.5px 'Segoe UI',sans-serif;color:#6f7581}.ide .tt .on{color:#e6e8ee;box-shadow:0 2px 0 ${BLUE}}
.ide .tx{padding:6px 16px;line-height:1.6}
.ide .box{display:inline-block;border:1px solid ${CORAL};border-radius:6px;padding:4px 14px;margin-bottom:6px;width:420px}
.ide .cc{color:${CORAL}}.ide .dim{color:#6f7581}.ide .ok{color:#34d399}.ide .rm{color:#ef5b4b}
.keyboard{position:absolute;left:180px;top:770px;width:600px;height:150px;border-radius:14px;transform:perspective(900px) rotateX(48deg) rotateZ(3deg);filter:blur(1px);
 background:linear-gradient(170deg,#2a2b30,#141519);box-shadow:0 20px 30px rgba(0,0,0,.6);padding:14px;display:grid;grid-template-columns:repeat(15,1fr);gap:6px}
.keyboard i{border-radius:4px;background:linear-gradient(#2f3036,#1b1c21);box-shadow:0 2px 0 rgba(0,0,0,.6)}
.mug{position:absolute;left:1620px;top:690px;width:96px;height:118px;border-radius:8px 8px 20px 20px;background:linear-gradient(90deg,#c9c3ba,#efe9e0 40%,#a9a39a);filter:blur(1.5px)}
.mug::after{content:"";position:absolute;right:-30px;top:24px;width:36px;height:54px;border:10px solid #bfb9b0;border-left:none;border-radius:0 30px 30px 0}
.vign{position:absolute;inset:0;background:radial-gradient(1400px 900px at 55% 62%, transparent 55%, rgba(0,0,0,.55));pointer-events:none}`;
const img7 = page(`
${room(true)}
<div class="monitor"><div class="scr">${ide()}</div><div class="neck"></div><div class="foot"></div></div>
<div class="keyboard">${"<i></i>".repeat(60)}</div>
${lamp(1520)}
<div class="mug"></div>
${deskDeck(1090, 745, 1.32)}
<div class="vign"></div>
`, DESK_CSS);
const img8 = page(`
${room(false)}
${lamp(1700)}
${deskDeck(1220, 650, 1.95)}
<div class="vign"></div>
<div style="position:absolute;left:110px;top:0;bottom:0;width:640px;display:flex;flex-direction:column;justify-content:center;gap:28px">
 <div class="eyebrow"><span class="dot" style="background:${CORAL}"></span>Stream Deck plugin</div>
 <h1 style="font-size:84px;line-height:1.02">Dev Deck<br><span class="c">for Claude Code</span></h1>
 <p class="lead">Live status for Claude Code, Antigravity and your dev servers, on all 15 keys of a Stream Deck MK.2.</p>
 <div><span class="pill">Free &amp; open source</span></div>
</div>
`, DESK_CSS);

// ---------- 9-10: as 7 and 8, with the MK.2 standing on the desk (contact and cast shadows) ----------
const img9 = page(`
${room(true)}
<div class="monitor"><div class="scr">${ide()}</div><div class="neck"></div><div class="foot"></div></div>
<div class="keyboard">${"<i></i>".repeat(60)}</div>
${lamp(1520)}
<div class="mug"></div>
${onTable(880, 520, 1.32)}
<div class="vign"></div>
`, DESK_CSS);
const img10 = page(`
${room(false, 500)}
${lamp(1700)}
${onTable(930, 360, 1.95)}
<div class="vign"></div>
<div style="position:absolute;left:110px;top:0;bottom:0;width:640px;display:flex;flex-direction:column;justify-content:center;gap:28px">
 <div class="eyebrow"><span class="dot" style="background:${CORAL}"></span>Stream Deck plugin</div>
 <h1 style="font-size:84px;line-height:1.02">Dev Deck<br><span class="c">for Claude Code</span></h1>
 <p class="lead">Live status for Claude Code, Antigravity and your dev servers, on all 15 keys of a Stream Deck MK.2.</p>
 <div><span class="pill">Free &amp; open source</span></div>
</div>
`, DESK_CSS);

// ---------- 11-13: as 6, 9 and 10, with the straight-on MK.2 photo (FRONT) ----------
const img11 = page(`
<div style="position:absolute;left:0;right:0;top:56px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:14px">
 <div class="eyebrow"><span class="dot" style="background:${CORAL}"></span>Made for Stream Deck MK.2</div>
 <h1 style="font-size:56px">All 15 keys, <span class="c">one live profile.</span></h1>
</div>
<div style="position:absolute;left:50%;top:236px;transform:translateX(-50%)">${mk2Photo(0.8, decks.working, 0, FRONT)}</div>
${brand("left:50%;transform:translateX(-50%);bottom:40px;white-space:nowrap")}
`, `${MK2_CSS}
.bg{background:radial-gradient(1000px 520px at 50% 62%, rgba(232,135,95,.13), transparent 65%),radial-gradient(900px 650px at 8% 0%, rgba(49,134,255,.12), transparent 60%),radial-gradient(1200px 800px at 50% 50%, #10121a, #07080b 70%)}`);
const img12 = page(`
${room(true)}
<div class="monitor"><div class="scr">${ide()}</div><div class="neck"></div><div class="foot"></div></div>
<div class="keyboard">${"<i></i>".repeat(60)}</div>
${lamp(1520)}
<div class="mug"></div>
${onTable(870, 625, 0.34, FRONT)}
<div class="vign"></div>
`, DESK_CSS);
const img13 = page(`
${room(false, 500)}
${lamp(1700)}
${onTable(830, 420, 0.62, FRONT)}
<div class="vign"></div>
<div style="position:absolute;left:110px;top:0;bottom:0;width:640px;display:flex;flex-direction:column;justify-content:center;gap:28px">
 <div class="eyebrow"><span class="dot" style="background:${CORAL}"></span>Stream Deck plugin</div>
 <h1 style="font-size:84px;line-height:1.02">Dev Deck<br><span class="c">for Claude Code</span></h1>
 <p class="lead">Live status for Claude Code, Antigravity and your dev servers, on all 15 keys of a Stream Deck MK.2.</p>
 <div><span class="pill">Free &amp; open source</span></div>
</div>
`, DESK_CSS);

// ---------- render ----------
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
fs.mkdirSync(OUT, { recursive: true });
const browser = await launch();
const pages = {
	"1-live-status.png": img1,
	"2-needs-you.png": img2,
	"3-session-wrap-up.png": img3,
	"4-guide-every-key.png": img4,
	"5-guide-key-states.png": img5,
	"6-stream-deck-mk2.png": img6,
	"7-desk-setup.png": img7,
	"8-desk-name.png": img8,
	"9-desk-setup-on-table.png": img9,
	"10-desk-name-on-table.png": img10,
	"11-stream-deck-mk2-front.png": img11,
	"12-desk-setup-front.png": img12,
	"13-desk-name-front.png": img13,
	"14-live-status-outlined.png": img14,
};
for (const [name, html] of Object.entries(pages)) {
	const p = await browser.newPage({ viewport: { width: W, height: H } });
	await p.setContent(html);
	await p.waitForLoadState("networkidle");
	await p.screenshot({ path: path.join(OUT, name) });
	await p.close();
}
await browser.close();
console.log(`${Object.keys(pages).length} images written to ${OUT}/`);
