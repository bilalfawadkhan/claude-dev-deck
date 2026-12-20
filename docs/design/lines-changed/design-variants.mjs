// "Lines changed" key face: three design variants for the Claude Code family.
// Each variant is a pure function (key) => SVG string, 144x144, gradients only, no SVG filters,
// with gradient ids made unique per image. `bezel` is the B1 frame from src/lib/render.ts, so
// these drop straight into render.ts as a new `kind: "lines"` (pass bezel/ids from there).
//
// key = { added?: number, removed?: number, title?: string, subtitle?: string }
//   added/removed undefined -> "no session" (dimmed, dashes)
//   both 0                   -> "zero" (dimmed digits, "no changes")

export const LINES_COLORS = { added: "#34d399", removed: "#ef4444", claude: "#e8875f", off: "#9a7a6c" };
const FONT = `font-family="'SF Pro Display', 'Segoe UI', Helvetica, Arial, sans-serif"`;
const MINUS = "\u2212";

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fit = (t, max) => (t.length > max ? `${t.slice(0, max - 1)}…` : t);
function hash(text) {
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return (h >>> 0).toString(36);
}

/** 412 -> "412", 4120 -> "4.1k", 12400 -> "12.4k", 124000 -> "124k", 1.2e6 -> "1.2M". */
export function shortCount(n) {
	n = Math.max(0, Math.floor(n));
	if (n < 1000) return String(n);
	if (n < 100_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
	if (n < 1_000_000) return `${Math.round(n / 1000)}k`;
	return `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
}

/** Shared state for all variants. */
function model(k) {
	const known = Number.isFinite(k.added) && Number.isFinite(k.removed);
	const zero = known && k.added === 0 && k.removed === 0;
	const plus = known ? (zero ? "0" : `+${shortCount(k.added)}`) : "–";
	const minus = known ? (zero ? "0" : `${MINUS}${shortCount(k.removed)}`) : "–";
	const total = known ? k.added + k.removed : 0;
	const share = total > 0 ? k.added / total : 0.5; // added share, for proportional variants
	const g = known ? LINES_COLORS.added : LINES_COLORS.off;
	const r = known ? LINES_COLORS.removed : LINES_COLORS.off;
	const dim = !known || zero;
	const title = k.title ?? "Lines";
	const subtitle = k.subtitle ?? (!known ? "no session" : zero ? "no changes" : undefined);
	const accent = known ? LINES_COLORS.claude : LINES_COLORS.off;
	return { known, zero, plus, minus, share, g, r, dim, title, subtitle, accent };
}

/** Big digits shrink with length so "+12.4k" still fits. */
const digitSize = (text, base) => (text.length <= 4 ? base : text.length === 5 ? base * 0.86 : base * 0.76);

function makeIds(variant, k) {
	const id = hash(variant + JSON.stringify(k));
	return { halo: `h${id}`, glass: `g${id}`, edge: `e${id}`, top: `t${id}`, bot: `b${id}`, gh: `gh${id}`, rh: `rh${id}` };
}
const radial = (id, color, op) =>
	`<radialGradient id="${id}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

// ---------------------------------------------------------------------------------------------
// Variant A: split ring. Gauge-sized ring (r 52), top half green, bottom half red, small gaps at
// 3 and 9 o'clock where a thin divider carries the label. Added above, removed below.
export function linesSplitRing(k, bezel) {
	const m = model(k);
	const ids = makeIds("A", k);
	const R = 52, W = 8, len = Math.PI * R, gap = 6;
	const half = (color, rot, op) =>
		`<circle cx="72" cy="72" r="${R}" fill="none" stroke="${color}" stroke-opacity="${op}" stroke-width="${W}" stroke-linecap="round" stroke-dasharray="${(len - gap * 2).toFixed(2)} ${(len * 2).toFixed(2)}" stroke-dashoffset="${-gap}" transform="rotate(${rot} 72 72)"/>`;
	const op = m.dim ? 0.35 : 1;
	const sP = digitSize(m.plus, 30), sM = digitSize(m.minus, 30);
	const textOp = m.dim ? 0.5 : 1;
	const lbl = fit(m.subtitle ?? m.title, 11);
	const inner = [
		`<defs>${radial(ids.gh, m.g, m.dim ? 0.12 : 0.32)}${radial(ids.rh, m.r, m.dim ? 0.12 : 0.32)}</defs>`,
		`<circle cx="72" cy="50" r="50" fill="url(#${ids.gh})"/><circle cx="72" cy="94" r="50" fill="url(#${ids.rh})"/>`,
		half(m.g, 180, 0.18).replace(`stroke-linecap="round" `, ""), half(m.r, 0, 0.18).replace(`stroke-linecap="round" `, ""),
		half(m.g, 180, op), half(m.r, 0, op),
		`<text x="72" y="${(59).toFixed(1)}" ${FONT} font-size="${sP.toFixed(1)}" font-weight="800" fill="${m.g}" fill-opacity="${textOp}" text-anchor="middle">${esc(m.plus)}</text>`,
		`<text x="72" y="76.5" ${FONT} font-size="12" font-weight="700" fill="${m.accent}" text-anchor="middle">${esc(lbl)}</text>`,
		`<text x="72" y="${(85 + sM * 0.72).toFixed(1)}" ${FONT} font-size="${sM.toFixed(1)}" font-weight="800" fill="${m.r}" fill-opacity="${textOp}" text-anchor="middle">${esc(m.minus)}</text>`,
	].join("");
	return bezel("claude", m.accent, inner, ids);
}

// ---------------------------------------------------------------------------------------------
// Variant B: split screen. The black screen itself is two lit halves, green over red, each with
// its own neon edge; a coral glass pill on the seam carries the project name (Claude identity).
export function linesSplitHalves(k, bezel) {
	const m = model(k);
	const ids = makeIds("B", k);
	const a = m.dim ? 0.13 : 0.34;
	const topPath = `M9 71 V28 A19 19 0 0 1 28 9 H116 A19 19 0 0 1 135 28 V71 Z`;
	const botPath = `M9 73 V116 A19 19 0 0 0 28 135 H116 A19 19 0 0 0 135 116 V73 Z`;
	const sP = digitSize(m.plus, 38), sM = digitSize(m.minus, 38);
	const textOp = m.dim ? 0.5 : 1;
	const edgeOp = m.dim ? 0.35 : 0.95;
	const lbl = fit(m.subtitle ?? m.title, 11);
	const inner = [
		`<defs>`,
		`<linearGradient id="${ids.top}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${m.g}" stop-opacity="${a}"/><stop offset="1" stop-color="${m.g}" stop-opacity="${a * 0.15}"/></linearGradient>`,
		`<linearGradient id="${ids.bot}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${m.r}" stop-opacity="${a}"/><stop offset="1" stop-color="${m.r}" stop-opacity="${a * 0.15}"/></linearGradient>`,
		`</defs>`,
		`<path d="${topPath}" fill="url(#${ids.top})" stroke="${m.g}" stroke-opacity="${edgeOp}" stroke-width="2.2"/>`,
		`<path d="${botPath}" fill="url(#${ids.bot})" stroke="${m.r}" stroke-opacity="${edgeOp}" stroke-width="2.2"/>`,
		`<text x="72" y="${(40 + sP * 0.36).toFixed(1)}" ${FONT} font-size="${sP.toFixed(1)}" font-weight="800" fill="#ffffff" fill-opacity="${textOp}" text-anchor="middle">${esc(m.plus)}</text>`,
		`<text x="72" y="${(105 + sM * 0.36).toFixed(1)}" ${FONT} font-size="${sM.toFixed(1)}" font-weight="800" fill="#ffffff" fill-opacity="${textOp}" text-anchor="middle">${esc(m.minus)}</text>`,
		`<rect x="30" y="62" width="84" height="20" rx="10" fill="#0b0605" stroke="${m.accent}" stroke-width="1.6"/>`,
		`<text x="72" y="76.2" ${FONT} font-size="12" font-weight="700" fill="${m.accent}" text-anchor="middle">${esc(lbl)}</text>`,
	].join("");
	return bezel("claude", m.accent, inner, ids);
}

// ---------------------------------------------------------------------------------------------
// Variant C: diff stat. GitHub-style row of five blocks on the seam, green blocks for the added
// share and red for the removed share. Label on top, green count above the blocks, red below.
export function linesDiffStat(k, bezel) {
	const m = model(k);
	const ids = makeIds("C", k);
	const n = 5;
	const greens = !m.known || m.zero ? 0 : Math.max(m.share > 0 ? 1 : 0, Math.min(m.share < 1 ? n - 1 : n, Math.round(m.share * n)));
	const sP = digitSize(m.plus, 32), sM = digitSize(m.minus, 32);
	const textOp = m.dim ? 0.5 : 1;
	const blocks = Array.from({ length: n }, (_, i) => {
		const x = 31 + i * 17;
		const c = m.dim ? "#ffffff" : i < greens ? m.g : m.r;
		const o = m.dim ? 0.14 : 1;
		return `<rect x="${x}" y="72" width="14" height="14" rx="3.5" fill="${c}" fill-opacity="${o}"/>`;
	}).join("");
	const lbl = fit(m.subtitle ?? m.title, 13);
	const inner = [
		`<defs>${radial(ids.gh, m.g, m.dim ? 0.1 : 0.3)}${radial(ids.rh, m.r, m.dim ? 0.1 : 0.3)}</defs>`,
		`<circle cx="72" cy="52" r="44" fill="url(#${ids.gh})"/><circle cx="72" cy="108" r="44" fill="url(#${ids.rh})"/>`,
		`<text x="72" y="30" ${FONT} font-size="12.5" font-weight="700" fill="${m.accent}" text-anchor="middle">${esc(lbl)}</text>`,
		`<text x="72" y="${(64).toFixed(1)}" ${FONT} font-size="${sP.toFixed(1)}" font-weight="800" fill="${m.g}" fill-opacity="${textOp}" text-anchor="middle">${esc(m.plus)}</text>`,
		blocks,
		`<text x="72" y="${(96 + sM * 0.72).toFixed(1)}" ${FONT} font-size="${sM.toFixed(1)}" font-weight="800" fill="${m.r}" fill-opacity="${textOp}" text-anchor="middle">${esc(m.minus)}</text>`,
	].join("");
	return bezel("claude", m.accent, inner, ids);
}

export const VARIANTS = {
	A: { name: "A · Split ring", fn: linesSplitRing },
	B: { name: "B · Split halves", fn: linesSplitHalves },
	C: { name: "C · Diff stat", fn: linesDiffStat },
};
export const STATES = {
	normal: { added: 412, removed: 87, title: "shop-api" },
	big: { added: 12400, removed: 3100, title: "shop-api" },
	zero: { added: 0, removed: 0, title: "shop-api" },
	off: { title: "Lines" },
};
