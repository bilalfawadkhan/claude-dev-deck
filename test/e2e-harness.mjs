// End-to-end check without hardware: a fake Stream Deck app (WebSocket server) starts the
// built plugin, shows it seven keys, presses them, feeds fake Claude Code hook events, and
// saves every key image to test/out/<step>/<key>.svg. Run: npm run build && npm run test:e2e
// Fake Stream Deck app: starts the built plugin, shows it keys, records what it draws.
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { LAYOUTS, PAGE_IDS } from "../src/lib/profiles.ts";
const root = fileURLToPath(new URL("..", import.meta.url)).replace(/[\\/]$/, "");
const require = createRequire(root + "/package.json");
const { WebSocketServer } = require("ws");

const work = path.join(os.tmpdir(), "devdeck-e2e");
fs.rmSync(work, { recursive: true, force: true });
const home = path.join(work, "home"), stateDir = path.join(work, "state"), repo = path.join(work, "shop-api");
fs.mkdirSync(home, { recursive: true }); fs.mkdirSync(repo, { recursive: true });
// A git repo with one commit and one changed file, plus a package.json with a test script.
execFileSync("bash", ["-c", `git init -q -b main && git -c user.email=a@b -c user.name=t commit -q --allow-empty -m init && echo '{"scripts":{"test":"node -e \\"setTimeout(()=>process.exit(0),1500)\\"","lint":"exit 3"}}' > package.json`], { cwd: repo });
// Next.js keys: a dev script that serves on PORT, a test script, and a .next folder to clean.
const PORT = 39123;
fs.writeFileSync(path.join(repo, "package.json"), JSON.stringify({ scripts: {
  test: `node -e "setTimeout(()=>process.exit(0),1500)"`, lint: "exit 3",
  dev: "node server.js",
} }));
fs.writeFileSync(path.join(repo, "server.js"), `require("http").createServer((q, r) => r.end("ok")).listen(${PORT});`);
fs.mkdirSync(path.join(repo, ".next", "cache"), { recursive: true });
// Antigravity hook state. The conversation started in step 2 also makes `repo` the active
// project, which the Next keys (no folder set) run in.
const agyDir = path.join(work, "agy");
const agy = (event, ev) => execFileSync("node", [root + "/hooks/antigravity-hook.mjs", event], { input: JSON.stringify({ conversationId: "c1", workspacePaths: [repo], cwd: repo, ...ev }), env: { ...process.env, DEV_DECK_AGY_STATE_DIR: agyDir } }).toString();

const images = {}; const events = [];
const wss = new WebSocketServer({ port: 28197 });
const keys = [
  ["git", "dev.antigravity.devdeck.git", { cwd: repo, operation: "status" }],
  ["script-test", "dev.antigravity.devdeck.script", { cwd: repo, script: "test" }],
  ["script-lint", "dev.antigravity.devdeck.script", { cwd: repo, script: "lint" }],
  ["run", "dev.antigravity.devdeck.run", { command: "sleep 30", label: "Server", mode: "toggle" }],
  ["claude-status", "dev.antigravity.devdeck.claude-status", {}],
  ["claude-usage", "dev.antigravity.devdeck.claude-usage", { metric: "context" }],
  ["claude-overview", "dev.antigravity.devdeck.claude-overview", {}],
  ["agy-status", "dev.antigravity.devdeck.agy-status", {}],
  ["agy-needyou", "dev.antigravity.devdeck.agy-needyou", {}],
  ["next-dev", "dev.antigravity.devdeck.next", { command: "dev", port: String(PORT) }],
  ["next-dev-bg", "dev.antigravity.devdeck.next", { command: "dev", runIn: "background", port: String(PORT) }],
  ["next-open", "dev.antigravity.devdeck.next", { command: "open", port: String(PORT) }],
  ["next-lint", "dev.antigravity.devdeck.next", { command: "lint" }],
  ["next-clean", "dev.antigravity.devdeck.next", { command: "clean" }],
  ["next-test", "dev.antigravity.devdeck.next", { command: "test" }],
  ["next-free-port", "dev.antigravity.devdeck.next", { command: "free-port", port: String(PORT) }],
  ["agy-front", "dev.antigravity.devdeck.agy-shortcut", {}],
  ["agy-newchat", "dev.antigravity.devdeck.agy-shortcut", { shortcut: "newChat" }],
  ["agy-interrupt", "dev.antigravity.devdeck.agy-shortcut", { shortcut: "interrupt" }],
  ["agy-custom", "dev.antigravity.devdeck.agy-shortcut", { shortcut: "chats", keys: "Ctrl+Shift+H" }],
  ["claude-approve", "dev.antigravity.devdeck.claude-key", {}],
  ["claude-compact", "dev.antigravity.devdeck.claude-key", { key: "compact" }],
  ["claude-start", "dev.antigravity.devdeck.claude-key", { key: "start" }],
  ["claude-prompt", "dev.antigravity.devdeck.claude-key", { key: "prompt", prompt: "Review the diff and list risks" }],
  ["more-agy", "dev.antigravity.devdeck.page", { page: "antigravity" }],
  ["back", "dev.antigravity.devdeck.back", { from: "claude" }],
];
const key = (name) => keys.find((k) => k[0] === name);
let sock;
const send = (o) => sock.send(JSON.stringify(o));
const appear = ([ctx, action, settings], i) => send({ event: "willAppear", action, context: ctx, device: "dev1", payload: { controller: "Keypad", coordinates: { column: i % 5, row: Math.floor(i / 5) }, isInMultiAction: false, settings, state: 0 } });
const press = (k) => send({ event: "keyDown", action: k[1], context: k[0], device: "dev1", payload: { coordinates: { column: 0, row: 0 }, isInMultiAction: false, settings: k[2], state: 0 } });
const snap = (label) => { for (const [ctx, img] of Object.entries(images)) { fs.mkdirSync(`${root}/test/out/${label}`, { recursive: true }); fs.writeFileSync(`${root}/test/out/${label}/${ctx}.svg`, decodeURIComponent(img.split(",")[1])); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hook = (ev) => execFileSync("node", [root + "/hooks/claude-hook.mjs"], { input: JSON.stringify(ev), env: { ...process.env, DEV_DECK_STATE_DIR: stateDir } });

wss.on("connection", async (ws) => {
  sock = ws;
  ws.on("message", (m) => { const o = JSON.parse(m); events.push(o.event); if (o.event === "setImage") images[o.context] = o.payload.image; if (["showOk","showAlert"].includes(o.event)) console.log(o.event, o.context); if (o.event === "switchToProfile") console.log("switchToProfile", o.payload?.profile); });
  await sleep(300);
  keys.forEach(appear);
  await sleep(2500); snap("1-initial-no-hooks");
  // Press a Claude key with no hooks: should install hooks into the fake HOME.
  press(keys[4]); press(key("agy-status")); await sleep(1500);
  const agyHooks = path.join(home, ".gemini/config/hooks.json");
  console.log("antigravity hooks installed:", fs.existsSync(agyHooks) && fs.readFileSync(agyHooks, "utf8").includes("streamdeck/antigravity-hook.mjs"));
  console.log("hooks installed:", fs.readFileSync(path.join(home, ".claude/settings.json"), "utf8").includes("streamdeck/claude-hook.mjs"));
  // Fake a Claude session with a transcript.
  const tr = path.join(work, "t.jsonl");
  fs.writeFileSync(tr, [
    JSON.stringify({ type: "user", message: { role: "user", content: "fix tests" } }),
    JSON.stringify({ type: "assistant", message: { id: "m1", model: "claude-opus", usage: { input_tokens: 1200, cache_read_input_tokens: 120000, cache_creation_input_tokens: 4000, output_tokens: 900 } } }),
    JSON.stringify({ type: "assistant", message: { id: "m1", model: "claude-opus", usage: { input_tokens: 1200, cache_read_input_tokens: 120000, cache_creation_input_tokens: 4000, output_tokens: 900 } } }),
  ].join("\n") + "\n");
  const b = { session_id: "s1", cwd: repo, transcript_path: tr };
  hook({ ...b, hook_event_name: "SessionStart", source: "startup" });
  agy("SessionStart", {}); agy("PreInvocation", { lastUserInput: "add a cart page" });
  hook({ ...b, hook_event_name: "UserPromptSubmit", prompt: "fix tests" });
  hook({ ...b, hook_event_name: "PreToolUse", tool_name: "Edit", tool_input: { file_path: repo + "/cart.ts" } });
  press(keys[1]); press(keys[2]); press(keys[3]);
  fs.writeFileSync(path.join(repo, "dirty.txt"), "x");
  await sleep(700); snap("2-working-running");
  hook({ ...b, hook_event_name: "PermissionRequest", tool_name: "Bash" });
  hook({ session_id: "s2", cwd: "/x/web-app", transcript_path: tr, hook_event_name: "UserPromptSubmit", prompt: "hi" });
  press(keys[0]); // git status refresh
  await sleep(2500); snap("3-waiting-results");
  press(keys[3]); // stop the toggle server
  press(keys[5]); // usage -> tokens
  await sleep(800); snap("4-stopped-tokens");
  // Both sessions finish: status shows the check, the counter drops to 0.
  hook({ ...b, hook_event_name: "Stop" });
  hook({ session_id: "s2", cwd: "/x/web-app", transcript_path: tr, hook_event_name: "Stop" });
  press(keys[5]); press(keys[5]); press(keys[5]); // usage cycles back to the context gauge
  await sleep(1500); snap("5-all-done");
  // Next.js: terminal mode can't send keys here (disabled), the rest run in the Antigravity project.
  press(key("next-dev")); press(key("next-dev-bg")); press(key("next-lint")); press(key("next-clean")); press(key("next-test"));
  await sleep(3500); snap("6-next-running");
  console.log(".next removed:", !fs.existsSync(path.join(repo, ".next")));
  press(key("next-free-port"));
  await sleep(3000); snap("7-next-port-freed");
  // Antigravity: a tool call that does not finish within 3 s reads as "needs you".
  console.log("PreToolUse answer:", agy("PreToolUse", { toolCall: { id: "t1", name: "run_command", args: { CommandLine: "rm -rf dist" } } }));
  await sleep(4000); snap("8-agy-needs-you");
  agy("PostToolUse", { toolCall: { id: "t1", name: "run_command", args: {} } });
  agy("Stop", { terminationReason: "NO_TOOL_CALL", fullyIdle: true });
  await sleep(1500); snap("9-agy-done");
  // Shortcut keys: sending is disabled here, so each press must say so on the key (never silently).
  for (const n of ["agy-front", "agy-newchat", "claude-approve", "claude-compact", "claude-start", "claude-prompt"]) press(key(n));
  await sleep(800); snap("10-shortcuts-pressed");
  // Show more and Back switch between the bundled profiles.
  press(key("more-agy")); press(key("back"));
  // Every page of every bundled profile, with the settings the profile gives each key.
  for (const id of PAGE_IDS) LAYOUTS[id].forEach((row, r) => row.forEach((k, c) => appear([`p-${id}-${c}-${r}`, k.action, k.action.endsWith(".back") ? { from: id } : (k.settings ?? {})], r * 5 + c)));
  await sleep(2500); snap("11-profiles");
  // Plan limit: the hooks install set our status line in the fake HOME; a status line run saves plan.json.
  console.log("status line installed:", JSON.parse(fs.readFileSync(path.join(home, ".claude/settings.json"), "utf8")).statusLine?.command?.includes("streamdeck/claude-statusline.mjs"));
  const statusLine = execFileSync("node", [path.join(home, ".claude/streamdeck/claude-statusline.mjs")], { env: { ...process.env, HOME: home, USERPROFILE: home }, input: JSON.stringify({ model: { display_name: "Opus 5.5" }, workspace: { current_dir: repo }, context_window: { used_percentage: 63 }, rate_limits: { five_hour: { used_percentage: 92, resets_at: Math.floor(Date.now() / 1000) + 2.5 * 3600 }, seven_day: { used_percentage: 41, resets_at: Math.floor(Date.now() / 1000) + 3.2 * 86400 } } }) }).toString();
  console.log("status line:", statusLine);
  await sleep(4000); snap("12-plan");
  const planKey = ["p-overview-3-1", "dev.antigravity.devdeck.claude-usage", { metric: "plan" }];
  press(planKey); // 5-hour -> weekly
  await sleep(800); snap("13-plan-week");
  console.log("events:", [...new Set(events)].join(","));
  child.kill(); wss.close(); process.exit(0);
});

const info = { application: { font: "", language: "en", platform: "linux", platformVersion: "1", version: "7.1.0.0" }, plugin: { uuid: "dev.antigravity.devdeck", version: "0.1.0.0" }, devicePixelRatio: 2, colors: {}, devices: [{ id: "dev1", name: "SD", size: { columns: 5, rows: 3 }, type: 0 }] };
const child = spawn("node", [root + "/dev.antigravity.devdeck.sdPlugin/bin/plugin.js", "-port", "28197", "-pluginUUID", "dev.antigravity.devdeck", "-registerEvent", "registerPlugin", "-info", JSON.stringify(info)], { cwd: root + "/dev.antigravity.devdeck.sdPlugin", env: { ...process.env, HOME: home, USERPROFILE: home, DEV_DECK_STATE_DIR: stateDir, DEV_DECK_AGY_STATE_DIR: agyDir, DEV_DECK_NO_KEYSTROKES: "1", SHELL: "/bin/bash" }, stdio: ["ignore", "inherit", "inherit"] });
setTimeout(() => { console.log("timeout; events:", events); process.exit(1); }, 45000);
