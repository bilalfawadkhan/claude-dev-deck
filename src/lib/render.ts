/**
 * Renders key images as SVG data URLs so every key can show live, multi-line status
 * without shipping per-state PNGs. Keys are 144x144 (the @2x size).
 */

export const COLORS = {
	bg: "#111418",
	text: "#f4f6f8",
	muted: "#9aa4b2",
	working: "#3b82f6",
	waiting: "#f59e0b",
	idle: "#22c55e",
	error: "#ef4444",
	off: "#4b5563",
	compacting: "#a855f7",
	git: "#f05033",
	npm: "#cb3837",
	run: "#14b8a6",
} as const;

export type KeyImage = {
	/** Accent colour, used for the top bar and the glyph. */
	accent: string;
	/** Big glyph or short word in the middle (emoji-free so it renders everywhere). */
	glyph?: string;
	/** Main label under the glyph. */
	title?: string;
	/** Smaller second line. */
	subtitle?: string;
	/** Fill the whole key with the accent colour (used for "needs you" states). */
	solid?: boolean;
	/** Tiny badge text in the top right corner, e.g. a count. */
	badge?: string;
};

function esc(text: string): string {
	return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function fit(text: string, max: number): string {
	return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function renderKey(img: KeyImage): string {
	const bg = img.solid ? img.accent : COLORS.bg;
	const fg = img.solid ? "#111418" : COLORS.text;
	const sub = img.solid ? "#1f2937" : COLORS.muted;
	const glyphColor = img.solid ? "#111418" : img.accent;
	const glyph = img.glyph ?? "";
	const glyphSize = glyph.length <= 2 ? 52 : glyph.length <= 4 ? 36 : 28;

	const parts = [
		`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">`,
		`<rect width="144" height="144" rx="0" fill="${bg}"/>`,
		img.solid ? "" : `<rect width="144" height="10" fill="${img.accent}"/>`,
		glyph
			? `<text x="72" y="${img.subtitle ? 70 : 78}" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="${glyphSize}" fill="${glyphColor}" text-anchor="middle">${esc(fit(glyph, 6))}</text>`
			: "",
		img.title
			? `<text x="72" y="${img.subtitle ? 104 : 116}" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="20" fill="${fg}" text-anchor="middle">${esc(fit(img.title, 12))}</text>`
			: "",
		img.subtitle
			? `<text x="72" y="128" font-family="Helvetica, Arial, sans-serif" font-size="16" fill="${sub}" text-anchor="middle">${esc(fit(img.subtitle, 15))}</text>`
			: "",
		img.badge
			? `<circle cx="126" cy="26" r="14" fill="${img.solid ? "#111418" : img.accent}"/><text x="126" y="31" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="15" fill="${img.solid ? img.accent : "#111418"}" text-anchor="middle">${esc(fit(img.badge, 3))}</text>`
			: "",
		`</svg>`,
	];
	return `data:image/svg+xml;charset=utf8,${encodeURIComponent(parts.join(""))}`;
}
