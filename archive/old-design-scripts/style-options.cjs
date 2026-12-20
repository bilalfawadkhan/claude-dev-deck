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

// A: frosted widget card (iOS widget feel), colour blobs behind the glass.
const A = (st) => { const s = states[st]; return svg(`<defs>${glow('b1', s.accent, .9)}${glow('b2', '#7c5cff', .55)}
<linearGradient id="g" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></linearGradient>
<linearGradient id="e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity=".06"/></linearGradient></defs>
<rect width="144" height="144" fill="#07070b"/><circle cx="36" cy="40" r="54" fill="url(#b1)"/><circle cx="118" cy="120" r="46" fill="url(#b2)"/>
<rect x="8" y="8" width="128" height="128" rx="26" fill="url(#g)" stroke="url(#e)" stroke-width="1.4"/>
<circle cx="27" cy="29" r="5" fill="${s.accent}"/><text x="38" y="34" ${F} font-size="12" font-weight="700" letter-spacing="1.2" fill="${s.accent}">${s.word}</text>
${icon(st, 72, 66, 15, '#ffffff')}
<text x="72" y="108" ${F} font-size="19" font-weight="700" fill="#fff" text-anchor="middle">${s.title}</text>
<text x="72" y="126" ${F} font-size="13" font-weight="500" fill="#fff" fill-opacity=".7" text-anchor="middle">${s.sub}</text>`); };

// B: minimal neon ring on pure black, no panels.
const B = (st) => { const s = states[st]; return svg(`<defs>${glow('h', s.accent, .45)}</defs>
<rect width="144" height="144" fill="#030303"/><circle cx="72" cy="54" r="52" fill="url(#h)"/>
<circle cx="72" cy="54" r="34" fill="none" stroke="${s.accent}" stroke-opacity=".18" stroke-width="12"/>
<circle cx="72" cy="54" r="34" fill="none" stroke="${s.accent}" stroke-width="3.5"/>
${icon(st, 72, 54, 15, s.accent)}
<text x="72" y="112" ${F} font-size="19" font-weight="700" fill="#fff" text-anchor="middle">${s.title}</text>
<text x="72" y="131" ${F} font-size="13" font-weight="600" letter-spacing=".5" fill="${s.accent}" text-anchor="middle">${s.sub}</text>`); };

// C: floating frosted glass orb (anti-gravity: shadow below), sparkle accent.
const C = (st) => { const s = states[st]; return svg(`<defs>${glow('h', s.accent, .8)}${glow('sh', '#000', .9)}
<radialGradient id="orb" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".6" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="${s.accent}" stop-opacity=".18"/></radialGradient>
<linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="${s.accent}" stop-opacity=".7"/></linearGradient></defs>
<rect width="144" height="144" fill="#0b0908"/>
<ellipse cx="72" cy="92" rx="30" ry="5" fill="url(#sh)"/>
<circle cx="72" cy="48" r="44" fill="url(#h)"/>
<circle cx="72" cy="46" r="32" fill="url(#orb)" stroke="url(#rim)" stroke-width="1.5"/>
<ellipse cx="62" cy="31" rx="12" ry="6" fill="#fff" opacity=".22" transform="rotate(-25 62 31)"/>
${icon(st, 72, 46, 13, '#ffffff')}
${sparkle(116, 22, .55, s.accent)}${sparkle(26, 70, .3, '#ffffff')}
<text x="72" y="116" ${F} font-size="19" font-weight="700" fill="#fff" text-anchor="middle">${s.title}</text>
<text x="72" y="134" ${F} font-size="13" font-weight="500" fill="#fff" fill-opacity=".65" text-anchor="middle">${s.sub}</text>`); };

const variants = [['A', 'Frosted widget', 'A glass card fills the key over soft color light. Reads like an iOS widget.', A], ['B', 'Neon ring', 'Pure black, one glowing ring and clean text. Most readable from a distance.', B], ['C', 'Floating glass orb', 'A glass bubble hovers over its shadow, the most "anti-gravity" feel.', C]];
const img = (s, size) => `<img width="${size}" height="${size}" style="border-radius:${size / 6}px" src="data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}">`;
let html = `<body style="margin:0;padding:28px;background:#1c1c1f;color:#e8e8ea;font:15px 'Segoe UI',Helvetica,sans-serif;width:900px">
<div style="font-size:22px;font-weight:700;margin-bottom:4px">Claude Code Status key: pick a style</div><div style="opacity:.6;margin-bottom:22px">Each row is one style in three states. The small key on the right is close to real size on a Stream Deck.</div>`;
for (const [k, name, desc, fn] of variants) {
  html += `<div style="display:flex;align-items:center;gap:18px;margin-bottom:26px"><div style="width:190px"><div style="font-size:30px;font-weight:800">${k}</div><div style="font-weight:700">${name}</div><div style="opacity:.6;font-size:13px;margin-top:4px">${desc}</div></div>`;
  for (const st of ['working', 'waiting', 'idle']) html += `<div style="text-align:center">${img(fn(st), 144)}<div style="opacity:.55;font-size:12px;margin-top:4px">${st}</div></div>`;
  html += `<div style="text-align:center;margin-left:10px">${img(fn('waiting'), 72)}<div style="opacity:.55;font-size:12px;margin-top:4px">real size</div></div></div>`;
}
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 956, height: 700 }, deviceScaleFactor: 2 }); await p.setContent(html + '</body>'); await p.screenshot({ path: process.argv[2], fullPage: true }); await b.close();
  for (const [k,, , fn] of variants) for (const st of ['working','waiting','idle']) fs.writeFileSync(`/tmp/claude-0/onekey/${k}-${st}.svg`, fn(st)); })();
