/**
 * Local port helpers: is something listening, and stop whatever is.
 * Used for the `next dev` / `next start` keys, whose process lives in Antigravity's
 * terminal, and for "Free port 3000".
 *
 * Plain erasable TypeScript with only Node imports, so tests can import it directly.
 */
import { execFile } from "node:child_process";
import net from "node:net";

function tryConnect(port: number, host: string, timeoutMs: number): Promise<boolean> {
	return new Promise((resolve) => {
		const socket = net.connect({ port, host });
		const done = (up: boolean) => {
			socket.destroy();
			resolve(up);
		};
		socket.setTimeout(timeoutMs, () => done(false));
		socket.once("connect", () => done(true));
		socket.once("error", () => done(false));
	});
}

/** True if a server accepts connections on the port (IPv4 or IPv6 loopback). */
export async function isListening(port: number, timeoutMs = 400): Promise<boolean> {
	const [v4, v6] = await Promise.all([tryConnect(port, "127.0.0.1", timeoutMs), tryConnect(port, "::1", timeoutMs)]);
	return v4 || v6;
}

function run(file: string, args: string[]): Promise<string> {
	return new Promise((resolve) => {
		execFile(file, args, { windowsHide: true, timeout: 10_000 }, (_err, stdout) => resolve(String(stdout ?? "")));
	});
}

/** Parses `netstat -ano -p tcp` (Windows) for PIDs listening on a port. Exported for tests. */
export function parseNetstat(out: string, port: number): number[] {
	const pids = new Set<number>();
	for (const line of out.split(/\r?\n/)) {
		const cols = line.trim().split(/\s+/);
		// Proto  Local Address  Foreign Address  State  PID
		if (cols.length < 5 || !/^TCP/i.test(cols[0]) || !/LISTEN/i.test(cols[3])) continue;
		const local = cols[1];
		if (Number(local.slice(local.lastIndexOf(":") + 1)) !== port) continue;
		const pid = Number(cols[4]);
		if (pid > 0) pids.add(pid);
	}
	return [...pids];
}

/** PIDs listening on the port. */
export async function listeningPids(port: number): Promise<number[]> {
	if (process.platform === "win32") {
		const [v4, v6] = await Promise.all([run("netstat", ["-ano", "-p", "tcp"]), run("netstat", ["-ano", "-p", "tcpv6"])]);
		return [...new Set([...parseNetstat(v4, port), ...parseNetstat(v6, port)])];
	}
	// lsof lives in /usr/sbin, which is on the minimal PATH Stream Deck gives plugins.
	const out = await run("/usr/sbin/lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"]);
	return [...new Set(out.split(/\s+/).map(Number).filter((n) => n > 0))];
}

/** Stops every process listening on the port, with its children. Returns the PIDs it stopped. */
export async function freePort(port: number): Promise<number[]> {
	const pids = (await listeningPids(port)).filter((pid) => pid !== process.pid);
	for (const pid of pids) {
		if (process.platform === "win32") {
			await run("taskkill", ["/pid", String(pid), "/T", "/F"]);
		} else {
			try {
				process.kill(pid, "SIGTERM");
			} catch {
				// Already gone, or not ours to stop.
			}
		}
	}
	return pids;
}
