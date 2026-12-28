'use strict';
// The port's rules for refits, repairs, and shore leave, played from code with no page and no
// GUI: what they refuse when there is no button to grey out, and what holds for every fitting
// on sale. A captain meets the same rules, through the panels, in
// tests/stories/refits-and-shore-leave.feature.
const test = require('node:test'), assert = require('node:assert/strict');
const { bare, FOLDERS } = require('../harness');

// A new captain in galaxy 21, docked at the human O'Neill cylinder of the capital, flying the
// hull asked for, sound and rich.
function docked(hull = 'skiff') {
  const g = bare(FOLDERS.filter(d => d !== 'render' && d !== 'gui'));
  g.play(hull => {
    beginCareer(21); PORT.castOff();
    if (!PORT.berth(SYS(ORG(U.homeCiv.id || U.homeCiv).cap).locs.find(l => l.stype === 'oneill' && l.sp === 'human'))) throw new Error('the cylinder refused a berth');
    G.p.hull = hull; fitHull(hull); syncP(); P.armor = P.st.maxArmor; P.shield = P.st.maxShield; G.p.credits = 10000000;
  }, hull);
  return g;
}

test('a weapon needs a free hardpoint and the money, and never puts the captain in debt', () => {
  const full = docked('skiff').play(() => { PORT.buyWeapon('driver'); return { weapons: G.p.weapons, credits: G.p.credits }; });
  assert.deepEqual(full, { weapons: ['pulse'], credits: 10000000 }, 'a Wren Skiff has one hardpoint');
  const r = docked('kestrel').play(() => {
    const out = {}; G.p.credits = WEAPONS.driver.price - 1; PORT.buyWeapon('driver'); out.short = { weapons: G.p.weapons.slice(), credits: G.p.credits };
    G.p.credits = WEAPONS.driver.price; PORT.buyWeapon('driver'); out.exact = { weapons: G.p.weapons.slice(), credits: G.p.credits };
    return out;
  });
  assert.deepEqual(r.short, { weapons: ['pulse'], credits: 7499 });
  assert.deepEqual(r.exact, { weapons: ['pulse', 'driver'], credits: 0 });
});

test('there is nothing to sell from an empty hardpoint, or of a facility, engine, or HUD that is not fitted', () => {
  const r = docked('kestrel').play(() => {
    const before = JSON.stringify(G.p);
    PORT.sellWeapon(2); PORT.sellFacility('lab'); PORT.sellEngine('side'); PORT.sellEngine('retro'); PORT.sellHud('mining');
    return { same: JSON.stringify(G.p) === before, credits: G.p.credits };
  });
  assert.deepEqual(r, { same: true, credits: 10000000 });
});

test('engines built into a hull are not bought back', () => {
  const r = docked('tug').play(() => { PORT.sellEngine('side'); PORT.sellEngine('retro'); return { side: G.p.side, retro: G.p.retro, credits: G.p.credits }; });
  assert.deepEqual(r, { side: true, retro: true, credits: 10000000 });
});

test('every fitting an outfitter sells is bought back for half its price, leaving the ship as it was', () => {
  // each fitting is tried on a hull with room for it: weapons on a Facet Lancer, facilities on a
  // Guild Pathfinder, capital modules on a Concord Fleet Carrier, engines on a Kestrel Interceptor
  const trade = (hull, keys, price, buy, sell) => docked(hull).play((keys, price, buy, sell) => {
    const out = [], P_ = { price: eval(price), buy: eval(buy), sell: eval(sell) };
    for (const k of keys) {
      const before = JSON.stringify([G.p.weapons, G.p.mods, G.p.huds || [], !!G.p.side, !!G.p.retro, G.p.folk || [], pstats()]), c0 = G.p.credits, pr = P_.price(k);
      P_.buy(k); const paid = c0 - G.p.credits, fitted = JSON.stringify([G.p.weapons, G.p.mods, G.p.huds || [], !!G.p.side, !!G.p.retro]);
      P_.sell(k); const back = G.p.credits - (c0 - paid);
      const after = JSON.stringify([G.p.weapons, G.p.mods, G.p.huds || [], !!G.p.side, !!G.p.retro, G.p.folk || [], pstats()]);
      if (!(pr > 0) || paid !== pr || back !== pr / 2 || after !== before || fitted === JSON.stringify(JSON.parse(before).slice(0, 5))) out.push({ k, price: pr, paid, back, restored: after === before });
    }
    return { tried: keys.length, wrong: out };
  }, keys, price, buy, sell);
  const names = g => g.play(() => ({
    weapons: Object.keys(WEAPONS), facilities: Object.keys(FAC).filter(k => !FAC[k].cap), modules: Object.keys(FAC).filter(k => FAC[k].cap), huds: Object.keys(HUDS), engines: Object.keys(THRUST)
  }));
  const K = names(docked());
  for (const [what, r] of Object.entries({
    weapons: trade('lancer', K.weapons, 'k => WEAPONS[k].price', 'k => PORT.buyWeapon(k)', 'k => PORT.sellWeapon(G.p.weapons.lastIndexOf(k))'),
    facilities: trade('pathfinder', K.facilities, 'k => FAC[k].price', 'k => PORT.buyFacility(k)', 'k => PORT.sellFacility(k)'),
    modules: trade('concord', K.modules, 'k => FAC[k].price', 'k => PORT.buyFacility(k)', 'k => PORT.sellFacility(k)'),
    huds: trade('skiff', K.huds, 'k => HUDS[k].price', 'k => PORT.buyHud(k)', 'k => PORT.sellHud(k)'),
    engines: trade('kestrel', K.engines, 'k => thrustPrice(k, G.p.hull)', 'k => PORT.buyEngine(k)', 'k => PORT.sellEngine(k)')
  })) {
    assert.ok(r.tried >= 2, `only ${r.tried} ${what}`);
    assert.deepEqual(r.wrong, [], what);
  }
});

test('missiles stop at a full magazine or an empty purse, and a warhead too big for the launcher is refused', () => {
  const r = docked('skiff').play(() => {
    const out = { room: launcher().mag, each: missilePrice('conv-u', launcher().size) };
    out.nuke = { got: PORT.buyMissiles('nuke-u', 1), mag: Object.assign({}, G.p.mag), credits: G.p.credits };
    G.p.credits = out.each * 2 + 100; out.poor = { got: PORT.buyMissiles('conv-u', 5), mag: Object.assign({}, G.p.mag), credits: G.p.credits };
    G.p.credits = 10000000; out.full = { got: PORT.buyMissiles('conv-g', 10), aboard: magCount(), next: PORT.buyMissiles('conv-g', 1), fires: G.p.msel };
    return out;
  });
  assert.deepEqual(r.nuke, { got: 0, mag: {}, credits: 10000000 }, 'a light launcher takes no nuclear warhead');
  assert.deepEqual(r.poor, { got: 2, mag: { 'conv-u': 2 }, credits: 100 }, 'the purse covers two');
  assert.deepEqual(r.full, { got: r.room - 2, aboard: r.room, next: 0, fires: 'conv-u' }, 'the magazine fills and takes no more');
});

test('a repair mends what the purse covers at 3 cr a point, charges nothing for a sound hull, and leaves no debt', () => {
  const r = docked('atlas').play(() => {
    const max = P.st.maxArmor, out = { sound: (() => { const c = G.p.credits; PORT.repair(); return { paid: c - G.p.credits, armor: P.armor === max, quoted: repairCost() }; })(), tries: [] };
    for (const [dmg, credits] of [[40, 1000], [40, 120], [40, 119], [40, 60], [100, 1], [7, 0], [300, 5000]]) {
      P.armor = max - dmg; G.p.credits = credits; const quoted = repairCost(); PORT.repair();
      out.tries.push({ dmg, credits, quoted, paid: credits - G.p.credits, mended: Math.round((P.armor - (max - dmg)) * 1e6) / 1e6, left: G.p.credits });
    }
    return out;
  });
  assert.deepEqual(r.sound, { paid: 0, armor: true, quoted: 0 });
  for (const t of r.tries) {
    const affordable = Math.min(t.dmg, t.credits / 3);
    assert.equal(t.quoted, t.dmg * 3, `quote for ${t.dmg} points`);
    assert.ok(Math.abs(t.mended - affordable) < 1e-6, `${t.dmg} points with ${t.credits} cr mended ${t.mended}`);
    assert.equal(t.paid, Math.ceil(affordable * 3), `${t.dmg} points with ${t.credits} cr cost ${t.paid}`);
    assert.ok(t.left >= 0, 'in debt');
  }
});

test('survey data sells for its worth, for 30% more (rounded) at a research station, and only once', () => {
  const r = docked().play(() => {
    const out = { econ: PORT.loc.econ }, sell = data => { G.p.data = data; const c = G.p.credits, e = G.stats.earned; PORT.sellData(); return { got: G.p.credits - c, earned: G.stats.earned - e, left: G.p.data, again: (() => { const c2 = G.p.credits; PORT.sellData(); return G.p.credits - c2; })() }; };
    out.here = sell(405);
    const lab = SYS(G.sys).locs.find(l => l.settle && l.dock && l.econ === 'research'); PORT.castOff(); out.berth = PORT.berth(lab); out.lab = PORT.loc.econ;
    out.there = sell(405);
    return out;
  });
  assert.notEqual(r.econ, 'research'); assert.deepEqual(r.here, { got: 405, earned: 405, left: 0, again: 0 });
  assert.equal(r.berth, true); assert.equal(r.lab, 'research'); assert.deepEqual(r.there, { got: 527, earned: 527, left: 0, again: 0 });
});

test('shore leave passes whole days of upkeep, lifts morale by 4 or 12 up to 100, and counts the news it brought', () => {
  const r = docked().play(() => {
    const out = {}, p = G.p; p.cargo = { food: 50 }; p.credits = 1000;
    const rest = (n, morale) => { p.morale = morale; const d = G.day, c = p.credits, f = p.cargo.food || 0; PORT.rest(n); return { days: Math.round((G.day - d) * 1e6) / 1e6, morale: Math.round(p.morale * 1e6) / 1e6, wages: c - p.credits, ate: f - (p.cargo.food || 0), note: PORT.notes[PORT.notes.length - 1], gossip: PORT.rumors.length }; };
    out.one = rest(1, 60); out.five = rest(5, 60); out.top = rest(5, 100);
    p.cargo = {}; out.hungry = rest(1, 60);
    // a famine next door, its news two days short of arriving
    p.cargo = { food: 50 };
    const nb = links(G.sys).map(e => ({ id: e.to, lag: newsLag(e.to, G.sys) })).sort((a, b) => a.lag - b.lag)[0];
    G.events.push({ id: 'test-famine', type: 'famine', sys: nb.id, t: G.day + 2 - nb.lag, dur: EVT.famine.dur, goods: EVT.famine.goods || null, text: 'Famine next door.' });
    const had = Object.keys(G.known).length;
    out.news = rest(5, 60); out.heard = G.known['test-famine'] != null; out.fresh = Object.keys(G.known).length - had; out.hand = ROLES.hand.wage * p.hands;
    return out;
  });
  assert.deepEqual({ days: r.one.days, morale: r.one.morale, wages: r.one.wages, ate: r.one.ate }, { days: 1, morale: 64, wages: r.hand, ate: 1 });
  assert.deepEqual({ days: r.five.days, morale: r.five.morale, wages: r.five.wages, ate: r.five.ate }, { days: 5, morale: 72, wages: 5 * r.hand, ate: 5 });
  assert.equal(r.top.morale, 100, 'morale stops at 100');
  assert.equal(r.hungry.morale, 58, 'a hungry day costs 6 before the leave gives 4');
  assert.match(r.one.note, /^You rest 1 day\./); assert.match(r.five.note, /^You rest 5 days\./);
  assert.ok(r.one.gossip >= 2, 'the cantina has fresh gossip');
  assert.equal(r.heard, true, 'the famine was heard of'); assert.ok(r.fresh >= 1);
  assert.equal(r.news.note, `You rest 5 days. ${r.fresh} new item${r.fresh > 1 ? 's' : ''} of news arrived.`);
});

test('an escort needs a hangar with room and the price of its hull', () => {
  assert.equal(docked('skiff').play(() => PORT.buyCraft()), false, 'a Wren Skiff has no hangar');
  const r = docked('concord').play(() => {
    const h = HULL[G.p.hull].hangar, price = HULL[CRAFT[h[0]].hull].price, out = { room: h[1], price, full: PORT.buyCraft(), aboard: G.p.craft };
    G.p.craft = h[1] - 1; G.p.credits = price - 1; PORT.buyCraft(); out.short = { aboard: G.p.craft, credits: G.p.credits };
    G.p.credits = price; out.bought = PORT.buyCraft(); out.exact = { aboard: G.p.craft, credits: G.p.credits }; out.more = PORT.buyCraft();
    return out;
  });
  assert.deepEqual({ full: r.full, aboard: r.aboard }, { full: false, aboard: r.room });
  assert.deepEqual(r.short, { aboard: r.room - 1, credits: r.price - 1 });
  assert.deepEqual({ bought: r.bought, ...r.exact, more: r.more }, { bought: true, aboard: r.room, credits: 0, more: false });
});

test('recruiting fills only the empty modules of one kind, with this port\'s people, for nothing', () => {
  const r = docked('concord').play(() => {
    const p = G.p, out = { port: PORT.loc.sp }; p.mods.push('barracks', 'habitat', 'habitat'); syncP();
    const now = () => ({ marines: marines(), residents: residents().reduce((a, x) => a + x.n, 0), from: [...new Set(folk().filter(f => f.sp).map(f => f.sp))], notes: PORT.notes.length, credits: p.credits });
    out.empty = now(); PORT.recruit('barracks'); out.manned = now(); PORT.recruit('habitat'); out.settled = now(); out.said = PORT.notes[PORT.notes.length - 1];
    PORT.recruit('habitat'); PORT.recruit('barracks'); out.again = now();
    return out;
  });
  assert.equal(r.port, 'human');
  assert.deepEqual(r.empty, { marines: 0, residents: 0, from: [], notes: r.empty.notes, credits: 10000000 });
  assert.deepEqual(r.manned, { marines: 100, residents: 0, from: ['human'], notes: r.empty.notes + 1, credits: 10000000 });
  assert.deepEqual(r.settled, { marines: 100, residents: 10000, from: ['human'], notes: r.empty.notes + 2, credits: 10000000 });
  assert.match(r.said, /^10,000 Human residents move aboard\./);
  assert.deepEqual(r.again, r.settled, 'nobody is left to recruit, and nothing is said');
});
