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


// ---- icon glyphs for shortcut chips (drawn in a 56x56 chip centred at 72,52) ----
const I = {
  plus: (c) => `<path d="M72 40 V64 M60 52 H84" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
  panel: (c) => `<rect x="58" y="40" width="28" height="24" rx="4" fill="none" stroke="${c}" stroke-width="3"/><path d="M76 40 V64" stroke="${c}" stroke-width="3"/>`,
  list: (c) => `<path d="M60 43 H84 M60 52 H84 M60 61 H76" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/>`,
  up: (c) => `<path d="M72 63 V41 M62 50 L72 40 L82 50" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
  down: (c) => `<path d="M72 41 V63 M62 54 L72 64 L82 54" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
  doc: (c) => `<path d="M62 38 H77 L84 45 V66 H62 Z" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/><path d="M66 52 H80 M66 58 H76" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>`,
  check2: (c) => `<path d="M58 53 L64 59 L76 45 M68 59 L70 61 L84 45" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  check: (c) => `<path d="M60 53 L68 61 L84 43" fill="none" stroke="${c}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  stop: (c) => `<rect x="61" y="41" width="22" height="22" rx="5" fill="${c}"/>`,
  chip: (c) => `<rect x="61" y="41" width="22" height="22" rx="4" fill="none" stroke="${c}" stroke-width="3"/><path d="M66 37 V41 M72 37 V41 M78 37 V41 M66 63 V67 M72 63 V67 M78 63 V67 M57 46 H61 M57 52 H61 M57 58 H61 M83 46 H87 M83 52 H87 M83 58 H87" stroke="${c}" stroke-width="2"/>`,
  front: (c) => `<rect x="56" y="44" width="26" height="20" rx="4" fill="none" stroke="${c}" stroke-opacity=".5" stroke-width="2.5"/><rect x="62" y="38" width="26" height="20" rx="4" fill="#0b1430" stroke="${c}" stroke-width="3"/><path d="M70 52 L80 42 M73 42 H80 V49" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  swap: (c) => `<path d="M60 46 H82 M76 40 L82 46 L76 52 M84 58 H62 M68 52 L62 58 L68 64" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  cycle: (c) => `<path d="M83 50 A11 11 0 1 0 80 60" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/><path d="M84 42 V51 H75" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  enter: (c) => `<path d="M84 40 V54 H62 M68 48 L62 54 L68 60" fill="none" stroke="${c}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  play: (c) => `<path d="M65 40 L85 52 L65 64 Z" fill="${c}"/>`,
  history: (c) => `<path d="M61 52 A11 11 0 1 0 65 44" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/><path d="M62 39 V46 H69" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M72 46 V53 L77 56" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  compress: (c) => `<path d="M72 38 V48 M66 43 L72 49 L78 43 M72 66 V56 M66 61 L72 55 L78 61 M60 52 H84" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  clear: (c) => `<path d="M62 42 L82 62 M82 42 L62 62" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`,
  bar: (c) => `<path d="M61 64 V54 M69 64 V46 M77 64 V50 M85 64 V40" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`,
  quote: (c) => `<path d="M58 42 H86 V58 H70 L63 64 V58 H58 Z" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>`,
  term: (c) => `<path d="M60 44 L68 52 L60 60 M72 62 H84" fill="none" stroke="${c}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`,
};
const sc = (fam, col, ic, t, sub) => chip(fam, col, I[ic](col), t, sub);
const back = (fam, col) => frame(fam, col, `${halo(52, 38)}<rect x="44" y="24" width="56" height="56" rx="16" fill="#fff" fill-opacity=".07" stroke="#fff" stroke-opacity=".25"/><path d="M78 40 L66 52 L78 64" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${label('Back', 'Overview', col)}`);
const DV = { git: '#a78bfa', npm: '#38bdf8', run: '#22d3ee', ok: '#34d399' };

const pages = [
  ['Antigravity page', 'Opened by Show more in the Antigravity row. Top row is live status, the rest press Antigravity shortcuts after bringing the app to the front.', [
    back('ag', AG.blue), status('ag', AG.blue, 'working', 'my-app', '1m · Edit page.tsx'), counter('ag', 1, CL.amber, 'Need you', 'api'), gauge('ag', 46, 'Quota', 'resets 4h'), sc('ag', AG.blue, 'swap', 'Editor', 'Manager'),
    sc('ag', AG.blue, 'plus', 'New chat', 'Cmd+N'), sc('ag', AG.blue, 'panel', 'Agent panel', 'Cmd+L'), sc('ag', AG.blue, 'list', 'Chats', 'Cmd+K'), sc('ag', AG.blue, 'up', 'Prev chat', 'Opt+Up'), sc('ag', AG.blue, 'down', 'Next chat', 'Opt+Down'),
    sc('ag', AG.blue, 'doc', 'Review', 'artifacts'), sc('ag', AG.blue, 'check2', 'Approve all', 'Shift+A'), sc('ag', CL.red, 'stop', 'Interrupt', 'Ctrl+C'), sc('ag', AG.blue, 'chip', 'Model', '/model'), sc('ag', AG.blue, 'front', 'Antigravity', 'bring to front'),
  ]],
  ['Claude Code page', 'Opened by Show more in the Claude Code row. Top row is live status, the rest type into the terminal running Claude.', [
    back('cl', CL.coral), status('cl', CL.coral, 'working', 'shop-api', '2m · cart.ts'), counter('cl', 1, CL.amber, 'Need you', 'shop-api'), gauge('cl', 63, 'Context', '125k / 200k'), gauge('cl', 78, 'Plan limit', 'resets 3h'),
    sc('cl', CL.green, 'enter', 'Approve', 'Enter'), sc('cl', CL.red, 'stop', 'Interrupt', 'Esc'), sc('cl', CL.coral, 'cycle', 'Mode', 'Shift+Tab'), sc('cl', CL.coral, 'term', 'Start Claude', 'in folder'), sc('cl', CL.coral, 'history', 'Resume', 'last session'),
    sc('cl', CL.coral, 'compress', 'Compact', '/compact'), sc('cl', CL.coral, 'clear', 'Clear', '/clear'), sc('cl', CL.coral, 'chip', 'Model', '/model'), sc('cl', CL.coral, 'bar', 'Usage', '/usage'), sc('cl', CL.coral, 'quote', 'Saved prompt', 'fix tests'),
  ]],
  ['Next.js page', 'Opened by Show more in the Dev row. Runs Next.js 16 commands in your project folder and shows the result on the key.', [
    back('cl', '#9aa3b2'), dev(DV.npm, 'ON', 'next dev', ':3000 · 12m'), dev(DV.ok, 'OK', 'next build', '41s'), dev('#fb7185', 'E2', 'typecheck', '2 errors'), dev(DV.ok, 'OK', 'lint', 'eslint · 3s'),
    dev(DV.npm, 'RUN', 'next start', 'production'), sc('cl', DV.npm, 'front', 'Open site', 'localhost:3000'), dev(DV.run, 'CLR', 'clean', 'delete .next'), dev(DV.npm, 'INS', 'install', 'pnpm'), dev(DV.ok, 'OK', 'test', '12 passed'),
    dev(DV.git, 'git', 'main', '↑1 ●3'), dev(DV.git, '↓', 'Pull', 'main'), dev(DV.git, '↑', 'Push', '1 commit'), dev('#fb7185', '3000', 'Free port', 'kill process'), dev(DV.run, 'MB', 'Analyze', 'bundle size'),
  ]],
];
const img = (s, size) => `<img width="${size}" height="${size}" style="border-radius:${size / 5}px;display:block" src="data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}">`;
let html = `<body style="margin:0;padding:28px;background:#1c1c1f;color:#e8e8ea;font:15px 'Segoe UI',Helvetica,sans-serif;width:900px">
<div style="font-size:24px;font-weight:700;margin-bottom:6px">Dev page for Next.js</div><div style="opacity:.6;margin-bottom:26px">Each page has Back in the top-left corner, which returns to the Overview.</div>`;
for (const [name, desc, keys] of pages.filter(([n]) => n === 'Next.js page')) {
  html += `<div style="font-size:19px;font-weight:700;margin-bottom:2px">${name}</div><div style="opacity:.6;margin-bottom:12px;font-size:14px">${desc}</div>
<div style="display:inline-block;background:#0d0d10;border-radius:30px;padding:18px;box-shadow:0 0 0 2px #2a2a2f,0 16px 32px #0008;margin-bottom:34px"><div style="display:grid;grid-template-columns:repeat(5,124px);gap:12px">${keys.map((k) => img(k, 124)).join('')}</div></div>`;
}
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 956, height: 800 }, deviceScaleFactor: 2 }); await p.setContent(html + '</body>'); await p.screenshot({ path: process.argv[2], fullPage: true }); await b.close(); })();
