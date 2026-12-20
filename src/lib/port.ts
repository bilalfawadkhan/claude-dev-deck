/**
 * Is a local server listening on a port? Used by the Next.js server status keys.
 *
 * Plain erasable TypeScript with only Node imports, so tests can import it directly.
 */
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
