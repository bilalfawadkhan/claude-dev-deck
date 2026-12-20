import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { test } from "node:test";

import { isListening } from "../src/lib/port.ts";

test("isListening sees a server come up and go away", async () => {
	const port = 39000 + Math.floor(Math.random() * 1000);
	assert.equal(await isListening(port), false);
	const child = spawn(process.execPath, ["-e", `require("http").createServer((q,r)=>r.end("ok")).listen(${port});setTimeout(()=>{},60000)`], { stdio: "ignore" });
	try {
		let up = false;
		for (let i = 0; i < 40 && !up; i++) { await new Promise((r) => setTimeout(r, 100)); up = await isListening(port); }
		assert.ok(up, "server came up");
	} finally {
		child.kill();
	}
	let down = false;
	for (let i = 0; i < 40 && !down; i++) { await new Promise((r) => setTimeout(r, 100)); down = !(await isListening(port)); }
	assert.ok(down, "port is free again");
});
