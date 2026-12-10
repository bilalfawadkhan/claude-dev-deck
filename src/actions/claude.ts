import streamDeck, { action, type KeyDownEvent, type SendToPluginEvent } from "@elgato/streamdeck";
import type { JsonValue } from "@elgato/utils";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { apply as applyHooks, isInstalled as hooksInstalled, statusLineState } from "../../hooks/install-hooks.mjs";
import { claudeMonitor, contextReading, currentWindow, untilReset, type ClaudeSession, type ClaudeState } from "../lib/claude-monitor";
import { CLAUDE_COLORS as COLORS, type KeyImage, type StatusState, type Theme } from "../lib/render";
import { formatCount, formatDuration, formatElapsed } from "../lib/shell";
import { LiveAction } from "./live-action";

/** Path of the hook script shipped inside the .sdPlugin folder (copied there at build). */
const HOOK_SOURCE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "hooks", "claude-hook.mjs");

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
};

function filtered(project?: string): ClaudeSession[] {
	const all = claudeMonitor.list();
	const needle = project?.trim().toLowerCase();
	return needle ? all.filter((s) => (s.cwd ?? "").toLowerCase().includes(needle)) : all;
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

type StatusSettings = FilterSettings & { index?: number };

/**
 * Live state of a Claude Code session: working / waiting for you / idle / error,
 * with the project, what it is doing right now and for how long.
 * Press to cycle through sessions when several are running.
 */
@action({ UUID: "dev.antigravity.devdeck.claude-status" })
export class ClaudeStatusAction extends ClaudeKey<StatusSettings> {
	private selected = new Map<string, string>(); // key id -> session id

	private current(id: string, s: StatusSettings): { session?: ClaudeSession; count: number } {
		const sessions = filtered(s.project);
		const pinned = this.selected.get(id);
		const session = sessions.find((x) => x.sessionId === pinned) ?? sessions[0];
		return { session, count: sessions.length };
	}

	protected view(id: string, s: StatusSettings): KeyImage {
		if (this.needsSetup()) return setupView();
		const { session, count } = this.current(id, s);
		if (!session) return { kind: "status", state: "off", title: s.project || "Claude", subtitle: "No session" };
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
			badge: count > 1 ? String(count) : undefined,
		};
	}

	override async onKeyDown(ev: KeyDownEvent<StatusSettings>): Promise<void> {
		if (await this.setupPress(ev)) return;
		const sessions = filtered(ev.payload.settings.project);
		if (sessions.length < 2) {
			// Single session: press re-reads state files right away.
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
type UsageMetric = "context" | "tokens" | "tools" | "time" | "plan";
type PlanWindowId = "5h" | "7d";
type UsageSettings = FilterSettings & { metric?: UsageMetric; contextWindow?: string; planWindow?: PlanWindowId };

const METRICS: UsageMetric[] = ["context", "tokens", "tools", "time"];

/**
 * Usage of the most relevant session: context window fill, total tokens,
 * tool calls or session time. Press to cycle the metric.
 */
@action({ UUID: "dev.antigravity.devdeck.claude-usage" })
export class ClaudeUsageAction extends ClaudeKey<UsageSettings> {
	private metricOverride = new Map<string, UsageMetric>();
	private planOverride = new Map<string, PlanWindowId>();

	private planWindow(id: string, s: UsageSettings): PlanWindowId {
		return this.planOverride.get(id) ?? (s.planWindow === "7d" ? "7d" : "5h");
	}

	/**
	 * Plan usage: the 5-hour or weekly window. Claude Code only gives it to a status line
	 * command, so with someone else's status line, or on an API key, there is nothing to show.
	 */
	private planView(id: string, s: UsageSettings): KeyImage {
		const which = this.planWindow(id, s);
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
		const session = filtered(s.project)[0];
		const metric = this.metricOverride.get(id) ?? s.metric ?? "context";
		if (metric === "plan") return this.planView(id, s);
		if (!session) {
			return metric === "context"
				? { kind: "gauge", title: "Context", subtitle: "No session" }
				: { accent: COLORS.off, glyph: "–", title: metricLabel(metric), subtitle: "No session" };
		}
		const usage = claudeMonitor.usage(session);
		const project = session.project ?? "";

		switch (metric) {
			case "context": {
				const reading = contextReading({
					usedTokens: usage ? (usage.contextTokens ?? 0) : undefined,
					setting: Number(s.contextWindow) || undefined,
					exact: claudeMonitor.context(session.sessionId),
				});
				if (!reading) return { kind: "gauge", title: "Context", subtitle: project || "no transcript" };
				return {
					kind: "gauge",
					percent: reading.percent,
					title: "Context",
					subtitle: `${formatCount(reading.used)}/${formatCount(reading.size)}`,
				};
			}
			case "tokens": {
				const total = usage
					? usage.inputTokens + usage.outputTokens + usage.cacheReadTokens + usage.cacheWriteTokens
					: 0;
				return {
					accent: COLORS.tokens,
					glyph: formatCount(total),
					title: "Tokens",
					subtitle: usage ? `out ${formatCount(usage.outputTokens)}` : project,
				};
			}
			case "tools":
				return { accent: COLORS.tools, glyph: String(session.toolCount ?? 0), title: "Tool calls", subtitle: project };
			case "time":
				return {
					accent: COLORS.time,
					glyph: formatDuration(Date.now() - session.startedAt).replace(/ \d+s$/, ""),
					title: "Session",
					subtitle: project,
				};
		}
	}

	override async onKeyDown(ev: KeyDownEvent<UsageSettings>): Promise<void> {
		if (await this.setupPress(ev)) return;
		if (ev.payload.settings.metric === "plan") {
			// No status line yet: add it (with the hooks). Otherwise switch 5-hour / weekly.
			if (!claudeMonitor.plan() && statusLineState() === "none") {
				const msg = await installHooks();
				await (msg.startsWith("Installed") ? ev.action.showOk() : ev.action.showAlert());
			} else {
				this.planOverride.set(ev.action.id, this.planWindow(ev.action.id, ev.payload.settings) === "5h" ? "7d" : "5h");
			}
			this.refresh(ev.action.id);
			return;
		}
		const now = this.metricOverride.get(ev.action.id) ?? ev.payload.settings.metric ?? "context";
		this.metricOverride.set(ev.action.id, METRICS[(METRICS.indexOf(now) + 1) % METRICS.length]);
		this.refresh(ev.action.id);
	}
}

function metricLabel(m: UsageMetric): string {
	return { context: "Context", tokens: "Tokens", tools: "Tool calls", time: "Session", plan: "Plan limit" }[m];
}

/**
 * "Need you" counter: how many Claude Code sessions are waiting for approval or input.
 * Turns amber above 0; at 0 it says how many are working.
 */
@action({ UUID: "dev.antigravity.devdeck.claude-overview" })
export class ClaudeOverviewAction extends ClaudeKey<FilterSettings> {
	protected view(_id: string, s: FilterSettings): KeyImage {
		if (this.needsSetup()) return setupView();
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

	override async onKeyDown(ev: KeyDownEvent<FilterSettings>): Promise<void> {
		if (await this.setupPress(ev)) return;
		claudeMonitor.refresh();
		this.refreshAll();
	}
}
