// Builds the marketplace gallery images in "Publication Folder/" from the same B1 renderer the
// live keys use, so the pictures always match what the device shows.
//   node scripts/make-marketing.mjs   (or npm run marketing)
// 1-3: the Dev Deck profile in three situations. 4-5: labelled "manual" images.
// Needs Playwright (or playwright-core) with a Chromium browser, like make-images.mjs.
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { AMBER, CLAUDE_COLORS, DANGER, DONE, OFF, renderKeySvg } from "../src/lib/render.ts";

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

const OUT = "Publication Folder";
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
