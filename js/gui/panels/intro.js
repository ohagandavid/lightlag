'use strict';
// GUI: the title screen, and Advanced world generation.
UI.intro = function (fromMenu = false) {
  let has = false; try { has = !!localStorage.getItem(SAVE_KEY); } catch (e) { }
  UI.show(`<div class="intro${G ? '' : ' title'}"><h1>Lightlag</h1><p class="sub">A space trading and combat game among gates, other minds, and slow news</p>
    <p>Gates thread the galaxy, a couple of AU out from every gravity well. Crossing one takes days, held in the throat of the gate while the universe moves on.</p>
    <p>No signal is faster than a ship, so news crawls between stars in cargo holds, waiting at every station for the next ride out. Leave the moment you hear something and you'll arrive ahead of it.</p>
    <div class="row">${has && !fromMenu ? btn('continue', '', 'Continue', false, 'big') : ''}${btn('start', '', 'New game', false, has && !fromMenu ? '' : 'big')}${btn('worldgen', '', 'Advanced world generation')}<label>Galaxy seed <input id="seed" inputmode="numeric" placeholder="random"></label>${btn('help', '', 'How to play')}${fromMenu ? btn('closeany', '', 'Cancel') : ''}</div>
    <p class="hint">New game: ${aan(GALTYPE[GEN_DEFAULT.type].name.toLowerCase())} galaxy of ${fmtBig(GEN_DEFAULT.stars)} stars. Advanced world generation lets you choose the galaxy's type, age, size, and more.</p>
    ${graphicsControl()}
    ${has && fromMenu ? '<p class="bad">Starting a new game overwrites your autosave when you next dock or jump.</p>' : ''}</div>`, 'intro');
};
const seedOf = v => v ? (/^\d+$/.test(v) ? +v : hashStr(v)) : (Math.random() * 1e9) >>> 0;
ACT.continue = () => { if (loadGame()) UI.close(); };
ACT.start = () => startNew(seedOf($panel.querySelector('#seed').value.trim()));
ACT.introback = () => UI.intro();

UI.gen = null;
// What a captain's species is, in a few words: its common name, body, home, and two traits.
function speciesHint(k) {
  if (k === 'random') return 'A captain of a people drawn from the seed: any one of the 26 major species.';
  const s = SP[k];
  return `${s.proper}, ${s.common}. ${s.body}. Home: ${s.home.map(h => PK[h].name.toLowerCase()).join(', ')}. Traits: ${s.traits.map(t => TRAITS[t].name).join(', ')}.`;
}
UI.worldgen = function () {
  const c = UI.gen || (UI.gen = Object.assign({}, GEN_DEFAULT, { seedText: '' }));
  const opts = (key, table) => `<div class="opts">${Object.entries(table).map(([k, v]) => `<button data-a="wgset" data-v="${key}:${k}" class="${c[key] === k ? 'on' : ''}">${esc(v.name || v[0])}</button>`).join('')}</div>`;
  UI.show(`<div class="dock wg"><header class="dh"><div><h2>Advanced world generation</h2><p>Shape the galaxy before you fly it. Everything is generated as you explore, so size costs nothing.</p></div></header>
    <section class="body"><div class="cols"><div>
      <h3>Galaxy type</h3>${opts('type', GALTYPE)}<p class="hint">${esc(GALTYPE[c.type].desc)}</p>
      <h3>Age</h3>${opts('age', GALAGE)}<p class="hint">${esc(GALAGE[c.age].yrs)}. ${esc(GALAGE[c.age].desc)}</p>
      <h3>Stars: <b id="wgN">${fmtBig(c.stars)}</b></h3><input type="range" min="4" max="12" step="0.05" value="${Math.log10(c.stars).toFixed(2)}" data-in="wgstars" aria-label="Number of stars">
      <p class="hint">From a 10 thousand star cluster-galaxy to a trillion-star giant. Bigger galaxies are wider; local stellar density, and so play, is similar.</p>
      ${['species', ...Object.keys(GENOPT).filter(k => k !== 'species')].map(k => { const [label, t] = GENOPT[k]; return k === 'species' ? `<div class="wgspb"><h3>${label}</h3><p class="hint" id="wgsp">${esc(speciesHint(c.species))}</p>${opts(k, t)}</div>` : `<h3>${label}</h3>${opts(k, t)}`; }).join('')}
      <h3>Seed</h3><input id="wgseed" data-in="wgseed" value="${esc(c.seedText)}" placeholder="random" aria-label="Seed">
    </div><div>
      <canvas id="wgprev" width="440" height="440"></canvas>
      <div id="wgstats"></div>
    </div></div></section>
    <footer>${btn('introback', '', 'Back')}${btn('wgstart', '', 'Generate galaxy and start', false, 'big')}</footer></div>`, 'intro', 'worldgen');
  drawGenPreview();
};
ACT.worldgen = () => UI.worldgen();
ACT.wgset = v => { const [k, val] = v.split(':'); UI.gen[k] = val; UI.worldgen(); };
ACT.wgstars = v => { UI.gen.stars = Math.round(Math.pow(10, +v) / Math.pow(10, Math.floor(+v) - 1)) * Math.pow(10, Math.floor(+v) - 1); const el = $panel.querySelector('#wgN'); if (el) el.textContent = fmtBig(UI.gen.stars); drawGenPreview(); };
ACT.wgseed = v => { UI.gen.seedText = v; drawGenPreview(); };
ACT.wgstart = () => { const c = Object.assign({}, UI.gen); c.seed = seedOf(c.seedText.trim()); delete c.seedText; startNew(c); };
// Preview: a face-on and an edge-on view of the galaxy, plus its expected star mix.
function drawGenPreview() {
  const cv2 = $panel.querySelector('#wgprev'); if (!cv2 || !cv2.getContext) return;
  const c = UI.gen, seed = c.seedText ? seedOf(c.seedText.trim()) : 1, g = makeGalaxy(Object.assign({}, c, { seed })), pts = sampleGalaxy(g, 4000, RNG(seed + 1));
  const x = cv2.getContext('2d'), W = cv2.width, H = cv2.height, top = H * 0.72, k = W * 0.42 / (g.R * 1.1);
  x.fillStyle = '#03040a'; x.fillRect(0, 0, W, H);
  for (const p of pts) { x.globalAlpha = p.b * 0.7; x.fillStyle = p.c; x.fillRect(W / 2 + p.x * k, top / 2 + p.y * k, 1.4, 1.4); x.fillRect(W / 2 + p.x * k, top + (H - top) / 2 - p.z * k, 1.2, 1.2); }
  x.globalAlpha = 1; x.fillStyle = '#9aa3b5'; x.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; x.fillText('Face-on', 8, 16); x.fillText('Edge-on', 8, top + 14);
  x.strokeStyle = 'rgba(150,170,210,0.25)'; x.beginPath(); x.moveTo(0, top); x.lineTo(W, top); x.stroke();
  // expected star mix and metallicity over the sampled points
  const w = {}; let feh = 0, n = 0;
  for (const p of pts.slice(0, 600)) {
    const q = compAt(g, p.x / g.R, p.y / g.R, p.z / g.R), tot = q.tot || 1e-30, young = clamp(g.A.young * (q.disk + q.sf) / tot + g.T.sf * 0.5 * (q.sf + q.disk * q.arm * 0.8) / tot, 0, 0.92);
    for (const kk in STARCLASS) { const S = STARCLASS[kk]; w[kk] = (w[kk] || 0) + S.w * (kk === 'RG' || kk === 'WD' || kk === 'NS' ? g.A.oldMul : 1) * (1 - young) + S.wy * young; }
    feh += g.A.feh + (c.type === 'elliptical' ? 0.25 - 0.5 * Math.hypot(p.x, p.y, p.z) / g.R : 0.2 - 0.6 * Math.hypot(p.x, p.y) / g.R) + 0.1 * q.bulge / tot - 0.9 * q.halo / tot; n++;
  }
  const tw = Object.values(w).reduce((a, b) => a + b, 0), mix = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k2, v]) => `${STARCLASS[k2].name} ${(v / tw * 100).toFixed(v / tw < 0.01 ? 1 : 0)}%`).join(' · ');
  const el = $panel.querySelector('#wgstats');
  if (el) el.innerHTML = `<dl><dt>Diameter</dt><dd>about ${fmt(g.R * 2)} light-years</dd><dt>Stars</dt><dd>${fmtBig(c.stars)}</dd><dt>Mean metallicity</dt><dd>[Fe/H] ${(feh / n >= 0 ? '+' : '') + (feh / n).toFixed(2)} ${feh / n < -0.4 ? '(metal-poor: fewer planets)' : feh / n > 0.05 ? '(metal-rich: many planets)' : ''}</dd><dt>Star mix</dt><dd>${mix}</dd></dl>`;
}
