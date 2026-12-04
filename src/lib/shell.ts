import { spawn, type ChildProcess } from "node:child_process";
import os from "node:os";
import path from "node:path";

export type RunResult = { code: number | null; stdout: string; stderr: string; ms: number; timedOut: boolean };

/** Expands a leading ~ and falls back to the home folder. */
export function resolveCwd(cwd?: string): string {
	const raw = (cwd ?? "").trim();
	if (!raw) return os.homedir();
	if (raw === "~") return os.homedir();
	if (raw.startsWith("~/") || raw.startsWith("~\\")) return path.join(os.homedir(), raw.slice(2));
	return raw;
}

/**
 * Starts `command` in a shell. Stream Deck launches plugins with a minimal PATH
 * (no Homebrew, nvm, volta...), so on macOS/Linux we use the user's login shell
 * to pick up their normal environment. On Windows we use cmd.exe.
 */
export function startCommand(command: string, cwd?: string): ChildProcess {
	const dir = resolveCwd(cwd);
	if (process.platform === "win32") {
		return spawn(command, { cwd: dir, shell: true, windowsHide: true });
	}
	const shell = process.env.SHELL || (process.platform === "darwin" ? "/bin/zsh" : "/bin/bash");
	return spawn(shell, ["-l", "-c", command], { cwd: dir, detached: true });
}

/** Runs a command to completion, capturing output (capped to 64 KB each). */
export function runCommand(command: string, cwd?: string, timeoutMs = 120_000): Promise<RunResult> {
	return new Promise((resolve) => {
		const started = Date.now();
		let stdout = "";
		let stderr = "";
		let timedOut = false;
		let child: ChildProcess;
		try {
			child = startCommand(command, cwd);
		} catch (err) {
			resolve({ code: -1, stdout, stderr: String(err), ms: 0, timedOut });
			return;
		}
		const cap = (s: string, chunk: Buffer) => (s.length > 65_536 ? s : s + chunk.toString());
		child.stdout?.on("data", (c: Buffer) => (stdout = cap(stdout, c)));
		child.stderr?.on("data", (c: Buffer) => (stderr = cap(stderr, c)));
		const timer = setTimeout(() => {
			timedOut = true;
			killTree(child);
		}, timeoutMs);
		child.on("error", (err) => (stderr += String(err)));
		child.on("close", (code) => {
			clearTimeout(timer);
			resolve({ code, stdout, stderr, ms: Date.now() - started, timedOut });
		});
	});
}

/** Stops a process started with startCommand, including its children. */
export function killTree(child: ChildProcess): void {
	if (child.exitCode !== null || child.pid === undefined) return;
	try {
		if (process.platform === "win32") {
			spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true });
		} else {
			process.kill(-child.pid, "SIGTERM");
		}
	} catch {
		child.kill();
	}
}

/** Compact duration: 850ms, 12s, 3m 05s, 1h 02m. */
export function formatDuration(ms: number): string {
	if (ms < 1000) return `${ms}ms`;
	const s = Math.floor(ms / 1000);
	if (s < 60) return `${s}s`;
	const m = Math.floor(s / 60);
	if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
	return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

/** Like formatDuration but whole seconds, for live timers: 0s, 12s, 3m 05s. */
export function formatElapsed(ms: number): string {
	return formatDuration(Math.max(1000, ms)).replace(/^1s$/, ms < 1000 ? "0s" : "1s");
}

/** Compact number: 950, 12.3k, 1.2M. */
export function formatCount(n: number): string {
	if (n < 1000) return String(n);
	if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0)}k`;
	return `${(n / 1_000_000).toFixed(1)}M`;
}
