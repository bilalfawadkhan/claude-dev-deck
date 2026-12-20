import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type ClaudeState = "working" | "waiting" | "idle" | "error" | "compacting";

/** Shape written by hooks/claude-hook.mjs. */
export type ClaudeSession = {
	sessionId: string;
	state: ClaudeState;
	detail?: string;
	tool?: string | null;
	prompt?: string | null;
	lastMessage?: string;
	cwd?: string;
	project?: string;
	model?: string;
	transcriptPath?: string;
	permissionMode?: string;
	toolCount?: number;
	subagents?: number;
	startedAt: number;
	stateSince: number;
	updatedAt: number;
};

export type Usage = {
	inputTokens: number;
	outputTokens: number;
	cacheReadTokens: number;
	cacheWriteTokens: number;
	/** Tokens in the context window as of the latest assistant message. */
	contextTokens: number;
	turns: number;
	model?: string;
};

export const STATE_DIR = process.env.DEV_DECK_STATE_DIR || path.join(os.homedir(), ".claude", "streamdeck", "sessions");

/** Plan usage saved by hooks/claude-statusline.mjs (Pro and Max plans only). */
export const PLAN_FILE = process.env.DEV_DECK_PLAN_FILE || path.join(os.homedir(), ".claude", "streamdeck", "plan.json");

/** Each session's exact context use, saved by the status line. */
export const CONTEXT_DIR = process.env.DEV_DECK_CONTEXT_DIR || path.join(os.homedir(), ".claude", "streamdeck", "context");

/**
 * What the status line saved for one session. Each field is there only if Claude Code sent it:
 * context use, lines added and removed, and the session's cost at API prices.
 */
export type SessionContext = {
	percent?: number;
	windowSize?: number | null;
	linesAdded?: number;
	linesRemoved?: number;
	costUsd?: number;
	updatedAt: number;
};

const SMALL_WINDOW = 200_000;
const LARGE_WINDOW = 1_000_000;

/**
 * What the Context gauge shows. The status line's numbers are exact, window size included,
 * so they win. Without them the percentage comes from the transcript's latest token count
 * over the window size setting (200k by default); a session holding more tokens than that
 * must have the 1M window, so it is used instead of pinning the gauge at 100%.
 */
export function contextReading(o: { usedTokens?: number; setting?: number; exact?: SessionContext | null }): { percent: number; used: number; size: number } | undefined {
	const setting = o.setting && o.setting > 0 ? o.setting : SMALL_WINDOW;
	if (o.exact && typeof o.exact.percent === "number" && Number.isFinite(o.exact.percent)) {
		const size = o.exact.windowSize ?? setting;
		return { percent: o.exact.percent, used: Math.round((o.exact.percent / 100) * size), size };
	}
	if (o.usedTokens === undefined) return undefined;
	const size = o.usedTokens > setting ? Math.max(setting, LARGE_WINDOW) : setting;
	return { percent: (o.usedTokens / size) * 100, used: o.usedTokens, size };
}

export type PlanWindow = { percent: number; resetsAt: number | null };
export type PlanUsage = { fiveHour: PlanWindow | null; sevenDay: PlanWindow | null; updatedAt: number };

/**
 * A window as it stands now: once its reset time has passed, nothing is used yet,
 * even if Claude Code has not run since. Exported for tests.
 */
export function currentWindow(w: PlanWindow | null | undefined, now = Date.now()): PlanWindow | null {
	if (!w) return null;
	return w.resetsAt !== null && w.resetsAt <= now ? { percent: 0, resetsAt: null } : w;
}

/** Time until a reset, short enough for a gauge: "45m", "2h", "3d". */
export function untilReset(ms: number): string {
	const m = Math.max(1, Math.ceil(ms / 60_000));
	if (m < 60) return `${m}m`;
	const h = Math.floor(m / 60);
	return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

/** Sessions not updated for this long are treated as gone (crashed terminal, killed process...). */
const STALE_MS = 6 * 60 * 60 * 1000;
/** A "working" session with no events for this long is probably dead or stuck. */
const SILENT_WORKING_MS = 10 * 60 * 1000;

const PRIORITY: Record<ClaudeState, number> = { waiting: 0, error: 1, working: 2, compacting: 2, idle: 3 };

/** Sort: sessions that need you first, then busy ones, then most recently active. */
export function rankSessions(sessions: ClaudeSession[]): ClaudeSession[] {
	return [...sessions].sort((a, b) => PRIORITY[a.state] - PRIORITY[b.state] || b.updatedAt - a.updatedAt);
}

/**
 * Sessions in slot order, for the numbered keys (Status 1, Context 2...): oldest first, so a
 * key stays on its session while that session changes state. When one ends, the later ones
 * move up a slot. Exported for tests.
 */
export function slotOrder(sessions: ClaudeSession[]): ClaudeSession[] {
	return [...sessions].sort((a, b) => a.startedAt - b.startedAt || a.sessionId.localeCompare(b.sessionId));
}

/**
 * Watches the session status files written by the Claude Code hook and emits
 * "change" with the current list. Uses fs.watch plus a slow poll as a safety net
 * (fs.watch is unreliable on some network drives and after sleep).
 */
export class ClaudeMonitor extends EventEmitter {
	private sessions: ClaudeSession[] = [];
	private watcher?: fs.FSWatcher;
	private poll?: NodeJS.Timeout;
	private debounce?: NodeJS.Timeout;
	private planUsage?: PlanUsage;
	private planMtime = 0;
	private usageCache =new Map<string, { size: number; offset: number; usage: Usage; seen: Set<string> }>();

	start(): void {
		if (this.poll) return;
		fs.mkdirSync(STATE_DIR, { recursive: true });
		this.refresh();
		try {
			this.watcher = fs.watch(STATE_DIR, () => this.scheduleRefresh());
		} catch {
			// Fall back to polling only.
		}
		this.poll = setInterval(() => this.refresh(), 3000);
	}

	stop(): void {
		this.watcher?.close();
		clearInterval(this.poll);
		this.poll = undefined;
	}

	list(): ClaudeSession[] {
		return this.sessions;
	}

	/** A session's exact context use from the status line, or null if it never saved any. */
	context(sessionId: string): SessionContext | null {
		if (!/^[\w.-]+$/.test(sessionId)) return null;
		try {
			return JSON.parse(fs.readFileSync(path.join(CONTEXT_DIR, `${sessionId}.json`), "utf8")) as SessionContext;
		} catch {
			return null;
		}
	}

	/** Latest plan usage, or undefined when the status line never saved any. */
	plan(): PlanUsage | undefined {
		return this.planUsage;
	}

	private readPlan(): boolean {
		let mtime = 0;
		try {
			mtime = fs.statSync(PLAN_FILE).mtimeMs;
		} catch {
			mtime = 0;
		}
		if (mtime === this.planMtime) return false;
		this.planMtime = mtime;
		try {
			this.planUsage = mtime ? (JSON.parse(fs.readFileSync(PLAN_FILE, "utf8")) as PlanUsage) : undefined;
		} catch {
			// Half-written; the next status line update rewrites it.
			this.planMtime = -1;
		}
		return true;
	}

	private scheduleRefresh(): void {
		clearTimeout(this.debounce);
		this.debounce = setTimeout(() => this.refresh(), 80);
	}

	refresh(): void {
		const now = Date.now();
		const next: ClaudeSession[] = [];
		let files: string[] = [];
		try {
			files = fs.readdirSync(STATE_DIR).filter((f) => f.endsWith(".json"));
		} catch {
			files = [];
		}
		for (const f of files) {
			const full = path.join(STATE_DIR, f);
			try {
				const s = JSON.parse(fs.readFileSync(full, "utf8")) as ClaudeSession;
				if (now - s.updatedAt > STALE_MS) {
					fs.rmSync(full, { force: true });
					continue;
				}
				if ((s.state === "working" || s.state === "compacting") && now - s.updatedAt > SILENT_WORKING_MS) {
					s.detail = "No activity";
				}
				next.push(s);
			} catch {
				// Half-written or corrupt file; the next event rewrites it.
			}
		}
		const ranked = rankSessions(next);
		const planChanged = this.readPlan();
		if (planChanged || JSON.stringify(ranked) !== JSON.stringify(this.sessions)) {
			this.sessions = ranked;
			this.emit("change", ranked);
		}
	}

	/**
	 * Token usage for a session, read incrementally from its transcript JSONL.
	 * Assistant messages can be split over several lines that repeat the same usage,
	 * so we count each message id once.
	 */
	usage(session: ClaudeSession): Usage | undefined {
		const file = session.transcriptPath;
		if (!file) return undefined;
		let stat: fs.Stats;
		try {
			stat = fs.statSync(file);
		} catch {
			return undefined;
		}
		let entry = this.usageCache.get(file);
		if (!entry || stat.size < entry.size) {
			entry = {
				size: 0,
				offset: 0,
				seen: new Set(),
				usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, contextTokens: 0, turns: 0 },
			};
			this.usageCache.set(file, entry);
		}
		if (stat.size > entry.offset) {
			const fd = fs.openSync(file, "r");
			try {
				const buf = Buffer.alloc(stat.size - entry.offset);
				fs.readSync(fd, buf, 0, buf.length, entry.offset);
				const text = buf.toString("utf8");
				const lastNewline = text.lastIndexOf("\n");
				if (lastNewline >= 0) {
					applyTranscriptLines(text.slice(0, lastNewline), entry.usage, entry.seen);
					entry.offset += Buffer.byteLength(text.slice(0, lastNewline + 1));
				}
			} finally {
				fs.closeSync(fd);
			}
		}
		entry.size = stat.size;
		return entry.usage;
	}
}

/** Folds transcript JSONL lines into a running usage total. Exported for tests. */
export function applyTranscriptLines(text: string, usage: Usage, seen: Set<string>): void {
	for (const line of text.split("\n")) {
		if (!line.includes('"usage"')) {
			if (line.includes('"type":"user"') && !line.includes('"tool_result"')) usage.turns += 1;
			continue;
		}
		let row: any;
		try {
			row = JSON.parse(line);
		} catch {
			continue;
		}
		const msg = row?.message;
		const u = msg?.usage;
		if (row?.type !== "assistant" || !u || row?.isSidechain) continue;
		const id = msg.id ?? row.uuid;
		if (id && seen.has(id)) continue;
		if (id) seen.add(id);
		usage.inputTokens += u.input_tokens ?? 0;
		usage.outputTokens += u.output_tokens ?? 0;
		usage.cacheReadTokens += u.cache_read_input_tokens ?? 0;
		usage.cacheWriteTokens += u.cache_creation_input_tokens ?? 0;
		usage.contextTokens = (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
		if (msg.model) usage.model = msg.model;
	}
}

export const claudeMonitor = new ClaudeMonitor();
