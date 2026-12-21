/**
 * The bundled profiles (SPEC.md section 4): one page of three rows of five status keys on a
 * 15-key Stream Deck. "Dev Deck Outlined" is the same layout with each product's keys inside
 * one shared section outline (the `section` setting on every key but Back). Keys numbered 1 and 2 follow the oldest and second-oldest running
 * Claude Code session.
 *
 * scripts/make-profiles.mjs turns this layout into a .streamDeckProfile file in the plugin
 * folder. The Back key returns to whatever profile was active before.
 *
 * Plain erasable TypeScript with no imports, so scripts and tests can import it directly.
 */

const P = "io.github.bilalfawadkhan.claude-dev-deck";

export type PageId = "deck" | "outlined";

/** Profile names: also the .streamDeckProfile file names, at the root of the plugin folder. */
export const PROFILE_NAMES: Record<PageId, string> = {
	deck: "Dev Deck",
	outlined: "Dev Deck Outlined",
};

export const PAGE_IDS = Object.keys(PROFILE_NAMES) as PageId[];

export type KeySpec = { action: string; settings?: Record<string, unknown> };
/** Three rows of five keys. */
export type Layout = KeySpec[][];

const key = (action: string, settings?: Record<string, unknown>): KeySpec => ({ action: `${P}.${action}`, settings });
const status = (session: string) => key("claude-status", { session });
const usage = (session: string, metric: string) => key("claude-usage", { session, metric });
const needYou = (session: string) => key("claude-overview", { session });

const DECK: Layout = [
	[key("back"), key("agy-status"), key("agy-needyou"), key("next", { port: "3000", label: "next dev" }), key("next", { port: "3001", label: "Port" })],
	[status("1"), usage("1", "context"), status("2"), usage("2", "context"), key("claude-usage", { metric: "plan", planWindow: "5h" })],
	[usage("1", "tokens"), needYou("1"), usage("2", "tokens"), needYou("2"), key("claude-usage", { metric: "plan", planWindow: "7d" })],
];

/**
 * Section positions for the outlined profile: Antigravity (2 keys) and Next.js (2 keys) are
 * one row each; the Claude keys are one block of 5 x 2. Back stays outside any section.
 */
const OUTLINE_SECTIONS: (string | undefined)[][] = [
	[undefined, "row-left", "row-right", "row-left", "row-right"],
	["top-left", "top", "top", "top", "top-right"],
	["bottom-left", "bottom", "bottom", "bottom", "bottom-right"],
];

const outlined = (layout: Layout): Layout =>
	layout.map((row, r) =>
		row.map((k, c) => {
			const section = OUTLINE_SECTIONS[r][c];
			return section ? { ...k, settings: { ...k.settings, section } } : k;
		}),
	);

export const LAYOUTS: Record<PageId, Layout> = {
	deck: DECK,
	outlined: outlined(DECK),
};
