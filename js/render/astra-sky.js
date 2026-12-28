'use strict';
// The far sky: warped curtains of glowing gas crossed by branching dark dust lanes.
function astraNebula(data, w, h) {
  const n = astraNoise(175), r = RNG(842);
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i += 4) {
    const x = k / w, y = j / h;
    const warp = astraCloud(n, 4 * x + 2, 4 * y + 3, 4);
    const gas = astraCloud(n, 8 * x + warp, 8 * y - warp, 8);
    const strand = astraCloud(n, 16 * x + gas * 2, 16 * y + gas, 16);
    const lane = Math.sin((x + y + warp * 0.22 + gas * 0.08) * TAU);
    const density = Math.max(0, lane * 0.56 + 0.32 + 0.6 * gas + 0.22 * strand);
    const light = density * density * (0.65 + 0.5 * warp);
    const dust = Math.max(0, 1 - Math.abs(strand + warp * 0.8) * 1.8);
    const glow = light * (1 - dust * dust * 0.8);
    const blue = clamp(0.45 + 0.48 * Math.cos(x * TAU) + 0.34 * gas, 0, 1);
    const grain = r.range(-2, 2);
    data[i] = 3 + 7 * density + glow * (104 - 89 * blue) + grain;
    data[i + 1] = 6 + 9 * density + glow * (42 + 53 * blue) + grain;
    data[i + 2] = 16 + 20 * density + glow * (93 + 38 * blue) + grain;
    data[i + 3] = 255;
  }
}

// More distant points are baked into a single transparent tile. The nearer, bright
// stars get their own colour, diffraction spikes and movement against the gas.
let astraDust;
function astraDustTile() {
  if (astraDust) return astraDust;
  const c = document.createElement('canvas'), r = RNG(5600);
  c.width = 1600; c.height = 1200;
  const g = c.getContext('2d');
  g.fillStyle = '#d8e7ff';
  for (let i = 0; i < 3900; i++) {
    const size = r.range(0.4, 1.3);
    g.globalAlpha = r.range(0.12, 0.65);
    g.fillRect(r.f() * c.width, r.f() * c.height, size, size);
  }
  return astraDust = c;
}
function astraTile(image, w, h, speed, offset) {
  const dx = -CAM.x * speed + offset, dy = -CAM.y * speed + offset * 0.42;
  const x = dx - Math.ceil(dx / w) * w, y = dy - Math.ceil(dy / h) * h;
  for (let i = x; i < VW; i += w) for (let j = y; j < VH; j += h) ctx.drawImage(image, i, j, w, h);
}
function astraStar(x, y, r, colour) {
  astraGlow(x, y, r * 7, colour, 0.15);
  astraGlow(x, y, r * 2.8, colour, 0.42);
  if (r > 1.35) {
    ctx.fillStyle = colour;
    ctx.fillRect(x - 0.35, y - r * 4, 0.7, r * 8);
    ctx.fillRect(x - r * 3, y - 0.35, r * 6, 0.7);
  }
  ctx.beginPath(); ctx.arc(x, y, r * 0.78, 0, TAU); ctx.fillStyle = '#f2fbff'; ctx.fill();
}
function astraSky(system) {
  const offset = system ? hashStr(system.id) % 4096 : 0;
  ctx.save();
  ctx.globalAlpha = !system ? 1 : system.rogue ? 0.48 : system.nebName ? 0.74 : 0.66;
  astraTile(astraTexture('gas', 896, 576, astraNebula), 2048, 1280, 0.008, offset);
  ctx.globalAlpha = 0.92;
  astraTile(astraDustTile(), 1600, 1200, 0.026, offset);
  const colours = ['#9fd8ff', '#ffcf96', '#d6f8ff', '#c3b7ff'];
  for (const layer of STARL) {
    const ox = (-CAM.x * layer.f + offset) % 2048, oy = (-CAM.y * layer.f + offset) % 2048;
    for (const s of layer.s) {
      const x = (s.x + ox + 2048) % 2048, y = (s.y + oy + 2048) % 2048;
      for (let tx = x; tx < VW + 14; tx += 2048) for (let ty = y; ty < VH + 14; ty += 2048) {
        ctx.globalAlpha = s.b;
        const colour = colours[Math.floor(s.x) % 4];
        if (s.z > 1.9) astraStar(tx, ty, s.z * 0.55, colour);
        else { ctx.fillStyle = colour; ctx.fillRect(tx, ty, s.z, s.z); }
      }
    }
  }
  ctx.restore();
}

// The title uses the same weather, rings, and lighting as the worlds you fly past.
function astraTitle() {
  astraSky();
  const compact = VW <= 900, x = VW * (compact ? 0.82 : 0.79), y = VH * (compact ? 0.19 : 0.47);
  const r = Math.min(VW * (compact ? 0.35 : 0.203), VH * 0.335);
  const light = -2.22, sx = x + r * Math.cos(light), sy = y + r * Math.sin(light);
  astraGlow(sx, sy, r * 1.22, '#4175cc', 0.39);
  astraGlow(sx, sy, r * 0.56, '#ff975e', 0.56);
  astraOrb({ seed: 399, kind: 'icegiant', radius: 282, tilt: -0.44, ring: true }, x, y, r, light);
  astraOrb({ seed: 378, kind: 'barren', radius: 36 }, x + r * 0.74, y + r * 0.6, r * 0.164, light);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  astraGlow(sx, sy, r * 0.42, '#ffbb76', 0.54);
  astraStar(sx, sy, r * 0.024, '#ffdf9a');
  ctx.translate(sx, sy); ctx.scale(1, 0.012);
  astraGlow(0, 0, r * 0.81, '#ffdfb8', 0.72);
  ctx.restore();
}
