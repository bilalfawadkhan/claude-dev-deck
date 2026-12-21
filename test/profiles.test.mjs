import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";

import { profileEntries, zip } from "../scripts/make-profiles.mjs";
import { LAYOUTS, PAGE_IDS, PROFILE_NAMES } from "../src/lib/profiles.ts";

const manifest = JSON.parse(fs.readFileSync("io.github.bilalfawadkhan.claude-dev-deck.sdPlugin/manifest.json", "utf8"));

test("one profile of 3 rows of 5 keys, starting with Back", () => {
	assert.deepEqual(PAGE_IDS, ["deck"]);
	assert.equal(LAYOUTS.deck.length, 3);
	for (const row of LAYOUTS.deck) assert.equal(row.length, 5);
	assert.equal(LAYOUTS.deck[0][0].action, "io.github.bilalfawadkhan.claude-dev-deck.back");
});

test("keys numbered 1 and 2 follow sessions 1 and 2", () => {
	const sessions = LAYOUTS.deck.flat().map((k) => k.settings?.session).filter(Boolean);
	assert.deepEqual(sessions.sort(), ["1", "1", "1", "1", "2", "2", "2", "2"]);
});

test("manifest registers each profile file, and the files are up to date", () => {
	const names = manifest.Profiles.map((p) => p.Name);
	assert.deepEqual(names.sort(), Object.values(PROFILE_NAMES).sort());
	for (const p of manifest.Profiles) assert.equal(p.DeviceType, 0);
	for (const id of PAGE_IDS) {
		const file = `io.github.bilalfawadkhan.claude-dev-deck.sdPlugin/${PROFILE_NAMES[id]}.streamDeckProfile`;
		assert.ok(fs.existsSync(file), file);
		assert.ok(fs.readFileSync(file).equals(zip(profileEntries(id))), `${file} is stale: run npm run profiles`);
	}
});

test("profile pages use the Stream Deck 7 layout and only actions from the manifest", () => {
	const uuids = new Set(manifest.Actions.map((a) => a.UUID));
	const entries = profileEntries("deck");
	const root = JSON.parse(entries.find((e) => /\.sdProfile\/manifest\.json$/.test(e.name)).data);
	assert.equal(root.Version, "3.0");
	assert.equal(root.Name, PROFILE_NAMES.deck);
	assert.equal(root.Pages.Pages.length, 1);
	const page = JSON.parse(entries.find((e) => e.name.includes(root.Pages.Current.toUpperCase()) && e.name.endsWith("manifest.json")).data);
	const actions = page.Controllers[0].Actions;
	assert.equal(page.Controllers[0].Type, "Keypad");
	assert.equal(Object.keys(actions).length, 15);
	assert.equal(actions["0,0"].UUID, "io.github.bilalfawadkhan.claude-dev-deck.back");
	assert.deepEqual(actions["3,0"].Settings, { port: "3000", label: "next dev" });
	for (const a of Object.values(actions)) {
		assert.ok(uuids.has(a.UUID), a.UUID);
		assert.equal(a.Plugin.UUID, "io.github.bilalfawadkhan.claude-dev-deck");
	}
	// Same input, same bytes: rebuilding does not churn the files.
	assert.ok(zip(profileEntries("deck")).equals(zip(profileEntries("deck"))));
});
