/**
 * The bundled profile (SPEC.md section 4): one page of three rows of five status keys on a
 * 15-key Stream Deck. Keys numbered 1 and 2 follow the oldest and second-oldest running
 * Claude Code session.
 *
 * scripts/make-profiles.mjs turns this layout into a .streamDeckProfile file in the plugin
 * folder. The Back key returns to whatever profile was active before.
 *
 * Plain erasable TypeScript with no imports, so scripts and tests can import it directly.
 */

const P = "io.github.bilalfawadkhan.claude-dev-deck";

export type PageId = "deck";

/** Profile names: also the .streamDeckProfile file names, at the root of the plugin folder. */
export const PROFILE_NAMES: Record<PageId, string> = {
	deck: "Dev Deck",
};

export const PAGE_IDS = Object.keys(PROFILE_NAMES) as PageId[];

export type KeySpec = { action: string; settings?: Record<string, unknown> };
/** Three rows of five keys. */
export type Layout = KeySpec[][];

const key = (action: string, settings?: Record<string, unknown>): KeySpec => ({ action: `${P}.${action}`, settings });
const status = (session: string) => key("claude-status", { session });
const usage = (session: string, metric: string) => key("claude-usage", { session, metric });
const needYou = (session: string) => key("claude-overview", { session });

export const LAYOUTS: Record<PageId, Layout> = {
	deck: [
		[key("back"), key("agy-status"), key("agy-needyou"), key("next", { port: "3000", label: "next dev" }), key("next", { port: "3001", label: "Port" })],
		[status("1"), usage("1", "context"), status("2"), usage("2", "context"), key("claude-usage", { metric: "plan", planWindow: "5h" })],
		[usage("1", "tokens"), needYou("1"), usage("2", "tokens"), needYou("2"), key("claude-usage", { metric: "plan", planWindow: "7d" })],
	],
};
