import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";

import { profileEntries, zip } from "../scripts/make-profiles.mjs";
import { LAYOUTS, PAGE_IDS, PROFILE_NAMES } from "../src/lib/profiles.ts";

const manifest = JSON.parse(fs.readFileSync("dev.antigravity.devdeck.sdPlugin/manifest.json", "utf8"));

test("every page is 3 rows of 5 keys; sub-pages start with Back; Overview rows end with Show more", () => {
	for (const id of PAGE_IDS) {
		assert.equal(LAYOUTS[id].length, 3, id);
		for (const row of LAYOUTS[id]) assert.equal(row.length, 5, id);
		if (id !== "overview") assert.equal(LAYOUTS[id][0][0].action, "dev.antigravity.devdeck.back");
	}
	assert.deepEqual(LAYOUTS.overview.map((r) => r[4].settings?.page), ["antigravity", "claude", "next"]);
});

test("manifest registers each profile file, and the files are up to date", () => {
	const names = manifest.Profiles.map((p) => p.Name);
	assert.deepEqual(names.sort(), Object.values(PROFILE_NAMES).sort());
	for (const p of manifest.Profiles) assert.equal(p.DeviceType, 0);
	for (const id of PAGE_IDS) {
		const file = `dev.antigravity.devdeck.sdPlugin/${PROFILE_NAMES[id]}.streamDeckProfile`;
		assert.ok(fs.existsSync(file), file);
		assert.ok(fs.readFileSync(file).equals(zip(profileEntries(id))), `${file} is stale: run npm run profiles`);
	}
});

test("profile pages use the Stream Deck 7 layout and only actions from the manifest", () => {
	const uuids = new Set(manifest.Actions.map((a) => a.UUID));
	const entries = profileEntries("antigravity");
	const root = JSON.parse(entries.find((e) => /\.sdProfile\/manifest\.json$/.test(e.name)).data);
	assert.equal(root.Version, "3.0");
	assert.equal(root.Name, PROFILE_NAMES.antigravity);
	assert.equal(root.Pages.Pages.length, 1);
	const page = JSON.parse(entries.find((e) => e.name.includes(root.Pages.Current.toUpperCase()) && e.name.endsWith("manifest.json")).data);
	const actions = page.Controllers[0].Actions;
	assert.equal(page.Controllers[0].Type, "Keypad");
	assert.equal(Object.keys(actions).length, 15);
	assert.deepEqual(actions["0,0"].Settings, { from: "antigravity" });
	assert.equal(actions["1,2"].Settings.shortcut, "approveAll");
	for (const a of Object.values(actions)) {
		assert.ok(uuids.has(a.UUID), a.UUID);
		assert.equal(a.Plugin.UUID, "dev.antigravity.devdeck");
	}
	// Same input, same bytes: rebuilding does not churn the files.
	assert.ok(zip(profileEntries("next")).equals(zip(profileEntries("next"))));
});
