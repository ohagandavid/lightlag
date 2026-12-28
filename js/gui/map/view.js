'use strict';
// GUI: the gate map: how it is turned, zoomed, and picked from.
// One view at two scales, always centred on your own system and turning about it. Far out
// (MAP.u = 0) you see the whole galaxy with your gate network as a speck in it; close in
// (MAP.u = 1) you see the gate network itself. Between them the two cross-fade, so the
// network stays connected to the galaxy it sits in. Wheel or + − moves along the scale;
// Tab glides to either end. Past the Gate Network the wheel and + − keep zooming in (MAP.zoom,
// a quarter closer a notch) until the view reaches a quarter beyond your farthest gate
// neighbour, never closer than 5 ly round you: a limit in light-years, so it is the same
// neighbourhood on every screen.
// sens: radians turned per pixel dragged (halved from 0.008 so a sliver view turns slowly).
// R: the map's orientation, a rotation matrix whose rows are the screen's right, down and
// toward-the-viewer axes in galaxy coordinates. It turns freely about the captain's own system.
const MAP = { sel: null, hover: null, offers: new Map(), u: 1, zoom: 1, goal: null, R: null, turned: [0, 0, 0], drag: null, proj: [], cache: null, sens: 0.002 };
// The starting view: turned half a radian, tipped 0.75 radians from straight down on the galactic plane.
function mapOrient(yaw = -0.5, pitch = 0.75) {
  const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return [[c, -s, 0], [s * cp, c * cp, -sp], [s * sp, c * sp, cp]];
}
MAP.R = mapOrient();
// Whether the map is showing. In flight G.mode is 'map'; at a berth G.mode stays 'dock' (she is docked, and
// nothing in the game may think she has cast off) and UI.mapFrom holds what she left (js/gui/map/over.js).
const mapOn = () => G.mode === 'map' || !!UI.mapFrom;
const mapHome = () => { MAP.R = mapOrient(); MAP.turned = [0, 0, 0]; };
// Turns the map about one of the screen's own axes, like a trackball: ax 0 tips it (positive:
// the near side swings down), ax 1 turns it (positive: the near side swings right), ax 2 rolls
// it (positive: anticlockwise). No stops: it can go right over and upside down.
function mapTurn(ax, ang) {
  if (!ang) return;
  const R = MAP.R, c = Math.cos(ang), s = Math.sin(ang), [i, j] = ax === 0 ? [1, 2] : ax === 1 ? [0, 2] : [0, 1];
  const a = R[i], b = R[j];
  R[i] = a.map((v, k) => c * v + s * b[k]); R[j] = b.map((v, k) => -s * a[k] + c * v);
  // keep it a true rotation as small errors build up (Gram-Schmidt, third row the cross product)
  const n = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const r0 = n(R[0]), d = dot(r0, R[1]), r1 = n(R[1].map((v, k) => v - d * r0[k]));
  MAP.R = [r0, r1, [r0[1] * r1[2] - r0[2] * r1[1], r0[2] * r1[0] - r0[0] * r1[2], r0[0] * r1[1] - r0[1] * r1[0]]];
  MAP.turned[ax] += ang;
}
const MAP_HOPS = 7;
function mapData() {
  const c = MAP.cache;
  if (c && c.sys === G.sys && c.u === U) return c;
  const nodes = region(G.sys, MAP_HOPS, 450), o = stub(G.sys);
  let maxD = 8; for (const id of nodes) maxD = Math.max(maxD, dist3(stub(id), o));
  // background stars without gates, from the same density model
  const field = [], R0 = Math.min(60, maxD * 1.1), n = Math.ceil(R0 / CELL);
  const ox = Math.floor(o.x / CELL), oy = Math.floor(o.y / CELL), oz = Math.floor(o.z / CELL);
  for (let dx = -n; dx <= n; dx++) for (let dy = -n; dy <= n; dy++) for (let dz = -n; dz <= n; dz++) {
    const cx = ox + dx, cy = oy + dy, cz = oz + dz, r = RNG(hash32(U.seed, 'f', cx, cy, cz)), rho = posInfo((cx + 0.5) * CELL, (cy + 0.5) * CELL, (cz + 0.5) * CELL).rho;
    for (let k = Math.min(3, poisson(r, rho * CELL ** 3 * 0.02)); k > 0; k--) field.push({ x: (cx + r.f()) * CELL, y: (cy + r.f()) * CELL, z: (cz + r.f()) * CELL, b: r.range(0.15, 0.5) });
  }
  if (!U.galPts) U.galPts = sampleGalaxy(U.gal, 9000, RNG(hash32(U.seed, 'pts')));
  let nbD = 0; for (const e of links(G.sys)) nbD = Math.max(nbD, dist3(stub(e.to), o));
  return (MAP.cache = { sys: G.sys, u: U, nodes, set: new Set(nodes), maxD, nbD, near: nearSet(), field });
}
function mapXf() {
  const side = VW > 900 ? 360 : 0, w = VW - side, h = VH;
  return { cx: w / 2, cy: h / 2 + 20, s: Math.min(w, h) * 0.42 };
}
function proj3(dx, dy, dz, k, cx, cy) {
  const [a, b, c] = MAP.R;
  return { x: cx + (a[0] * dx + a[1] * dy + a[2] * dz) * k, y: cy + (b[0] * dx + b[1] * dy + b[2] * dz) * k, d: c[0] * dx + c[1] * dy + c[2] * dz };
}
const mapSmooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// Pixels per light-year, interpolated on a log scale from the whole galaxy (u = 0) to the gate network (u = 1).
function mapK(t, D) { const kG = t.s / (U.gal.R * 1.15), kL = t.s / D.maxD; return kG * Math.pow(kL / kG, MAP.u) * MAP.zoom; }
// How much closer than the Gate Network the map may zoom: until it shows a quarter beyond
// your farthest gate neighbour, and never closer than 5 ly round you.
const MAP_STEP = 1.25;
function mapZoomMax(D = mapData()) { return Math.max(1, D.maxD / Math.max(5, D.nbD * 1.25)); }
// One notch of the wheel or one press of + −: dir +1 in, -1 out; du, the step along the scale
// from the galaxy to the Gate Network. In from the Gate Network zooms closer; out from close
// in comes back to the Gate Network before it fades out to the galaxy.
function mapZoomStep(dir, du) { mapZoomBy(dir, du); }
// The same, by part of a notch (n notches, + in), for a stick held over several frames.
function mapZoomBy(n, du) {
  MAP.goal = null;
  if (n > 0 && MAP.u >= 1) MAP.zoom = Math.min(mapZoomMax(), MAP.zoom * Math.pow(MAP_STEP, n));
  else if (n < 0 && MAP.zoom > 1) { MAP.zoom /= Math.pow(MAP_STEP, -n); if (MAP.zoom < 1 + 1e-6) MAP.zoom = 1; }
  else MAP.u = clamp(MAP.u + n * du, 0, 1);
}
// The view the map is in, or gliding to: 1 the Gate Network, 0 the Whole Galaxy. Tab turns
// back from where the map is heading, so a quick second press reverses the glide.
function mapView() { return MAP.goal != null ? MAP.goal : MAP.u > 0.5 ? 1 : 0; }
function mapToggle() { MAP.goal = 1 - mapView(); }
function mapPick(mx, my) { let b = null, bd = 18; for (const p of MAP.proj) { const d = hyp(p.x - mx, p.y - my); if (d < bd) { bd = d; b = p.id; } } return b; }
listen('links-changed', () => { MAP.cache = null; });
