/**
 * Turns an Antigravity conversation status file (written by hooks/antigravity-hook.mjs) into
 * what the keys show right now.
 *
 * Antigravity has no hook event for "waiting for approval", so "needs you" is a heuristic
 * (SPEC.md section 6): a tool call started (PreToolUse) and has not finished (PostToolUse)
 * after NEEDS_YOU_AFTER_MS. A long-running command looks the same, so it can show "needs you"
 * while it is merely busy.
 *
 * Some Antigravity builds do not fire Stop or PostToolUse (reported for IDE 1.107 on Windows),
 * so silent conversations time out instead of sticking on "working" or "needs you".
 *
 * Plain erasable TypeScript with no imports, so tests can import it directly.
 */

export type AgyState = "working" | "waiting" | "idle" | "error";

/** Shape written by hooks/antigravity-hook.mjs. */
export type AgySession = {
	conversationId: string;
	state: AgyState;
	detail?: string;
	tool?: string | null;
	pendingTool?: { id?: string | null; name?: string | null; detail?: string; at: number } | null;
	toolCount?: number;
	prompt?: string;
	workspacePaths?: string[];
	cwd?: string;
	project?: string;
	model?: string;
	transcriptPath?: string;
	startedAt: number;
	stateSince: number;
	updatedAt: number;
};

/** A tool call unfinished for this long counts as waiting for approval. */
export const NEEDS_YOU_AFTER_MS = 3000;
/** "Working" with no events for this long is shown as idle ("No activity"). */
export const STALE_WORKING_MS = 5 * 60 * 1000;
/** "Needs you" with no events for this long is shown as idle too: PostToolUse may never come. */
export const STALE_WAITING_MS = 15 * 60 * 1000;
/** Status files untouched for this long are deleted (the conversation is long gone). */
export const GONE_MS = 6 * 60 * 60 * 1000;

const PRIORITY: Record<AgyState, number> = { waiting: 0, error: 1, working: 2, idle: 3 };

/** The session as it should look at `now`. */
export function effective(s: AgySession, now: number): AgySession {
	const silent = now - (s.updatedAt || 0);
	if (s.state === "working" && s.pendingTool && now - s.pendingTool.at >= NEEDS_YOU_AFTER_MS) {
		if (silent > STALE_WAITING_MS) return { ...s, state: "idle", detail: "No activity", stateSince: s.updatedAt + STALE_WAITING_MS };
		const what = s.pendingTool.detail || s.pendingTool.name || "tool";
		return { ...s, state: "waiting", detail: `Approve ${what}`, stateSince: s.pendingTool.at + NEEDS_YOU_AFTER_MS };
	}
	if (s.state === "working" && silent > STALE_WORKING_MS) {
		return { ...s, state: "idle", detail: "No activity", stateSince: s.updatedAt + STALE_WORKING_MS };
	}
	return s;
}

/** Sort: conversations that need you first, then busy ones, then most recently active. */
export function rank(sessions: AgySession[]): AgySession[] {
	return [...sessions].sort((a, b) => PRIORITY[a.state] - PRIORITY[b.state] || b.updatedAt - a.updatedAt);
}

/** The folder a conversation works in. */
export function folderOf(s: AgySession): string | undefined {
	return s.workspacePaths?.[0] || s.cwd || undefined;
}
