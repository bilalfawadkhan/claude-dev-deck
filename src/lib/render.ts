/**
 * Renders key images as SVG data URLs, so keys can show live status without shipping
 * per-state PNGs. Keys are 144x144 (the @2x size).
 *
 * Style "B1 glass bezel" (see SPEC.md section 3 and docs/design/): a black screen inside a
 * frosted glass frame, with neon accents. Glows are radial gradients; there are no SVG
 * filters, so the key renders the same on the device as in a browser.
 *
 * Families keep keys apart at a glance:
 *   claude      - coral, with a neutral glass edge tinted by the accent
 *   antigravity - logo blue, with a light blue glass edge
 *   nextjs      - Next.js server keys: drawn like dev keys, green in a section outline
 *   dev         - neutral glass with cool accents (git violet, npm sky, run cyan)
 * "Needs you" is amber in every family.
 *
 * Section outline (optional, the "Dev Deck Outlined" profile): keys of one product share one
 * rounded outline. Each key draws its own piece of it from its `section` position, since every
 * key is a separate screen. Claude coral, Antigravity a smooth sweep through its logo colours,
 * Next.js green. A key with no section renders exactly as without this feature.
 *
 * This file must stay plain, erasable TypeScript: scripts and tests import it directly
 * with Node's type stripping.
 */

export type Family = "dev" | "claude" | "antigravity" | "nextjs";
/** Kept as an alias: actions pick their palette family with `theme`. */
export type Theme = Family;

/** Shared accents. */
export const AMBER = "#f5b041";
export const DONE = "#7fd1a8";
export const DANGER = "#ef5b4b";
export const OFF = "#6b7280";

/** Family accent colours. */
export const FAMILY_ACCENT: Record<Family, string> = {
	claude: "#e8875f",
	antigravity: "#3186FF",
	dev: "#9aa3b2",
	nextjs: "#22c55e",
};

/** Section outline colours. Antigravity: its logo colours, swept from the top left. */
export const SECTION_COLORS = {
	claude: FAMILY_ACCENT.claude,
	nextjs: FAMILY_ACCENT.nextjs,
	antigravity: ["#3186FF", "#FC413D", "#FFCC00", "#00B95C"],
} as const;

/** A key's place in its section: column and row inside a group of cols x rows keys. */
export type Group = { col: number; row: number; cols: number; rows: number };

/**
 * Section positions, as the `section` setting stores them. Each maps to the smallest group
 * that gives the right piece of outline: a corner, a straight run, or a full ring.
 */
export const SECTIONS: Record<string, Group> = {
	single: { col: 0, row: 0, cols: 1, rows: 1 },
	"top-left": { col: 0, row: 0, cols: 2, rows: 2 },
	top: { col: 1, row: 0, cols: 3, rows: 2 },
	"top-right": { col: 1, row: 0, cols: 2, rows: 2 },
	left: { col: 0, row: 1, cols: 2, rows: 3 },
	middle: { col: 1, row: 1, cols: 3, rows: 3 },
	right: { col: 1, row: 1, cols: 2, rows: 3 },
	"bottom-left": { col: 0, row: 1, cols: 2, rows: 2 },
	bottom: { col: 1, row: 1, cols: 3, rows: 2 },
	"bottom-right": { col: 1, row: 1, cols: 2, rows: 2 },
	"row-left": { col: 0, row: 0, cols: 2, rows: 1 },
	"row-middle": { col: 1, row: 0, cols: 3, rows: 1 },
	"row-right": { col: 1, row: 0, cols: 2, rows: 1 },
	"col-top": { col: 0, row: 0, cols: 1, rows: 2 },
	"col-middle": { col: 0, row: 1, cols: 1, rows: 3 },
	"col-bottom": { col: 0, row: 1, cols: 1, rows: 2 },
};

/** Gauge zone colours: green under 70%, yellow 70 to 89%, red 90% and over. */
export const GAUGE_COLORS = { green: "#34d399", yellow: "#facc15", red: "#ef4444" } as const;

/** Dev keys: neutral or cool accents. */
export const COLORS = {
	working: "#60a5fa",
	waiting: AMBER,
	idle: "#34d399",
	error: "#fb7185",
	off: OFF,
	compacting: "#c084fc",
	git: "#a78bfa",
	npm: "#38bdf8",
	run: "#22d3ee",
} as const;

/** Claude keys: coral, with amber for "needs you". */
export const CLAUDE_COLORS = {
	working: FAMILY_ACCENT.claude,
	waiting: AMBER,
	idle: DONE,
	error: DANGER,
	off: "#9a7a6c",
	compacting: "#e78aa3",
	usage: "#f0a27a",
	tokens: FAMILY_ACCENT.claude,
	tools: "#d9a0c4",
	time: "#f3c9a5",
} as const;

/** Antigravity keys: logo blue. */
export const ANTIGRAVITY_COLORS = {
	working: FAMILY_ACCENT.antigravity,
	waiting: AMBER,
	idle: DONE,
	error: DANGER,
	off: OFF,
	light: "#749BFF",
} as const;

export type StatusState = "working" | "waiting" | "idle" | "error" | "off";

type Common = {
	/** Palette family. Defaults to dev. */
	theme?: Family;
	/** Overrides the colour the kind would normally pick. */
	accent?: string;
	/** Main label. */
	title?: string;
	/** Smaller second line, in the accent colour. */
	subtitle?: string;
	/** Tiny badge text in the top right corner, e.g. a count. Glyph and status keys only. */
	badge?: string;
	/** Place in the product's section outline (a key of `SECTIONS`). Unset: no outline. */
	section?: string;
};

/** Big glyph or short word, with a label underneath. Used by the dev command keys. */
export type GlyphKey = Common & {
	kind?: "glyph";
	accent: string;
	glyph?: string;
	/** Stronger glow and an accent-coloured frame, for "needs you" or errors. */
	solid?: boolean;
};
/** Neon ring with a spinner, "!" or check. */
export type StatusKey = Common & { kind: "status"; state: StatusState };
/** Switch pill, lit when on. */
export type ToggleKey = Common & { kind: "toggle"; on: boolean };
/** Full-size ring. `percent` undefined shows "?". */
export type GaugeKey = Common & { kind: "gauge"; percent?: number };
/** Big number, amber above 0. */
export type CounterKey = Common & { kind: "counter"; count: number };
/** Back arrow in a glass chip: returns to the previous profile. */
export type BackKey = Common & { kind: "back" };
/**
 * Lines changed: the screen split in two lit halves, green with "+added" on top and red with
 * "-removed" below, and the title in a pill on the seam. Both counts undefined dims the key
 * ("no session"); both 0 dims it too ("no changes"). Design: docs/design/lines-changed/.
 */
export type LinesKey = Common & { kind: "lines"; added?: number; removed?: number };

export type KeyImage = GlyphKey | StatusKey | ToggleKey | GaugeKey | CounterKey | BackKey | LinesKey;

/** Lines changed colours: the gauge's green and red. */
export const LINES_COLORS = { added: GAUGE_COLORS.green, removed: GAUGE_COLORS.red } as const;

const FONT = `font-family="'SF Pro Display', 'Segoe UI', Helvetica, Arial, sans-serif"`;

function esc(text: string): string {
	return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function fit(text: string, max: number): string {
	return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Short stable hash, so gradient ids are unique per image but the same image gives the same SVG. */
function hash(text: string): string {
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return (h >>> 0).toString(36);
}

/** Gauge colour for a percentage. */
export function gaugeColor(percent: number): string {
	return percent >= 90 ? GAUGE_COLORS.red : percent >= 70 ? GAUGE_COLORS.yellow : GAUGE_COLORS.green;
}

/** Ring colour for a live status. Working uses the family accent; the rest are shared. */
export function statusColor(state: StatusState, family: Family): string {
	switch (state) {
		case "working":
			return family === "dev" ? COLORS.working : FAMILY_ACCENT[family];
		case "waiting":
			return AMBER;
		case "idle":
			return DONE;
		case "error":
			return DANGER;
		default:
			return OFF;
	}
}

/** Gradient ids for one image. */
type Ids = { halo: string; glass: string; edge: string; top: string; bot: string; sweep: string; group?: Group };

function radial(id: string, color: string, opacity: number): string {
	return `<radialGradient id="${id}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
}

/**
 * The glass bezel around a black screen. `inner` is drawn on top of the screen.
 * Antigravity keys always get the light blue edge; the others tint the edge with the accent.
 */
export function bezel(family: Family, accent: string, inner: string, ids: Ids): string {
	const defs =
		family === "antigravity"
			? `<linearGradient id="${ids.glass}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe0ff" stop-opacity=".40"/><stop offset=".5" stop-color="${ANTIGRAVITY_COLORS.light}" stop-opacity=".12"/><stop offset="1" stop-color="${FAMILY_ACCENT.antigravity}" stop-opacity=".35"/></linearGradient>` +
				`<linearGradient id="${ids.edge}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3ecff"/><stop offset=".5" stop-color="${ANTIGRAVITY_COLORS.light}" stop-opacity=".45"/><stop offset="1" stop-color="#a9c4ff"/></linearGradient>`
			: `<linearGradient id="${ids.glass}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".30"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".08"/><stop offset="1" stop-color="${accent}" stop-opacity=".28"/></linearGradient>` +
				`<linearGradient id="${ids.edge}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".85"/><stop offset=".55" stop-color="#ffffff" stop-opacity=".1"/><stop offset="1" stop-color="${accent}" stop-opacity=".8"/></linearGradient>`;
	const outlined = !!ids.group && family !== "dev";
	// In a section, the key's own glass edge goes neutral so the shared outline carries the colour.
	const edge = outlined
		? `stroke="#ffffff" stroke-opacity=".18" stroke-width="1"`
		: `stroke="url(#${ids.edge})" ${family === "antigravity" ? `stroke-width="2" stroke-opacity=".9"` : `stroke-width="1.5"`}`;
	return [
		`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">`,
		`<defs>${radial(ids.halo, accent, 0.45)}${defs}</defs>`,
		`<rect width="144" height="144" fill="#0a0a0c"/>`,
		`<rect x="1" y="1" width="142" height="142" rx="26" fill="url(#${ids.glass})" ${edge}/>`,
		outlined ? sectionOutline(family, ids.group as Group, ids.sweep) : "",
		`<rect x="9" y="9" width="126" height="126" rx="19" fill="#030303" stroke="#ffffff" stroke-opacity=".12" stroke-width="1"/>`,
		inner,
		`</svg>`,
	].join("");
}

/**
 * The key's piece of its section outline: the whole group's rounded rectangle, shifted by the
 * key's place in it. The 144x144 viewport clips it, so a corner key shows a rounded corner and
 * a key between corners a straight run. The Antigravity sweep spans the whole group.
 */
function sectionOutline(family: Family, g: Group, sweepId: string): string {
	const inset = 7;
	const rect = `x="${inset - g.col * 144}" y="${inset - g.row * 144}" width="${g.cols * 144 - 2 * inset}" height="${g.rows * 144 - 2 * inset}" rx="22" fill="none"`;
	let defs = "";
	let stroke: string;
	if (family === "antigravity") {
		const [b, r, y, gr] = SECTION_COLORS.antigravity;
		defs = `<defs><linearGradient id="${sweepId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${b}"/><stop offset=".38" stop-color="${r}"/><stop offset=".66" stop-color="${y}"/><stop offset="1" stop-color="${gr}"/></linearGradient></defs>`;
		stroke = `url(#${sweepId})`;
	} else {
		stroke = family === "nextjs" ? SECTION_COLORS.nextjs : SECTION_COLORS.claude;
	}
	return `${defs}<rect ${rect} stroke="${stroke}" stroke-width="9" stroke-opacity=".22"/><rect ${rect} stroke="${stroke}" stroke-width="4"/>`;
}

function halo(ids: Ids, cy: number, r: number): string {
	return `<circle cx="72" cy="${cy}" r="${r}" fill="url(#${ids.halo})"/>`;
}

/** Title and subtitle under the icon. Long titles shrink before they are cut. */
function label(title: string | undefined, subtitle: string | undefined, color: string, y = 108): string {
	let out = "";
	if (title) {
		const size = title.length <= 11 ? 18 : title.length <= 13 ? 15.5 : 13.5;
		out += `<text x="72" y="${y}" ${FONT} font-size="${size}" font-weight="700" fill="#ffffff" text-anchor="middle">${esc(fit(title, 16))}</text>`;
	}
	if (subtitle) {
		out += `<text x="72" y="${y + 18}" ${FONT} font-size="12.5" font-weight="600" fill="${color}" text-anchor="middle">${esc(fit(subtitle, 18))}</text>`;
	}
	return out;
}

/** Spinner, "!", check, cross or dash in the middle of a status ring. */
function stateIcon(state: StatusState, cx: number, cy: number, r: number, color: string): string {
	if (state === "working") {
		const at = (deg: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)].map((n) => +n.toFixed(2));
		const [x1, y1] = at(-90);
		const [x2, y2] = at(180);
		return (
			`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-opacity=".22" stroke-width="${r * 0.28}"/>` +
			`<path d="M${x1} ${y1} A${r} ${r} 0 1 1 ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${r * 0.28}" stroke-linecap="round"/>`
		);
	}
	if (state === "waiting") {
		return `<rect x="${cx - r * 0.13}" y="${cy - r * 0.7}" width="${r * 0.26}" height="${r * 0.9}" rx="${r * 0.13}" fill="${color}"/><circle cx="${cx}" cy="${cy + r * 0.55}" r="${r * 0.15}" fill="${color}"/>`;
	}
	if (state === "idle") {
		return `<path d="M${cx - r * 0.55} ${cy + r * 0.02} L${cx - r * 0.12} ${cy + r * 0.45} L${cx + r * 0.6} ${cy - r * 0.45}" fill="none" stroke="${color}" stroke-width="${r * 0.24}" stroke-linecap="round" stroke-linejoin="round"/>`;
	}
	if (state === "error") {
		const d = r * 0.45;
		return `<path d="M${cx - d} ${cy - d} L${cx + d} ${cy + d} M${cx + d} ${cy - d} L${cx - d} ${cy + d}" stroke="${color}" stroke-width="${r * 0.24}" stroke-linecap="round"/>`;
	}
	return `<path d="M${cx - r * 0.45} ${cy} H${cx + r * 0.45}" stroke="${color}" stroke-width="${r * 0.22}" stroke-linecap="round"/>`;
}

function badge(text: string | undefined, color: string): string {
	if (!text) return "";
	return `<circle cx="116" cy="28" r="11" fill="${color}" fill-opacity=".22" stroke="${color}" stroke-width="1.4"/><text x="116" y="32.5" ${FONT} font-size="12" font-weight="800" fill="#ffffff" text-anchor="middle">${esc(fit(text, 3))}</text>`;
}

const CHIP = `<rect x="44" y="24" width="56" height="56" rx="16" fill="#ffffff" fill-opacity=".07" stroke="#ffffff" stroke-opacity=".25"/>`;

function drawStatus(k: StatusKey, family: Family, ids: Ids): string {
	const c = k.accent ?? statusColor(k.state, family);
	const lit = k.state !== "off";
	const ring =
		`<circle cx="72" cy="52" r="30" fill="none" stroke="${c}" stroke-opacity=".18" stroke-width="11"/>` +
		`<circle cx="72" cy="52" r="30" fill="none" stroke="${c}" stroke-width="3.5"${lit ? "" : ` stroke-opacity=".6"`}/>`;
	return bezel(family, c, `${lit ? halo(ids, 52, 48) : ""}${ring}${stateIcon(k.state, 72, 52, 14, c)}${label(k.title, k.subtitle, c)}${badge(k.badge, c)}`, ids);
}

function drawToggle(k: ToggleKey, family: Family, ids: Ids): string {
	const on = k.accent ?? (family === "dev" ? COLORS.npm : FAMILY_ACCENT[family]);
	const c = k.on ? on : "#666666";
	const pill =
		`<rect x="40" y="38" width="64" height="30" rx="15" fill="${k.on ? on : "#2a2a2e"}" fill-opacity="${k.on ? 0.9 : 1}" stroke="#ffffff" stroke-opacity=".3"/>` +
		`<circle cx="${k.on ? 89 : 55}" cy="53" r="11" fill="#ffffff"${k.on ? "" : ` fill-opacity=".75"`}/>`;
	return bezel(family, c, `${k.on ? halo(ids, 52, 42) : ""}${pill}${label(k.title, k.subtitle, k.on ? on : "#8a8f99")}`, ids);
}

function drawGauge(k: GaugeKey, family: Family, ids: Ids): string {
	const known = typeof k.percent === "number" && Number.isFinite(k.percent);
	const pct = known ? Math.max(0, Math.min(100, k.percent as number)) : 0;
	const c = k.accent ?? (known ? gaugeColor(pct) : OFF);
	const r = 52;
	const w = 8;
	const len = 2 * Math.PI * r;
	const arc = (from: number, to: number) => (len * (to - from)) / 100;
	// Faint track in three zones, with a small gap between them.
	const zone = (from: number, to: number, color: string) =>
		`<circle cx="72" cy="72" r="${r}" fill="none" stroke="${color}" stroke-opacity=".22" stroke-width="${w}" stroke-dasharray="${(arc(from, to) - 2).toFixed(2)} ${len.toFixed(2)}" stroke-dashoffset="${(-arc(0, from)).toFixed(2)}" transform="rotate(-90 72 72)"/>`;
	const fill =
		known && pct > 0
			? `<circle cx="72" cy="72" r="${r}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${arc(0, pct).toFixed(2)} ${len.toFixed(2)}" transform="rotate(-90 72 72)"/>`
			: "";
	const value = known ? `${Math.round(pct)}%` : "?";
	const inner = [
		`<circle cx="72" cy="72" r="58" fill="url(#${ids.halo})"/>`,
		zone(0, 70, GAUGE_COLORS.green),
		zone(70, 90, GAUGE_COLORS.yellow),
		zone(90, 100, GAUGE_COLORS.red),
		fill,
		k.title ? `<text x="72" y="51" ${FONT} font-size="13" font-weight="700" fill="#ffffff" fill-opacity=".85" text-anchor="middle">${esc(fit(k.title, 12))}</text>` : "",
		`<text x="72" y="81" ${FONT} font-size="26" font-weight="800" fill="#ffffff" text-anchor="middle">${value}</text>`,
		k.subtitle ? `<text x="72" y="101" ${FONT} font-size="14" font-weight="700" fill="${c}" text-anchor="middle">${esc(fit(k.subtitle, 11))}</text>` : "",
	].join("");
	return bezel(family, c, inner, ids);
}

function drawCounter(k: CounterKey, family: Family, ids: Ids): string {
	const c = k.accent ?? (k.count > 0 ? AMBER : DONE);
	const n = k.count > 99 ? "99+" : String(Math.max(0, Math.floor(k.count)));
	const size = n.length <= 2 ? 50 : 38;
	return bezel(family, c, `${halo(ids, 52, 50)}<text x="72" y="70" ${FONT} font-size="${size}" font-weight="800" fill="${c}" text-anchor="middle">${n}</text>${label(k.title, k.subtitle, c)}`, ids);
}

function drawBack(k: BackKey, family: Family, ids: Ids): string {
	const c = k.accent ?? FAMILY_ACCENT[family];
	const arrow = `<path d="M78 40 L66 52 L78 64" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
	return bezel(family, c, `${halo(ids, 52, 38)}${CHIP}${arrow}${label(k.title ?? "Back", k.subtitle ?? "Home", c)}`, ids);
}

/** 412 -> "412", 4120 -> "4.1k", 124000 -> "124k", 1.2e6 -> "1.2M". */
export function shortCount(n: number): string {
	n = Math.max(0, Math.floor(n));
	if (n < 1000) return String(n);
	if (n < 100_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
	if (n < 1_000_000) return `${Math.round(n / 1000)}k`;
	return `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
}

function drawLines(k: LinesKey, family: Family, ids: Ids): string {
	const known = Number.isFinite(k.added) && Number.isFinite(k.removed);
	const zero = known && k.added === 0 && k.removed === 0;
	const plus = !known ? "–" : zero ? "0" : `+${shortCount(k.added as number)}`;
	const minus = !known ? "–" : zero ? "0" : `\u2212${shortCount(k.removed as number)}`;
	const dim = !known || zero;
	const accent = k.accent ?? (known ? FAMILY_ACCENT[family] : family === "claude" ? CLAUDE_COLORS.off : OFF);
	const g = known ? LINES_COLORS.added : accent;
	const r = known ? LINES_COLORS.removed : accent;
	const a = dim ? 0.13 : 0.34;
	const edge = dim ? 0.35 : 0.95;
	const textOp = dim ? 0.5 : 1;
	const size = (t: string) => (t.length <= 4 ? 38 : t.length === 5 ? 38 * 0.86 : 38 * 0.76);
	const sP = size(plus);
	const sM = size(minus);
	const text = k.subtitle ?? (!known ? "no session" : zero ? "no changes" : (k.title ?? "Lines"));
	const inner = [
		`<defs>`,
		`<linearGradient id="${ids.top}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g}" stop-opacity="${a}"/><stop offset="1" stop-color="${g}" stop-opacity="${+(a * 0.15).toFixed(3)}"/></linearGradient>`,
		`<linearGradient id="${ids.bot}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${r}" stop-opacity="${a}"/><stop offset="1" stop-color="${r}" stop-opacity="${+(a * 0.15).toFixed(3)}"/></linearGradient>`,
		`</defs>`,
		`<path d="M9 71 V28 A19 19 0 0 1 28 9 H116 A19 19 0 0 1 135 28 V71 Z" fill="url(#${ids.top})" stroke="${g}" stroke-opacity="${edge}" stroke-width="2.2"/>`,
		`<path d="M9 73 V116 A19 19 0 0 0 28 135 H116 A19 19 0 0 0 135 116 V73 Z" fill="url(#${ids.bot})" stroke="${r}" stroke-opacity="${edge}" stroke-width="2.2"/>`,
		`<text x="72" y="${(40 + sP * 0.36).toFixed(1)}" ${FONT} font-size="${sP.toFixed(1)}" font-weight="800" fill="#ffffff" fill-opacity="${textOp}" text-anchor="middle">${esc(plus)}</text>`,
		`<text x="72" y="${(105 + sM * 0.36).toFixed(1)}" ${FONT} font-size="${sM.toFixed(1)}" font-weight="800" fill="#ffffff" fill-opacity="${textOp}" text-anchor="middle">${esc(minus)}</text>`,
		`<rect x="30" y="62" width="84" height="20" rx="10" fill="#0b0605" stroke="${accent}" stroke-width="1.6"/>`,
		`<text x="72" y="76.2" ${FONT} font-size="12" font-weight="700" fill="${accent}" text-anchor="middle">${esc(fit(text, 11))}</text>`,
	].join("");
	return bezel(family, accent, inner, ids);
}

function drawGlyph(k: GlyphKey, family: Family, ids: Ids): string {
	const c = k.accent;
	const glyph = fit(k.glyph ?? "", 5);
	const size = glyph.length <= 2 ? 40 : glyph.length === 3 ? 34 : glyph.length === 4 ? 28 : 23;
	const hasText = !!(k.title || k.subtitle);
	const gy = hasText ? 52 + size * 0.36 : 72 + size * 0.36;
	const parts = [
		halo(ids, hasText ? 52 : 72, k.solid ? 52 : 40),
		k.solid ? halo(ids, hasText ? 52 : 72, 34) : "",
		glyph ? `<text x="72" y="${gy.toFixed(1)}" ${FONT} font-size="${size}" font-weight="800" fill="${c}" text-anchor="middle">${esc(glyph)}</text>` : "",
		label(k.title, k.subtitle, c),
		badge(k.badge, c),
	];
	return bezel(family, c, parts.join(""), ids);
}

/** The SVG markup for a key. */
export function renderKeySvg(img: KeyImage): string {
	const family = img.theme ?? "dev";
	const id = hash(JSON.stringify(img));
	const group = img.section ? SECTIONS[img.section] : undefined;
	const ids: Ids = { halo: `h${id}`, glass: `g${id}`, edge: `e${id}`, top: `t${id}`, bot: `b${id}`, sweep: `s${id}`, group };
	switch (img.kind) {
		case "status":
			return drawStatus(img, family, ids);
		case "toggle":
			return drawToggle(img, family, ids);
		case "gauge":
			return drawGauge(img, family, ids);
		case "counter":
			return drawCounter(img, family, ids);
		case "back":
			return drawBack(img, family, ids);
		case "lines":
			return drawLines(img, family, ids);
		default:
			return drawGlyph(img, family, ids);
	}
}

/** The key as an SVG data URL, ready for `setImage`. */
export function renderKey(img: KeyImage): string {
	return `data:image/svg+xml;charset=utf8,${encodeURIComponent(renderKeySvg(img))}`;
}
