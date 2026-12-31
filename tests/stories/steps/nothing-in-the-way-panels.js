'use strict';
// Nothing in the way (tests/stories/nothing-in-the-way.feature), the panels: where a panel stays scrolled, the species'
// description, and what the screens @market-narrow and @worldgen3 measure on a page laid out. A browser lays the page out and is
// measured; jsdom lays nothing out (every box is 0 by 0), so there the steps check what can be told without a layout.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

const real = world => world.engine.name === 'firefox';
// jsdom keeps no scroll of its own: give the panel's body one that is held between 0 and its content less the 300 px of the box.
const SCROLL = () => {
  if (window.__scrolls) return;
  const store = new WeakMap(), body = el => !!el.classList && el.classList.contains('body'); window.__scrolls = true;
  Object.defineProperty(Element.prototype, 'clientHeight', { configurable: true, get() { return body(this) ? 300 : 0; } });
  Object.defineProperty(Element.prototype, 'scrollHeight', { configurable: true, get() { return body(this) ? 1000 : 0; } });
  Object.defineProperty(Element.prototype, 'scrollTop', { configurable: true, get() { return store.get(this) || 0; }, set(v) { store.set(this, Math.min(Math.max(0, +v || 0), Math.max(0, this.scrollHeight - this.clientHeight))); } });
};
const top = world => world.play(() => document.querySelector('#panel .body').scrollTop);

When('{captain} scrolls/scroll the panel down {int} pixels', async function (c, y) {
  if (!real(this)) await this.play(SCROLL);
  const got = await this.play(y => { const b = document.querySelector('#panel .body'); b.scrollTop = y; return b.scrollTop; }, y);
  assert.equal(got, y, 'the panel scrolled');
});
Then('the panel is still scrolled down {int} pixels', async function (y) { assert.equal(await top(this), y); });
Then('the panel is at its top', async function () { assert.equal(await top(this), 0); });
Then('that description stands above the {int} buttons of the captain\'s species', async function (n) {
  const r = await this.play(() => { const d = document.getElementById('wgsp'), bs = [...document.querySelectorAll('#panel [data-a=wgset][data-v^="species:"]')]; return { n: bs.length, above: bs.every(b => d.compareDocumentPosition(b) & 4) }; });
  assert.equal(r.n, n); assert.ok(r.above, 'the description is above every button');
});

// ---------- measured on the screens ----------
Then('the {word} tab is wholly in sight in the row of tabs', async function (word) {
  const r = await this.play(() => { const row = document.querySelector('#panel .tabs'), on = row.querySelector('button.on'), a = on.getBoundingClientRect(), b = row.getBoundingClientRect(); return { on: on.textContent, a: [a.left, a.right], b: [b.left, b.right] }; });
  assert.ok(r.on.toLowerCase().startsWith(word.toLowerCase()), `the open tab is ${r.on}`);
  assert.ok(r.a[0] >= r.b[0] - 0.5 && r.a[1] <= r.b[1] + 0.5, `the ${word} tab lies at ${r.a} in a row at ${r.b}`);
});
// Each window width in turn: the window is resized and the market drawn again; `check` runs in the page and returns what it found.
async function inWindows(world, widths, check, ...args) {
  const out = [], was = world.window;
  for (const w of widths) { await world.engine.resize(w, was.height); await world.play(() => UI.render()); out.push({ w, ...await world.play(check, ...args) }); }
  await world.engine.resize(was.width, was.height); await world.play(() => UI.render());
  return out;
}
Then('in windows {int}, {int}, and {int} pixels wide every button of the market is {int} pixels or more each way, between the panel\'s left and right edges', async function (a, b, c, min) {
  for (const r of await inWindows(this, [a, b, c], () => {
    const body = document.querySelector('#panel .body').getBoundingClientRect(), bs = [...document.querySelectorAll('#panel .mk [data-a=buy], #panel .mk [data-a=sell]')].map(x => x.getBoundingClientRect());
    return { n: bs.length, small: bs.filter(x => x.width < 43.9 || x.height < 43.9).length, out: bs.filter(x => x.left < body.left - 0.5 || x.right > body.right + 0.5).length, tall: bs.filter(x => x.height === 0).length };
  })) {
    assert.ok(r.n >= 25, `${r.w} px: the market's buttons`);
    if (real(this)) { assert.equal(r.small, 0, `${r.w} px: buttons under ${min} px`); assert.equal(r.out, 0, `${r.w} px: buttons outside the panel`); }
  }
});
Then('in windows {int}, {int}, {int}, {int}, and {int} pixels wide the market has nothing to swipe sideways', async function (a, b, c, d, e) {
  for (const r of await inWindows(this, [a, b, c, d, e], () => {
    const body = document.querySelector('#panel .body'), box = document.querySelector('#panel .scroll');
    // and no name or tag lies over the ink of the Buy or Sell figure of its row
    const ink = el => { const g = document.createRange(); g.selectNodeContents(el); return g.getClientRects ? [...g.getClientRects()].filter(q => q.width > 0) : []; }, over = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
    const hits = [...document.querySelectorAll('#panel .mk tbody tr')].flatMap(tr => { const [name, buy, sell] = tr.children, words = ink(name), figs = [...ink(buy), ...ink(sell)]; return words.some(a => figs.some(b => over(a, b))) ? [name.textContent] : []; });
    return { body: body.scrollWidth - body.clientWidth, box: box.scrollWidth - box.clientWidth, page: document.documentElement.scrollWidth - innerWidth, hits };
  })) if (real(this)) {
    assert.deepEqual([r.body, r.box, r.page].map(x => Math.max(0, x)), [0, 0, 0], `${r.w} px wide: the market swipes sideways by ${r.body}, ${r.box}, ${r.page}`);
    assert.deepEqual(r.hits, [], `${r.w} px wide: a name or tag lies over a price: ${r.hits}`);
  }
});
Then('the dotted line under each good\'s name is {int} pixels or less below its letters', async function (max) {
  const r = await this.play(() => [...document.querySelectorAll('#panel .mk .lnk')].map(el => {
    const rg = document.createRange(); rg.selectNodeContents(el); const t = rg.getClientRects ? [...rg.getClientRects()] : [], b = [...el.getClientRects()];
    return t.length && b.length ? b[b.length - 1].bottom - t[t.length - 1].bottom : 0;
  }));
  assert.ok(r.length >= 5, 'names to open are there');
  assert.ok(r.every(d => d <= max + 0.01), `the line hangs ${Math.max(...r).toFixed(1)} px below the letters`);
});
Then('the D-pad goes down from the first good\'s buttons to the last good\'s, a good or more at a time, and back up', async function () {
  const r = await this.play(() => {
    const goodOf = el => el && el.dataset && /^(buy|sell)$/.test(el.dataset.a || '') ? el.dataset.v.split(':')[0] : null, seq = [];
    const goods = [...new Set([...document.querySelectorAll('#panel .mk [data-a=buy]')].map(goodOf))];
    padSet(padItems().find(e => goodOf(e) === goods[0] && !e.disabled));
    const walk = dir => { const got = []; for (let i = 0; i < goods.length + 2; i++) { padMove(dir); got.push(goods.indexOf(goodOf(PAD.focus))); } return got; };
    const down = walk('down'); seq.push(...down);
    const up = walk('up');
    // and from the All button of a good she holds (the one lying furthest up), down and up again: the goods only, until the last or the first
    const all = [...document.querySelectorAll('#panel .mk [data-a=sell][data-v$=":999"]')].find(b => !b.disabled), at = all ? goods.indexOf(goodOf(all)) : -1;
    let fromAll = null;
    if (all) { padSet(all); const d = walk('down'); padSet(all); const u = walk('up'); fromAll = { at, down: d, up: u }; }
    return { n: goods.length, down, up, fromAll };
  });
  if (!real(this)) return; // (jsdom has no layout: there the D-pad goes button by button, as the unit test of the market holds)
  const reach = (list, last) => list.slice(0, r.n - 1).every((g, i) => g >= i + 1 || g === last);
  assert.ok(r.n >= 5 && r.down.includes(r.n - 1), `down reached ${r.down} of ${r.n} goods`);
  assert.ok(r.down.slice(0, r.n - 1).every(g => g >= 0), `down left the goods: ${r.down}`);
  assert.ok(r.up.slice(0, r.n - 1).every(g => g >= 0) && r.up.includes(0), `up: ${r.up}`);
  assert.ok(reach(r.down, r.n - 1));
  assert.ok(r.fromAll, 'she holds a good, so one All button is live');
  assert.ok(r.fromAll.down.slice(0, r.n - 1 - r.fromAll.at).every(g => g >= 0), `down from All left the goods: ${r.fromAll.down}`);
  assert.ok(r.fromAll.up.slice(0, r.fromAll.at).every(g => g >= 0), `up from All left the goods: ${r.fromAll.up}`);
});
Then('each of the {int} choices of the captain\'s species has its description wholly in sight, and moves no button, in windows {int} by {int}, {int} by {int}, {int} by {int}, and {int} by {int}', async function (n, w1, h1, w2, h2, w3, h3, w4, h4) {
  const dims = [w1, h1, w2, h2, w3, h3, w4, h4, 525, 700, 1025, 700, 568, 320, 667, 375], was = this.window; // (and just above the two widths where the room kept used to change)
  for (let i = 0; i < dims.length; i += 2) {
    const [w, h] = [dims[i], dims[i + 1]]; await this.engine.resize(w, h);
    const r = await this.play(() => {
      UI.worldgen(); const keys = [...document.querySelectorAll('#panel [data-a=wgset][data-v^="species:"]')].map(b => b.dataset.v), at = [], seen = [], btn = [], under = [];
      const place = () => { const body = document.querySelector('#panel .body'), o = body.getBoundingClientRect().top - body.scrollTop; return [...document.querySelectorAll('#panel [data-a=wgset][data-v^="species:"]')].map(b => b.getBoundingClientRect().top - o); };
      for (const v of keys) {
        document.querySelector(`#panel [data-v="${v}"]`).click();
        const body = document.querySelector('#panel .body'), b = document.querySelector(`#panel [data-v="${v}"]`); if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest' });
        const d = document.getElementById('wgsp').getBoundingClientRect(), room = body.getBoundingClientRect(), br = b.getBoundingClientRect();
        // the button scrolled to is wholly in sight, and the text does not cover it where the body has room for both
        btn.push(br.top >= room.top - 1 && br.bottom <= room.bottom + 1 ? 0 : 1); under.push(room.height >= d.height + br.height + 12 && br.top < d.bottom - 1 ? 1 : 0);
        seen.push(d.top >= room.top - 1 && d.bottom <= room.bottom + 1 ? 0 : 1); at.push(place());
      }
      // scrolled to the Seed, none of the species' words is still pinned in sight
      const body = document.querySelector('#panel .body'); body.scrollTop = body.scrollHeight;
      const d = document.getElementById('wgsp').getBoundingClientRect(), room = body.getBoundingClientRect(), pinned = d.height > 0 && d.bottom > room.top && d.top < room.bottom ? 1 : 0;
      return { pinned, keys: keys.length, btnOut: btn.reduce((a, b) => a + b, 0), covered: under.reduce((a, b) => a + b, 0), outOfSight: seen.reduce((a, b) => a + b, 0), moved: at.filter(p => p.some((y, i) => Math.abs(y - at[0][i]) > 0.5)).length };
    });
    assert.equal(r.keys, n, `${w} by ${h}: the choices`);
    if (real(this) && h < 600) assert.equal(r.pinned, 0, `${w} by ${h}: the species' description is still in sight at the Seed`);
    { assert.equal(r.btnOut, 0, `${w} by ${h}: ${r.btnOut} buttons not wholly in sight once scrolled to`); assert.equal(r.covered, 0, `${w} by ${h}: ${r.covered} buttons under the species' text, where the body has room for both`); }
    if (real(this)) { assert.equal(r.outOfSight, 0, `${w} by ${h}: ${r.outOfSight} descriptions out of sight`); assert.equal(r.moved, 0, `${w} by ${h}: the buttons moved in ${r.moved} choices`); }
  }
  await this.engine.resize(was.width, was.height);
});
