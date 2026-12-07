/**
 * Renders key images as SVG data URLs, so keys can show live status without shipping
 * per-state PNGs. Keys are 144x144 (the @2x size).
 *
 * Style "B1 glass bezel" (see SPEC.md section 3 and docs/design/): a black screen inside a
 * frosted glass frame, with neon accents. Glows are radial gradients; there are no SVG
 * filters, so the key renders the same on the device as in a browser.
 *
 * Three families keep keys apart at a glance:
 *   claude      - coral, with a neutral glass edge tinted by the accent
 *   antigravity - logo blue, with a light blue glass edge
 *   dev         - neutral glass with cool accents (git violet, npm sky, run cyan)
 * "Needs you" is amber in every family.
 *
 * This file must stay plain, erasable TypeScript: scripts and tests import it directly
 * with Node's type stripping.
 */

export type Family = "dev" | "claude" | "antigravity";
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

/** Line icons for shortcut keys, drawn in the glass chip. */
export const ICONS = {
	plus: (c: string) => `<path d="M72 40 V64 M60 52 H84" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
	panel: (c: string) => `<rect x="58" y="40" width="28" height="24" rx="4" fill="none" stroke="${c}" stroke-width="3"/><path d="M76 40 V64" stroke="${c}" stroke-width="3"/>`,
	list: (c: string) => `<path d="M60 43 H84 M60 52 H84 M60 61 H76" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/>`,
	up: (c: string) => `<path d="M72 63 V41 M62 50 L72 40 L82 50" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
	down: (c: string) => `<path d="M72 41 V63 M62 54 L72 64 L82 54" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
	doc: (c: string) => `<path d="M62 38 H77 L84 45 V66 H62 Z" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/><path d="M66 52 H80 M66 58 H76" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>`,
	checks: (c: string) => `<path d="M58 53 L64 59 L76 45 M68 59 L70 61 L84 45" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`,
	check: (c: string) => `<path d="M60 53 L68 61 L84 43" fill="none" stroke="${c}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`,
	stop: (c: string) => `<rect x="61" y="41" width="22" height="22" rx="5" fill="${c}"/>`,
	chip: (c: string) => `<rect x="61" y="41" width="22" height="22" rx="4" fill="none" stroke="${c}" stroke-width="3"/><path d="M66 37 V41 M72 37 V41 M78 37 V41 M66 63 V67 M72 63 V67 M78 63 V67 M57 46 H61 M57 52 H61 M57 58 H61 M83 46 H87 M83 52 H87 M83 58 H87" stroke="${c}" stroke-width="2"/>`,
	front: (c: string) => `<rect x="56" y="44" width="26" height="20" rx="4" fill="none" stroke="${c}" stroke-opacity=".5" stroke-width="2.5"/><rect x="62" y="38" width="26" height="20" rx="4" fill="#0b1430" stroke="${c}" stroke-width="3"/><path d="M70 52 L80 42 M73 42 H80 V49" stroke="#ffffff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
	swap: (c: string) => `<path d="M60 46 H82 M76 40 L82 46 L76 52 M84 58 H62 M68 52 L62 58 L68 64" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`,
	cycle: (c: string) => `<path d="M83 50 A11 11 0 1 0 80 60" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/><path d="M84 42 V51 H75" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`,
	enter: (c: string) => `<path d="M84 40 V54 H62 M68 48 L62 54 L68 60" fill="none" stroke="${c}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>`,
	play: (c: string) => `<path d="M65 40 L85 52 L65 64 Z" fill="${c}"/>`,
	history: (c: string) => `<path d="M61 52 A11 11 0 1 0 65 44" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/><path d="M62 39 V46 H69" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M72 46 V53 L77 56" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
	compress: (c: string) => `<path d="M72 38 V48 M66 43 L72 49 L78 43 M72 66 V56 M66 61 L72 55 L78 61 M60 52 H84" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`,
	clear: (c: string) => `<path d="M62 42 L82 62 M82 42 L62 62" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`,
	bars: (c: string) => `<path d="M61 64 V54 M69 64 V46 M77 64 V50 M85 64 V40" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`,
	quote: (c: string) => `<path d="M58 42 H86 V58 H70 L63 64 V58 H58 Z" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>`,
	terminal: (c: string) => `<path d="M60 44 L68 52 L60 60 M72 62 H84" fill="none" stroke="${c}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`,
	globe: (c: string) => `<circle cx="72" cy="52" r="13" fill="none" stroke="${c}" stroke-width="3"/><path d="M59 52 H85 M72 39 C65 46 65 58 72 65 C79 58 79 46 72 39" fill="none" stroke="${c}" stroke-width="2.4"/>`,
} as const;
export type IconName = keyof typeof ICONS;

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
/** Icon in a small glass chip, no ring. */
export type ShortcutKey = Common & { kind: "shortcut"; icon: IconName };
/** Switch pill, lit when on. */
export type ToggleKey = Common & { kind: "toggle"; on: boolean };
/** Full-size ring. `percent` undefined shows "?". */
export type GaugeKey = Common & { kind: "gauge"; percent?: number };
/** Big number, amber above 0. */
export type CounterKey = Common & { kind: "counter"; count: number };
/** Stacked glass cards with a chevron: opens another page. */
export type FolderKey = Common & { kind: "folder" };
/** Back arrow in a glass chip: returns to Overview. */
export type BackKey = Common & { kind: "back" };

export type KeyImage = GlyphKey | StatusKey | ShortcutKey | ToggleKey | GaugeKey | CounterKey | FolderKey | BackKey;

const FONT = `font-family="'SF Pro Display', 'Segoe UI', Helvetica, Arial, sans-serif"`;
const MUTED = "#9aa3b2";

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
type Ids = { halo: string; glass: string; edge: string };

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
	const edge = family === "antigravity" ? `stroke-width="2" stroke-opacity=".9"` : `stroke-width="1.5"`;
	return [
		`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">`,
		`<defs>${radial(ids.halo, accent, 0.45)}${defs}</defs>`,
		`<rect width="144" height="144" fill="#0a0a0c"/>`,
		`<rect x="1" y="1" width="142" height="142" rx="26" fill="url(#${ids.glass})" stroke="url(#${ids.edge})" ${edge}/>`,
		`<rect x="9" y="9" width="126" height="126" rx="19" fill="#030303" stroke="#ffffff" stroke-opacity=".12" stroke-width="1"/>`,
		inner,
		`</svg>`,
	].join("");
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

function drawShortcut(k: ShortcutKey, family: Family, ids: Ids): string {
	const c = k.accent ?? FAMILY_ACCENT[family];
	return bezel(family, c, `${halo(ids, 52, 40)}${CHIP}${ICONS[k.icon](c)}${label(k.title, k.subtitle, MUTED)}`, ids);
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
		k.title ? `<text x="72" y="54" ${FONT} font-size="13" font-weight="700" fill="#ffffff" fill-opacity=".85" text-anchor="middle">${esc(fit(k.title, 12))}</text>` : "",
		`<text x="72" y="86" ${FONT} font-size="32" font-weight="800" fill="#ffffff" text-anchor="middle">${value}</text>`,
		k.subtitle ? `<text x="72" y="104" ${FONT} font-size="11.5" font-weight="600" fill="${c}" text-anchor="middle">${esc(fit(k.subtitle, 13))}</text>` : "",
	].join("");
	return bezel(family, c, inner, ids);
}

function drawCounter(k: CounterKey, family: Family, ids: Ids): string {
	const c = k.accent ?? (k.count > 0 ? AMBER : DONE);
	const n = k.count > 99 ? "99+" : String(Math.max(0, Math.floor(k.count)));
	const size = n.length <= 2 ? 50 : 38;
	return bezel(family, c, `${halo(ids, 52, 50)}<text x="72" y="70" ${FONT} font-size="${size}" font-weight="800" fill="${c}" text-anchor="middle">${n}</text>${label(k.title, k.subtitle, c)}`, ids);
}

function drawFolder(k: FolderKey, family: Family, ids: Ids): string {
	const c = k.accent ?? FAMILY_ACCENT[family];
	const cards =
		`<rect x="52" y="30" width="44" height="34" rx="8" fill="#ffffff" fill-opacity=".06" stroke="#ffffff" stroke-opacity=".25"/>` +
		`<rect x="46" y="36" width="44" height="34" rx="8" fill="#ffffff" fill-opacity=".1" stroke="#ffffff" stroke-opacity=".4"/>` +
		`<path d="M64 46 L71 53 L64 60" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
	return bezel(family, c, `${halo(ids, 52, 38)}${cards}${label(k.title ?? "Show more", k.subtitle, family === "dev" ? MUTED : c)}`, ids);
}

function drawBack(k: BackKey, family: Family, ids: Ids): string {
	const c = k.accent ?? FAMILY_ACCENT[family];
	const arrow = `<path d="M78 40 L66 52 L78 64" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
	return bezel(family, c, `${halo(ids, 52, 38)}${CHIP}${arrow}${label(k.title ?? "Back", k.subtitle ?? "Overview", c)}`, ids);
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
	const ids: Ids = { halo: `h${id}`, glass: `g${id}`, edge: `e${id}` };
	switch (img.kind) {
		case "status":
			return drawStatus(img, family, ids);
		case "shortcut":
			return drawShortcut(img, family, ids);
		case "toggle":
			return drawToggle(img, family, ids);
		case "gauge":
			return drawGauge(img, family, ids);
		case "counter":
			return drawCounter(img, family, ids);
		case "folder":
			return drawFolder(img, family, ids);
		case "back":
			return drawBack(img, family, ids);
		default:
			return drawGlyph(img, family, ids);
	}
}

/** The key as an SVG data URL, ready for `setImage`. */
export function renderKey(img: KeyImage): string {
	return `data:image/svg+xml;charset=utf8,${encodeURIComponent(renderKeySvg(img))}`;
}
