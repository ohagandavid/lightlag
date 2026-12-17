'use strict';
// Catalogue of ships: the outline each hull is drawn with, and where its engines sit on it.
const SHAPES = {
  skiff: [[1, 0], [-0.7, 0.6], [-0.4, 0], [-0.7, -0.6]],
  hauler: [[1, 0.25], [1, -0.25], [0.6, -0.5], [-1, -0.5], [-1, 0.5], [0.6, 0.5]],
  dart: [[1.2, 0], [-0.6, 0.8], [-0.3, 0.2], [-0.8, 0], [-0.3, -0.2], [-0.6, -0.8]],
  kesh: [[1, 0], [0.5, 0.5], [0, 0.35], [-0.4, 0.65], [-1, 0.3], [-0.8, 0], [-1, -0.3], [-0.4, -0.65], [0, -0.35], [0.5, -0.5]],
  oru: Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU, r = i % 2 ? 0.8 : 1; return [Math.cos(a) * r, Math.sin(a) * r * 0.85]; }),
  thalm: [[1, 0], [0.3, 0.4], [-0.2, 1], [-0.5, 0.5], [-1, 0.2], [-1, -0.2], [-0.5, -0.5], [-0.2, -1], [0.3, -0.4]],
  shard: [[1.3, 0], [0, 0.4], [-0.8, 0.7], [-0.5, 0], [-0.8, -0.7], [0, -0.4]],
  freighter: [[1, 0.3], [1, -0.3], [0.8, -0.6], [-1, -0.6], [-1, 0.6], [0.8, 0.6]],
  corsair: [[1.1, 0], [0.2, 0.3], [-0.2, 0.9], [-0.9, 0.4], [-0.6, 0], [-0.9, -0.4], [-0.2, -0.9], [0.2, -0.3]],
  path: [[1.1, 0], [0.4, 0.5], [-0.9, 0.5], [-1, 0], [-0.9, -0.5], [0.4, -0.5]],
  tug: [[0.9, 0.45], [0.9, -0.45], [0.5, -0.6], [-0.9, -0.6], [-1, -0.3], [-1, 0.3], [-0.9, 0.6], [0.5, 0.6]],
  rambeak: [[1.3, 0], [0.5, 0.35], [0.1, 0.75], [-0.7, 0.7], [-1, 0.25], [-1, -0.25], [-0.7, -0.7], [0.1, -0.75], [0.5, -0.35]],
  quiet: [[1, 0], [0, 0.7], [-1, 0], [0, -0.7]],
  ray: [[0.8, 0], [0.2, 0.5], [-0.3, 1.2], [-0.4, 0.4], [-1.4, 0], [-0.4, -0.4], [-0.3, -1.2], [0.2, -0.5]],
  worm: [[1, 0.2], [0.6, 0.4], [-0.2, 0.35], [-1, 0.15], [-1.2, 0], [-1, -0.15], [-0.2, -0.35], [0.6, -0.4], [1, -0.2]],
  cruiser: [[1.2, 0], [0.7, 0.3], [0.2, 0.32], [-0.2, 0.55], [-1, 0.5], [-1, -0.5], [-0.2, -0.55], [0.2, -0.32], [0.7, -0.3]],
  fleetcarrier: [[1, 0.2], [1, -0.2], [0.75, -0.45], [0.75, -0.7], [-1, -0.7], [-1, 0.7], [0.75, 0.7], [0.75, 0.45]],
  worldship: Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU, r = i % 2 ? 0.86 : 1; return [Math.cos(a) * r * 1.1, Math.sin(a) * r * 0.62]; })
};
// Where the engines sit on a hull's outline, in its unit coordinates (x forward, y to the
// right): a pod on each flank sized by the strafe mount, a nozzle at the nose for a forward
// engine. side/retro say which are fitted (default: the mounts).
function enginePods(h, side = h.strafe > 0, retro = h.fwd > 0) {
  const pts = SHAPES[h.shape], w = Math.max(...pts.map(q => Math.abs(q[1]))), nose = Math.max(...pts.map(q => q[0])), out = { side: [], retro: null, w, nose };
  if (side && h.strafe) {
    const L = 0.25 + 0.4 * h.strafe, W = 0.1 + 0.18 * h.strafe, x0 = -0.15 - L / 2;
    for (const sg of [-1, 1]) out.side.push({ sg, pts: [[x0, sg * (w - 0.05)], [x0 + L, sg * (w - 0.05)], [x0 + L, sg * (w - 0.05 + W)], [x0, sg * (w - 0.05 + W)]], x: x0 + L / 2, y: sg * (w - 0.05 + W), W: L });
  }
  if (retro && h.fwd) { const W = 0.1 + 0.15 * h.fwd, n = nose - 0.1; out.retro = { pts: [[n - 0.2, -W], [n, -W * 0.7], [n, W * 0.7], [n - 0.2, W]], x: n, W }; }
  return out;
}
