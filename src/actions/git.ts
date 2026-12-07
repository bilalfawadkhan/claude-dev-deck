import { action } from "@elgato/streamdeck";

import { COLORS } from "../lib/render";
import { runCommand } from "../lib/shell";
import { CommandKey, type CommandSpec } from "./command-key";

type Operation = "status" | "pull" | "push" | "fetch" | "sync" | "stash" | "stash-pop" | "main";

type Settings = {
	cwd?: string;
	operation?: Operation;
};

const OPS: Record<Operation, { label: string; glyph: string; command: string }> = {
	status: { label: "Status", glyph: "git", command: "git status --short --branch" },
	pull: { label: "Pull", glyph: "↓", command: "git pull --ff-only" },
	push: { label: "Push", glyph: "↑", command: "git push" },
	fetch: { label: "Fetch", glyph: "⟳", command: "git fetch --all --prune" },
	sync: { label: "Sync", glyph: "⇅", command: "git pull --rebase && git push" },
	stash: { label: "Stash", glyph: "S+", command: "git stash push --include-untracked" },
	"stash-pop": { label: "Unstash", glyph: "S-", command: "git stash pop" },
	main: { label: "Main", glyph: "⌂", command: "git switch main || git switch master" },
};

export type RepoStatus = { branch: string; ahead: number; behind: number; changed: number };

/** Parses `git status --porcelain=v2 --branch`. Exported for tests. */
export function parseStatus(out: string): RepoStatus {
	const st: RepoStatus = { branch: "?", ahead: 0, behind: 0, changed: 0 };
	for (const line of out.split("\n")) {
		if (line.startsWith("# branch.head ")) st.branch = line.slice(14).trim();
		else if (line.startsWith("# branch.ab ")) {
			const m = /\+(\d+) -(\d+)/.exec(line);
			if (m) {
				st.ahead = Number(m[1]);
				st.behind = Number(m[2]);
			}
		} else if (line && !line.startsWith("#")) st.changed += 1;
	}
	return st;
}

export function summarize(st: RepoStatus): string {
	const parts = [];
	if (st.ahead) parts.push(`↑${st.ahead}`);
	if (st.behind) parts.push(`↓${st.behind}`);
	if (st.changed) parts.push(`●${st.changed}`);
	return parts.length ? parts.join(" ") : "clean";
}

/**
 * Git operations with the repo's live state on the key: branch, ahead/behind
 * and number of changed files, refreshed every 10 seconds.
 */
@action({ UUID: "dev.antigravity.devdeck.git" })
export class GitAction extends CommandKey<Settings> {
	private status = new Map<string, RepoStatus | "not-a-repo">();
	private poll?: NodeJS.Timeout;

	protected spec(s: Settings, dir: string | undefined): CommandSpec | undefined {
		const op = OPS[s.operation ?? "status"] ?? OPS.status;
		const st = this.statusFor(dir);
		const branch = st && st !== "not-a-repo" ? st.branch : undefined;
		return {
			command: op.command,
			needsProject: true,
			label: s.operation === "status" || !s.operation ? (branch ?? "git") : op.label,
			glyph: op.glyph,
			accent: COLORS.git,
			quietSuccess: s.operation === "status" || !s.operation,
			timeoutMs: 120_000,
		};
	}

	protected override idleSubtitle(_id: string, s: Settings, dir: string | undefined): string | undefined {
		const st = this.statusFor(dir);
		if (st === "not-a-repo") return "not a repo";
		if (!st) return "…";
		return s.operation === "status" || !s.operation ? summarize(st) : `${st.branch} ${summarize(st)}`;
	}

	private statusFor(dir: string | undefined) {
		return dir ? this.status.get(dir) : undefined;
	}

	protected override afterRun(_id: string, s: Settings): void {
		const dir = this.folder(s);
		if (dir) void this.updateStatus(dir);
	}

	protected override settingsChanged(_id: string, s: Settings): void {
		const dir = this.folder(s);
		if (dir) void this.updateStatus(dir);
	}

	protected override onFirstAppear(): void {
		void this.updateAll();
		this.poll = setInterval(() => void this.updateAll(), 10_000);
	}

	protected override onLastDisappear(): void {
		clearInterval(this.poll);
		this.poll = undefined;
	}

	private async updateAll(): Promise<void> {
		// The active project can change (another Antigravity conversation), so resolve each time.
		const dirs = new Set([...this.settingsById.values()].map((s) => this.folder(s)).filter((d): d is string => !!d));
		await Promise.all([...dirs].map((d) => this.updateStatus(d)));
	}

	private async updateStatus(dir: string): Promise<void> {
		const r = await runCommand("git status --porcelain=v2 --branch", dir, 15_000);
		const next = r.code === 0 ? parseStatus(r.stdout) : "not-a-repo";
		if (JSON.stringify(next) !== JSON.stringify(this.status.get(dir))) {
			this.status.set(dir, next);
			this.refreshAll();
		}
	}
}
