'use strict';
// An inspector's tour: open every screen, read what it says.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Problems found on the way are collected and judged at the end of the tour.
const note = (world, found) => { world.problems = (world.problems || []).concat(found); };
Then('every screen read cleanly', function () {
  assert.deepEqual((this.problems || []).slice(0, 15), []);
});

When('{captain} docks/dock at every port within five jumps, opens/open every desk, and looks/look at the gate map over the dock', { timeout: 5 * 60 * 1000 }, async function (c) {
  const r = await this.play(() => {
    const out = [], ports = nearSystems(5, 70).flatMap(s => s.locs.filter(l => l.settle && l.dock));
    for (const l of ports) {
      const name = `${locName(l)} (${SYS(l.sys).name})`;
      // an inspector restocks the galley at every port, or the crew would mutiny on the way
      G.p.cargo.food = Math.max(G.p.cargo.food || 0, 200); G.p.morale = Math.max(G.p.morale, 60);
      STORY.visit(l.sys); G.rep[l.owner] = 10; F.ents = [];
      try { STORY.dockAt(l); } catch (e) { out.push(`${name}: ${e.message}`); continue; }
      if (!PORT.loc || PORT.loc.id !== l.id) { out.push(`${name}: E docked at ${PORT.loc ? locName(PORT.loc) : 'nothing'} instead`); continue; }
      for (const t of STORY.tabs()) { STORY.click('tab', t); for (const s of STORY.slips()) out.push(`${name}, ${t}: ${s}`); }
      // the gate map over the dock, with this port's own system picked: its side panel and its frame must read cleanly too
      STORY.map.open(); STORY.map.pick(STORY.map.name(l.sys)); STORY.frames(2);
      for (const s of STORY.slips()) out.push(`${name}, the gate map: ${s}`);
      STORY.press('KeyM'); if (mapOn() || !PORT.loc || PORT.loc.id !== l.id) out.push(`${name}: M did not put her back at her berth`);
    }
    STORY.undock();
    return { ports: ports.length, problems: out };
  });
  assert.ok(r.ports > 5, `only ${r.ports} ports within five jumps`);
  note(this, r.problems);
});

Given('{captain} has/have met everyone within six jumps and learnt their etiquette', function (c) {
  return this.play(() => {
    for (const s of nearSystems(6, 200)) { for (const p of s.peoples) G.codex[p.sp] = 1; for (const o of s.govs.concat(s.orgs)) G.codex[o] = 1; }
    for (const o of U.pinned) G.codex[o.id] = G.codex[o.sp] = 1;
    for (const k in G.codex) G.etiqKnown[k] = 1;
  });
});
When('{captain} opens/open every page of the captain\'s console', async function (c) {
  note(this, await this.play(() => {
    const out = [];
    STORY.press('KeyI'); if (UI.open !== 'ship') throw new Error('I did not open the console');
    for (const page of [...document.querySelectorAll('#panel [data-a="stab"]')].map(b => b.dataset.v)) {
      STORY.click('stab', page); for (const s of STORY.slips()) out.push(`console, ${page}: ${s}`);
      if (page !== 'enc') continue;
      // the encyclopedia: every kind of the index, and one entry of each
      for (const [kind] of ENC_KINDS) {
        STORY.click('enc', 'list:' + kind); for (const s of STORY.slips()) out.push(`encyclopedia, ${kind}: ${s}`);
        const first = document.querySelector('#panel .enc-rows [data-a="enc"]');
        if (first) { first.click(); for (const s of STORY.slips()) out.push(`encyclopedia, ${first.textContent}: ${s}`); STORY.press('Backspace'); }
        STORY.press('Backspace');
      }
    }
    STORY.press('Escape');
    return out;
  }));
});
When('{captain} opens/open the menu, then the help', async function (c) {
  note(this, await this.play(() => {
    const out = [], read = what => { for (const s of STORY.slips()) out.push(`${what}: ${s}`); };
    STORY.press('Escape'); if (UI.open !== 'menu') throw new Error('Escape did not open the menu');
    read('menu'); STORY.click('help'); read('help'); STORY.click('closeany');
    return out;
  }));
});
When('{captain} looks/look at every system within seven jumps on the map, then out at the whole galaxy and back', async function (c) {
  note(this, await this.play(() => {
    const out = [], read = what => { for (const x of STORY.slips()) out.push(`${what}: ${x}`); };
    STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('M did not open the map');
    for (const s of nearSystems(7, 200)) { MAP.sel = s.id; UI.mapSide(); STORY.frames(1); read(`map, ${s.name}`); }
    // Tab glides out to the whole galaxy, then back in: the map is drawn at every step between
    for (const [to, u] of [['the whole galaxy', 0], ['the gate network', 1]]) {
      STORY.press('Tab'); STORY.framesUntil(() => { read(`map, gliding to ${to}`); return MAP.goal == null; }, `the map to glide to ${to}`, 300);
      if (MAP.u !== u) out.push(`Tab left the map ${MAP.u} of the way in, short of ${to}`);
    }
    STORY.press('KeyM');
    return out;
  }));
});
When('{captain} starts/start a new game from the menu and designs/design a(n) {shape} of {stars} stars from the seed {string}', async function (c, shape, stars, seed) {
  note(this, await this.play(o => {
    const out = [];
    STORY.press('Escape'); STORY.click('newgame'); for (const s of STORY.slips()) out.push(`title screen: ${s}`);
    STORY.designGalaxy(o, false); for (const s of STORY.slips()) out.push(`world generation: ${s}`);
    return out;
  }, { ...shape, stars, seed }));
});
