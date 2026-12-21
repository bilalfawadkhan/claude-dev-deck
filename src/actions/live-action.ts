import {
	SingletonAction,
	type DidReceiveSettingsEvent,
	type KeyAction,
	type WillAppearEvent,
	type WillDisappearEvent,
} from "@elgato/streamdeck";
import type { JsonObject } from "@elgato/utils";

import { renderKey, type KeyImage, type Theme } from "../lib/render";

/**
 * Base class for keys that redraw themselves from live data.
 * Keeps each visible key's latest settings so `refreshAll()` can redraw without
 * asking Stream Deck for settings again.
 */
export abstract class LiveAction<T extends JsonObject> extends SingletonAction<T> {
	protected settingsById = new Map<string, T>();
	/** Palette family for this action's keys. */
	protected theme: Theme = "dev";
	private lastImage = new Map<string, string>();

	/** What a key should look like right now. */
	protected abstract view(id: string, settings: T): KeyImage;

	/** Called when the first key of this type appears. */
	protected onFirstAppear(): void {}
	/** Called when the last key of this type disappears. */
	protected onLastDisappear(): void {}

	override async onWillAppear(ev: WillAppearEvent<T>): Promise<void> {
		const first = this.settingsById.size === 0;
		this.settingsById.set(ev.action.id, ev.payload.settings);
		if (first) this.onFirstAppear();
		this.lastImage.delete(ev.action.id);
		if (ev.action.isKey()) await this.draw(ev.action);
	}

	override onWillDisappear(ev: WillDisappearEvent<T>): void {
		this.settingsById.delete(ev.action.id);
		this.lastImage.delete(ev.action.id);
		if (this.settingsById.size === 0) this.onLastDisappear();
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<T>): Promise<void> {
		this.settingsById.set(ev.action.id, ev.payload.settings);
		this.settingsChanged(ev.action.id, ev.payload.settings);
		if (ev.action.isKey()) await this.draw(ev.action);
	}

	/** Hook for subclasses that cache derived state per key. */
	protected settingsChanged(_id: string, _settings: T): void {}

	protected settings(id: string): T {
		return this.settingsById.get(id) ?? ({} as T);
	}

	protected async draw(action: KeyAction<T>): Promise<void> {
		const settings = this.settings(action.id);
		// Every key may carry a `section` setting: its piece of the product's section outline.
		const section = typeof settings.section === "string" && settings.section ? settings.section : undefined;
		const image = renderKey({ theme: this.theme, ...this.view(action.id, settings), ...(section ? { section } : {}) });
		if (this.lastImage.get(action.id) === image) return;
		this.lastImage.set(action.id, image);
		await action.setTitle("");
		await action.setImage(image);
	}

	/** Redraws every visible key of this type. */
	refreshAll(): void {
		for (const a of this.actions) {
			if (a.isKey()) void this.draw(a);
		}
	}

	/** Redraws a single key by id, if it is visible. */
	refresh(id: string): void {
		for (const a of this.actions) {
			if (a.id === id && a.isKey()) void this.draw(a);
		}
	}
}
