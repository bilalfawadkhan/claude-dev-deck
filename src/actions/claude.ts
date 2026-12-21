import streamDeck, { action, type KeyDownEvent, type SendToPluginEvent } from "@elgato/streamdeck";
import type { JsonValue } from "@elgato/utils";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { apply as applyHooks, isInstalled as hooksInstalled, refresh as refreshHooks, statusLineState } from "../../hooks/install-hooks.mjs";
import { claudeMonitor, contextReading, currentWindow, slotOrder, untilReset, type ClaudeSession, type ClaudeState } from "../lib/claude-monitor";
import { AMBER, CLAUDE_COLORS as COLORS, DANGER, DONE, type KeyImage, type StatusState, type Theme } from "../lib/render";
import { formatCost, formatCount, formatDuration, formatElapsed } from "../lib/shell";
import { LiveAction } from "./live-action";

/** Path of the hook script shipped inside the .sdPlugin folder (copied there at build). */
const HOOK_SOURCE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "hooks", "claude-hook.mjs");

// A plugin update replaces the bundled scripts but not the copies the hooks run, so bring
// those up to date once at load.
try {
	const updated = refreshHooks({ hookSource: HOOK_SOURCE });
	if (updated.length) streamDeck.logger.info(`Updated installed Claude scripts: ${updated.join(", ")}`);
} catch (err) {
	streamDeck.logger.warn(`Could not update installed Claude scripts: ${(err as Error).message}`);
}

/** Ring state for each Claude state. Compacting is work in progress, so it spins too. */
const RING: Record<ClaudeState, StatusState> = {
	working: "working",
	waiting: "waiting",
	idle: "idle",
	error: "error",
	compacting: "working",
};

type FilterSettings = {
	/** Only follow sessions whose folder path contains this text (empty = all). */
	project?: string;
	/**
	 * "1" to "4": always follow that session, counting running sessions from the oldest
	 * (see slotOrder). Empty or "auto": follow the session that needs you most.
	 */
	session?: string;
};

function filtered(project?: string): ClaudeSession[] {
	const all = claudeMonitor.list();
	const needle = project?.trim().toLowerCase();
	return needle ? all.filter((s) => (s.cwd ?? "").toLowerCase().includes(needle)) : all;
}

/** The slot number of a key, or undefined for Auto. */
export function slotOf(s: FilterSettings): number | undefined {
	const n = Number(s.session);
	return Number.isInteger(n) && n >= 1 && n <= 4 ? n : undefined;
}

/** The session a key follows: its slot, or in Auto the one that needs you most. */
function pick(s: FilterSettings): { session?: ClaudeSession; slot?: number; count: number } {
	const sessions = filtered(s.project);
	const slot = slotOf(s);
	return { session: slot ? slotOrder(sessions)[slot - 1] : sessions[0], slot, count: sessions.length };
}

/** "Context" on an Auto key, "Context 2" on a slot 2 key. */
function numbered(title: string, slot?: number): string {
	return slot ? `${title} ${slot}` : title;
}

/** Shared install flow for every Claude key: key press or property inspector button. */
async function installHooks(): Promise<string> {
	try {
		const msg = applyHooks({ hookSource: HOOK_SOURCE });
		streamDeck.logger.info(msg);
		return msg;
	} catch (err) {
		const msg = `Hook install failed: ${(err as Error).message}`;
		streamDeck.logger.error(msg);
		return msg;
	}
}

async function handlePiMessage(ev: SendToPluginEvent<JsonValue, any>): Promise<void> {
	const payload = ev.payload as { event?: string } | null;
	if (payload?.event === "installHooks") {
		const message = await installHooks();
		await streamDeck.ui.sendToPropertyInspector({ event: "hooksResult", message, installed: hooksInstalled() });
	} else if (payload?.event === "hooksStatus") {
		await streamDeck.ui.sendToPropertyInspector({ event: "hooksResult", installed: hooksInstalled() });
	}
}

function setupView(): KeyImage {
	return { kind: "status", state: "off", title: "Setup", subtitle: "Press to install" };
}

/** Base for Claude keys: subscribes to the monitor while any key is visible. */
abstract class ClaudeKey<T extends FilterSettings> extends LiveAction<T> {
	protected override theme: Theme = "claude";
	private listener = () => this.refreshAll();
	private ticker?: NodeJS.Timeout;

	protected override onFirstAppear(): void {
		claudeMonitor.start();
		claudeMonitor.on("change", this.listener);
		// Timers on the keys (elapsed time) need a redraw even without new events.
		this.ticker = setInterval(this.listener, 5000);
	}

	protected override onLastDisappear(): void {
		claudeMonitor.off("change", this.listener);
		clearInterval(this.ticker);
	}

	/** True when there is nothing to show because hooks were never installed. */
	protected needsSetup(): boolean {
		return claudeMonitor.list().length === 0 && !hooksInstalled();
	}

	override async onSendToPlugin(ev: SendToPluginEvent<JsonValue, T>): Promise<void> {
		await handlePiMessage(ev);
	}

	protected async setupPress(ev: KeyDownEvent<T>): Promise<boolean> {
		if (!this.needsSetup()) return false;
		const msg = await installHooks();
		await (msg.startsWith("Installed") ? ev.action.showOk() : ev.action.showAlert());
		this.refreshAll();
		return true;
	}
}

type StatusSettings = FilterSettings;

/**
 * Live state of a Claude Code session: working / waiting for you / idle / error,
 * with the project, what it is doing right now and for how long.
 * A numbered key (Session 1 to 4) stays on its session; an Auto key follows the session that
 * needs you most, and a press cycles through sessions when several are running.
 */
@action({ UUID: "io.github.bilalfawadkhan.claude-dev-deck.claude-status" })
export class ClaudeStatusAction extends ClaudeKey<StatusSettings> {
	private selected = new Map<string, string>(); // key id -> session id

	private current(id: string, s: StatusSettings): { session?: ClaudeSession; count: number; slot?: number } {
		if (slotOf(s)) return pick(s);
		const sessions = filtered(s.project);
		const pinned = this.selected.get(id);
		const session = sessions.find((x) => x.sessionId === pinned) ?? sessions[0];
		return { session, count: sessions.length };
	}

	protected view(id: string, s: StatusSettings): KeyImage {
		if (this.needsSetup()) return setupView();
		const { session, count, slot } = this.current(id, s);
		if (!session) {
			return { kind: "status", state: "off", title: s.project || numbered("Claude", slot), subtitle: "No session", badge: slot ? String(slot) : undefined };
		}
		const since = formatElapsed(Date.now() - session.stateSince);
		// Waiting/error: say what it needs. Working: how long, then what. Idle: done how long ago.
		const detail =
			session.state === "waiting" || session.state === "error"
				? (session.detail ?? "")
				: session.state === "idle"
					? `${session.detail ?? "Idle"} ${since}`
					: session.state === "compacting"
						? `${since} · compacting`
						: `${since} · ${session.detail ?? ""}`;
		return {
			kind: "status",
			state: RING[session.state] ?? "idle",
			title: session.project ?? "Claude",
			subtitle: detail.trim().replace(/ ·$/, ""),
			badge: slot ? String(slot) : count > 1 ? String(count) : undefined,
		};
	}

	override async onKeyDown(ev: KeyDownEvent<StatusSettings>): Promise<void> {
		if (await this.setupPress(ev)) return;
		const sessions = filtered(ev.payload.settings.project);
		if (sessions.length < 2 || slotOf(ev.payload.settings)) {
			// One session, or a numbered key: a press re-reads the state files right away.
			claudeMonitor.refresh();
			this.refreshAll();
			return;
		}
		const { session } = this.current(ev.action.id, ev.payload.settings);
		const i = sessions.findIndex((x) => x.sessionId === session?.sessionId);
		this.selected.set(ev.action.id, sessions[(i + 1) % sessions.length].sessionId);
		this.refresh(ev.action.id);
	}
}

/** "plan" is the plan limit gauge, fed by the Dev Deck status line (hooks/claude-statusline.mjs). */
type UsageMetric = "context" | "tokens" | "lines" | "mode" | "tools" | "time" | "cost" | "plan";
type PlanWindowId = "5h" | "7d";
type UsageSettings = FilterSettings & { metric?: UsageMetric; contextWindow?: string; planWindow?: PlanWindowId };

/**
 * What a press on a Tokens key moves through, in order. Context and plan limit keys never
 * switch: they always show their gauge, and a press only re-reads the files.
 */
const METRICS: UsageMetric[] = ["tokens", "lines", "mode", "tools", "time", "cost"];

/** How each permission mode shows on a Mode key. Bypass is red: Claude edits and runs without asking. */
const MODES: Record<string, { glyph: string; accent: string; label: string; solid?: boolean }> = {
	default: { glyph: "ASK", accent: COLORS.working, label: "asks first" },
	plan: { glyph: "PLAN", accent: "#60a5fa", label: "plan mode" },
	acceptEdits: { glyph: "EDIT", accent: COLORS.usage, label: "accept edits" },
	auto: { glyph: "AUTO", accent: COLORS.tools, label: "auto mode" },
	bypassPermissions: { glyph: "!!", accent: DANGER, label: "Bypass", solid: true },
};

function clock(ms: number): string {
	const d = new Date(ms);
	return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * One number about a session: context window fill, tokens, lines changed, permission mode,
 * tool calls, session time or cost. On a Tokens key a press moves to the next one. Context and
 * plan limit (metric "plan", 5-hour or weekly) keys are fixed gauges: a press re-reads the files.
 */
@action({ UUID: "io.github.bilalfawadkhan.claude-dev-deck.claude-usage" })
export class ClaudeUsageAction extends ClaudeKey<UsageSettings> {
	private metricOverride = new Map<string, UsageMetric>();

	/**
	 * Plan usage: the 5-hour or weekly window. Claude Code only gives it to a status line
	 * command, so with someone else's status line, or on an API key, there is nothing to show.
	 */
	private planView(s: UsageSettings): KeyImage {
		const which: PlanWindowId = s.planWindow === "7d" ? "7d" : "5h";
		const title = which === "5h" ? "5h limit" : "Week limit";
		const plan = claudeMonitor.plan();
		if (!plan) {
			const line = statusLineState();
			return { kind: "gauge", title, subtitle: line === "ours" ? "no data yet" : line === "other" ? "see README" : "Set up" };
		}
		const w = currentWindow(which === "5h" ? plan.fiveHour : plan.sevenDay);
		if (!w) return { kind: "gauge", title, subtitle: "not on plan" };
		return { kind: "gauge", percent: w.percent, title, subtitle: w.resetsAt ? `resets ${untilReset(w.resetsAt - Date.now())}` : "reset" };
	}

	protected view(id: string, s: UsageSettings): KeyImage {
		if (this.needsSetup()) return setupView();
		const metric = this.metricOverride.get(id) ?? s.metric ?? "context";
		if (metric === "plan") return this.planView(s);
		const { session, slot } = pick(s);
		const title = numbered(metricLabel(metric), slot);
		if (!session) {
			if (metric === "context") return { kind: "gauge", title, subtitle: "No session" };
			if (metric === "lines") return { kind: "lines", title };
			return { accent: COLORS.off, glyph: "–", title, subtitle: "No session" };
		}
		const project = session.project ?? "";
		const saved = claudeMonitor.context(session.sessionId);

		switch (metric) {
			case "context": {
				const usage = claudeMonitor.usage(session);
				const reading = contextReading({
					usedTokens: usage ? (usage.contextTokens ?? 0) : undefined,
					setting: Number(s.contextWindow) || undefined,
					exact: saved,
				});
				if (!reading) return { kind: "gauge", title, subtitle: project || "no transcript" };
				return { kind: "gauge", percent: reading.percent, title, subtitle: `${formatCount(reading.used)}/${formatCount(reading.size)}` };
			}
			case "tokens": {
				const usage = claudeMonitor.usage(session);
				const total = usage ? usage.inputTokens + usage.outputTokens + usage.cacheReadTokens + usage.cacheWriteTokens : 0;
				return { accent: COLORS.tokens, glyph: formatCount(total), title, subtitle: project || (usage ? `out ${formatCount(usage.outputTokens)}` : "") };
			}
			case "lines":
				return saved?.linesAdded === undefined
					? { kind: "lines", title, subtitle: "no data yet" }
					: { kind: "lines", title: project || title, added: saved.linesAdded, removed: saved.linesRemoved ?? 0 };
			case "mode": {
				const m = session.permissionMode ? MODES[session.permissionMode] : undefined;
				if (!m) return { accent: COLORS.off, glyph: "?", title, subtitle: session.permissionMode || project };
				return { accent: m.accent, glyph: m.glyph, solid: m.solid, title, subtitle: m.label };
			}
			case "tools":
				return { accent: COLORS.tools, glyph: String(session.toolCount ?? 0), title, subtitle: project };
			case "time":
				return {
					accent: COLORS.time,
					glyph: formatDuration(Date.now() - session.startedAt).replace(/ \d+s$/, ""),
					title,
					subtitle: `since ${clock(session.startedAt)}`,
				};
			case "cost":
				return saved?.costUsd === undefined
					? { accent: COLORS.off, glyph: "$–", title, subtitle: "no data yet" }
					: { accent: COLORS.usage, glyph: formatCost(saved.costUsd), title, subtitle: "API price" };
		}
	}

	override async onKeyDown(ev: KeyDownEvent<UsageSettings>): Promise<void> {
		if (await this.setupPress(ev)) return;
		if (ev.payload.settings.metric === "plan") {
			// No status line yet: add it (with the hooks). Otherwise re-read the files now.
			if (!claudeMonitor.plan() && statusLineState() === "none") {
				const msg = await installHooks();
				await (msg.startsWith("Installed") ? ev.action.showOk() : ev.action.showAlert());
			} else {
				claudeMonitor.refresh();
			}
			this.refresh(ev.action.id);
			return;
		}
		const set = ev.payload.settings.metric ?? "context";
		if (set === "context") {
			// The Context gauge stays a gauge.
			claudeMonitor.refresh();
			this.refresh(ev.action.id);
			return;
		}
		const now = this.metricOverride.get(ev.action.id) ?? set;
		const i = METRICS.indexOf(now);
		this.metricOverride.set(ev.action.id, METRICS[(i + 1) % METRICS.length]);
		this.refresh(ev.action.id);
	}
}

function metricLabel(m: UsageMetric): string {
	return { context: "Context", tokens: "Tokens", lines: "Lines", mode: "Mode", tools: "Tool calls", time: "Session", cost: "Cost", plan: "Plan limit" }[m];
}

/**
 * "Need you". On an Auto key: how many Claude Code sessions are waiting for approval or input,
 * amber above 0, and at 0 how many are working. On a numbered key (Session 1 to 4): a flag for
 * that one session, green "OK" or amber "!" with what it is asking for.
 */
@action({ UUID: "io.github.bilalfawadkhan.claude-dev-deck.claude-overview" })
export class ClaudeOverviewAction extends ClaudeKey<FilterSettings> {
	protected view(_id: string, s: FilterSettings): KeyImage {
		if (this.needsSetup()) return setupView();
		const slot = slotOf(s);
		if (slot) return this.flag(s, slot);
		const sessions = filtered(s.project);
		const waiting = sessions.filter((x) => x.state === "waiting" || x.state === "error").length;
		const working = sessions.filter((x) => x.state === "working" || x.state === "compacting").length;
		if (waiting > 0) {
			const first = sessions.find((x) => x.state === "waiting" || x.state === "error");
			return { kind: "counter", count: waiting, title: "Need you", subtitle: waiting > 1 ? `${first?.project ?? ""} +${waiting - 1}` : first?.project };
		}
		return {
			kind: "counter",
			count: 0,
			accent: sessions.length ? undefined : COLORS.off,
			title: "Need you",
			subtitle: !sessions.length ? "No sessions" : working ? `${working} working` : "all clear",
		};
	}

	private flag(s: FilterSettings, slot: number): KeyImage {
		const { session } = pick(s);
		const title = numbered("Need you", slot);
		if (!session) return { accent: COLORS.off, glyph: "–", title, subtitle: "No session" };
		if (session.state === "waiting" || session.state === "error") {
			return { accent: AMBER, glyph: "!", solid: true, title: session.project ?? title, subtitle: session.detail || "Needs you" };
		}
		return { accent: DONE, glyph: "OK", title, subtitle: session.project ?? "" };
	}

	override async onKeyDown(ev: KeyDownEvent<FilterSettings>): Promise<void> {
		if (await this.setupPress(ev)) return;
		claudeMonitor.refresh();
		this.refreshAll();
	}
}
