import streamDeck from "@elgato/streamdeck";

import { AntigravityNeedYouAction, AntigravityStatusAction } from "./actions/antigravity";
import { ClaudeOverviewAction, ClaudeStatusAction, ClaudeUsageAction } from "./actions/claude";
import { NextAction } from "./actions/nextjs";
import { BackAction } from "./actions/pages";

streamDeck.logger.setLevel("info");

streamDeck.actions.registerAction(new AntigravityStatusAction());
streamDeck.actions.registerAction(new AntigravityNeedYouAction());
streamDeck.actions.registerAction(new ClaudeStatusAction());
streamDeck.actions.registerAction(new ClaudeUsageAction());
streamDeck.actions.registerAction(new ClaudeOverviewAction());
streamDeck.actions.registerAction(new NextAction());
streamDeck.actions.registerAction(new BackAction());

streamDeck.connect();
