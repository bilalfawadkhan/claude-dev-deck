import { EventEmitter } from "node:events";
import fs from "node:fs";
import path from "node:path";

import { effective, GONE_MS, rank, type AgySession } from "./antigravity-state";
import { antigravityStateDir } from "./project";

/**
 * Watches the conversation status files written by the Antigravity hook and emits "change"
 * when they change. `list()` applies the time-based rules (needs-you heuristic, staleness),
 * so callers that redraw on a timer see "needs you" appear without a new event.
 */
export class AntigravityMonitor extends EventEmitter {
	private sessions: AgySession[] = [];
	private watcher?: fs.FSWatcher;
	private poll?: NodeJS.Timeout;
	private debounce?: NodeJS.Timeout;
	private users = 0;

	start(): void {
		this.users += 1;
		if (this.poll) return;
		const dir = antigravityStateDir();
		fs.mkdirSync(dir, { recursive: true });
		this.refresh();
		try {
			this.watcher = fs.watch(dir, () => this.scheduleRefresh());
		} catch {
			// Polling only.
		}
		this.poll = setInterval(() => this.refresh(), 2000);
	}

	stop(): void {
		this.users = Math.max(0, this.users - 1);
		if (this.users > 0) return;
		this.watcher?.close();
		this.watcher = undefined;
		clearInterval(this.poll);
		this.poll = undefined;
	}

	/** Conversations as they look now, most urgent first. */
	list(now = Date.now()): AgySession[] {
		return rank(this.sessions.map((s) => effective(s, now)));
	}

	private scheduleRefresh(): void {
		clearTimeout(this.debounce);
		this.debounce = setTimeout(() => this.refresh(), 80);
	}

	refresh(): void {
		const dir = antigravityStateDir();
		const now = Date.now();
		const next: AgySession[] = [];
		let files: string[] = [];
		try {
			files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
		} catch {
			files = [];
		}
		for (const f of files) {
			const full = path.join(dir, f);
			try {
				const s = JSON.parse(fs.readFileSync(full, "utf8")) as AgySession;
				if (!s.conversationId || now - (s.updatedAt || 0) > GONE_MS) {
					fs.rmSync(full, { force: true });
					continue;
				}
				next.push(s);
			} catch {
				// Half-written file; the next event rewrites it.
			}
		}
		next.sort((a, b) => a.conversationId.localeCompare(b.conversationId));
		if (JSON.stringify(next) !== JSON.stringify(this.sessions)) {
			this.sessions = next;
			this.emit("change");
		}
	}
}

export const antigravityMonitor = new AntigravityMonitor();
