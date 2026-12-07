#!/usr/bin/env node
// CLI: install or remove the Dev Deck hooks.
//
//   node hooks/install.mjs                            Claude Code (~/.claude/settings.json)
//   node hooks/install.mjs --antigravity              Antigravity (~/.gemini/config/hooks.json)
//   node hooks/install.mjs --all                      both
//   add --uninstall to remove instead.
import path from "node:path";
import { fileURLToPath } from "node:url";

import { apply as applyAntigravity } from "./install-antigravity-hooks.mjs";
import { apply as applyClaude } from "./install-hooks.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const uninstall = process.argv.includes("--uninstall");
const all = process.argv.includes("--all");
const antigravity = all || process.argv.includes("--antigravity");
const claude = all || !antigravity;
let failed = false;
const run = (fn) => {
	try {
		console.log(fn());
	} catch (err) {
		console.error(err.message);
		failed = true;
	}
};
if (claude) run(() => applyClaude({ uninstall, hookSource: path.join(here, "claude-hook.mjs") }));
if (antigravity) run(() => applyAntigravity({ uninstall, hookSource: path.join(here, "antigravity-hook.mjs") }));
process.exit(failed ? 1 : 0);
