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
const root = fileURLToPath(new URL("..", import.meta.url)).replace(/[\\/]$/, "");
const require = createRequire(root + "/package.json");
const { WebSocketServer } = require("ws");

const work = path.join(os.tmpdir(), "devdeck-e2e");
fs.rmSync(work, { recursive: true, force: true });
const home = path.join(work, "home"), stateDir = path.join(work, "state"), repo = path.join(work, "shop-api");
fs.mkdirSync(home, { recursive: true }); fs.mkdirSync(repo, { recursive: true });
// A git repo with one commit and one changed file, plus a package.json with a test script.
execFileSync("bash", ["-c", `git init -q -b main && git -c user.email=a@b -c user.name=t commit -q --allow-empty -m init && echo '{"scripts":{"test":"node -e \\"setTimeout(()=>process.exit(0),1500)\\"","lint":"exit 3"}}' > package.json`], { cwd: repo });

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
];
let sock;
const send = (o) => sock.send(JSON.stringify(o));
const appear = ([ctx, action, settings], i) => send({ event: "willAppear", action, context: ctx, device: "dev1", payload: { controller: "Keypad", coordinates: { column: i % 5, row: Math.floor(i / 5) }, isInMultiAction: false, settings, state: 0 } });
const press = (k) => send({ event: "keyDown", action: k[1], context: k[0], device: "dev1", payload: { coordinates: { column: 0, row: 0 }, isInMultiAction: false, settings: k[2], state: 0 } });
const snap = (label) => { for (const [ctx, img] of Object.entries(images)) { fs.mkdirSync(`${root}/test/out/${label}`, { recursive: true }); fs.writeFileSync(`${root}/test/out/${label}/${ctx}.svg`, decodeURIComponent(img.split(",")[1])); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hook = (ev) => execFileSync("node", [root + "/hooks/claude-hook.mjs"], { input: JSON.stringify(ev), env: { ...process.env, DEV_DECK_STATE_DIR: stateDir } });

wss.on("connection", async (ws) => {
  sock = ws;
  ws.on("message", (m) => { const o = JSON.parse(m); events.push(o.event); if (o.event === "setImage") images[o.context] = o.payload.image; if (["showOk","showAlert"].includes(o.event)) console.log(o.event, o.context); });
  await sleep(300);
  keys.forEach(appear);
  await sleep(2500); snap("1-initial-no-hooks");
  // Press a Claude key with no hooks: should install hooks into the fake HOME.
  press(keys[4]); await sleep(800);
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
  console.log("events:", [...new Set(events)].join(","));
  child.kill(); wss.close(); process.exit(0);
});

const info = { application: { font: "", language: "en", platform: "linux", platformVersion: "1", version: "7.1.0.0" }, plugin: { uuid: "dev.antigravity.devdeck", version: "0.1.0.0" }, devicePixelRatio: 2, colors: {}, devices: [{ id: "dev1", name: "SD", size: { columns: 5, rows: 3 }, type: 0 }] };
const child = spawn("node", [root + "/dev.antigravity.devdeck.sdPlugin/bin/plugin.js", "-port", "28197", "-pluginUUID", "dev.antigravity.devdeck", "-registerEvent", "registerPlugin", "-info", JSON.stringify(info)], { cwd: root + "/dev.antigravity.devdeck.sdPlugin", env: { ...process.env, HOME: home, USERPROFILE: home, DEV_DECK_STATE_DIR: stateDir, SHELL: "/bin/bash" }, stdio: ["ignore", "inherit", "inherit"] });
setTimeout(() => { console.log("timeout; events:", events); process.exit(1); }, 30000);
