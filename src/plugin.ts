import streamDeck from "@elgato/streamdeck";

import { AntigravityShortcutAction } from "./actions/agy-shortcut";
import { AntigravityNeedYouAction, AntigravityQuotaAction, AntigravityStatusAction } from "./actions/antigravity";
import { ClaudeOverviewAction, ClaudeStatusAction, ClaudeUsageAction } from "./actions/claude";
import { ClaudeKeyAction } from "./actions/claude-keys";
import { GitAction } from "./actions/git";
import { NextAction } from "./actions/nextjs";
import { BackAction, ShowMoreAction } from "./actions/pages";
import { PackageScriptAction } from "./actions/package-script";
import { RunCommandAction } from "./actions/run-command";

streamDeck.logger.setLevel("info");

const commandActions = [new RunCommandAction(), new PackageScriptAction(), new GitAction(), new NextAction()];
for (const a of commandActions) streamDeck.actions.registerAction(a);

streamDeck.actions.registerAction(new AntigravityStatusAction());
streamDeck.actions.registerAction(new AntigravityNeedYouAction());
streamDeck.actions.registerAction(new ClaudeStatusAction());
streamDeck.actions.registerAction(new ClaudeUsageAction());
streamDeck.actions.registerAction(new ClaudeOverviewAction());
streamDeck.actions.registerAction(new AntigravityShortcutAction());
streamDeck.actions.registerAction(new ClaudeKeyAction());
streamDeck.actions.registerAction(new AntigravityQuotaAction());
streamDeck.actions.registerAction(new ShowMoreAction());
streamDeck.actions.registerAction(new BackAction());

// Don't leave dev servers running if Stream Deck quits or restarts the plugin.
for (const sig of ["SIGINT", "SIGTERM"] as const) {
	process.on(sig, () => {
		for (const a of commandActions) a.stopAll();
		process.exit(0);
	});
}

streamDeck.connect();
