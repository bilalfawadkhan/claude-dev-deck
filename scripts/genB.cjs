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

// B1: glass bezel - a frosted rounded frame around a black screen.
const B1 = (st) => { const s = states[st]; return svg(`<defs>${glassDefs(s.accent)}</defs>
<rect width="144" height="144" fill="#0a0a0c"/>
<rect x="1" y="1" width="142" height="142" rx="26" fill="url(#gl)" stroke="url(#ed)" stroke-width="1.5"/>
<rect x="9" y="9" width="126" height="126" rx="19" fill="#030303" stroke="#fff" stroke-opacity=".12" stroke-width="1"/>
${core(st, s, 52, 30, 108)}`); };

// B2: glass corner brackets - four frosted L pieces at the corners.
const corner = (rot) => `<g transform="rotate(${rot} 72 72)"><path d="M5 32 V24 A19 19 0 0 1 24 5 H32 V12 H25 A13 13 0 0 0 12 25 V32 Z" fill="url(#gl)" stroke="url(#ed)" stroke-width="1.2" stroke-linejoin="round"/></g>`;
const B2 = (st) => { const s = states[st]; return svg(`<defs>${glassDefs(s.accent)}</defs>
<rect width="144" height="144" fill="#030303"/>
${[0, 90, 180, 270].map(corner).join('')}
${core(st, s, 52, 31, 106)}`); };

const variants = [['B1', 'Glass bezel', 'A frosted glass frame runs all the way round a black screen.', B1], ['B2', 'Glass corners', 'Four frosted glass corner pieces frame the neon ring.', B2]];
const img = (s, size) => `<img width="${size}" height="${size}" style="border-radius:${size / 6}px" src="data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}">`;
let html = `<body style="margin:0;padding:28px;background:#1c1c1f;color:#e8e8ea;font:15px 'Segoe UI',Helvetica,sans-serif;width:900px">
<div style="font-size:22px;font-weight:700;margin-bottom:4px">Neon ring with glass corners: two takes</div><div style="opacity:.6;margin-bottom:22px">Claude Code Status key in three states. The small key on the right is close to real size.</div>`;
for (const [k, name, desc, fn] of variants) {
  html += `<div style="display:flex;align-items:center;gap:18px;margin-bottom:26px"><div style="width:190px"><div style="font-size:30px;font-weight:800">${k}</div><div style="font-weight:700">${name}</div><div style="opacity:.6;font-size:13px;margin-top:4px">${desc}</div></div>`;
  for (const st of ['working', 'waiting', 'idle']) html += `<div style="text-align:center">${img(fn(st), 144)}<div style="opacity:.55;font-size:12px;margin-top:4px">${st}</div></div>`;
  html += `<div style="text-align:center;margin-left:10px">${img(fn('waiting'), 72)}<div style="opacity:.55;font-size:12px;margin-top:4px">real size</div></div></div>`;
}
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 956, height: 500 }, deviceScaleFactor: 2 }); await p.setContent(html + '</body>'); await p.screenshot({ path: process.argv[2], fullPage: true }); await b.close(); })();
