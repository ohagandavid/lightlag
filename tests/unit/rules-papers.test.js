'use strict';
// The captain's papers, one rule at a time: what js/flight works out about a new captain and her
// ship (captainsPapers). Each test is named for its rule, as tests/stories/who-you-are.feature
// words them and tests/stories/rules-one-at-a-time.feature lists them, and plays it directly: a
// career just begun, with the folders up to js/flight loaded and no page.
const assert = require('node:assert/strict');
const { flight, rule: ruleIn } = require('../rules');
const g = flight(), thalm = flight({ seed: 21, species: 'thalm' }), rule = ruleIn(g, thalm);

rule('A new captain\'s papers name her people by its proper name and its common name, with its body, its mass, its size as the encyclopedia gives it, and its 2 traits', () => {
  const read = game => game.play(() => {
    const p = captainsPapers().people;
    return { people: { proper: p.proper, common: p.common, body: p.body, mass: p.mass, size: p.size, traits: p.traits.map(t => ({ name: t.name, desc: t.desc })) },
      means: SP[G.p.sp].traits.map(t => ({ name: TRAITS[t].name, desc: TRAITS[t].desc })) };
  });
  const human = read(g), choir = read(thalm);
  assert.deepEqual(human.people, { proper: 'Human', common: 'humanoids', body: 'Featherless biped, warm-blooded', mass: 70, size: 'a height of 1.7 m', traits: human.means });
  assert.deepEqual(human.people.traits.map(t => t.name), ['Adaptable', 'Twice-risen']);
  // another people, whose size is not a height
  assert.deepEqual(choir.people, { proper: 'Thalm', common: 'choirfish', body: 'Finned swimmer that steers by song', mass: 180, size: 'a length of 2.6 m', traits: choir.means });
  assert.deepEqual(choir.people.traits.map(t => t.name), ['Hail-first', 'Post-scarcity']);
  // every people's size: no figure or note the codex gives is lost, and none is said twice
  const sizes = g.play(() => MAJOR.map(id => {
    G.p.sp = id;
    return { id, height: SP[id].height, note: SP[id].sizeNote || '', size: captainsPapers().people.size };
  }));
  assert.equal(sizes.length, 26);
  for (const s of sizes) {
    const metres = [...s.size.matchAll(/([\d.]+) m\b/g)].map(m => +m[1]);
    assert.equal(metres.filter(m => m === s.height).length, 1, `${s.id}: the height of ${s.height} m, once, in "${s.size}"`);
    assert.ok(s.size.includes(s.note), `${s.id}: "${s.note}" in "${s.size}"`);
  }
  // a note that is another measurement follows the height
  const sizeOf = id => sizes.find(s => s.id === id).size;
  assert.equal(sizeOf('enneth'), 'a height of 0.9 m (a span of 2.2 m)');
  assert.equal(sizeOf('sessari'), 'a height of 1.1 m (a 30 kg frond in a brine tank, riding a 90 kg wheeled robot)');
});

rule('A new captain\'s papers name the civilisation she belongs to, her standing with it, which is Neutral (10), and the port and the system she starts at', () => {
  // the port is the settlement newGame() gives the career, begun again here to be handed it
  for (const [game, cfg] of [[g, 21], [thalm, { seed: 21, species: 'thalm' }]]) {
    const r = game.play(cfg => {
      const st = newGame(cfg), p = captainsPapers();
      return { got: { civ: p.civ, standing: p.standing, port: p.port, kind: p.kind, system: p.system },
        want: { civ: U.homeCiv.name, port: st.sname, kind: locType(st), system: SYS(st.sys).name } };
    }, cfg);
    assert.deepEqual(r.got, Object.assign({ standing: 'Neutral (10)' }, r.want));
  }
});

rule('A new captain\'s papers give her ship as a Wren Skiff by Halvorsen Yards, paid off, mostly, with 60 armour, 40 shield, a hold of 20, 1 weapon mount fitted with a Pulse Laser, 3 berths, and 1 deckhand at 5 cr a day', () => {
  const s = g.play(() => captainsPapers().ship);
  assert.deepEqual({ hull: s.hull, builder: s.builder, paid: s.paid }, { hull: 'Wren Skiff', builder: 'Halvorsen Yards', paid: 'Paid off. Mostly.' });
  assert.deepEqual({ armor: s.armor, shield: s.shield, hold: s.hold }, { armor: 60, shield: 40, hold: 20 });
  assert.deepEqual({ mounts: s.mounts, weapons: s.weapons }, { mounts: 1, weapons: ['Pulse Laser'] });
  assert.deepEqual({ berths: s.berths, hands: s.hands, wage: s.wage }, { berths: 3, hands: 1, wage: 5 });
});

rule('Working out the papers changes nothing in the career', () => {
  const r = g.play(() => {
    const career = () => JSON.stringify({ G, F, PORT });
    const before = career(); captainsPapers(); captainsPapers();
    return { before, after: career() };
  });
  assert.equal(r.after, r.before);
});
