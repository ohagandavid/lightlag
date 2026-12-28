'use strict';
// A bounty signed in port: where its pack is put out, what the captain is told, and what
// happens to the pack when she wakes at a station after losing her ship (js/port). Each test is
// named for its rule in tests/stories/raiders-close-to-home.feature. They load only the folders
// up to js/port, with no page, so the board is stood in for by a bounty made here.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

// A new career docked at a port, with a bounty on `where` ('home' for the port's own system,
// 'away' for another) put on the board in place of whatever the board posts.
function signed(where) {
  const g = part('port');
  g.run('beginCareer(21)');
  return g.play(where => {
    const l = PORT.loc, sid = where === 'home' ? l.sys : links(l.sys)[0].to;
    const job = { id: 'test-bounty', type: 'bounty', from: l.id, owner: l.owner, sys: sid, count: 5, pay: 4450, deadline: G.day + 12,
      target: raiderOrg(SYS(sid)), desc: 'Destroy a pack of 5 raiders.' };
    boardJobs = () => [job];
    F.ents = [];
    const ok = PORT.accept(job.id);
    return { ok, sys: SYS(sid).name, notes: PORT.notes.slice(), pack: F.ents.filter(e => e.bounty === job.id).map(e => Math.hypot(e.x, e.y)), ents: F.ents.length };
  }, where);
}

test('Signing a bounty in port in its own system puts its whole pack out at once, 2,500 to 5,000 from the system\'s centre; a bounty on any other system puts nothing out until the ship arrives there', () => {
  const home = signed('home'), away = signed('away');
  assert.equal(home.ok, true); assert.equal(away.ok, true);
  assert.equal(home.pack.length, 5, 'raiders out as it is signed');
  assert.ok(Math.min(...home.pack) >= 2500, `the nearest raider is ${Math.min(...home.pack).toFixed(0)} from the centre`);
  assert.ok(Math.max(...home.pack) <= 5000, `the farthest raider is ${Math.max(...home.pack).toFixed(0)} from the centre`);
  assert.equal(away.pack.length, 0, 'raiders out for a bounty on another system');
});

test('Signing a bounty in port in its own system notes "Bounty target located in <system>, waiting for you to leave the dock. Marked red on radar."', () => {
  const home = signed('home'), away = signed('away');
  assert.ok(home.notes.includes(`Bounty target located in ${home.sys}, waiting for you to leave the dock. Marked red on radar.`), home.notes.join(' / '));
  assert.ok(!away.notes.some(t => /^Bounty target/.test(t)), away.notes.join(' / '));
});

test('Waking at a station after the ship is lost keeps a bounty\'s pack: a marked raider within 2,500 of the dock is moved out to 2,500 to 5,000 from it, and not removed', () => {
  const g = part('port');
  g.run('beginCareer(21)');
  const r = g.play(() => {
    const l = PORT.loc, job = { id: 'test-bounty', type: 'bounty', from: l.id, owner: l.owner, sys: l.sys, count: 5, pay: 4450, deadline: G.day + 12,
      target: raiderOrg(SYS(l.sys)), desc: 'Destroy a pack of 5 raiders.' };
    G.jobs.push(job); job.left = 2;
    const dock = locPos(l, G.day), mark = (x, y) => { const e = spawnNPC(job.target, 'raider', { x, y }); e.bounty = job.id; e.x = x; e.y = y; return e; };
    const near = mark(dock.x + 100, dock.y), far = mark(dock.x + 3000, dock.y); // one beside the dock, one clear of it
    enterSystem = sid => { G.sys = sid; }; // the pack as it stood, so that only the hauler's own doing is seen
    F.dead = true; G.mode = 'fly'; PORT.loc = null;
    PORT.replaceShip();
    return { kept: F.ents.includes(near), farKept: F.ents.includes(far), d: ((w) => Math.hypot(near.x - w.x, near.y - w.y))(locPos(locById(G.p.lastDock), G.day)) };
  });
  assert.equal(r.kept, true, 'the raider beside the dock is still in the system');
  assert.equal(r.farKept, true, 'the raider already clear of the dock is still there');
  assert.ok(r.d >= 2500 && r.d <= 5000, `the raider is ${r.d.toFixed(0)} from the dock`);
});
