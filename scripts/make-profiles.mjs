// Writes the bundled Stream Deck profiles (src/lib/profiles.ts) as .streamDeckProfile files
// in the plugin folder.
//   node scripts/make-profiles.mjs
//
// Elgato does not document the file format. This copies the layout Stream Deck 7 itself uses
// (ProfilesV3 on disk, and inside its profile backups), Version "3.0":
//
//   <PROFILE-UUID>.sdProfile/manifest.json                    Device, Name, Pages, Version
//   <PROFILE-UUID>.sdProfile/Profiles/<PAGE-UUID>/manifest.json   Controllers[Keypad].Actions["col,row"]
//
// plus an empty "Default" page, as Stream Deck writes. The file is a plain zip (stored, no
// compression). UUIDs are derived from names so the output is identical on every run.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

import { LAYOUTS, PAGE_IDS, PROFILE_NAMES } from "../src/lib/profiles.ts";

const pluginDir = process.argv[2] ?? "dev.antigravity.devdeck.sdPlugin";
const manifest = JSON.parse(fs.readFileSync(path.join(pluginDir, "manifest.json"), "utf8"));
const actionNames = Object.fromEntries(manifest.Actions.map((a) => [a.UUID, a.Name]));

/** A stable UUID (v4 layout) from a name. */
function uuid(name) {
	const h = crypto.createHash("sha256").update(`antigravity-dev-deck:${name}`).digest("hex");
	return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Minimal zip writer (store method) for a list of { name, data } with fixed timestamps. */
export function zip(entries) {
	const locals = [];
	const centrals = [];
	let offset = 0;
	const DOS_TIME = 0;
	const DOS_DATE = (2026 - 1980) << 9 | 1 << 5 | 1;
	for (const { name, data } of entries) {
		const nameBuf = Buffer.from(name, "utf8");
		const body = Buffer.from(data ?? "");
		const crc = zlib.crc32(body);
		const local = Buffer.alloc(30);
		local.writeUInt32LE(0x04034b50, 0);
		local.writeUInt16LE(20, 4);
		local.writeUInt16LE(0x0800, 6); // UTF-8 names
		local.writeUInt16LE(0, 8); // stored
		local.writeUInt16LE(DOS_TIME, 10);
		local.writeUInt16LE(DOS_DATE, 12);
		local.writeUInt32LE(crc, 14);
		local.writeUInt32LE(body.length, 18);
		local.writeUInt32LE(body.length, 22);
		local.writeUInt16LE(nameBuf.length, 26);
		local.writeUInt16LE(0, 28);
		locals.push(local, nameBuf, body);

		const central = Buffer.alloc(46);
		central.writeUInt32LE(0x02014b50, 0);
		central.writeUInt16LE(20, 4);
		central.writeUInt16LE(20, 6);
		central.writeUInt16LE(0x0800, 8);
		central.writeUInt16LE(0, 10);
		central.writeUInt16LE(DOS_TIME, 12);
		central.writeUInt16LE(DOS_DATE, 14);
		central.writeUInt32LE(crc, 16);
		central.writeUInt32LE(body.length, 20);
		central.writeUInt32LE(body.length, 24);
		central.writeUInt16LE(nameBuf.length, 28);
		central.writeUInt32LE(name.endsWith("/") ? 0x10 : 0, 38); // directory attribute
		central.writeUInt32LE(offset, 42);
		centrals.push(central, nameBuf);
		offset += 30 + nameBuf.length + body.length;
	}
	const centralSize = centrals.reduce((n, b) => n + b.length, 0);
	const end = Buffer.alloc(22);
	end.writeUInt32LE(0x06054b50, 0);
	end.writeUInt16LE(entries.length, 8);
	end.writeUInt16LE(entries.length, 10);
	end.writeUInt32LE(centralSize, 12);
	end.writeUInt32LE(offset, 16);
	return Buffer.concat([...locals, ...centrals, end]);
}

/** The files of one profile, as zip entries. */
export function profileEntries(pageId) {
	const name = PROFILE_NAMES[pageId];
	const profileId = uuid(`profile:${pageId}`).toUpperCase();
	const pageUuid = uuid(`page:${pageId}`);
	const defaultUuid = uuid(`default:${pageId}`);
	const root = `${profileId}.sdProfile`;

	const actions = {};
	LAYOUTS[pageId].forEach((row, r) =>
		row.forEach((k, c) => {
			if (!actionNames[k.action]) throw new Error(`${name}: ${k.action} is not in manifest.json`);
			const settings = k.action.endsWith(".back") ? { from: pageId } : (k.settings ?? {});
			actions[`${c},${r}`] = {
				ActionID: uuid(`action:${pageId}:${c},${r}`),
				LinkedTitle: true,
				Name: actionNames[k.action],
				Plugin: { Name: manifest.Name, UUID: manifest.UUID, Version: manifest.Version },
				Resources: null,
				Settings: settings,
				State: 0,
				States: [{}],
				UUID: k.action,
			};
		}),
	);

	const rootManifest = {
		Device: { Model: "20GAA9902", UUID: "" },
		Name: name,
		Pages: { Current: pageUuid, Default: defaultUuid, Pages: [pageUuid] },
		Version: "3.0",
	};
	const page = { Controllers: [{ Actions: actions, Type: "Keypad" }], Icon: "", Name: "" };
	const empty = { Controllers: [{ Actions: null, Type: "Keypad" }], Icon: "", Name: "" };
	const dir = (p) => ({ name: `${p}/`, data: "" });
	const json = (p, o) => ({ name: p, data: JSON.stringify(o) });
	return [
		dir(root),
		json(`${root}/manifest.json`, rootManifest),
		dir(`${root}/Profiles`),
		dir(`${root}/Profiles/${pageUuid.toUpperCase()}`),
		json(`${root}/Profiles/${pageUuid.toUpperCase()}/manifest.json`, page),
		dir(`${root}/Profiles/${defaultUuid.toUpperCase()}`),
		json(`${root}/Profiles/${defaultUuid.toUpperCase()}/manifest.json`, empty),
	];
}

if (process.argv[1]?.endsWith("make-profiles.mjs")) {
	for (const id of PAGE_IDS) {
		const file = path.join(pluginDir, `${PROFILE_NAMES[id]}.streamDeckProfile`);
		fs.writeFileSync(file, zip(profileEntries(id)));
		console.log("wrote", file);
	}
}
