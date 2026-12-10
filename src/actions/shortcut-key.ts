import streamDeck, { type KeyDownEvent } from "@elgato/streamdeck";
import type { JsonObject } from "@elgato/utils";

import { explainPermissionOnce, launchApp, noticeFor, sendToApp, type AppTarget, type SendResult, type Step } from "../lib/keystrokes";
import { LiveAction } from "./live-action";

/** How long a "what to do" notice stays on a key after a failed press. */
export const NOTICE_MS = 15_000;

/**
 * Base for keys that bring an app to the front and press keys in it.
 * A failed press never fails silently: the key shows what to do ("Allow access",
 * "Open Antigravity", ...) for NOTICE_MS and Stream Deck shows its alert triangle. On macOS
 * the first missing-permission failure also opens the Accessibility settings pane.
 */
export abstract class ShortcutKey<T extends JsonObject> extends LiveAction<T> {
	protected notices = new Map<string, { text: string; at: number }>();
	private clearTimers = new Map<string, NodeJS.Timeout>();
	/** Keys whose press is still being sent. */
	private sending = new Set<string>();

	/** The notice for a key, while it is fresh. */
	protected notice(id: string): string | undefined {
		const n = this.notices.get(id);
		return n && Date.now() - n.at < NOTICE_MS ? n.text : undefined;
	}

	private setNotice(id: string, text: string | undefined): void {
		clearTimeout(this.clearTimers.get(id));
		if (!text) {
			this.notices.delete(id);
		} else {
			this.notices.set(id, { text, at: Date.now() });
			this.clearTimers.set(
				id,
				setTimeout(() => {
					this.notices.delete(id);
					this.refresh(id);
				}, NOTICE_MS + 50),
			);
		}
		this.refresh(id);
	}

	/**
	 * Focuses `app` and sends `steps`. With `launch`, an app that is not running is started
	 * first (and the steps are sent once it has had time to open).
	 *
	 * A send takes a second or so (PowerShell or osascript has to start), which invites a
	 * second press. Pressing the same key again before its send is done is ignored, so the
	 * text is not typed twice. Returns undefined for an ignored press.
	 */
	protected async press(
		ev: KeyDownEvent<T>,
		target: { name: string; app: AppTarget },
		steps: Step[],
		what: string,
		opts: { launch?: boolean } = {},
	): Promise<SendResult | undefined> {
		const id = ev.action.id;
		if (this.sending.has(id)) {
			streamDeck.logger.info(`[${what}] ignored: the previous press is still being sent`);
			return undefined;
		}
		this.sending.add(id);
		try {
			return await this.send(ev, target, steps, what, opts);
		} finally {
			this.sending.delete(id);
		}
	}

	private async send(
		ev: KeyDownEvent<T>,
		target: { name: string; app: AppTarget },
		steps: Step[],
		what: string,
		opts: { launch?: boolean },
	): Promise<SendResult> {
		let result = await sendToApp(target.app, steps);
		if (!result.ok && result.reason === "not-running" && opts.launch && (await launchApp(target.app))) {
			streamDeck.logger.info(`[${what}] started ${target.name}`);
			if (!steps.length) {
				result = { ok: true };
			} else {
				await new Promise((r) => setTimeout(r, 2500));
				result = await sendToApp(target.app, steps);
			}
		}
		if (result.ok) {
			streamDeck.logger.info(`[${what}] sent to ${target.name}`);
			this.setNotice(ev.action.id, undefined);
			return result;
		}
		streamDeck.logger.warn(`[${what}] could not send to ${target.name}: ${result.message}`);
		if (explainPermissionOnce(result)) streamDeck.logger.info("Opened Accessibility settings so Stream Deck can be allowed to press keys.");
		this.setNotice(ev.action.id, noticeFor(result, target.name));
		await ev.action.showAlert();
		return result;
	}
}
