const fs = require('fs');
const { chromium } = require('playwright');
const F = `font-family="'SF Pro Display','Segoe UI',Helvetica,Arial,sans-serif"`;
const states = {
  working: { accent: '#e8875f', word: 'WORKING', title: 'shop-api', sub: '2m · cart.ts' },
  waiting: { accent: '#f5b041', word: 'NEEDS YOU', title: 'shop-api', sub: 'Approve Bash' },
  idle:    { accent: '#7fd1a8', word: 'DONE', title: 'shop-api', sub: '4m ago' },
};
const sparkle = (cx, cy, s, fill) => `<path transform="translate(${cx} ${cy}) scale(${s})" d="M0 -10 C1 -2.5 2.5 -1 10 0 C2.5 1 1 2.5 0 10 C-1 2.5 -2.5 1 -10 0 C-2.5 -1 -1 -2.5 0 -10Z" fill="${fill}"/>`;
const icon = (st, cx, cy, r, color) => {
  if (st === 'working') { // spinner arc
    const a = (deg) => [cx + r * Math.cos(deg * Math.PI / 180), cy + r * Math.sin(deg * Math.PI / 180)];
    const [x1, y1] = a(-90), [x2, y2] = a(180);
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-opacity="0.22" stroke-width="${r * 0.28}"/><path d="M${x1} ${y1} A${r} ${r} 0 1 1 ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${r * 0.28}" stroke-linecap="round"/>`;
  }
  if (st === 'waiting') return `<rect x="${cx - r * 0.13}" y="${cy - r * 0.7}" width="${r * 0.26}" height="${r * 0.9}" rx="${r * 0.13}" fill="${color}"/><circle cx="${cx}" cy="${cy + r * 0.55}" r="${r * 0.15}" fill="${color}"/>`;
  return `<path d="M${cx - r * 0.55} ${cy + r * 0.02} L${cx - r * 0.12} ${cy + r * 0.45} L${cx + r * 0.6} ${cy - r * 0.45}" fill="none" stroke="${color}" stroke-width="${r * 0.24}" stroke-linecap="round" stroke-linejoin="round"/>`;
};
const glow = (id, color, op) => `<radialGradient id="${id}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">${body}</svg>`;

const glassDefs = (accent) => `${glow('h', accent, .45)}
<linearGradient id="gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".30"/><stop offset=".5" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="${accent}" stop-opacity=".28"/></linearGradient>
<linearGradient id="ed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".55" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="${accent}" stop-opacity=".8"/></linearGradient>`;
const core = (st, s, cy = 54, r = 32, ty = 110) => `<circle cx="72" cy="${cy}" r="${r + 18}" fill="url(#h)"/>
<circle cx="72" cy="${cy}" r="${r}" fill="none" stroke="${s.accent}" stroke-opacity=".18" stroke-width="11"/>
<circle cx="72" cy="${cy}" r="${r}" fill="none" stroke="${s.accent}" stroke-width="3.5"/>
${icon(st, 72, cy, 14, s.accent)}
<text x="72" y="${ty}" ${F} font-size="18" font-weight="700" fill="#fff" text-anchor="middle">${s.title}</text>
<text x="72" y="${ty + 18}" ${F} font-size="12.5" font-weight="600" letter-spacing=".5" fill="${s.accent}" text-anchor="middle">${s.sub}</text>`;


const fams = {
  claude: { name: 'Claude Code', a: '#e8875f', a2: '#f5b041', ok: '#7fd1a8' },
  agy:    { name: 'Antigravity', a: '#5b8cff', a2: '#f5b041', ok: '#7fd1a8' },
};
const frame = (accent, inner) => svg(`<defs>${glassDefs(accent)}</defs>
<rect width="144" height="144" fill="#0a0a0c"/>
<rect x="1" y="1" width="142" height="142" rx="26" fill="url(#gl)" stroke="url(#ed)" stroke-width="1.5"/>
<rect x="9" y="9" width="126" height="126" rx="19" fill="#030303" stroke="#fff" stroke-opacity=".12" stroke-width="1"/>${inner}`);
const label = (t, sub, col, y = 108) => `<text x="72" y="${y}" ${F} font-size="18" font-weight="700" fill="#fff" text-anchor="middle">${t}</text>` + (sub ? `<text x="72" y="${y + 18}" ${F} font-size="12.5" font-weight="600" fill="${col}" text-anchor="middle">${sub}</text>` : '');
const halo = (c, cy, r) => `<circle cx="72" cy="${cy}" r="${r}" fill="url(#h)"/>`;

// 1 live status: ring + state icon
const status = (f) => frame(f.a, `${halo(f.a, 52, 48)}<circle cx="72" cy="52" r="30" fill="none" stroke="${f.a}" stroke-opacity=".18" stroke-width="11"/><circle cx="72" cy="52" r="30" fill="none" stroke="${f.a}" stroke-width="3.5"/>${icon('working', 72, 52, 14, f.a)}${label('shop-api', '2m · cart.ts', f.a)}`);
// 2 shortcut: no ring, big line icon in a small glass chip
const shortcut = (f, glyph, t, sub) => frame(f.a, `${halo(f.a, 52, 40)}<rect x="44" y="24" width="56" height="56" rx="16" fill="#fff" fill-opacity=".07" stroke="#fff" stroke-opacity=".25"/>${glyph}${label(t, sub, '#9aa3b2')}`);
const plus = (c) => `<path d="M72 40 V64 M60 52 H84" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`;
const stop = (c) => `<rect x="61" y="41" width="22" height="22" rx="5" fill="${c}"/>`;
// 3 toggle: switch pill, on = lit
const toggle = (f, on, t, sub) => frame(on ? f.a : '#666', `${on ? halo(f.a, 52, 42) : ''}<rect x="40" y="38" width="64" height="30" rx="15" fill="${on ? f.a : '#2a2a2e'}" fill-opacity="${on ? .9 : 1}" stroke="#fff" stroke-opacity=".3"/><circle cx="${on ? 89 : 55}" cy="53" r="11" fill="#fff"/>${label(t, sub, on ? f.a : '#8a8f99')}`);
// 4 gauge: green -> yellow -> red by how much is used; faint 3-zone track shows the scale
const G = { green: '#34d399', yellow: '#facc15', red: '#ef4444' };
const levelColor = (pct) => pct >= 90 ? G.red : pct >= 70 ? G.yellow : G.green;
const gauge = (f, pct, t, sub) => { const r = 30, c = 2 * Math.PI * r; const col = levelColor(pct);
  const seg = (from, to, color) => `<circle cx="72" cy="52" r="${r}" fill="none" stroke="${color}" stroke-opacity=".22" stroke-width="7" stroke-dasharray="${c * (to - from) / 100 - 1.5} ${c}" stroke-dashoffset="${-c * from / 100}" transform="rotate(-90 72 52)"/>`;
  return frame(col, `${halo(col, 52, 46)}${seg(0, 70, G.green)}${seg(70, 90, G.yellow)}${seg(90, 100, G.red)}<circle cx="72" cy="52" r="${r}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${c * pct / 100} ${c}" transform="rotate(-90 72 52)"/><text x="72" y="59" ${F} font-size="20" font-weight="800" fill="#fff" text-anchor="middle">${pct}%</text>${label(t, sub, col)}`); };
// 5 counter / alert: big number, amber when something needs you
const counter = (f, n, t, sub) => { const col = n > 0 ? f.a2 : f.ok;
  return frame(col, `${halo(col, 52, 50)}<text x="72" y="70" ${F} font-size="50" font-weight="800" fill="${col}" text-anchor="middle">${n}</text>${label(t, sub, col)}`); };
// 6 folder / page: stacked glass cards + chevron
const folder = (f, t, sub) => frame(f.a, `${halo(f.a, 52, 38)}<rect x="52" y="30" width="44" height="34" rx="8" fill="#fff" fill-opacity=".06" stroke="#fff" stroke-opacity=".25"/><rect x="46" y="36" width="44" height="34" rx="8" fill="#fff" fill-opacity=".1" stroke="#fff" stroke-opacity=".4"/><path d="M64 46 L71 53 L64 60" fill="none" stroke="${f.a}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>${label(t, sub, '#9aa3b2')}`);

const types = [
  ['Live status', 'Changes on its own. Ring + state icon.', (f) => status(f)],
  ['Shortcut', 'Does one thing on press. Icon in a glass chip, no ring.', (f) => shortcut(f, plus(f.a), 'New chat', f === fams.claude ? 'claude' : 'Cmd+N')],
  ['Toggle', 'On or off, like a dev server or auto mode.', (f) => toggle(f, true, f === fams.claude ? 'Auto mode' : 'Dev server', 'On · 12m')],
  ['Gauge', 'A level that fills up: context, quota, limits.', (f) => gauge(f, f === fams.claude ? 63 : 82, f === fams.claude ? 'Context' : 'Quota', f === fams.claude ? '125k / 200k' : 'resets 2h')],
  ['Counter / alert', 'A count. Turns amber when it needs you.', (f) => counter(f, 2, f === fams.claude ? 'Need you' : 'To review', f === fams.claude ? 'shop-api' : 'artifacts')],
  ['Folder / page', 'Opens a page of more keys.', (f) => folder(f, f === fams.claude ? 'Claude' : 'Antigravity', 'more keys')],
];
const img = (s, size) => `<img width="${size}" height="${size}" style="border-radius:${size / 6}px" src="data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}">`;
const samples = [[fams.claude, 42, 'Context', '84k / 200k', 'Under 70%: green'], [fams.claude, 78, 'Context', '156k / 200k', '70 to 89%: yellow'], [fams.agy, 94, 'Quota', 'resets 2h', '90% and up: red']];
let html = `<body style="margin:0;padding:28px;background:#1c1c1f;color:#e8e8ea;font:15px 'Segoe UI',Helvetica,sans-serif;width:620px">
<div style="font-size:22px;font-weight:700;margin-bottom:4px">Gauge key: green, yellow, red</div><div style="opacity:.6;margin-bottom:22px">The faint track shows the three zones. The bright arc fills as you use more and takes the color of the zone it has reached.</div><div style="display:flex;gap:22px">`;
html += samples.map(([f, p, t, sub, cap]) => `<div style="text-align:center">${img(gauge(f, p, t, sub), 170)}<div style="opacity:.7;font-size:13px;margin-top:6px">${cap}</div></div>`).join('') + '</div>';
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 676, height: 300 }, deviceScaleFactor: 2 }); await p.setContent(html + '</body>'); await p.screenshot({ path: process.argv[2], fullPage: true }); await b.close(); })();
