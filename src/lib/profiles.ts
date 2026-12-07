/**
 * The four bundled profiles (SPEC.md section 4): Overview plus the Antigravity, Claude Code
 * and Next.js Dev pages, each three rows of five keys on a 15-key Stream Deck.
 *
 * scripts/make-profiles.mjs turns these layouts into .streamDeckProfile files in the plugin
 * folder; the Show more and Back keys switch between them with switchToProfile.
 *
 * Plain erasable TypeScript with no imports, so scripts and tests can import it directly.
 */

const P = "dev.antigravity.devdeck";

export type PageId = "overview" | "antigravity" | "claude" | "next";

/** Profile names: also the .streamDeckProfile file names, at the root of the plugin folder. */
export const PROFILE_NAMES: Record<PageId, string> = {
	overview: "Dev Deck Overview",
	antigravity: "Dev Deck Antigravity",
	claude: "Dev Deck Claude Code",
	next: "Dev Deck Next.js",
};

export const PAGE_IDS = Object.keys(PROFILE_NAMES) as PageId[];

export type KeySpec = { action: string; settings?: Record<string, unknown> };
/** Three rows of five keys. */
export type Layout = KeySpec[][];

const key = (action: string, settings?: Record<string, unknown>): KeySpec => ({ action: `${P}.${action}`, settings });
const agy = (shortcut: string) => key("agy-shortcut", { shortcut });
const claude = (k: string) => key("claude-key", { key: k });
const next = (command: string) => key("next", { command });
const showMore = (page: PageId) => key("page", { page });
const back = key("back");

export const LAYOUTS: Record<PageId, Layout> = {
	overview: [
		[key("agy-status"), key("agy-needyou"), agy("front"), agy("newChat"), showMore("antigravity")],
		[key("claude-status"), key("claude-overview"), key("claude-usage", { metric: "context" }), key("claude-usage", { metric: "plan" }), showMore("claude")],
		[key("git", { operation: "status" }), next("test"), next("dev"), key("run"), showMore("next")],
	],
	antigravity: [
		[back, key("agy-status"), key("agy-needyou"), key("agy-quota"), agy("editorManager")],
		[agy("newChat"), agy("agentPanel"), agy("chats"), agy("prevChat"), agy("nextChat")],
		[agy("reviewArtifacts"), agy("approveAll"), agy("interrupt"), agy("model"), agy("front")],
	],
	claude: [
		[back, key("claude-status"), key("claude-overview"), key("claude-usage", { metric: "context" }), key("claude-usage", { metric: "plan" })],
		[claude("approve"), claude("interrupt"), claude("mode"), claude("start"), claude("resume")],
		[claude("compact"), claude("clear"), claude("model"), claude("usage"), claude("prompt")],
	],
	next: [
		[back, next("dev"), next("build"), next("typecheck"), next("lint")],
		[next("start"), next("open"), next("clean"), next("install"), next("test")],
		[key("git", { operation: "status" }), key("git", { operation: "pull" }), key("git", { operation: "push" }), next("free-port"), next("analyze")],
	],
};

/** Show more key labels, by the page they open. */
export const PAGE_LABELS: Record<PageId, string> = {
	overview: "Overview",
	antigravity: "Antigravity",
	claude: "Claude Code",
	next: "Next.js",
};
