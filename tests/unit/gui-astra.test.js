'use strict';
// How Astra paints, rules 7 to 12 of tests/stories/two-looks.feature, each test titled with the rule's own
// sentence. They load the page on a canvas that hands the painters real pixels (load({ pixels: true }), see
// tests/harness.js): without one Astra skips its surfaces and nothing of them could be read. Worlds are set
// in the system the game's own way (a location in the system's list, a ship in F.ents) and drawn by the game's
// own drawWorld(), and the rules are read from the pixels painted and the calls the canvas was given.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

const LOOKS = ['astra', 'classic'];
const SIZE = 128; // a world of radius 30 is painted 128 pixels across, the least these tests need

function open(look = 'astra') {
  const g = load({ pixels: true, width: 1200, height: 700 });
  g.run(`startNew(424242); ACT.undock(); ACT.graphics(${JSON.stringify(look)}); F.ents = []; F.roids = []; F.parts = []`);
  return g;
}
const nothingWrong = (g, what) => { assert.deepEqual(g.slips, [], `${what}: slips`); assert.deepEqual(g.errors, [], `${what}: errors`); };
// The system with only these locations in it, a star or none, the camera at (cx, cy), and the world drawn once.
function draw(g, { locs = [], star = true, suns, cx = 0, cy = 0, belts = [], rogue = false, nebName = null } = {}) {
  g.run(`(() => {
    const s = SYS(G.sys), locs = ${JSON.stringify(locs)};
    window.__real = window.__real || { locs: s.locs, belts: s.belts, star: s.star, suns: s.suns, rogue: s.rogue, nebName: s.nebName };
    locs.forEach((l, i) => Object.assign(l, { id: 'stage:' + i, sys: G.sys, name: l.name || 'Stage ' + i }));
    for (const l of locs) if (l.link) l.links = [SYS(G.sys).locs.find(x => x.type === 'gate').links[0]];
    s.rogue = ${rogue}; s.nebName = ${JSON.stringify(nebName)};
    s.locs = locs; s.belts = ${JSON.stringify(belts)};
    s.star = ${star ? 'true' : 'null'}; s.suns = ${JSON.stringify(suns || null)} || (s.star ? [{ st: ${JSON.stringify({ ...SUNS.G })}, r: 0, a0: 0, w: 0 }] : []);
    if (s.star) s.star = s.suns[0].st;
    P.x = ${cx}; P.y = ${cy}; P.vx = P.vy = 0;
    drawWorld();
  })()`);
}
// Puts the system as the game made it back.
const restore = g => g.run('Object.assign(SYS(G.sys), window.__real)');
const SUNS = { G: { cls: 'G', name: 'Yellow dwarf', c: '#ffd27a', r: 60, m: 1 } };
// A sun of each of the 11 classes, drawn no larger than 100 so that its picture is the small one.
const sunsOf = g => g.run('Object.keys(STARCLASS).map(k => ({ st: Object.assign({}, STARCLASS[k], { cls: k, r: Math.min(STARCLASS[k].r, 100) }), r: 0, a0: 0, w: 0 }))');
const world = (kind, seed, x, y, more = {}) => ({ type: 'planet', kind, seed, radius: 30, tilt: 0.3, fixed: { x, y }, hazard: 0, ...more });
// What was painted SIZE pixels across: the surfaces of worlds.
const surfaces = g => g.painted.filter(i => i.width === SIZE && i.height === SIZE);
const same = (a, b) => Buffer.compare(Buffer.from(a.data.buffer), Buffer.from(b.data.buffer)) === 0;
const lit = img => img.data.some(v => v);
const view = g => g.run('({ w: VW, h: VH, z: CAM.z })');

test('A world\'s surface is painted from its kind and its seed: painted twice it is the same picture, and 2 worlds of one kind with different seeds differ', () => {
  const g = open();
  const paint = (kind, seed) => {
    g.run('astraTextures.clear()'); g.painted.length = 0;
    draw(g, { locs: [world(kind, seed, 600, 0)] });
    const s = surfaces(g); assert.equal(s.length, 1, `${kind} ${seed} painted once`); assert.ok(lit(s[0]), 'something is painted');
    return s[0];
  };
  for (const kind of ['temperate', 'gas', 'volcanic']) {
    const a = paint(kind, 7);
    g.run('for (let i = 0; i < 50; i++) R.f()'); // the dice have rolled on, and are no part of the picture
    const b = paint(kind, 7), other = paint(kind, 8);
    assert.ok(same(a, b), `${kind}: the same world painted twice is the same picture`);
    assert.ok(!same(a, other), `${kind}: another seed is another picture`);
  }
  assert.ok(!same(paint('barren', 7), paint('frozen', 7)), 'another kind is another picture');
  nothingWrong(g, 'surfaces');
});

test('A surface is painted once, the first time it is drawn, and drawn from the kept picture after that', () => {
  const g = open();
  g.run('astraTextures.clear(); window.__kept = astraTextures'); g.painted.length = 0;
  const key = `world:barren:41:${SIZE}`;
  let buffers = 0;
  const frame = () => {
    g.calls.length = 0; draw(g, { locs: [world('barren', 41, 600, 0)] });
    buffers += g.calls.filter(c => c[0] === 'createImageData' && c[1][0] === SIZE).length;
    return g.calls.filter(c => c[0] === 'drawImage').map(c => c[1][0]);
  };
  assert.equal(g.window.__kept.has(key), false, 'not before it is first drawn');
  const first = frame();
  assert.equal(surfaces(g).length, 1, 'painted at the first draw');
  const kept = g.window.__kept.get(key);
  assert.ok(kept, 'and kept');
  assert.ok(first.includes(kept), 'the first draw shows it');
  for (let i = 0; i < 3; i++) assert.ok(frame().includes(kept), 'later draws show the picture kept');
  assert.equal(surfaces(g).length, 1, 'and paint nothing more');
  assert.equal(buffers, 1, 'no second buffer was made for it');
  nothingWrong(g, 'kept');
});

test('At most 24 painted surfaces are kept, and the 25th takes the place of the one longest undrawn', () => {
  const g = open();
  g.run('astraTextures.clear(); window.__kept = astraTextures');
  const keyOf = seed => `world:barren:${seed}:${SIZE}`, kept = () => [...g.window.__kept.keys()];
  const show = seed => draw(g, { locs: [world('barren', seed, 600, 0)] });
  let seed = 1;
  while (g.window.__kept.size < 24) { show(seed++); assert.ok(g.window.__kept.size <= 24); }
  const first = keyOf(1), longest = keyOf(2);
  assert.equal(kept().length, 24);
  assert.ok(kept().includes(first) && kept().includes(longest));
  // the first painted is drawn again: it is no longer the one longest undrawn, the second painted is
  show(1);
  assert.equal(g.window.__kept.size, 24);
  const before = kept();
  show(100); // the 25th world
  assert.equal(g.window.__kept.size, 24, 'no more than 24 are kept');
  assert.ok(kept().includes(keyOf(100)), 'the newcomer is kept');
  assert.ok(kept().includes(first), 'the first painted, drawn again since, stays');
  assert.ok(!kept().includes(longest), 'the one longest undrawn goes');
  assert.deepEqual(before.filter(k => !kept().includes(k)), [longest], 'and only that one');
  // many more worlds, and the number never passes 24
  for (let i = 0; i < 12; i++) { show(200 + i); assert.ok(g.window.__kept.size <= 24); }
  nothingWrong(g, 'cap');
});

test('Classic paints none of Astra\'s surfaces', () => {
  const g = open('classic');
  g.run('astraTextures.clear()'); g.painted.length = 0; g.calls.length = 0;
  const suns = sunsOf(g);
  draw(g, { locs: [world('temperate', 3, 600, 0, { ring: true, settle: true, sname: 'Ring', owner: g.run('U.homeCiv.id') }), world('gas', 4, 300, 0, { ring: true }),
    { type: 'station', radius: 40, seed: 9, fixed: { x: -300, y: 0 } }], suns: [suns[0]] });
  for (const u of suns) draw(g, { suns: [u] });
  draw(g, { star: false, locs: [world('icegiant', 5, 300, 0, { ring: true })] });
  assert.equal(g.painted.length, 0, 'no picture is painted');
  assert.equal(g.calls.filter(c => c[0] === 'createImageData').length, 0, 'no pixel buffer is made');
  assert.equal(g.run('astraTextures.size'), 0, 'none is kept');
  // while Astra, shown the same, does
  g.run("ACT.graphics('astra')");
  draw(g, { locs: [world('temperate', 3, 600, 0)] });
  assert.ok(g.painted.length > 0 && g.run('astraTextures.size') > 0, 'Astra paints');
  nothingWrong(g, 'Classic');
});

test('A world\'s lit side faces the centre of its system in both looks, and a rogue planet has no lit side', () => {
  // the lit side is a direction on the screen, from the world towards the centre of its system, which is
  // atan2(-y, -x) of the world's place there
  const SPOTS = [[2000, 0], [0, 2000], [-1500, 1500], [1400, -1700]];
  const read = (look, [x, y], rogue = false) => {
    const g = open(look);
    g.run('astraTextures.clear()');
    const cam = [x + 500, y - 300]; // the camera is off the world, so nothing else is drawn at its place
    g.calls.length = 0;
    draw(g, { star: !rogue, locs: [world('barren', 5, x, y)], cx: cam[0], cy: cam[1] });
    const { w, h, z } = view(g), sx = w / 2 + (x - cam[0]) * z, sy = h / 2 + (y - cam[1]) * z, rr = 30 * z;
    const near = (a, b) => Math.abs(a - b) < 1e-6;
    let angle = null, glows = 0;
    g.calls.forEach(([name, a], i) => {
      if (look === 'astra') {
        // the rotation made after the translation to the world's place
        if (name === 'translate' && near(a[0], sx) && near(a[1], sy) && angle === null) angle = g.calls.slice(i).find(c => c[0] === 'rotate')[1][0];
        if (name === 'createRadialGradient' && near(a[0], 0.82) && near(a[1], 0) && near(a[3], 0.82) && near(a[5], 0.89)) glows++;
      } else if (name === 'createRadialGradient' && near(a[2], rr * 0.2) && near(a[5], rr * 2.1)) {
        angle = Math.atan2(a[1] - sy, a[0] - sx); glows++;
      }
    });
    const night = g.painted.some(i => i.width === 640 && i.height === 640);
    nothingWrong(g, `${look} at ${x},${y}`);
    return { angle, glows, night };
  };
  for (const look of LOOKS) {
    for (const [x, y] of SPOTS) {
      const r = read(look, [x, y]), want = Math.atan2(-y, -x);
      assert.ok(r.angle !== null, `${look} ${x},${y}: the world's lit side was found`);
      assert.ok(Math.abs(Math.atan2(Math.sin(r.angle - want), Math.cos(r.angle - want))) < 1e-9, `${look} at ${x},${y}: faces ${want.toFixed(3)} and not ${r.angle}`);
      assert.equal(r.glows, 1, `${look}: one lit side`);
      if (look === 'astra') assert.equal(r.night, true, 'and a night side is painted');
    }
    // a rogue planet: no sun, no lit side, no shadow of one
    const r = read(look, SPOTS[0], true);
    assert.equal(r.glows, 0, `${look}: a rogue planet has no lit side`);
    assert.equal(r.night, false, `${look}: and no night side is painted for it`);
  }
});

// Everything the game has to draw, set before the camera in turn and drawn by the game's own drawWorld, frame,
// and title screen, in the look given.
function drawEverything(look) {
  const g = open(look), seen = [];
  const done = what => { nothingWrong(g, `${look}: ${what}`); seen.push(what); };
  const ALL = 'Object.keys(STARCLASS)';
  const gate = g.run("(() => { const l = SYS(G.sys).locs.find(x => x.type === 'gate'); return { cls: l.cls, links: l.links }; })()");
  // the 11 kinds of sun, each alone at the centre, and the far star of a group
  for (const u of sunsOf(g)) {
    draw(g, { suns: [u], star: true, locs: [], cx: 150, cy: 0 });
    if (u.st.cls === 'BH' || u.st.cls === 'NS') { // a ship at the edge of the well reads the no-go ring's label
      draw(g, { suns: [u], star: true, locs: [], cx: g.run('noGoR(wellOf(SYS(G.sys)), P.st.acc)'), cy: 0 });
      assert.ok(g.run('F.ring') > 0, 'the well\'s ring is drawn');
    }
  }
  assert.equal(g.run(`${ALL}.length`), 11);
  seen.push('suns');
  draw(g, { locs: [{ type: 'farstar', fixed: { x: 900, y: 0 }, radius: 40, days: 4, name: 'Far', sun: SUNS.G, centre: { x: 900, y: 0 }, links: [] }], cx: 300, cy: 0 });
  done('a far star');
  // the 9 kinds of planet in a row, one ringed and one settled
  const kinds = g.run('Object.keys(PK)'); assert.equal(kinds.length, 9);
  const owner = g.run('U.homeCiv.id');
  const row = kinds.map((k, i) => world(k, 10 + i, -450 + i * 110, 300, { ring: k === 'icegiant', settle: k === 'temperate' || k === 'desert', sname: 'Home', owner: k === 'desert' ? undefined : owner }));
  draw(g, { locs: row, cx: 0, cy: 300 });
  draw(g, { locs: row.concat([world('barren', 3, 0, 380, { moon: true, radius: 16 })]), cx: 0, cy: 300 });
  done('planets');
  // a rogue planet, settled and not, of a ringless kind and a ringed one
  draw(g, { star: false, rogue: true, nebName: 'Veil', locs: [world('gas', 31, -150, 0, { ring: true }), world('barren', 32, 100, 0, { settle: true, sname: 'Cold', owner }), world('volcanic', 33, 250, 0),
    world('toxic', 34, 700, 0), world('frozen', 35, -50, 100, { settle: true, sname: 'Dark', owner: undefined })], cx: 0, cy: 0 });
  draw(g, { star: false, rogue: true, locs: [world('toxic', 34, 700, 0)], cx: 0, cy: 0 }); // another, past the edge of the screen
  done('a rogue planet');
  // the 10 kinds of structure
  const kindsOf = ['station', 'concourse', 'oneill', 'carrier', 'outpost', 'derelict', 'anomaly', 'node', 'gatehalf', 'gate'];
  const built = kindsOf.concat(['carrier', 'carrier']).map((type, i) => ({ type, radius: 40, seed: 5 + i, fixed: { x: -660 + i * 110, y: 0 }, cls: gate.cls, links: gate.links, sp: ['kesh', 'oru', 'thalm', 'human'][i % 4], owner: i % 2 ? owner : undefined, name: type }));
  built.forEach(l => { if (l.type === 'gatehalf') delete l.seed; });
  g.run('F.t = 0.4'); // the beacon of a derelict that is lit
  draw(g, { locs: built, cx: 0, cy: 0 });
  g.run('G.grav = false'); draw(g, { locs: built, cx: 0, cy: 0 }); g.run('G.grav = true');
  // gates as sound, failing, and collapsed as their links are
  const to = gate.links[0];
  for (const cond of [0.9, 0.4, 0.2, 0]) {
    g.run(`(() => { const L = linkBetween(G.sys, ${JSON.stringify(to)}), was = G.wear[L.key] || 0; G.wear[L.key] = was + linkCond(L.key) - ${cond}; })()`);
    draw(g, { locs: built.filter(l => l.type === 'gate'), cx: 100, cy: 0 });
  }
  g.run(`G.wear[linkBetween(G.sys, ${JSON.stringify(to)}).key] = 0`);
  done('structures');
  // a belt, and asteroids of every kind
  g.run("runCheat('spawn asteroids')");
  assert.ok(g.run('F.roids.length') > 0);
  g.run(`const kinds = Object.keys(ROID); F.roids.forEach((r, i) => { r.type = kinds[i % kinds.length]; r.x = P.x + (i - 5) * 70; r.y = P.y + 150 + (i % 3) * 60; r.r = i % 2 ? 40 : 6; })`);
  draw(g, { locs: [], belts: [{ r: 700 }], cx: 0, cy: 0 });
  g.run('F.roids = []');
  done('a belt');
  // a ship of each of the 18 outlines, engines lit and burning, some struck with a shield up
  const shapes = g.run('Object.keys(SHAPES)'); assert.equal(shapes.length, 18);
  g.run(`F.ents = Object.keys(SHAPES).map((shape, i) => Object.assign({}, P, { x: -480 + i * 56, y: 100, a: i * 0.4, size: 14, thr: true, burn: i % 2 === 0, hitT: i % 4 === 0 ? 1 : 0, shield: 5, fac: i % 2 ? 'human' : 'kesh',
      h: Object.assign({}, HULLS.find(h => h.shape === shape) || { shape, col: '#8cf' }) }));
    F.ents.filter(e => e.h.shape === 'ray' || e.h.shape === 'worm').forEach(e => { e.fac = 'fauna'; });`);
  draw(g, { locs: [], cx: 0, cy: 0 });
  // her own ship with strafe and forward engines fitted and firing
  g.run("runCheat('hull lancer'); P.side = true; P.retro = true; P.sideOn = 1; P.retroOn = true; F.ents = []");
  draw(g, { locs: [], cx: 0, cy: 0 });
  g.run("P.sideOn = -1; P.retroOn = false"); draw(g, { locs: [], cx: 0, cy: 0 });
  g.run("runCheat('hull skiff'); P.side = P.retro = false; P.sideOn = P.retroOn = 0");
  g.run('F.ents = []');
  done('18 outlines');
  // a fight: three raiders close in, missiles and flak and the pulse of a hit in the air, and the pilot firing
  restore(g);
  g.run("runCheat('invincible'); runCheat('spawn raider'); runCheat('spawn raider'); runCheat('spawn raider'); runCheat('salvo 2'); P.a = 0");
  g.run(`F.picks.push({ x: P.x + 80, y: P.y + 60, g: 'ore' }); F.tracers.push({ x1: P.x, y1: P.y, x2: P.x + 90, y2: P.y + 40 });
    F.parts.push({ x: P.x + 40, y: P.y, vx: 0, vy: 0, life: 1, max: 1, col: '#ff9', s: 30, ring: true }); INPUT.k.Space = true; INPUT.mouseAim = true; INPUT.mx = 900; INPUT.my = 200; F.shake = 4; F.flash = 0.3`);
  g.frames(60, 50);
  // what is in the air at the last: a missile burning and one coasting, a bolt homing and one not, flak, a pickup, and the beacon of an escape pod
  g.run(`F.mis.push({ x: P.x + 90, y: P.y, vx: 50, vy: 0, size: 'heavy', col: '#f88', burnT: 1, own: P, tgt: P }, { x: P.x + 90, y: P.y + 40, vx: 0, vy: 30, size: 'light', col: '#f88', burnT: 0, own: P, tgt: null });
    F.shots.push({ x: P.x + 20, y: P.y + 20, vx: 300, vy: 0, col: '#ff8', w: { homing: true } }, { x: P.x + 40, y: P.y - 20, vx: 300, vy: 0, col: '#8ff', w: {} });
    F.picks.push({ x: P.x + 80, y: P.y + 60, g: 'artifact' }, { x: P.x - 80, y: P.y + 60, g: 'ore' });
    F.tracers.push({ x1: P.x, y1: P.y, x2: P.x + 90, y2: P.y + 40 }); F.t = 0.2; drawWorld(); F.t = 0.7; drawWorld()`);
  done('what is in the air');
  g.run('F.ents.length = 0; F.dead = true; F.pod = { x: P.x + 50, y: P.y, a: 0.4 }; F.t = 0.2; drawWorld(); F.t = 0.7; drawWorld(); F.dead = false; F.pod = null; F.shake = 0; F.flash = 0');
  done('an escape pod');
  assert.ok(g.run('F.shots.length + F.mis.length') > 0, 'something is in the air');
  g.run('INPUT.k.Space = false; INPUT.mouseAim = false');
  done('a fight');
  // a crossing
  g.run('F.ents = []; F.shots = []; F.mis = []; const gt = SYS(G.sys).locs.find(x => x.type === "gate"); jump(gt)');
  assert.ok(g.run('!!F.transit'), 'the crossing began');
  g.frames(30, 50);
  assert.ok(g.run('F.transit.t > 0.8 && F.transit.t < 4'), 'the ship is in the throat of the gate');
  g.run('F.transit.t = 0.5; drawTransit(); F.transit.t = 4.8; drawTransit(); F.transit.hyper = true; F.transit.t = 2; drawTransit()');
  done('a crossing');
  g.run('finishTransit()');
  // the gate map
  g.run('F.transit = null'); g.window.dispatchEvent(new g.window.KeyboardEvent('keydown', { code: 'KeyM' }));
  assert.ok(g.run('mapOn()'), 'the map is open');
  g.frames(3, 50);
  g.window.dispatchEvent(new g.window.KeyboardEvent('keydown', { code: 'KeyM' }));
  done('the gate map');
  g.close();
  // and the title screen, in the look kept by the browser
  for (const width of [1200, 800]) { // and on a screen too narrow for the planet to stand beside the title
    const t = load({ pixels: true, width, height: 700 });
    t.store['lightlag.graphics'] = look; t.run('readGraphics(); UI.intro()');
    t.frames(3, 50);
    nothingWrong(t, `${look}: the title screen`); t.close();
  }
  return seen;
}

test('Each look draws the 11 kinds of sun, the 9 kinds of planet, a ringed planet, a settled planet, a rogue planet, the 10 kinds of structure, a belt, the 18 ship outlines, a fight, a crossing, the gate map, and the title screen with nothing the canvas would refuse and no error', () => {
  for (const look of LOOKS) {
    assert.deepEqual(drawEverything(look), ['suns', 'a far star', 'planets', 'a rogue planet', 'structures', 'a belt', '18 outlines', 'what is in the air', 'an escape pod', 'a fight', 'a crossing', 'the gate map'], look);
  }
});
