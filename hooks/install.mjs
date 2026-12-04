#!/usr/bin/env node
// CLI: install or remove the Dev Deck hooks in ~/.claude/settings.json.
//
//   node hooks/install.mjs              install
//   node hooks/install.mjs --uninstall  remove
import path from "node:path";
import { fileURLToPath } from "node:url";

import { apply } from "./install-hooks.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
try {
	console.log(apply({ uninstall: process.argv.includes("--uninstall"), hookSource: path.join(here, "claude-hook.mjs") }));
} catch (err) {
	console.error(err.message);
	process.exit(1);
}
