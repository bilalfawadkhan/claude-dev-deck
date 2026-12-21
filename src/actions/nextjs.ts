import { action, type KeyDownEvent } from "@elgato/streamdeck";
import { execFile } from "node:child_process";

import { isListening } from "../lib/port";
import { COLORS, FAMILY_ACCENT, OFF, type KeyImage, type Theme } from "../lib/render";
import { formatElapsed } from "../lib/shell";
import { LiveAction } from "./live-action";

type Settings = {
	/** Port to watch. Default 3000. */
	port?: string;
	/** Name on the key. Default "next dev". */
	label?: string;
	/** Place in the Next.js section outline; when set, the switch lights green. */
	section?: string;
};

const POLL_MS = 2000;

export function portOf(s: Settings): number {
	const n = Number(s.port);
	return Number.isInteger(n) && n > 0 && n < 65536 ? n : 3000;
}

function openUrl(url: string): void {
	// The e2e harness presses the key too; it must not open a real browser.
	if (process.env.DEV_DECK_NO_BROWSER) return;
	if (process.platform === "darwin") execFile("/usr/bin/open", [url], () => {});
	else if (process.platform === "win32") execFile("cmd.exe", ["/c", "start", "", url], { windowsHide: true }, () => {});
	else execFile("xdg-open", [url], () => {});
}

/**
 * Next.js server status: watches a local port and shows whether a server answers on it,
 * and for how long. It never starts or stops anything; a press opens the site.
 * One key per port, e.g. `next dev` on 3000 and a second key for another port.
 */
@action({ UUID: "io.github.bilalfawadkhan.claude-dev-deck.next" })
export class NextAction extends LiveAction<Settings> {
	protected override theme: Theme = "nextjs";
	/** Port -> when it started answering (undefined while down). */
	private portUp = new Map<number, number | undefined>();
	private poll?: NodeJS.Timeout;

	protected view(_id: string, s: Settings): KeyImage {
		const port = portOf(s);
		const title = s.label?.trim() || "next dev";
		const since = this.portUp.get(port);
		if (since === undefined) return { kind: "toggle", on: false, accent: OFF, title, subtitle: `:${port} off` };
		return { kind: "toggle", on: true, accent: s.section ? FAMILY_ACCENT.nextjs : COLORS.npm, title, subtitle: `:${port} · ${formatElapsed(Date.now() - since)}` };
	}

	override async onKeyDown(ev: KeyDownEvent<Settings>): Promise<void> {
		const port = portOf(ev.payload.settings);
		if (!(await isListening(port))) return void (await ev.action.showAlert());
		openUrl(`http://localhost:${port}`);
		await ev.action.showOk();
	}

	protected override onFirstAppear(): void {
		void this.check();
		this.poll = setInterval(() => void this.check(), POLL_MS);
	}

	protected override onLastDisappear(): void {
		clearInterval(this.poll);
		this.poll = undefined;
	}

	/** Probes the ports the visible keys watch, and redraws (uptime ticks while one is up). */
	private async check(): Promise<void> {
		const ports = new Set([...this.settingsById.values()].map(portOf));
		await Promise.all(
			[...ports].map(async (port) => {
				const up = await isListening(port);
				const was = this.portUp.get(port);
				if (up && was === undefined) this.portUp.set(port, Date.now());
				else if (!up) this.portUp.set(port, undefined);
			}),
		);
		this.refreshAll();
	}
}
