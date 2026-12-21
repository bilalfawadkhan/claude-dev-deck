// End-to-end check without hardware: a fake Stream Deck app (WebSocket server) starts the
// built plugin, shows it the status keys, presses them, feeds fake hook events, and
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
// Next.js server status: a plain HTTP server stands in for `next dev` on PORT.
const PORT = 39123;
const startServer = () => spawn(process.execPath, ["-e", `require("http").createServer((q, r) => r.end("ok")).listen(${PORT});setTimeout(()=>{},60000)`], { stdio: "ignore" });
const agyDir = path.join(work, "agy");
const agy = (event, ev) => execFileSync("node", [root + "/hooks/antigravity-hook.mjs", event], { input: JSON.stringify({ conversationId: "c1", workspacePaths: [repo], cwd: repo, ...ev }), env: { ...process.env, DEV_DECK_AGY_STATE_DIR: agyDir } }).toString();

const images = {}; const events = [];
const wss = new WebSocketServer({ port: 28197 });
const keys = [
  ["claude-status", "io.github.bilalfawadkhan.claude-dev-deck.claude-status", {}],
  ["claude-usage", "io.github.bilalfawadkhan.claude-dev-deck.claude-usage", { metric: "context" }],
  ["claude-overview", "io.github.bilalfawadkhan.claude-dev-deck.claude-overview", {}],
  ["agy-status", "io.github.bilalfawadkhan.claude-dev-deck.agy-status", {}],
  ["agy-needyou", "io.github.bilalfawadkhan.claude-dev-deck.agy-needyou", {}],
  ["next-dev", "io.github.bilalfawadkhan.claude-dev-deck.next", { port: String(PORT) }],
  ["back", "io.github.bilalfawadkhan.claude-dev-deck.back", {}],
  ["plan", "io.github.bilalfawadkhan.claude-dev-deck.claude-usage", { metric: "plan" }],
  ["plan-week", "io.github.bilalfawadkhan.claude-dev-deck.claude-usage", { metric: "plan", planWindow: "7d" }],
  // Numbered keys: each stays on one session, counting from the oldest (s1, then s2).
  ["status-1", "io.github.bilalfawadkhan.claude-dev-deck.claude-status", { session: "1" }],
  ["status-2", "io.github.bilalfawadkhan.claude-dev-deck.claude-status", { session: "2" }],
  ["needyou-1", "io.github.bilalfawadkhan.claude-dev-deck.claude-overview", { session: "1" }],
  ["needyou-2", "io.github.bilalfawadkhan.claude-dev-deck.claude-overview", { session: "2" }],
  ["context-2", "io.github.bilalfawadkhan.claude-dev-deck.claude-usage", { session: "2", metric: "context" }],
  ["lines-1", "io.github.bilalfawadkhan.claude-dev-deck.claude-usage", { session: "1", metric: "lines" }],
  ["mode-2", "io.github.bilalfawadkhan.claude-dev-deck.claude-usage", { session: "2", metric: "mode" }],
  ["cost-1", "io.github.bilalfawadkhan.claude-dev-deck.claude-usage", { session: "1", metric: "cost" }],
  ["status-3", "io.github.bilalfawadkhan.claude-dev-deck.claude-status", { session: "3" }],
  ["tokens-1", "io.github.bilalfawadkhan.claude-dev-deck.claude-usage", { session: "1", metric: "tokens" }],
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
  ws.on("message", (m) => { const o = JSON.parse(m); events.push(o.event); if (o.event === "setImage") images[o.context] = o.payload.image; if (["showOk","showAlert"].includes(o.event)) console.log(o.event, o.context); if (o.event === "switchToProfile") console.log("switchToProfile", o.payload?.profile ?? "(previous)"); });
  await sleep(300);
  keys.forEach(appear);
  await sleep(2500); snap("1-initial-no-hooks");
  // Press a Claude key with no hooks: should install hooks into the fake HOME.
  press(key("claude-status")); press(key("agy-status")); await sleep(1500);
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
  await sleep(700); snap("2-working");
  hook({ ...b, hook_event_name: "PermissionRequest", tool_name: "Bash" });
  hook({ session_id: "s2", cwd: "/x/web-app", transcript_path: tr, hook_event_name: "UserPromptSubmit", prompt: "hi", permission_mode: "plan" });
  await sleep(1500); snap("3-waiting");
  press(key("claude-usage")); // the Context gauge stays a gauge
  press(key("tokens-1")); // tokens -> lines changed
  await sleep(800); snap("4-tokens");
  // Both sessions finish: status shows the check, the counter drops to 0.
  hook({ ...b, hook_event_name: "Stop" });
  hook({ session_id: "s2", cwd: "/x/web-app", transcript_path: tr, hook_event_name: "Stop" });
  for (let i = 0; i < 5; i++) press(key("tokens-1")); // lines, mode, tools, time, cost, then back to tokens
  await sleep(1500); snap("5-all-done");
  // Next.js server status: off, then on with uptime once something answers on the port.
  const server = startServer();
  await sleep(3500); snap("6-next-on");
  press(key("next-dev")); // server is up: opens the site (browser disabled here)
  await sleep(1000);
  server.kill();
  await sleep(3000); snap("7-next-off");
  press(key("next-dev")); // nothing on the port: alert, no browser
  // Antigravity: a tool call that does not finish within 3 s reads as "needs you".
  console.log("PreToolUse answer:", agy("PreToolUse", { toolCall: { id: "t1", name: "run_command", args: { CommandLine: "rm -rf dist" } } }));
  await sleep(4000); snap("8-agy-needs-you");
  agy("PostToolUse", { toolCall: { id: "t1", name: "run_command", args: {} } });
  agy("Stop", { terminationReason: "NO_TOOL_CALL", fullyIdle: true });
  await sleep(1500); snap("9-agy-done");
  // Back returns to the previous profile (no profile name).
  press(key("back"));
  // The bundled profile, with the settings it gives each key.
  for (const id of PAGE_IDS) LAYOUTS[id].forEach((row, r) => row.forEach((k, c) => appear([`p-${id}-${c}-${r}`, k.action, k.settings ?? {}], r * 5 + c)));
  await sleep(2500); snap("10-profile");
  // Plan limit: the hooks install set our status line in the fake HOME; a status line run saves plan.json.
  console.log("status line installed:", JSON.parse(fs.readFileSync(path.join(home, ".claude/settings.json"), "utf8")).statusLine?.command?.includes("streamdeck/claude-statusline.mjs"));
  const statusLine = execFileSync("node", [path.join(home, ".claude/streamdeck/claude-statusline.mjs")], { env: { ...process.env, HOME: home, USERPROFILE: home }, input: JSON.stringify({ session_id: "s1", model: { display_name: "Opus 5.5" }, workspace: { current_dir: repo }, context_window: { used_percentage: 63 }, cost: { total_lines_added: 412, total_lines_removed: 87, total_cost_usd: 3.4 }, rate_limits: { five_hour: { used_percentage: 92, resets_at: Math.floor(Date.now() / 1000) + 2.5 * 3600 }, seven_day: { used_percentage: 41, resets_at: Math.floor(Date.now() / 1000) + 3.2 * 86400 } } }) }).toString();
  console.log("status line:", statusLine);
  await sleep(4000); snap("11-plan");
  press(key("plan")); // the 5-hour key stays on 5 hours; a press only re-reads the files
  await sleep(800); snap("12-plan-press");
  // Two sessions at once: s1 (shop-api) works while s2 (web-app) waits for approval.
  // The numbered keys stay on their own session; slot 3 has none.
  hook({ ...b, hook_event_name: "PreToolUse", tool_name: "Edit", tool_input: { file_path: repo + "/cart.ts" } });
  hook({ session_id: "s2", cwd: "/x/web-app", transcript_path: tr, hook_event_name: "PermissionRequest", tool_name: "Bash", permission_mode: "plan" });
  await sleep(1500); snap("13-two-sessions");
  // s1 ends: s2 moves up to slot 1.
  hook({ ...b, hook_event_name: "SessionEnd", reason: "exit" });
  await sleep(1500); snap("14-session-1-ended");
  console.log("events:", [...new Set(events)].join(","));
  child.kill(); wss.close(); process.exit(0);
});

const info = { application: { font: "", language: "en", platform: "linux", platformVersion: "1", version: "7.1.0.0" }, plugin: { uuid: "io.github.bilalfawadkhan.claude-dev-deck", version: "0.1.1.0" }, devicePixelRatio: 2, colors: {}, devices: [{ id: "dev1", name: "SD", size: { columns: 5, rows: 3 }, type: 0 }] };
const child = spawn("node", [root + "/io.github.bilalfawadkhan.claude-dev-deck.sdPlugin/bin/plugin.js", "-port", "28197", "-pluginUUID", "io.github.bilalfawadkhan.claude-dev-deck", "-registerEvent", "registerPlugin", "-info", JSON.stringify(info)], { cwd: root + "/io.github.bilalfawadkhan.claude-dev-deck.sdPlugin", env: { ...process.env, HOME: home, USERPROFILE: home, DEV_DECK_STATE_DIR: stateDir, DEV_DECK_AGY_STATE_DIR: agyDir, DEV_DECK_NO_BROWSER: "1" }, stdio: ["ignore", "inherit", "inherit"] });
setTimeout(() => { console.log("timeout; events:", events); process.exit(1); }, 60000);
