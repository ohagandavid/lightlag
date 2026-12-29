'use strict';
// The hyperdrive target button on the gate map: "Set hyperdrive target" beside "Plot route
// here", turning into a lit "Hyperdrive target" once clicked. The system's status no longer
// names the target. These steps read the side panel as drawn and click its buttons.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Steps run inside the page, so the helpers they share are put there once, in STORY.mem.
function helpers() {
  // What the side panel shows for the selected system.
  STORY.mem.readSide = () => {
    const side = document.getElementById('side'), hb = side.querySelector('[data-a="hyper"]'), rb = side.querySelector('[data-a="route"]');
    const look = b => { const cs = getComputedStyle(b); return { text: b.textContent.trim(), cls: b.className }; };
    return {
      sel: MAP.sel, hyper: G.hyper,
      status: [...side.querySelectorAll('dl')].map(d => d.textContent).join(' '),
      route: rb && rb.textContent.trim(), hb: hb && look(hb),
      together: !!(hb && rb && hb.parentElement === rb.parentElement),
      plain: look(side.querySelector('[data-a="mapview"]')),
    };
  };
  // Opens the map and selects a system she has no gate to, about 8 light-years off.
  STORY.mem.pickFar = skip => {
    if (G.mode !== 'map') { STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('the map did not open'); }
    const o = stub(G.sys), ids = mapData().nodes.filter(id => id !== G.sys && !skip.includes(id) && !links(G.sys).some(e => e.to === id));
    ids.sort((a, b) => Math.abs(dist3(o, stub(a)) - 8) - Math.abs(dist3(o, stub(b)) - 8));
    MAP.sel = ids[0]; UI.mapSide(); STORY.frames(1);
    return ids[0];
  };
}
const play = (world, fn, ...a) => world.play(helpers).then(() => world.play(fn, ...a));
const look = async world => (world.side = await play(world, () => STORY.mem.readSide()));
// The page's tests run without the stylesheet, so a button is lit when it carries a class
// that style.css gives its own background and text colour.
const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../../style.css'), 'utf8');
const coloured = cls => cls.split(/\s+/).filter(Boolean).some(c => { const m = css.match(new RegExp(`button\\.${c}\\s*\\{([^}]*)\\}`)); return m && /background:/.test(m[1]) && /(^|;)color:/.test(m[1]); });
const lit = (hb, plain) => hb.cls !== plain.cls && coloured(hb.cls);

Given('{captain} flies/fly her/his/their starting ship, which has no hyperdrive', async function (c) {
  assert.ok(!(await this.play(() => capOf())), 'the starting ship is a capital ship');
});
When('{captain} opens/open the map and selects/select a system she/he/they has/have no gate to', async function (c) {
  this.first = await play(this, () => STORY.mem.pickFar([])); await look(this);
});
Then('a {string} button sits next to {string}', async function (label, route) {
  const s = await look(this);
  assert.equal(s.route, route); assert.ok(s.hb, 'there is no hyperdrive target button');
  assert.equal(s.hb.text, label); assert.ok(s.together, 'the hyperdrive button is not beside the route button');
});
Then('the system\'s status does not say {string}', function (w) { assert.doesNotMatch(this.side.status, new RegExp(`\\b${w}\\b`, 'i')); });
Then('the system\'s status still does not say {string}', function (w) { assert.doesNotMatch(this.side.status, new RegExp(`\\b${w}\\b`, 'i')); });
// Any other button of the panel or of the map's side panel is clicked by its words.
When('{captain} clicks/click {string}', async function (c, label) {
  if (label !== 'Set hyperdrive target') {
    return this.play(label => { const b = STORY.map.button(label); if (!b || b.disabled) throw new Error(`there is no "${label}" button to click`); b.click(); STORY.frames(1); }, label);
  }
  const t = await play(this, label => { const b = document.querySelector('#side [data-a="hyper"]'); if (!b || b.textContent.trim() !== label) throw new Error(`no "${label}" button`); STORY.click('hyper', MAP.sel); STORY.frames(1); return b.textContent; }, label);
  await look(this);
});
Then('that system is her/his/their hyperdrive target', function () { assert.equal(this.side.hyper, this.side.sel); });
Then('the button reads {string} in a different colour', function (label) {
  assert.equal(this.side.hb.text, label); assert.ok(lit(this.side.hb, this.side.plain), `the button looks like any other: ${JSON.stringify(this.side.hb)}`);
});
Given('{captain} has/have set a hyperdrive target on the map', async function (c) {
  this.first = await play(this, () => { const id = STORY.mem.pickFar([]); STORY.click('hyper', id); STORY.frames(1); return id; });
  assert.equal(await this.play(() => G.hyper), this.first);
});
When('{captain} selects/select another system', async function (c) {
  this.second = await play(this, first => STORY.mem.pickFar([first]), this.first); await look(this);
});
Then('its button reads {string} in the normal colour', function (label) {
  assert.equal(this.side.hb.text, label); assert.ok(!lit(this.side.hb, this.side.plain), 'the button is lit for a system that is not the target');
});
When('{captain} clicks/click it', async function (c) { await play(this, () => { STORY.click('hyper', MAP.sel); STORY.frames(1); }); await look(this); });
Then('the new system is her/his/their hyperdrive target', function () { assert.equal(this.side.hyper, this.second); });
Then('the old system\'s button reads {string} again', async function (label) {
  const s = await play(this, first => { MAP.sel = first; UI.mapSide(); return STORY.mem.readSide(); }, this.first);
  assert.equal(s.hb.text, label); assert.ok(!lit(s.hb, s.plain), 'the old target\'s button is still lit');
});
Then('there is no hyperdrive target button, only {string}', function (route) {
  assert.equal(this.side.route, route); assert.equal(this.side.hb, null);
});
