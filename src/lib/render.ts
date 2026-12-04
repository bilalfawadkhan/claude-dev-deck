/**
 * Renders key images as SVG data URLs so every key can show live, multi-line status
 * without shipping per-state PNGs. Keys are 144x144 (the @2x size).
 *
 * Style: glassmorphism with an "anti-gravity" feel. Soft glowing orbs float up behind a
 * frosted glass card. Blur is faked with radial gradients (no SVG filters), so it renders
 * the same in Stream Deck's SVG renderer as in a browser.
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

type Palette = { bg1: string; bg2: string; orbA: string; orbB: string; text: string; muted: string };

const PALETTES: Record<Theme, Palette> = {
	dev: { bg1: "#070b1f", bg2: "#1a1145", orbA: "#7c3aed", orbB: "#06b6d4", text: "#f5f7ff", muted: "#b8c0e0" },
	claude: { bg1: "#160c09", bg2: "#3b1a10", orbA: "#d97757", orbB: "#f2a65a", text: "#fff6ef", muted: "#e6c4b0" },
};

export type KeyImage = {
	/** Accent colour: glow, glyph and status dot. */
	accent: string;
	/** Big glyph or short word in the middle. */
	glyph?: string;
	/** Main label under the glyph. */
	title?: string;
	/** Smaller second line. */
	subtitle?: string;
	/** Tint the glass with the accent colour (used for "needs you" and "running" states). */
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

/** The glass card and floating orbs, shared by live keys and static icons. */
export function glassBackground(accent: string, theme: Theme, solid = false): string {
	const p = PALETTES[theme];
	// Particles drifting upward: the anti-gravity motif.
	// Particles drifting upward: the anti-gravity motif. Kept clear of the text rows.
	const particles =
		theme === "dev"
			? [
					[46, 21, 1.3],
					[98, 19, 1],
					[125, 50, 1.5],
					[18, 64, 1],
					[66, 140, 1.1],
				]
			: [
					[50, 20, 1.2],
					[95, 22, 1],
					[124, 54, 1.4],
					[18, 70, 1],
				];
	return [
		`<defs>`,
		`<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.bg1}"/><stop offset="1" stop-color="${p.bg2}"/></linearGradient>`,
		`<radialGradient id="orbA" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${p.orbA}" stop-opacity="0.9"/><stop offset="1" stop-color="${p.orbA}" stop-opacity="0"/></radialGradient>`,
		`<radialGradient id="orbB" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${p.orbB}" stop-opacity="0.75"/><stop offset="1" stop-color="${p.orbB}" stop-opacity="0"/></radialGradient>`,
		`<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${accent}" stop-opacity="${solid ? 1 : 0.85}"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>`,
		solid
			? `<linearGradient id="glass" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${accent}" stop-opacity="0.92"/><stop offset="1" stop-color="${accent}" stop-opacity="0.68"/></linearGradient>`
			: `<linearGradient id="glass" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.20"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.05"/></linearGradient>`,
		`<linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.7"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="0.12"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.35"/></linearGradient>`,
		`<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.28"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>`,
		`</defs>`,
		`<rect width="144" height="144" fill="url(#bg)"/>`,
		// Floating orbs, weighted to the top so the scene "lifts".
		`<circle cx="30" cy="26" r="46" fill="url(#orbA)"/>`,
		`<circle cx="120" cy="40" r="40" fill="url(#orbB)"/>`,
		`<circle cx="98" cy="128" r="30" fill="url(#orbA)" opacity="0.5"/>`,
		// Accent glow behind the glass, centred on the glyph.
		`<circle cx="72" cy="58" r="${solid ? 64 : 48}" fill="url(#glow)"/>`,
		...particles.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" opacity="0.7"/>`),
		// Frosted glass card with a light edge and a diagonal sheen.
		`<rect x="9" y="11" width="126" height="124" rx="24" fill="#000000" opacity="0.18"/>`,
		`<rect x="8" y="8" width="128" height="124" rx="24" fill="url(#glass)" stroke="url(#edge)" stroke-width="1.6"/>`,
		`<path d="M32 8 H112 L64 70 L8 70 V32 A24 24 0 0 1 32 8 Z" fill="url(#sheen)" opacity="0.55"/>`,
	].join("");
}

export function renderKey(img: KeyImage): string {
	const theme = img.theme ?? "dev";
	const p = PALETTES[theme];
	const darkOnGlass = img.solid && luminance(img.accent) > 0.55;
	const fg = darkOnGlass ? "#1b1206" : p.text;
	const sub = darkOnGlass ? "#3d2a10" : p.muted;
	const glyphColor = img.solid ? fg : "#ffffff";
	const glyph = img.glyph ?? "";
	const glyphSize = glyph.length <= 2 ? 50 : glyph.length <= 4 ? 34 : 26;
	const gy = img.subtitle ? 66 : 74;

	const parts = [
		`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">`,
		glassBackground(img.accent, theme, img.solid),
		// Status dot, top left of the card.
		`<circle cx="26" cy="26" r="9" fill="${img.accent}" opacity="0.35"/><circle cx="26" cy="26" r="5" fill="${img.solid ? fg : img.accent}"/>`,
		glyph
			? `<text x="72" y="${gy + 2}" ${FONT} font-weight="800" font-size="${glyphSize}" fill="${img.solid ? "#ffffff" : img.accent}" fill-opacity="0.45" text-anchor="middle">${esc(fit(glyph, 6))}</text>` +
				`<text x="72" y="${gy}" ${FONT} font-weight="800" font-size="${glyphSize}" fill="${glyphColor}" text-anchor="middle">${esc(fit(glyph, 6))}</text>`
			: "",
		img.title
			? `<text x="72" y="${img.subtitle ? 100 : 112}" ${FONT} font-weight="700" font-size="19" fill="${fg}" text-anchor="middle">${esc(fit(img.title, 12))}</text>`
			: "",
		img.subtitle
			? `<text x="72" y="121" ${FONT} font-weight="500" font-size="15" fill="${sub}" text-anchor="middle">${esc(fit(img.subtitle, 15))}</text>`
			: "",
		img.badge
			? `<circle cx="117" cy="27" r="13" fill="#ffffff" fill-opacity="0.22" stroke="#ffffff" stroke-opacity="0.6" stroke-width="1.2"/><text x="117" y="32" ${FONT} font-weight="800" font-size="14" fill="${fg}" text-anchor="middle">${esc(fit(img.badge, 3))}</text>`
			: "",
		`</svg>`,
	];
	return `data:image/svg+xml;charset=utf8,${encodeURIComponent(parts.join(""))}`;
}
