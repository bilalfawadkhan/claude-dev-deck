import { action } from "@elgato/streamdeck";

import { COLORS } from "../lib/render";
import { CommandKey, type CommandSpec } from "./command-key";

type Settings = {
	label?: string;
	command?: string;
	cwd?: string;
	glyph?: string;
	/** "once" (default) runs to completion; "toggle" is start/stop for long-running things. */
	mode?: "once" | "toggle";
	timeoutSec?: string;
};

/** Any shell command on a key: docker compose up, make, terraform plan, open the editor... */
@action({ UUID: "dev.antigravity.devdeck.run" })
export class RunCommandAction extends CommandKey<Settings> {
	protected spec(s: Settings): CommandSpec | undefined {
		const command = s.command?.trim();
		if (!command) return undefined;
		return {
			command,
			cwd: s.cwd,
			label: s.label?.trim() || command.split(/\s+/).slice(0, 2).join(" "),
			glyph: s.glyph?.trim() || ">_",
			accent: COLORS.run,
			toggle: s.mode === "toggle",
			timeoutMs: (Number(s.timeoutSec) || 600) * 1000,
		};
	}
}
