import streamDeck, { action, type KeyDownEvent } from "@elgato/streamdeck";

import { PAGE_IDS, PAGE_LABELS, PROFILE_NAMES, type PageId } from "../lib/profiles";
import type { KeyImage, Theme } from "../lib/render";
import { LiveAction } from "./live-action";

const THEME: Record<PageId, Theme> = { overview: "dev", antigravity: "antigravity", claude: "claude", next: "dev" };

function pageOf(p: unknown, fallback: PageId): PageId {
	return PAGE_IDS.includes(p as PageId) ? (p as PageId) : fallback;
}

/** Switches the device to a bundled profile; alerts on the key if Stream Deck refuses. */
async function open(ev: { action: { device: { id: string }; showAlert(): Promise<void> } }, page: PageId): Promise<void> {
	try {
		await streamDeck.profiles.switchToProfile(ev.action.device.id, PROFILE_NAMES[page]);
	} catch (err) {
		streamDeck.logger.error(`Could not switch to ${PROFILE_NAMES[page]}: ${(err as Error).message}`);
		await ev.action.showAlert();
	}
}

/** "Show more": opens the Antigravity, Claude Code or Next.js Dev page (a bundled profile). */
@action({ UUID: "dev.antigravity.devdeck.page" })
export class ShowMoreAction extends LiveAction<{ page?: PageId; label?: string }> {
	protected view(_id: string, s: { page?: PageId; label?: string }): KeyImage {
		const page = pageOf(s.page, "antigravity");
		return { kind: "folder", theme: THEME[page], title: s.label?.trim() || "Show more", subtitle: PAGE_LABELS[page] };
	}

	override async onKeyDown(ev: KeyDownEvent<{ page?: PageId }>): Promise<void> {
		await open(ev, pageOf(ev.payload.settings.page, "antigravity"));
	}
}

/** Back: returns to the Overview profile. `from` only picks the colours of the page it sits on. */
@action({ UUID: "dev.antigravity.devdeck.back" })
export class BackAction extends LiveAction<{ from?: PageId }> {
	protected view(_id: string, s: { from?: PageId }): KeyImage {
		return { kind: "back", theme: THEME[pageOf(s.from, "overview")] };
	}

	override async onKeyDown(ev: KeyDownEvent<{ from?: PageId }>): Promise<void> {
		await open(ev, "overview");
	}
}
