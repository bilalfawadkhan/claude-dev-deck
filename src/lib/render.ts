/**
 * Renders key images as SVG data URLs so every key can show live, multi-line status
 * without shipping per-state PNGs. Keys are 144x144 (the @2x size).
 *
 * Style: a dark key with a frosted glass panel holding the text. The glyph floats above the
 * panel on a soft accent glow (the "anti-gravity" motif), with a few drifting particles.
 * Blur and glow are made with gradients (no SVG filters), so the key renders the same in
 * Stream Deck's SVG renderer as in a browser.
 *
 * Two palettes keep the families apart at a glance:
 *   dev    - cool deep-space indigo with cyan, violet and blue light
 *   claude - warm espresso with coral, peach and amber light
 */

export type Theme = "dev" | "claude";

/** Dev keys: cool, deep-space tones. */
export const COLORS = {
	working: "#60a5fa",
	waiting: "#fbbf24",
	idle: "#34d399",
	error: "#fb7185",
	off: "#64748b",
	compacting: "#c084fc",
	git: "#a78bfa",
	npm: "#38bdf8",
	run: "#22d3ee",
} as const;

/** Claude keys: warm coral and amber tones. */
export const CLAUDE_COLORS = {
	working: "#e8875f",
	waiting: "#f5b041",
	idle: "#f3c9a5",
	error: "#ef5b4b",
	off: "#9a7a6c",
	compacting: "#e78aa3",
	usage: "#f0a27a",
	tokens: "#e8875f",
	tools: "#d9a0c4",
	time: "#f3c9a5",
} as const;

type Palette = { bg1: string; bg2: string; orb: string; text: string; muted: string };

const PALETTES: Record<Theme, Palette> = {
	dev: { bg1: "#05060d", bg2: "#0d0f1f", orb: "#6d5dfc", text: "#f5f7ff", muted: "#b9c1e3" },
	claude: { bg1: "#080504", bg2: "#1a0e0a", orb: "#d97757", text: "#fff6ef", muted: "#e9c8b4" },
};

export type KeyImage = {
	/** Accent colour: glow, glyph and status dot. */
	accent: string;
	/** Big glyph or short word, floating above the glass panel. */
	glyph?: string;
	/** Main label, on the glass panel. */
	title?: string;
	/** Smaller second line, on the glass panel. */
	subtitle?: string;
	/** Tint the glass panel with the accent colour (used for "needs you" and "running" states). */
	solid?: boolean;
	/** Tiny badge text in the top right corner, e.g. a count. */
	badge?: string;
	/** Palette family. Defaults to dev. */
	theme?: Theme;
};

const FONT = `font-family="'SF Pro Display', 'Segoe UI', Helvetica, Arial, sans-serif"`;

function esc(text: string): string {
	return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function fit(text: string, max: number): string {
	return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Perceived brightness 0..1 of a #rrggbb colour, to pick dark or light text on tinted glass. */
function luminance(hex: string): number {
	const n = parseInt(hex.slice(1), 16);
	const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
	return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** Dark key background with a dim theme orb and the accent glow behind the glyph. */
export function darkBackground(accent: string, theme: Theme, solid = false, glowY = 50): string {
	const p = PALETTES[theme];
	const particles = theme === "dev" ? [[22, 22, 1.2], [122, 18, 1], [128, 62, 1.3], [16, 70, 0.9]] : [[24, 20, 1.1], [120, 22, 1], [126, 66, 1.2], [18, 64, 0.9]];
	return [
		`<defs>`,
		`<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.bg2}"/><stop offset="1" stop-color="${p.bg1}"/></linearGradient>`,
		`<radialGradient id="orb" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${p.orb}" stop-opacity="0.32"/><stop offset="1" stop-color="${p.orb}" stop-opacity="0"/></radialGradient>`,
		`<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${accent}" stop-opacity="${solid ? 0.75 : 0.55}"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>`,
		`</defs>`,
		`<rect width="144" height="144" fill="url(#bg)"/>`,
		`<circle cx="118" cy="118" r="46" fill="url(#orb)"/>`,
		`<circle cx="72" cy="${glowY}" r="${solid ? 56 : 46}" fill="url(#glow)"/>`,
		...particles.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" opacity="0.55"/>`),
	].join("");
}

/** Frosted glass panel: translucent fill, bright top edge and a soft sheen. */
export function glassPanel(x: number, y: number, w: number, h: number, accent: string, solid = false): string {
	return [
		`<defs>`,
		solid
			? `<linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${accent}" stop-opacity="0.9"/><stop offset="1" stop-color="${accent}" stop-opacity="0.7"/></linearGradient>`
			: `<linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.16"/><stop offset="1" stop-color="${accent}" stop-opacity="0.12"/></linearGradient>`,
		`<linearGradient id="edge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="${solid ? 0.8 : 0.55}"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.08"/></linearGradient>`,
		`<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.14"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>`,
		`</defs>`,
		// Shadow under the panel so it reads as floating.
		`<rect x="${x + 3}" y="${y + 5}" width="${w - 6}" height="${h}" rx="16" fill="#000000" opacity="0.45"/>`,
		`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="url(#glass)" stroke="url(#edge)" stroke-width="1.4"/>`,
		`<path d="M${x + 16} ${y + 1} H${x + w * 0.62} L${x + w * 0.4} ${y + h * 0.55} H${x + 1} V${y + 16} A15 15 0 0 1 ${x + 16} ${y + 1} Z" fill="url(#sheen)"/>`,
	].join("");
}

export function renderKey(img: KeyImage): string {
	const theme = img.theme ?? "dev";
	const p = PALETTES[theme];
	const darkOnGlass = img.solid && luminance(img.accent) > 0.55;
	const fg = darkOnGlass ? "#1b1206" : p.text;
	const sub = darkOnGlass ? "#3d2a10" : p.muted;
	const glyph = img.glyph ?? "";
	const glyphSize = glyph.length <= 2 ? 44 : glyph.length <= 4 ? 32 : 24;
	const hasText = !!(img.title || img.subtitle);
	// Panel height depends on how many text lines it holds.
	const panelH = img.title && img.subtitle ? 54 : 36;
	const panelY = 136 - panelH;
	const glyphY = hasText ? panelY - 14 : 88;

	const parts = [
		`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">`,
		darkBackground(img.accent, theme, img.solid, hasText ? glyphY - glyphSize / 3 : 72),
		// Status dot, top left.
		`<circle cx="18" cy="18" r="8" fill="${img.accent}" opacity="0.3"/><circle cx="18" cy="18" r="4.5" fill="${img.accent}"/>`,
		glyph
			? `<text x="72" y="${glyphY + 3}" ${FONT} font-weight="800" font-size="${glyphSize}" fill="#000000" fill-opacity="0.5" text-anchor="middle">${esc(fit(glyph, 6))}</text>` +
				`<text x="72" y="${glyphY}" ${FONT} font-weight="800" font-size="${glyphSize}" fill="${img.accent}" text-anchor="middle">${esc(fit(glyph, 6))}</text>`
			: "",
		hasText ? glassPanel(8, panelY, 128, panelH, img.accent, img.solid) : "",
		img.title
			? `<text x="72" y="${panelY + (img.subtitle ? 23 : 24)}" ${FONT} font-weight="700" font-size="18" fill="${fg}" text-anchor="middle">${esc(fit(img.title, 12))}</text>`
			: "",
		img.subtitle
			? `<text x="72" y="${panelY + (img.title ? 44 : 24)}" ${FONT} font-weight="500" font-size="14" fill="${sub}" text-anchor="middle">${esc(fit(img.subtitle, 16))}</text>`
			: "",
		img.badge
			? `<circle cx="124" cy="20" r="12" fill="#ffffff" fill-opacity="0.16" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1.2"/><text x="124" y="25" ${FONT} font-weight="800" font-size="13" fill="${p.text}" text-anchor="middle">${esc(fit(img.badge, 3))}</text>`
			: "",
		`</svg>`,
	];
	return `data:image/svg+xml;charset=utf8,${encodeURIComponent(parts.join(""))}`;
}
