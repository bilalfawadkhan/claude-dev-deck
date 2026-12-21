import streamDeck, { action, type KeyDownEvent } from "@elgato/streamdeck";

import type { KeyImage } from "../lib/render";
import { LiveAction } from "./live-action";

/**
 * Back: returns to the profile that was active before (your own home profile). Plugins can
 * only switch to their own bundled profiles by name, but with no name Stream Deck goes back
 * to the previous one.
 */
@action({ UUID: "io.github.bilalfawadkhan.claude-dev-deck.back" })
export class BackAction extends LiveAction<Record<string, never>> {
	protected view(): KeyImage {
		return { kind: "back", title: "Back", subtitle: "Home" };
	}

	override async onKeyDown(ev: KeyDownEvent<Record<string, never>>): Promise<void> {
		try {
			await streamDeck.profiles.switchToProfile(ev.action.device.id);
		} catch (err) {
			streamDeck.logger.error(`Could not switch back: ${(err as Error).message}`);
			await ev.action.showAlert();
		}
	}
}
