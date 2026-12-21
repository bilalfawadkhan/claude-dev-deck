#!/usr/bin/env node
// Dev Deck for Claude Code: Antigravity hook.
//
// Antigravity (desktop app, IDE and agy CLI) runs this script on agent events (see
// install-antigravity-hooks.mjs). The event name is passed as the first argument, because
// some Antigravity builds leave hookEventName out of the payload. The event arrives as
// camelCase JSON on stdin. We turn it into a small per-conversation status file that the
// Stream Deck plugin watches:
//
//   ~/.gemini/streamdeck/sessions/<conversationId>.json
//
// This hook only watches. It must never change what the agent does:
//   - PreToolUse always answers {"decision":"allow"}, which the docs define as "delegating
//     to the next hook or default policy", so the user's own approval prompts still apply.
//   - Every other event answers {}.
//   - It answers exactly once, on every path (bad input, missing stdin, file errors), within
//     a short deadline, and always exits 0. Hook failures may block tool calls.
// No dependencies on purpose.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const STATE_DIR = process.env.DEV_DECK_AGY_STATE_DIR || path.join(os.homedir(), ".gemini", "streamdeck", "sessions");

export const EVENTS = ["SessionStart", "PreInvocation", "PreToolUse", "PostToolUse", "PostInvocation", "Stop"];

/** What the hook prints for an event. */
export function responseFor(event) {
	return event === "PreToolUse" ? '{"decision":"allow"}' : "{}";
}

function clip(text, max) {
	const oneLine = String(text ?? "").replace(/\s+/g, " ").trim();
	return oneLine.length > max ? `${oneLine.slice(0, max - 1)}…` : oneLine;
}

const PATH_KEYS = ["AbsolutePath", "TargetFile", "FilePath", "File", "Path", "DirectoryPath", "SearchPath", "path", "file_path", "filePath"];

/** Short, human readable summary of a tool call, from whatever arguments it has. */
export function describeTool(toolCall) {
	if (!toolCall || typeof toolCall !== "object") return "";
	const name = String(toolCall.name ?? "");
	const args = toolCall.args && typeof toolCall.args === "object" ? toolCall.args : {};
	if (typeof args.CommandLine === "string") return clip(args.CommandLine, 60);
	if (typeof args.command === "string") return clip(args.command, 60);
	for (const k of PATH_KEYS) if (typeof args[k] === "string" && args[k]) return path.basename(args[k].replace(/[\\/]+$/, ""));
	for (const k of ["Query", "query", "Url", "url", "Pattern", "pattern"]) {
		if (typeof args[k] === "string" && args[k]) return clip(args[k].replace(/^https?:\/\//, ""), 40);
	}
	return name;
}

/** Folder for a workspace path that may be a file:// URI. */
function folderOf(p) {
	if (typeof p !== "string" || !p) return undefined;
	if (!p.startsWith("file://")) return p;
	try {
		return decodeURIComponent(new URL(p).pathname).replace(/^\/([A-Za-z]:)/, "$1");
	} catch {
		return undefined;
	}
}

/**
 * Pure state transition: previous conversation state + event -> next state. Exported for tests.
 *
 * There is no event for "waiting for approval". The hook records the tool call that started
 * (pendingTool); the plugin infers "needs you" when it has not finished after a few seconds.
 */
export function reduce(prev, event, ev, now = Date.now()) {
	const s = {
		conversationId: ev.conversationId,
		state: "idle",
		detail: "Ready",
		tool: null,
		pendingTool: null,
		toolCount: 0,
		startedAt: now,
		stateSince: now,
		...prev,
	};
	const workspaces = Array.isArray(ev.workspacePaths) ? ev.workspacePaths.map(folderOf).filter(Boolean) : [];
	if (workspaces.length) s.workspacePaths = workspaces;
	if (typeof ev.cwd === "string" && ev.cwd) s.cwd = folderOf(ev.cwd);
	const folder = s.workspacePaths?.[0] || s.cwd;
	if (folder) s.project = path.basename(folder.replace(/[\\/]+$/, ""));
	if (ev.transcriptPath) s.transcriptPath = ev.transcriptPath;
	if (ev.modelName) s.model = ev.modelName;
	s.lastEvent = event;
	s.updatedAt = now;

	const set = (state, detail) => {
		if (s.state !== state) s.stateSince = now;
		s.state = state;
		if (detail !== undefined) s.detail = detail;
	};

	switch (event) {
		case "SessionStart":
			s.toolCount = 0;
			s.startedAt = now;
			s.pendingTool = null;
			set("idle", "Ready");
			break;
		case "PreInvocation":
			if (ev.lastUserInput) s.prompt = clip(ev.lastUserInput, 80);
			if (s.state !== "working") set("working", "Thinking");
			break;
		case "PreToolUse": {
			const call = ev.toolCall && typeof ev.toolCall === "object" ? ev.toolCall : {};
			s.tool = call.name ? String(call.name) : null;
			s.toolCount = (s.toolCount || 0) + 1;
			s.pendingTool = { id: call.id ?? null, name: s.tool, detail: describeTool(call), at: now };
			set("working", describeTool(call) || s.tool || "Working");
			break;
		}
		case "PostToolUse": {
			const id = ev.toolCall?.id;
			if (!s.pendingTool || id == null || s.pendingTool.id == null || s.pendingTool.id === id) s.pendingTool = null;
			set("working", ev.error ? clip(`${s.tool ?? "Tool"} failed`, 60) : "Thinking");
			break;
		}
		case "PostInvocation":
			break;
		case "Stop": {
			s.tool = null;
			s.pendingTool = null;
			const reason = String(ev.terminationReason ?? "");
			if (reason === "ERROR" || reason === "MAX_TOKEN_BUDGET_EXCEEDED") set("error", clip(ev.error || reason.toLowerCase().replace(/_/g, " "), 60));
			else if (ev.fullyIdle === false) set("working", "Background tasks");
			else set("idle", reason === "USER_CANCELED" ? "Canceled" : "Done");
			break;
		}
		default:
			break;
	}
	return s;
}

function update(event, ev) {
	if (typeof ev.conversationId !== "string" || !/^[\w.-]+$/.test(ev.conversationId)) return;
	fs.mkdirSync(STATE_DIR, { recursive: true });
	const file = path.join(STATE_DIR, `${ev.conversationId}.json`);
	let prev;
	try {
		prev = JSON.parse(fs.readFileSync(file, "utf8"));
	} catch {
		prev = undefined;
	}
	const next = reduce(prev, event, ev);
	const tmp = `${file}.${process.pid}.tmp`;
	fs.writeFileSync(tmp, JSON.stringify(next));
	fs.renameSync(tmp, file);
}

let answered = false;
/** Prints the response once and exits 0. */
function answer(event) {
	if (answered) return;
	answered = true;
	process.stdout.write(responseFor(event), () => process.exit(0));
}

function main() {
	const argEvent = process.argv[2];
	// Never hold the agent up: answer within 2 s even if stdin never closes.
	const deadline = setTimeout(() => answer(argEvent), 2000);
	deadline.unref?.();

	let raw = "";
	process.stdin.setEncoding("utf8");
	process.stdin.on("data", (c) => (raw += c));
	process.stdin.on("error", () => answer(argEvent));
	process.stdin.on("end", () => {
		let event = argEvent;
		try {
			const ev = JSON.parse(raw);
			event = EVENTS.includes(argEvent) ? argEvent : ev.hookEventName;
			if (EVENTS.includes(event)) update(event, ev);
		} catch {
			// Bad input or a file error: still answer, still exit 0.
		}
		answer(event);
	});
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
	process.on("uncaughtException", () => answer(process.argv[2]));
	main();
}
