// Draws the app icon and saves the PNG sizes. Run: node tools/icons.cjs
// One bat, one ball, nothing else, so it reads at 60 px. Square and opaque: the phone rounds the corners itself.
const { chromium } = require('playwright'), path = require('path');
const wraps = [...Array(6)].map((_, i) => `<path d="M-19 ${-262 + i * 25}l38 12" stroke="#7CC4CF" stroke-width="8"/>`).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2E7557"/><stop offset="1" stop-color="#143C35"/></linearGradient>
<linearGradient id="w" x1="0" x2="1"><stop stop-color="#F8E3B8"/><stop offset=".62" stop-color="#EFCB8B"/><stop offset=".62" stop-color="#D3A45F"/><stop offset="1" stop-color="#C8964F"/></linearGradient>
<radialGradient id="b" cx=".36" cy=".3" r=".8"><stop stop-color="#F0705F"/><stop offset=".55" stop-color="#D23B34"/><stop offset="1" stop-color="#9C2328"/></radialGradient></defs>
<rect width="512" height="512" fill="url(#g)"/>
<g transform="translate(256 256) scale(SCALE) translate(-256 -256)"><g transform="translate(236 268) rotate(40)">
<rect x="-19" y="-276" width="38" height="190" rx="17" fill="#17303A"/><g stroke-linecap="round">${wraps}</g>
<path d="M-28 -118Q-58 -106 -58 -72V176Q-58 226 0 230Q58 226 58 176V-72Q58 -106 28 -118Z" fill="url(#w)"/>
<path d="M-20 -119L0 -44L20 -119Z" fill="#17303A"/></g>
<g transform="translate(362 346) rotate(-32)"><circle r="66" fill="url(#b)"/><path d="M-62 -8Q0 20 62 -8" fill="none" stroke="#FBE9DA" stroke-width="8"/><path d="M-54 -20Q0 6 54 -20M-56 14Q0 38 56 14" fill="none" stroke="#FBE9DA" stroke-width="5" stroke-dasharray="7 10"/></g></g></svg>`;
(async () => { const b = await chromium.launch(), p = await b.newPage(); for (const [n, s, k] of [['180', 180, 1], ['192', 192, 1], ['512', 512, 1], ['mask', 512, 0.82]]) { // mask: kept inside Android's round crop
  await p.setViewportSize({ width: s, height: s }); await p.setContent(`<body style="margin:0">${svg.replace('SCALE', k).replace('<svg', `<svg width="${s}" height="${s}" style="display:block"`)}`); await p.screenshot({ path: path.join(__dirname, `../icons/icon-${n}.png`) }); } await b.close(); })();
