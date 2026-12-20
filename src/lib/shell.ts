/** Short text formatting for key labels: durations, live timers and counts. */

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
