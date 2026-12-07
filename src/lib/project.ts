/**
 * Works out which project folder a background command runs in (SPEC.md section 5):
 *   1. the key's own folder setting,
 *   2. the most recently active Antigravity conversation's workspace (written by the
 *      Antigravity hook into ~/.gemini/streamdeck/sessions/<conversationId>.json),
 *   3. the most recently active Claude Code session's folder, as a fallback.
 * Returns undefined when none is known, so the key can ask for a folder instead of
 * running in the home folder by surprise.
 *
 * Plain erasable TypeScript with only Node imports, so tests can import it directly.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type ProjectSource = "key" | "antigravity" | "claude";
export type Project = { dir: string; source: ProjectSource };

export function antigravityStateDir(): string {
	return process.env.DEV_DECK_AGY_STATE_DIR || path.join(os.homedir(), ".gemini", "streamdeck", "sessions");
}

export function claudeStateDir(): string {
	return process.env.DEV_DECK_STATE_DIR || path.join(os.homedir(), ".claude", "streamdeck", "sessions");
}

/** Expands a leading ~. */
export function expandHome(raw: string): string {
	if (raw === "~") return os.homedir();
	if (raw.startsWith("~/") || raw.startsWith("~\\")) return path.join(os.homedir(), raw.slice(2));
	return raw;
}

type StateFile = { updatedAt?: number; workspacePaths?: unknown; cwd?: unknown };

/** Newest folder named in a directory of session state files, by updatedAt. */
function newestFolder(dir: string, pick: (s: StateFile) => string | undefined): string | undefined {
	let best: { at: number; dir: string } | undefined;
	let names: string[];
	try {
		names = fs.readdirSync(dir).filter((n) => n.endsWith(".json"));
	} catch {
		return undefined;
	}
	for (const name of names) {
		try {
			const s = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")) as StateFile;
			const folder = pick(s);
			const at = Number(s.updatedAt) || 0;
			if (folder && fs.existsSync(folder) && (!best || at > best.at)) best = { at, dir: folder };
		} catch {
			// Half-written or foreign file: skip it.
		}
	}
	return best?.dir;
}

/** Folder of a workspace path that may be a file:// URI. */
function toPath(p: unknown): string | undefined {
	if (typeof p !== "string" || !p) return undefined;
	if (p.startsWith("file://")) {
		try {
			return decodeURIComponent(new URL(p).pathname).replace(/^\/([A-Za-z]:)/, "$1");
		} catch {
			return undefined;
		}
	}
	return p;
}

export function activeProject(keyFolder?: string): Project | undefined {
	const own = keyFolder?.trim();
	if (own) return { dir: expandHome(own), source: "key" };
	const agy = newestFolder(antigravityStateDir(), (s) => {
		const ws = Array.isArray(s.workspacePaths) ? s.workspacePaths : [];
		return toPath(ws[0]) ?? toPath(s.cwd);
	});
	if (agy) return { dir: agy, source: "antigravity" };
	const claude = newestFolder(claudeStateDir(), (s) => toPath(s.cwd));
	if (claude) return { dir: claude, source: "claude" };
	return undefined;
}
