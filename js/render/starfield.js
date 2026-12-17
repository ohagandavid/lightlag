'use strict';
// Drawing: the stars behind everything.
const STARL = [0.04, 0.12, 0.25].map((f, li) => { const r = RNG(77 + li); return { f, s: Array.from({ length: 160 }, () => ({ x: r.range(0, 2048), y: r.range(0, 2048), b: r.range(0.3, 1) * (0.5 + li * 0.25), z: r.range(0.6, 1.6) * (li + 1) * 0.6 })) }; });
function drawStars() {
  for (const L of STARL) {
    const ox = (-CAM.x * L.f) % 2048, oy = (-CAM.y * L.f) % 2048;
    for (const s of L.s) {
      let x = (s.x + ox + 4096) % 2048, y = (s.y + oy + 4096) % 2048;
      for (let tx = x; tx < VW; tx += 2048) for (let ty = y; ty < VH; ty += 2048) { ctx.globalAlpha = s.b; ctx.fillStyle = '#dfe8ff'; ctx.fillRect(tx, ty, s.z, s.z); }
    }
  }
  ctx.globalAlpha = 1;
}
