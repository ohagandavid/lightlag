'use strict';
// Flight: a bounty's pack of raiders, put out where the contract says they are.
// A pack's middle, 2,800 to 4,700 from `from` (a point, the system's centre by default): each raider
// is within 200 of it on each axis, so every one is 2,500 to 5,000 from `from`.
function packMiddle(from = { x: 0, y: 0 }) {
  const a = R.range(0, TAU), d = R.range(2800, 4700);
  return { x: from.x + Math.cos(a) * d, y: from.y + Math.sin(a) * d };
}
const inPack = m => ({ x: m.x + R.range(-200, 200), y: m.y + R.range(-200, 200) });
// Puts out the raiders a bounty still owes in the system the ship is in, as one group 2,500 to 5,000
// from its centre, each marked for the contract. Returns how many were put out.
function putOutPack(j) {
  const m = packMiddle(), n = j.left;
  for (let i = 0; i < n; i++) { const e = spawnNPC(j.target || 'raider', 'raider', inPack(m)); e.bounty = j.id; e.name = `${e.name} [bounty]`; }
  return n;
}
// Moves the marked raiders within 2,500 of `from` out together, to one middle 2,800 to 4,700 from it.
function movePackOut(from) {
  const m = packMiddle(from);
  for (const e of F.ents) if (e.bounty && hyp(e.x - from.x, e.y - from.y) < 2500) Object.assign(e, inPack(m));
}
// Entering a system: every bounty on it that is still open puts out what it is still owed.
function bountyPacks(sid) {
  const s = SYS(sid);
  for (const j of G.jobs) {
    if (j.type !== 'bounty' || j.sys !== sid || G.day > j.deadline) continue;
    if (j.left == null) j.left = j.count;
    if (j.left <= 0) continue;
    const first = !j.spawned; j.spawned = true;
    putOutPack(j);
    msg(first ? `Bounty target located in ${s.name}. Marked red on radar.` : `Bounty target still in ${s.name}: ${j.left} left. Marked red on radar.`, '#ff9a7a');
  }
}
