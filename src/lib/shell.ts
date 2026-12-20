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

/** "$0.42", "$3.40", "$12.3", "$140", "$1.2k": at most 5 characters, so it fits a key. */
export function formatCost(usd: number): string {
	// Compare after rounding, so $9.999 becomes "$10.0" and not "$10.00".
	if (Math.round(usd * 100) < 1000) return `$${usd.toFixed(2)}`;
	if (Math.round(usd * 10) < 1000) return `$${usd.toFixed(1)}`;
	if (Math.round(usd) < 1000) return `$${Math.round(usd)}`;
	const k = usd / 1000;
	return Math.round(k * 10) < 100 ? `$${k.toFixed(1).replace(/\.0$/, "")}k` : `$${Math.round(k)}k`;
}

