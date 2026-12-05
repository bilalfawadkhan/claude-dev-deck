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


const AG = { blue: '#3186FF', red: '#FC413D', yellow: '#FBBC04', green: '#00B95C', light: '#749BFF' };
const CL = { coral: '#e8875f', amber: '#f5b041', green: '#7fd1a8', red: '#ef5b4b' };
const GZ = { green: '#34d399', yellow: '#facc15', red: '#ef4444' };
// Bezel: Claude keys get a coral-tinted glass edge; Antigravity keys get the logo's four hues around the edge.
const bezelDefs = (fam, accent) => fam === 'ag'
  ? `${glow('h', accent, .45)}<linearGradient id="gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe0ff" stop-opacity=".40"/><stop offset=".5" stop-color="${AG.light}" stop-opacity=".12"/><stop offset="1" stop-color="${AG.blue}" stop-opacity=".35"/></linearGradient>
<linearGradient id="ed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3ecff"/><stop offset=".5" stop-color="${AG.light}" stop-opacity=".45"/><stop offset="1" stop-color="#a9c4ff"/></linearGradient>`
  : glassDefs(accent);
const frame = (fam, accent, inner) => svg(`<defs>${bezelDefs(fam, accent)}</defs>
<rect width="144" height="144" fill="#0a0a0c"/>
<rect x="1" y="1" width="142" height="142" rx="26" fill="url(#gl)" stroke="url(#ed)" stroke-width="${fam === 'ag' ? 2 : 1.5}" ${fam === 'ag' ? 'stroke-opacity=".9"' : ''}/>
<rect x="9" y="9" width="126" height="126" rx="19" fill="#030303" stroke="#fff" stroke-opacity=".12" stroke-width="1"/>${inner}`);
const label = (t, sub, col, y = 108) => `<text x="72" y="${y}" ${F} font-size="18" font-weight="700" fill="#fff" text-anchor="middle">${t}</text>` + (sub ? `<text x="72" y="${y + 18}" ${F} font-size="12.5" font-weight="600" fill="${col}" text-anchor="middle">${sub}</text>` : '');
const halo = (cy, r) => `<circle cx="72" cy="${cy}" r="${r}" fill="url(#h)"/>`;
const status = (fam, col, st, t, sub) => frame(fam, col, `${halo(52, 48)}<circle cx="72" cy="52" r="30" fill="none" stroke="${col}" stroke-opacity=".18" stroke-width="11"/><circle cx="72" cy="52" r="30" fill="none" stroke="${col}" stroke-width="3.5"/>${icon(st, 72, 52, 14, col)}${label(t, sub, col)}`);
const chip = (fam, col, glyph, t, sub) => frame(fam, col, `${halo(52, 40)}<rect x="44" y="24" width="56" height="56" rx="16" fill="#fff" fill-opacity=".07" stroke="#fff" stroke-opacity=".25"/>${glyph}${label(t, sub, '#9aa3b2')}`);
const level = (p) => p >= 90 ? GZ.red : p >= 70 ? GZ.yellow : GZ.green;
const gauge = (fam, pct, t, sub) => { const r = 52, c = 2 * Math.PI * r, col = level(pct), w = 8;
  const seg = (a, b, k) => `<circle cx="72" cy="72" r="${r}" fill="none" stroke="${k}" stroke-opacity=".22" stroke-width="${w}" stroke-dasharray="${c * (b - a) / 100 - 2} ${c}" stroke-dashoffset="${-c * a / 100}" transform="rotate(-90 72 72)"/>`;
  return frame(fam, col, `<circle cx="72" cy="72" r="58" fill="url(#h)"/>${seg(0, 70, GZ.green)}${seg(70, 90, GZ.yellow)}${seg(90, 100, GZ.red)}<circle cx="72" cy="72" r="${r}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${c * pct / 100} ${c}" transform="rotate(-90 72 72)"/>
<text x="72" y="54" ${F} font-size="13" font-weight="700" fill="#fff" fill-opacity=".85" text-anchor="middle">${t}</text>
<text x="72" y="86" ${F} font-size="32" font-weight="800" fill="#fff" text-anchor="middle">${pct}%</text>
<text x="72" y="104" ${F} font-size="11.5" font-weight="600" fill="${col}" text-anchor="middle">${sub}</text>`); };
const counter = (fam, n, col, t, sub) => frame(fam, col, `${halo(52, 50)}<text x="72" y="70" ${F} font-size="50" font-weight="800" fill="${col}" text-anchor="middle">${n}</text>${label(t, sub, col)}`);
const more = (fam, col, t) => frame(fam, col, `${halo(52, 38)}<rect x="52" y="30" width="44" height="34" rx="8" fill="#fff" fill-opacity=".06" stroke="#fff" stroke-opacity=".25"/><rect x="46" y="36" width="44" height="34" rx="8" fill="#fff" fill-opacity=".1" stroke="#fff" stroke-opacity=".4"/><path d="M64 46 L71 53 L64 60" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>${label('Show more', t, col)}`);
// Antigravity mark: the logo's arch filled with its four hues (simplified, not the official artwork)
const agMark = `<defs><linearGradient id="agm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9c4ff"/><stop offset="1" stop-color="${AG.blue}"/></linearGradient></defs><path transform="translate(55 34) scale(1.42)" d="M21.751 22.607c1.34 1.005 3.35.335 1.508-1.508C17.73 15.74 18.904 1 12.037 1 5.17 1 6.342 15.74.815 21.1c-2.01 2.009.167 2.511 1.507 1.506 5.192-3.517 4.857-9.714 9.715-9.714 4.857 0 4.522 6.197 9.714 9.715z" fill="url(#agm)" transform-origin="0 0"/>`;
const dev = (col, g, t, sub) => svg(`<defs>${glassDefs(col)}</defs><rect width="144" height="144" fill="#0a0a0c"/><rect x="1" y="1" width="142" height="142" rx="26" fill="url(#gl)" stroke="url(#ed)" stroke-width="1.5"/><rect x="9" y="9" width="126" height="126" rx="19" fill="#030303" stroke="#fff" stroke-opacity=".12"/><circle cx="72" cy="52" r="40" fill="url(#h)"/><text x="72" y="66" ${F} font-size="38" font-weight="800" fill="${col}" text-anchor="middle">${g}</text>${label(t, sub, col)}`);

const rows = [
  ['Antigravity', [
    status('ag', AG.blue, 'working', 'my-app', '1m · Edit page.tsx'),
    counter('ag', 1, CL.amber, 'Need you', 'api'),
    chip('ag', AG.blue, `<rect x="56" y="40" width="28" height="22" rx="4" fill="none" stroke="#7fa6ff" stroke-opacity=".6" stroke-width="2.5"/><rect x="62" y="34" width="28" height="22" rx="4" fill="#0b1430" stroke="${AG.blue}" stroke-width="3"/><path d="M71 50 L81 40 M74 40 H81 V47" stroke="#cfe0ff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`, 'Antigravity', 'bring to front'),
    chip('ag', AG.blue, `<path d="M72 40 V64 M60 52 H84" stroke="${AG.blue}" stroke-width="5" stroke-linecap="round"/>`, 'New chat', 'Cmd+N'),
    more('ag', AG.blue, 'Antigravity'),
  ]],
  ['Claude Code', [
    status('cl', CL.coral, 'working', 'shop-api', '2m · cart.ts'),
    counter('cl', 1, CL.amber, 'Need you', 'shop-api'),
    gauge('cl', 63, 'Context', '125k / 200k'),
    gauge('cl', 78, 'Plan limit', 'resets 3h'),
    more('cl', CL.coral, 'Claude Code'),
  ]],
  ['Dev', [
    dev('#a78bfa', 'git', 'main', '↑1 ●3'),
    dev('#34d399', 'OK', 'test', '4s'),
    dev('#38bdf8', 'ON', 'dev', 'Stop · 12m'),
    dev('#22d3ee', '>_', 'docker up', ''),
    more('cl', '#9aa3b2', 'Dev tools'),
  ]],
];
const img = (s, size) => `<img width="${size}" height="${size}" style="border-radius:${size / 5}px;display:block" src="data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}">`;
let html = `<body style="margin:0;padding:28px;background:#1c1c1f;color:#e8e8ea;font:15px 'Segoe UI',Helvetica,sans-serif;width:1060px">
<div style="font-size:22px;font-weight:700;margin-bottom:4px">Overview profile</div><div style="opacity:.6;margin-bottom:20px">15-key Stream Deck. One row per tool, live status on the left, Show more on the right opens that tool's own page.</div>
<div style="display:flex;gap:18px;align-items:center"><div style="display:flex;flex-direction:column;gap:14px;width:110px">${rows.map(([n]) => `<div style="height:136px;display:flex;align-items:center;font-weight:700">${n}</div>`).join('')}</div>
<div style="background:#0d0d10;border-radius:34px;padding:22px;box-shadow:0 0 0 2px #2a2a2f,0 20px 40px #0008"><div style="display:grid;grid-template-columns:repeat(5,136px);gap:14px">`;
for (const [, keys] of rows) html += keys.map((k) => img(k, 136)).join('');
html += `</div></div></div>`;
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1116, height: 600 }, deviceScaleFactor: 2 }); await p.setContent(html + '</body>'); await p.screenshot({ path: process.argv[2], fullPage: true }); await b.close(); })();
