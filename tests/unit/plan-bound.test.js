'use strict';
// Plan from the dock, the rule that lives in js/society (tests/stories/plan-from-the-dock.feature,
// rule 3), played with only the folders up to js/society loaded and no page.
//
// What this test asks of the game:
//   jobSystem(j)   the id of the 1 system a contract is bound for: j.sys, or else the system of its
//                  port j.to (ids read "<system>:<place>": what stands before the last ":", worked
//                  out from the id alone, without generating the system)
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

test('A contract is bound for 1 system: the one it names, or else the system of its port', () => {
  const g = part('society');
  const r = g.play(() => {
    const out = { named: {}, ported: {}, both: null, ungenerated: null, board: [] };
    // the system a contract names
    out.named = { survey: jobSystem({ type: 'survey', sys: '-2390.511.0.0' }), bounty: jobSystem({ type: 'bounty', sys: '-1.2.0.3' }) };
    // the system of its port: ids run "<system>:<place>", and a system's id has dots and a minus sign in it
    out.ported = { courier: jobSystem({ type: 'courier', to: '-2387.511.0.0:1' }), tall: jobSystem({ type: 'deliver', to: '-2387.509.-1.1:13' }) };
    // a contract that names a system and has a port is bound for the one it names
    out.both = jobSystem({ type: 'inspect', sys: '-5.5.0.0', loc: '-5.5.0.0:2', to: '-9.9.0.0:4' });
    // the system is read from the id: one that was never generated is found all the same
    out.ungenerated = jobSystem({ type: 'courier', to: 'no-such-system:7' });
    // every contract on the boards round the start, as the board gives it
    genUniverse(21); G = { day: 0, sys: U.start, taken: {}, surveyed: {}, looted: {}, scanned: {}, events: [], known: {}, told: {}, rep: {}, wear: {}, markets: {}, seen: {} };
    for (const sid of region(U.start, 2, 400)) for (const l of settlements(sid)) for (const j of boardJobs(l)) out.board.push({ type: j.type, got: jobSystem(j), want: j.sys != null ? j.sys : j.to ? locById(j.to).sys : null });
    return out;
  });
  assert.deepEqual(r.named, { survey: '-2390.511.0.0', bounty: '-1.2.0.3' }, 'the system a contract names');
  assert.deepEqual(r.ported, { courier: '-2387.511.0.0', tall: '-2387.509.-1.1' }, 'the system of its port');
  assert.equal(r.both, '-5.5.0.0', 'a contract that names a system is bound for that one, whatever its port');
  assert.equal(r.ungenerated, 'no-such-system', 'read from the id, without generating the system');
  assert.ok(r.board.length >= 20, `${r.board.length} contracts on the boards to check`);
  const types = new Set(r.board.map(j => j.type));
  assert.ok(types.has('courier') && (types.has('survey') || types.has('bounty')), `the boards hold contracts of both kinds: ${[...types].join(', ')}`);
  for (const j of r.board) assert.equal(j.got, j.want, `a ${j.type} contract`);
});
