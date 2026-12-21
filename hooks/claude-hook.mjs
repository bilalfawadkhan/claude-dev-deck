#!/usr/bin/env node
// Dev Deck for Claude Code: Claude Code hook.
//
// Claude Code runs this script on lifecycle events (see install-hooks.mjs) and passes
// the event as JSON on stdin. We turn that into a tiny per-session status file that
// the Stream Deck plugin watches:
//
//   ~/.claude/streamdeck/sessions/<session_id>.json
//
// The script never prints to stdout and always exits 0, so it can never block or
// change what Claude Code does. It has no dependencies on purpose.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const STATE_DIR = process.env.DEV_DECK_STATE_DIR || path.join(os.homedir(), ".claude", "streamdeck", "sessions");

const WAITING_NOTIFICATIONS = new Set([
	"permission_prompt",
	"elicitation_dialog",
	"elicitation_url_dialog",
	"agent_needs_input",
]);

/** Short, human readable summary of what a tool call is doing. */
export function describeTool(toolName, input = {}) {
	const base = (p) => (typeof p === "string" ? path.basename(p) : "");
	switch (toolName) {
		case "Bash":
			return clip(input.description || input.command || "", 60);
		case "Read":
		case "Write":
		case "Edit":
		case "MultiEdit":
		case "NotebookEdit":
			return base(input.file_path || input.notebook_path);
		case "Grep":
		case "Glob":
			return clip(input.pattern || "", 40);
		case "WebFetch":
			return clip((input.url || "").replace(/^https?:\/\//, ""), 40);
		case "WebSearch":
			return clip(input.query || "", 40);
		case "Task":
		case "Agent":
			return clip(input.description || "", 40);
		default:
			return "";
	}
}

function clip(text, max) {
	const oneLine = String(text).replace(/\s+/g, " ").trim();
	return oneLine.length > max ? `${oneLine.slice(0, max - 1)}…` : oneLine;
}

function shortToolName(name = "") {
	// mcp__server__tool -> server:tool
	const m = /^mcp__([^_]+(?:_[^_]+)*)__(.+)$/.exec(name);
	return m ? `${m[1]}:${m[2]}` : name;
}

/**
 * Pure state transition: previous session state + hook event -> next state
 * (or null when the session ended). Exported for tests.
 */
export function reduce(prev, ev, now = Date.now()) {
	const s = {
		sessionId: ev.session_id,
		state: "idle",
		detail: "Ready",
		tool: null,
		prompt: null,
		toolCount: 0,
		subagents: 0,
		startedAt: now,
		stateSince: now,
		...prev,
	};
	s.cwd = ev.cwd || s.cwd;
	s.project = s.cwd ? path.basename(s.cwd) : s.project;
	s.transcriptPath = ev.transcript_path || s.transcriptPath;
	s.permissionMode = ev.permission_mode || s.permissionMode;
	s.lastEvent = ev.hook_event_name;
	s.updatedAt = now;

	const set = (state, detail) => {
		if (s.state !== state) s.stateSince = now;
		s.state = state;
		if (detail !== undefined) s.detail = detail;
	};

	switch (ev.hook_event_name) {
		case "SessionStart":
			if (ev.model) s.model = typeof ev.model === "string" ? ev.model : ev.model.display_name || ev.model.id;
			if (ev.source === "startup" || ev.source === "clear") {
				s.toolCount = 0;
				s.startedAt = now;
			}
			set("idle", "Ready");
			break;
		case "UserPromptSubmit":
			s.prompt = clip(ev.prompt || "", 80);
			s.tool = null;
			set("working", "Thinking");
			break;
		case "PreToolUse":
			s.tool = shortToolName(ev.tool_name);
			s.toolCount = (s.toolCount || 0) + 1;
			set("working", describeTool(ev.tool_name, ev.tool_input) || s.tool);
			break;
		case "PermissionRequest":
			s.tool = shortToolName(ev.tool_name);
			set("waiting", `Approve ${s.tool}`);
			break;
		case "PostToolUse":
		case "PostToolUseFailure":
		case "PermissionDenied":
		case "ElicitationResult":
			set("working", "Thinking");
			break;
		case "Notification":
			if (WAITING_NOTIFICATIONS.has(ev.notification_type)) {
				set("waiting", clip(ev.message || "Needs your input", 60));
			} else if (ev.notification_type === "idle_prompt") {
				set("idle", "Waiting for you");
			}
			break;
		case "Elicitation":
			set("waiting", "MCP needs input");
			break;
		case "SubagentStart":
			s.subagents = (s.subagents || 0) + 1;
			break;
		case "SubagentStop":
			s.subagents = Math.max(0, (s.subagents || 0) - 1);
			break;
		case "PreCompact":
			set("compacting", "Compacting");
			break;
		case "PostCompact":
			set("working", "Thinking");
			break;
		case "Stop":
			s.tool = null;
			s.subagents = 0;
			if (ev.last_assistant_message) s.lastMessage = clip(ev.last_assistant_message, 120);
			set("idle", "Done");
			break;
		case "StopFailure":
			s.tool = null;
			set("error", clip(ev.error || ev.message || "Turn failed", 60));
			break;
		case "SessionEnd":
			return null;
		default:
			break;
	}
	return s;
}

function readStdin() {
	return new Promise((resolve) => {
		let data = "";
		process.stdin.setEncoding("utf8");
		process.stdin.on("data", (c) => (data += c));
		process.stdin.on("end", () => resolve(data));
		process.stdin.on("error", () => resolve(data));
	});
}

async function main() {
	const raw = await readStdin();
	const ev = JSON.parse(raw);
	if (!ev.session_id || !/^[\w.-]+$/.test(ev.session_id)) return;
	// Subagent events also carry the parent session id; only track the main agent's state.
	if (ev.agent_id && !["SubagentStart", "SubagentStop"].includes(ev.hook_event_name)) return;

	fs.mkdirSync(STATE_DIR, { recursive: true });
	const file = path.join(STATE_DIR, `${ev.session_id}.json`);
	let prev;
	try {
		prev = JSON.parse(fs.readFileSync(file, "utf8"));
	} catch {
		prev = undefined;
	}
	const next = reduce(prev, ev);
	if (next === null) {
		fs.rmSync(file, { force: true });
		return;
	}
	const tmp = `${file}.${process.pid}.tmp`;
	fs.writeFileSync(tmp, JSON.stringify(next));
	fs.renameSync(tmp, file);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
	main()
		.catch(() => {})
		.finally(() => process.exit(0));
}
