// Prepares the Stream Deck MK.2 product photo for the gallery mockups (scripts/make-marketing.mjs).
//   node scripts/make-mk2-cutout.mjs [photo] [out-stem]
//   defaults: docs/design/mk2.webp docs/design/mk2;  the straight-on photo:
//   node scripts/make-mk2-cutout.mjs docs/design/mk2-straight.png docs/design/mk2-straight
// In:  <photo>                     the photo (png, webp or jpg), on a white background
// Out: <out-stem>-cutout.png       the same photo with the background removed (soft shadow kept),
//                                  cropped to the device
//      <out-stem>-keys.json        a homography from key-grid space to photo pixels, so the
//                                  15 key faces can be covered with our own key art, and the
//                                  device's bottom contour (`base`), for shadows where it meets a desk
// Grid space: key (col c, row r) is centred on (c, r), c = 0..4, r = 0..2; one unit is one key pitch.
// Needs Playwright (or playwright-core) with a Chromium browser, like make-images.mjs.
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const IN = process.argv[2] ?? "docs/design/mk2.webp";
const STEM = process.argv[3] ?? "docs/design/mk2";
const OUT_PNG = `${STEM}-cutout.png`;
const OUT_JSON = `${STEM}-keys.json`;
const MIME = { ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" }[path.extname(IN).toLowerCase()] ?? "image/png";

const require = createRequire(import.meta.url);
function load() {
	for (const name of ["playwright", "playwright-core"]) {
		for (const base of [undefined, process.env.NODE_PATH]) {
			try {
				return require(base ? path.join(base, name) : name);
			} catch {}
		}
	}
	throw new Error("Playwright not found. Install it, or set NODE_PATH to a folder that has it.");
}
const { chromium } = load();
async function launch() {
	const channels = process.env.PLAYWRIGHT_CHANNEL ? [process.env.PLAYWRIGHT_CHANNEL] : [undefined, "chrome", "msedge"];
	for (const channel of channels) {
		try {
			return await chromium.launch({ channel });
		} catch (err) {
			if (channel === channels.at(-1)) throw err;
		}
	}
}

const browser = await launch();
const page = await browser.newPage();
const src = `data:${MIME};base64,${fs.readFileSync(IN).toString("base64")}`;
await page.setContent(`<img id="i" src="${src}">`);
await page.waitForFunction(() => document.getElementById("i").complete);

const result = await page.evaluate(() => {
	const im = document.getElementById("i");
	const W = im.naturalWidth;
	const H = im.naturalHeight;
	const cv = document.createElement("canvas");
	cv.width = W;
	cv.height = H;
	const cx = cv.getContext("2d");
	cx.drawImage(im, 0, 0);
	const img = cx.getImageData(0, 0, W, H);
	const d = img.data;
	const lum = (i) => 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
	const sat = (i) => {
		const mx = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
		const mn = Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
		return mx ? (mx - mn) / mx : 0;
	};
	const flood = (test, seeds) => {
		const m = new Uint8Array(W * H);
		const st = [];
		const all = [];
		for (const s of seeds) if (!m[s] && test(s)) (m[s] = 1), st.push(s);
		while (st.length) {
			const j = st.pop();
			all.push(j);
			const x = j % W;
			const y = (j / W) | 0;
			for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
				const nx = x + dx;
				const ny = y + dy;
				if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
				const k = ny * W + nx;
				if (!m[k] && test(k)) (m[k] = 1), st.push(k);
			}
		}
		m.all = all;
		return m;
	};
	// thresholds were tuned on a 318 x 284 photo; scale them with the image area
	const AREA = (W * H) / (318 * 284);

	// ---- background: light, grey pixels connected to the border ----
	const border = [];
	for (let x = 0; x < W; x++) border.push(x, (H - 1) * W + x);
	for (let y = 0; y < H; y++) border.push(y * W, y * W + W - 1);
	const bg = flood((i) => lum(i) > 100 && sat(i) < 0.2, border);
	// grow by one pixel so the anti-aliased edge is treated too
	const band = bg.slice();
	for (let i = 0; i < W * H; i++)
		if (bg[i]) for (const k of [i - 1, i + 1, i - W, i + W]) if (k >= 0 && k < W * H) band[k] = 1;
	// background colour: the brightest corner area
	let ref = 0;
	for (const i of [0, W - 1, (H - 1) * W, H * W - 1]) ref = Math.max(ref, lum(i));
	ref = Math.max(ref, 235);
	// "colour to alpha": the device body is near black, so an edge pixel is a mix of the body and the
	// background, and its darkness gives its alpha. Shadows stay as soft translucent black.
	const BODY = 55;
	for (let i = 0; i < W * H; i++) {
		if (!band[i]) continue;
		let a = (ref - lum(i)) / (ref - BODY);
		a = Math.min(1, Math.max(0, (a - 0.03) / 0.97));
		if (a <= 0) {
			d[i * 4 + 3] = 0;
			continue;
		}
		for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.max(0, Math.min(255, (d[i * 4 + c] - (1 - a) * ref) / a));
		d[i * 4 + 3] = Math.round(a * 255);
	}
	cx.putImageData(img, 0, 0);
	// crop to the visible device (and its shadow) with a small margin
	let x0 = W, y0 = H, x1 = 0, y1 = 0;
	for (let i = 0; i < W * H; i++)
		if (d[i * 4 + 3] > 8) {
			const x = i % W, y = (i / W) | 0;
			if (x < x0) x0 = x;
			if (x > x1) x1 = x;
			if (y < y0) y0 = y;
			if (y > y1) y1 = y;
		}
	const pad = Math.round(Math.max(W, H) * 0.02);
	x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
	const crop = document.createElement("canvas");
	crop.width = x1 - x0 + 1;
	crop.height = y1 - y0 + 1;
	crop.getContext("2d").drawImage(cv, -x0, -y0);
	const png = crop.toDataURL("image/png");

	// ---- key faces: strongly coloured blobs; their centres feed the grid fit ----
	const seen = new Uint8Array(W * H);
	const blobs = [];
	for (let i = 0; i < W * H; i++) {
		if (seen[i] || bg[i]) continue;
		const ok = (k) => !seen[k] && sat(k) > 0.4 && Math.max(d[k * 4], d[k * 4 + 1], d[k * 4 + 2]) > 70;
		if (!ok(i)) continue;
		const m = flood(ok, [i]);
		let n = 0, sx = 0, sy = 0;
		for (const k of m.all) (seen[k] = 1), n++, (sx += k % W), (sy += (k / W) | 0);
		if (n > 40 * AREA) blobs.push({ n, x: sx / n, y: sy / n });
	}
	// ---- ground contour: the lowest solid pixel in each column, where the device meets the floor ----
	const base = [];
	for (let x = 0; x < W; x += Math.max(3, Math.round(W / 100))) {
		for (let y = H - 1; y >= 0; y--) {
			if (d[(y * W + x) * 4 + 3] > 200) {
				base.push([x - x0, y - y0]);
				break;
			}
		}
	}
	return { W: crop.width, H: crop.height, ox: x0, oy: y0, png, blobs, base };
});
await browser.close();

fs.writeFileSync(OUT_PNG, Buffer.from(result.png.split(",")[1], "base64"));

// ---- assign blobs to grid cells and fit the homography ----
// Blob centres are in the uncropped photo; move them into the cropped image first.
const blobs = result.blobs.map((b) => ({ ...b, x: b.x - result.ox, y: b.y - result.oy }));
// whole faces only (at least half the largest); part faces (dark keys, icons) bias the centre
const biggest = Math.max(...blobs.map((b) => b.n));
const full = blobs.filter((b) => b.n > biggest * 0.5);
// Column and row steps: for each face, its nearest neighbour that is mostly sideways (a column step)
// and mostly downward (a row step), pointing right and down. A neighbour can be more than one key away
// (a row of dark keys finds no faces), so each vector is divided by its multiple of the shortest one.
const median = (v) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
const steps = (sideways) => {
	const vs = [];
	for (const p of full) {
		const n = full
			.filter((b) => b !== p && Math.abs(b.x - p.x) > Math.abs(b.y - p.y) === sideways)
			.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
		if (!n) continue;
		const v = [n.x - p.x, n.y - p.y];
		vs.push((sideways ? v[0] : v[1]) < 0 ? [-v[0], -v[1]] : v);
	}
	if (!vs.length) throw new Error("Could not find the key grid's column and row steps.");
	const unit = Math.min(...vs.map((v) => Math.hypot(...v)));
	const one = vs.map((v) => {
		const k = Math.max(1, Math.round(Math.hypot(...v) / unit));
		return [v[0] / k, v[1] / k];
	});
	return [median(one.map((v) => v[0])), median(one.map((v) => v[1]))];
};
const colStep = steps(true);
const rowStep = steps(false);
const det = colStep[0] * rowStep[1] - colStep[1] * rowStep[0];
const o = full[0];
const cells = full.map((b) => {
	const dx = b.x - o.x;
	const dy = b.y - o.y;
	return { b, c: Math.round((dx * rowStep[1] - dy * rowStep[0]) / det), r: Math.round((colStep[0] * dy - colStep[1] * dx) / det) };
});
const c0 = Math.min(...cells.map((k) => k.c));
const r0 = Math.min(...cells.map((k) => k.r));
const pts = [];
for (const { b, c, r } of cells) {
	const cc = c - c0;
	const rr = r - r0;
	if (cc <= 4 && rr <= 2 && !pts.some((p) => p.c === cc && p.r === rr)) pts.push({ c: cc, r: rr, x: b.x, y: b.y, n: b.n });
}
if (pts.length < 6) throw new Error(`Only ${pts.length} key faces found; cannot fit the grid.`);
if (Math.max(...pts.map((p) => p.c)) !== 4 || Math.max(...pts.map((p) => p.r)) !== 2) console.warn("Warning: the found faces do not span the whole 5 x 3 grid; check the result.");

// Direct linear transform, h33 = 1, least squares via normal equations.
const A = [];
const B = [];
for (const { c: u, r: v, x, y } of pts) {
	A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); B.push(x);
	A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); B.push(y);
}
const N = 8;
const M = Array.from({ length: N }, (_, i) => Array.from({ length: N + 1 }, (_, j) => (j < N ? A.reduce((s, row) => s + row[i] * row[j], 0) : A.reduce((s, row, k) => s + row[i] * B[k], 0))));
for (let i = 0; i < N; i++) {
	let p = i;
	for (let k = i + 1; k < N; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
	[M[i], M[p]] = [M[p], M[i]];
	for (let k = 0; k < N; k++) {
		if (k === i) continue;
		const f = M[k][i] / M[i][i];
		for (let j = i; j <= N; j++) M[k][j] -= f * M[i][j];
	}
}
const h = M.map((row, i) => row[N] / row[i]);
const H = [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]];
const apply = (u, v) => {
	const w = H[2][0] * u + H[2][1] * v + 1;
	return [(H[0][0] * u + H[0][1] * v + H[0][2]) / w, (H[1][0] * u + H[1][1] * v + H[1][2]) / w];
};
const err = Math.max(...pts.map((p) => { const [x, y] = apply(p.c, p.r); return Math.hypot(x - p.x, y - p.y); }));

// Key face size, in pitch units: the mean face area of whole faces over the local cell area.
const cellArea = (c, r) => {
	const [x0, y0] = apply(c - 0.5, r - 0.5), [x1, y1] = apply(c + 0.5, r - 0.5), [x2, y2] = apply(c - 0.5, r + 0.5);
	return Math.abs((x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0));
};
const ratios = pts.map((p) => p.n / cellArea(p.c, p.r)).sort((a, b) => b - a);
const face = Math.sqrt(ratios[Math.floor(ratios.length / 4)]); // upper quartile: icons make faces look smaller

const json = { source: IN, cutout: OUT_PNG, width: result.W, height: result.H, H, face: +face.toFixed(3), base: result.base, fit: { points: pts.length, maxErrorPx: +err.toFixed(2) } };
fs.writeFileSync(OUT_JSON, `${JSON.stringify(json, null, "\t")}\n`);
console.log(`${OUT_PNG} and ${OUT_JSON} written: ${pts.length} key faces fitted, max error ${err.toFixed(2)} px, face ${face.toFixed(3)} of a pitch.`);
