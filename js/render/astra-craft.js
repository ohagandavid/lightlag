'use strict';
// Hull plating follows the catalogue silhouette. Navigation lights, the canopy and
// engine bells stay distinct even at skiff scale. Faction colours still outline the ship.
function astraHull(h, x, y, a, size, flap, trim, width, hit) {
  const pts = SHAPES[h.shape], fauna = h.shape === 'ray' || h.shape === 'worm';
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(size, size * flap);
  poly(pts, 0, 0, 0, 1);
  if (hit) {
    ctx.fillStyle = '#fff'; ctx.fill();
  } else {
    const coating = ctx.createLinearGradient(0, -0.61, 0, 0.65);
    coating.addColorStop(0, '#35445d'); coating.addColorStop(0.15, h.col);
    coating.addColorStop(0.46, '#fff'); coating.addColorStop(0.52, h.col);
    coating.addColorStop(1, '#182538');
    ctx.fillStyle = coating; ctx.fill();
    ctx.save(); ctx.clip();
    if (fauna) {
      ctx.fillStyle = h.col; ctx.fillRect(-1.5, -1.3, 3, 2.6);
      for (let i = 0; i < 8; i++) astraArc(0.22 + i * 0.15, 0.06, '#14205177', 1.5, 4.8);
      astraGlow(0.4, 0, 0.5, '#e0ffff', 0.7);
    } else {
      const heavy = h.cap || ['freighter', 'hauler', 'tug', 'path'].includes(h.shape);
      for (const side of [-1, 1]) {
        ctx.save(); ctx.scale(1, side);
        if (heavy) {
          // Ribs, cargo bays and rows of lit cabin windows.
          ctx.fillStyle = '#121f30'; ctx.fillRect(-1, 0.18, 1.78, 0.24);
          for (let j = 0; j < 7; j++) {
            const bx = -0.94 + j * 0.25;
            ctx.fillStyle = h.col; ctx.fillRect(bx, 0.2, 0.208, 0.17);
            ctx.fillStyle = '#ffffff99'; ctx.fillRect(bx, 0.2, 0.026, 0.17);
            ctx.fillStyle = '#09152f88'; ctx.fillRect(bx, 0.24, 0.18, 0.13);
            ctx.fillStyle = j % 3 ? '#bcfaff' : '#ffe586'; ctx.fillRect(bx + 0.025, 0.27, 0.087, 0.033);
          }
        } else {
          poly([[-1, 0.26], [0.48, 0.08], [-0.6, 0.66]], 0, 0, 0, 1);
          ctx.fillStyle = '#16253cbb'; ctx.fill();
          poly([[-0.75, 0.26], [0.16, 0.15], [-0.57, 0.46]], 0, 0, 0, 1);
          ctx.fillStyle = h.col; ctx.fill();
        }
        ctx.fillStyle = trim; ctx.fillRect(-0.37, 0.25, 0.08, 0.7);
        ctx.fillStyle = side > 0 ? '#67ffdd' : '#ff8648'; ctx.fillRect(-0.52, 0.39, 0.14, 0.09);
        ctx.restore();
      }
      // Raised spine, exhaust grilles and a faceted blue canopy.
      ctx.fillStyle = '#2a384b'; ctx.fillRect(-1, -0.14, 1.17, 0.28);
      for (let j = 0; j < 6; j++) {
        ctx.fillStyle = j === 0 ? '#b3f8ff' : '#7f9eb3'; ctx.fillRect(-0.81 + j * 0.125, -0.09, 0.058, 0.18);
      }
      poly([[-0.08, 0], [0.05, -0.16], [0.61, -0.055], [0.77, 0], [0.61, 0.055], [0.05, 0.16]], 0, 0, 0, 1);
      ctx.fillStyle = '#112942'; ctx.fill();
      poly([[0.05, 0], [0.15, -0.105], [0.59, -0.02], [0.31, 0.072]], 0, 0, 0, 1);
      ctx.fillStyle = '#65dfff'; ctx.fill();
    }
    ctx.restore();
  }
  poly(pts, 0, 0, 0, 1);
  ctx.strokeStyle = trim; ctx.lineWidth = width / size; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.restore();
}

function astraJet(x, y, a, size, length, burn) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.translate(-size * 0.46, 0); ctx.scale(length, size);
  const colour = burn ? '#41aeff' : '#ff882d';
  ctx.globalCompositeOperation = 'lighter';
  astraGlow(-0.47, 0, 0.77, colour, 0.39);
  for (const w of [0.28, 0.13]) {
    const hot = w < 0.2, end = hot ? -1.1 : -1.75;
    const fire = ctx.createLinearGradient(0, 0, end, 0);
    fire.addColorStop(0, '#ffffff'); fire.addColorStop(0.35, hot ? '#fff6d5' : colour); fire.addColorStop(1, 'transparent');
    ctx.fillStyle = fire;
    ctx.beginPath(); ctx.moveTo(0, -w * 0.6);
    ctx.quadraticCurveTo(-0.4, -w, end, 0);
    ctx.quadraticCurveTo(-0.4, w, 0, w * 0.6); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// A screen-space pulse and a sharp white core keep bolts visible over a bright world.
function astraBolt(p, shot) {
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(shot.vy, shot.vx));
  astraGlow(0, 0, 11, shot.col, 0.46);
  const g = ctx.createLinearGradient(-22, 0, 0, 0);
  g.addColorStop(0, 'transparent'); g.addColorStop(0.76, shot.col); g.addColorStop(1, '#fff');
  ctx.fillStyle = g; ctx.fillRect(-22, -1.5, 23, 3);
  ctx.restore();
}

// Facets are anchored to the generated outline. The light direction changes as the rock turns.
function astraRock(r, p, size) {
  const colour = ROID[r.type].col, light = Math.atan2(-r.y, -r.x) - r.a;
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(r.a); ctx.scale(size, size);
  const pts = r.shape.map((d, i) => {
    const a = i / r.shape.length * TAU;
    return [Math.cos(a) * d, Math.sin(a) * d];
  });
  const u = Math.cos(light), v = Math.sin(light);
  const stone = ctx.createLinearGradient(u, v, -u, -v);
  stone.addColorStop(0, '#fff2da'); stone.addColorStop(0.24, colour);
  stone.addColorStop(0.82, '#231f30'); stone.addColorStop(1, '#101321');
  poly(pts, 0, 0, 0, 1); ctx.fillStyle = stone; ctx.fill();
  ctx.strokeStyle = colour; ctx.lineWidth = 0.9 / size; ctx.stroke();
  if (size > 7) {
    const inner = pts.map(([x, y], i) => [x * (0.34 + i % 3 * 0.14) + 0.08, y * 0.58 - 0.09]);
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      poly([pts[i], inner[i], inner[j], pts[j]], 0, 0, 0, 1);
      const lit = Math.cos((i + 0.5) * TAU / pts.length - light) > 0.45;
      ctx.fillStyle = lit ? '#fff8ea' : '#080e21';
      ctx.globalAlpha = 0.16 + 0.3 * (r.shape[i] - 0.72) / 0.4; ctx.fill();
      poly([pts[i], inner[i], pts[j]], 0, 0, 0, 1);
      ctx.globalAlpha = 0.14; ctx.fill();
    }
    poly(inner, 0, 0, 0, 1); ctx.fillStyle = colour; ctx.globalAlpha = 0.21; ctx.fill();
    if (r.type === 'ore' || r.type === 'rich') {
      for (let i = 0; i < inner.length; i++) {
        if (r.shape[i] < 0.97) continue;
        const [x, y] = inner[i];
        ctx.beginPath(); ctx.arc(x * 0.65, y * 0.65, (r.shape[i] - 0.92) * 0.78, 0, TAU);
        ctx.globalAlpha = 0.38; ctx.fillStyle = '#171328'; ctx.fill();
        ctx.strokeStyle = '#ffddaf'; ctx.lineWidth = 0.021; ctx.stroke();
      }
    }
  }
  ctx.restore();
}
