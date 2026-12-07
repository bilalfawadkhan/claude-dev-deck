import streamDeck, { action, type KeyDownEvent, type SendToPluginEvent } from "@elgato/streamdeck";
import type { JsonValue } from "@elgato/utils";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { apply as applyHooks, isInstalled as hooksInstalled } from "../../hooks/install-antigravity-hooks.mjs";
import { antigravityMonitor } from "../lib/antigravity-monitor";
import { folderOf, type AgySession, type AgyState } from "../lib/antigravity-state";
import { ANTIGRAVITY_COLORS, type KeyImage, type StatusState, type Theme } from "../lib/render";
import { formatElapsed } from "../lib/shell";
import { LiveAction } from "./live-action";

/** Hook script shipped inside the .sdPlugin folder (copied there at build). */
const HOOK_SOURCE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "hooks", "antigravity-hook.mjs");

const RING: Record<AgyState, StatusState> = { working: "working", waiting: "waiting", idle: "idle", error: "error" };

type FilterSettings = {
	/** Only follow conversations whose workspace path contains this text (empty = all). */
	project?: string;
};

function filtered(project?: string): AgySession[] {
	const all = antigravityMonitor.list();
	const needle = project?.trim().toLowerCase();
	return needle ? all.filter((s) => (folderOf(s) ?? "").toLowerCase().includes(needle)) : all;
}

async function installHooks(): Promise<string> {
	try {
		const msg = applyHooks({ hookSource: HOOK_SOURCE });
		streamDeck.logger.info(msg);
		return msg;
	} catch (err) {
		const msg = `Antigravity hook install failed: ${(err as Error).message}`;
		streamDeck.logger.error(msg);
		return msg;
	}
}

function setupView(): KeyImage {
	return { kind: "status", state: "off", title: "Setup", subtitle: "Press to install" };
}

/** Base for Antigravity keys: watches the hook files while any key is visible. */
abstract class AntigravityKey<T extends FilterSettings> extends LiveAction<T> {
	protected override theme: Theme = "antigravity";
	private listener = () => this.refreshAll();
	private ticker?: NodeJS.Timeout;

	protected override onFirstAppear(): void {
		antigravityMonitor.start();
		antigravityMonitor.on("change", this.listener);
		// "Needs you" is inferred from time passing, so redraw every second (unchanged images are skipped).
		this.ticker = setInterval(this.listener, 1000);
	}

	protected override onLastDisappear(): void {
		antigravityMonitor.off("change", this.listener);
		antigravityMonitor.stop();
		clearInterval(this.ticker);
	}

	protected needsSetup(): boolean {
		return antigravityMonitor.list().length === 0 && !hooksInstalled();
	}

	override async onSendToPlugin(ev: SendToPluginEvent<JsonValue, T>): Promise<void> {
		const payload = ev.payload as { event?: string } | null;
		if (payload?.event === "installHooks") {
			const message = await installHooks();
			await streamDeck.ui.sendToPropertyInspector({ event: "hooksResult", message, installed: hooksInstalled() });
			this.refreshAll();
		} else if (payload?.event === "hooksStatus") {
			await streamDeck.ui.sendToPropertyInspector({ event: "hooksResult", installed: hooksInstalled() });
		}
	}

	protected async setupPress(ev: KeyDownEvent<T>): Promise<boolean> {
		if (!this.needsSetup()) return false;
		const msg = await installHooks();
		await (msg.startsWith("Installed") ? ev.action.showOk() : ev.action.showAlert());
		this.refreshAll();
		return true;
	}
}

/**
 * Live state of an Antigravity conversation: working, needs you (heuristic), done or error,
 * with the project and what the agent is doing. Press to cycle conversations.
 */
@action({ UUID: "dev.antigravity.devdeck.agy-status" })
export class AntigravityStatusAction extends AntigravityKey<FilterSettings> {
	private selected = new Map<string, string>();

	private current(id: string, s: FilterSettings): { session?: AgySession; count: number } {
		const sessions = filtered(s.project);
		const pinned = this.selected.get(id);
		return { session: sessions.find((x) => x.conversationId === pinned) ?? sessions[0], count: sessions.length };
	}

	protected view(id: string, s: FilterSettings): KeyImage {
		if (this.needsSetup()) return setupView();
		const { session, count } = this.current(id, s);
		if (!session) return { kind: "status", state: "off", title: s.project || "Antigravity", subtitle: "No conversation" };
		const since = formatElapsed(Date.now() - session.stateSince);
		const detail =
			session.state === "waiting" || session.state === "error"
				? (session.detail ?? "")
				: session.state === "idle"
					? `${session.detail ?? "Idle"} ${since}`
					: `${since} · ${session.detail ?? ""}`;
		return {
			kind: "status",
			state: RING[session.state] ?? "idle",
			title: session.project ?? "Antigravity",
			subtitle: detail.trim().replace(/ ·$/, ""),
			badge: count > 1 ? String(count) : undefined,
		};
	}

	override async onKeyDown(ev: KeyDownEvent<FilterSettings>): Promise<void> {
		if (await this.setupPress(ev)) return;
		const sessions = filtered(ev.payload.settings.project);
		if (sessions.length < 2) {
			antigravityMonitor.refresh();
			this.refreshAll();
			return;
		}
		const { session } = this.current(ev.action.id, ev.payload.settings);
		const i = sessions.findIndex((x) => x.conversationId === session?.conversationId);
		this.selected.set(ev.action.id, sessions[(i + 1) % sessions.length].conversationId);
		this.refresh(ev.action.id);
	}
}

/** "Need you" counter: Antigravity conversations waiting for approval (heuristic) or stopped on an error. */
@action({ UUID: "dev.antigravity.devdeck.agy-needyou" })
export class AntigravityNeedYouAction extends AntigravityKey<FilterSettings> {
	protected view(_id: string, s: FilterSettings): KeyImage {
		if (this.needsSetup()) return setupView();
		const sessions = filtered(s.project);
		const needy = sessions.filter((x) => x.state === "waiting" || x.state === "error");
		const working = sessions.filter((x) => x.state === "working").length;
		if (needy.length) {
			const first = needy[0].project ?? "";
			return { kind: "counter", count: needy.length, title: "Need you", subtitle: needy.length > 1 ? `${first} +${needy.length - 1}` : first };
		}
		return {
			kind: "counter",
			count: 0,
			accent: sessions.length ? undefined : ANTIGRAVITY_COLORS.off,
			title: "Need you",
			subtitle: !sessions.length ? "No conversations" : working ? `${working} working` : "all clear",
		};
	}

	override async onKeyDown(ev: KeyDownEvent<FilterSettings>): Promise<void> {
		if (await this.setupPress(ev)) return;
		antigravityMonitor.refresh();
		this.refreshAll();
	}
}

/**
 * Antigravity quota gauge. Antigravity does not expose its quota to hooks or files that the
 * plugin can read (SPEC.md section 6, a guess to check), so the gauge shows "?" rather than
 * a made-up number.
 */
@action({ UUID: "dev.antigravity.devdeck.agy-quota" })
export class AntigravityQuotaAction extends LiveAction<Record<string, never>> {
	protected override theme: Theme = "antigravity";

	protected view(): KeyImage {
		return { kind: "gauge", title: "Quota", subtitle: "not available" };
	}
}
