'use strict';
// The galaxy creator: gated systems, made cell by cell as they are needed.
const CELL = 10, LINK_MAX = 25, RING = 3; // ly. Gate links never exceed LINK_MAX; RING * CELL >= LINK_MAX.
// Each cell holds a Poisson number of gated systems drawn from the local density,
// plus (rarely) gated rogue planets. Ids are "cx.cy.cz.i".
function cellNodes(cx, cy, cz) {
  const key = cx + '.' + cy + '.' + cz; let c = U.cells.get(key); if (c) return c;
  const rho = posInfo((cx + 0.5) * CELL, (cy + 0.5) * CELL, (cz + 0.5) * CELL).rho, gd = gatedDensity(rho), V = CELL ** 3;
  const r = RNG(hash32(U.seed, 'c', key)), n = Math.min(40, poisson(r, gd * V)), nr = poisson(r, gd * U.rogueFrac * V), cls = gateClass(rho);
  const lcap = clamp(2.4 * Math.pow(Math.max(gd, 1e-9), -1 / 3), 6, LINK_MAX); // links stay short where systems crowd
  c = [];
  for (let i = 0; i < n + nr; i++) {
    const rogue = i >= n;
    c.push({ id: key + '.' + i, cell: [cx, cy, cz], x: (cx + r.f()) * CELL, y: (cy + r.f()) * CELL, z: (cz + r.f()) * CELL, rogue, rho, cls: rogue ? Math.min(cls, 2) : cls, seed: r.int(1, 2e9), cap: lcap, sp: Math.pow(Math.max(gd, 1e-9), -1 / 3),
      k: rogue ? (r.chance(0.07) ? r.int(4, 6) : r.int(1, 2)) : cls === 3 ? r.int(5, 6) : cls === 2 ? 4 : r.chance(0.3) ? 2 : 3 });
  }
  if (U.void) for (const n of c) if (dist3(n, U.void) < U.void.R) n.voided = true; // the dark round the deep cylinder (capital.js)
  if (U.cells.size > 60000) U.cells.clear(); // stubs keep their own data; cells regenerate identically
  U.cells.set(key, c); return c;
}
function stub(id) {
  if (id[0] === 'd') { const n = U.deep && U.deep[id]; if (!n) throw new Error('no such system ' + id); return n; }
  const p = id.split('.'), c = cellNodes(+p[0], +p[1], +p[2]), n = c[+p[3]];
  if (!n) throw new Error('no such system ' + id);
  return n;
}
const SHELLS = Array.from({ length: 7 }, (_, ring) => { const o = []; for (let dx = -ring; dx <= ring; dx++) for (let dy = -ring; dy <= ring; dy++) for (let dz = -ring; dz <= ring; dz++) if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) === ring) o.push(dx, dy, dz); return o; });
function forShell(cx, cy, cz, ring, fn) {
  const o = SHELLS[ring];
  for (let i = 0; i < o.length; i += 3) { const c = cellNodes(cx + o[i], cy + o[i + 1], cz + o[i + 2]); for (let j = 0; j < c.length; j++) if (!c[j].voided) fn(c[j]); }
}
function nearestNode(x, y, z, maxRing, pred = () => true) {
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL), p = { x, y, z };
  let best = null, bd = Infinity;
  for (let ring = 0; ring <= maxRing; ring++) {
    forShell(cx, cy, cz, ring, b => { const d = dist3(p, b); if (d < bd && pred(b)) { bd = d; best = b; } });
    if (best && bd <= ring * CELL) break;
  }
  return best;
}
