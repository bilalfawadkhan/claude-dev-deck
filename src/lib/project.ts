/**
 * Where the hooks write their session state files.
 * The Antigravity hook writes ~/.gemini/streamdeck/sessions/<conversationId>.json and the
 * Claude Code hook ~/.claude/streamdeck/sessions/<session_id>.json. Tests point these at
 * temporary folders with DEV_DECK_AGY_STATE_DIR and DEV_DECK_STATE_DIR.
 *
 * Plain erasable TypeScript with only Node imports, so tests can import it directly.
 */
import os from "node:os";
import path from "node:path";

export function antigravityStateDir(): string {
	return process.env.DEV_DECK_AGY_STATE_DIR || path.join(os.homedir(), ".gemini", "streamdeck", "sessions");
}

export function claudeStateDir(): string {
	return process.env.DEV_DECK_STATE_DIR || path.join(os.homedir(), ".claude", "streamdeck", "sessions");
}
