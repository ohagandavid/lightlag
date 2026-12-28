'use strict';
// Planet surfaces in orthographic projection. Light moves independently of the terrain as a
// world orbits, so even the biggest planets need their noise and weather drawn only once.
const ASTRA_PALETTES = {
  temperate: ['#0a234c', '#12518a', '#25b6ca', '#e8d588', '#458555', '#29634d', '#8e996a', '#e1dcc6'],
  ocean: ['#031835', '#063769', '#09639e', '#29bacc', '#99f7e1'],
  desert: ['#4a211e', '#974132', '#ce7440', '#fcb968', '#ffe4b4'],
  barren: ['#282736', '#655e63', '#998e85', '#e1d1ba', '#fff4de'],
  frozen: ['#13436a', '#3c90ba', '#94cee0', '#d9edf4', '#ffffff'],
  volcanic: ['#170f23', '#38262e', '#694032', '#be421f', '#ff8620', '#fff490'],
  toxic: ['#484225', '#908632', '#c4bf4f', '#ece586', '#fff7d5'],
  gas: ['#6b3130', '#ac5636', '#e59b62', '#fdd1a0', '#fff6e3'],
  icegiant: ['#0a2049', '#1f5387', '#499cc4', '#9ee2e9', '#ebf9f9']
};
function astraSurface(l, size) {
  const kind = l.kind, giant = PK[kind].clouds;
  return astraTexture(`world:${kind}:${l.seed}:${size}`, size, size, data => {
    const n = astraNoise(l.seed), r = RNG(l.seed), ramp = astraRamp(...ASTRA_PALETTES[kind]);
    const stormX = r.range(-0.55, 0.55), stormY = r.range(-0.4, 0.35), phase = r.f() * TAU;
    const wet = kind === 'temperate' || kind === 'ocean';
    for (let j = 0, i = 0; j < size; j++) for (let k = 0; k < size; k++, i += 4) {
      const x = (k + 0.5) * 2 / size - 1, y = (j + 0.5) * 2 / size - 1;
      const z2 = 1 - x * x - y * y;
      if (z2 <= 0) continue;
      const z = Math.sqrt(z2), u = x / (1 + z) * 2, v = y / (1 + z) * 2;
      const a = astraCloud(n, 3 * u + 9, 3 * v + 7);
      const b = astraCloud(n, 8 * u + a, 8 * v - a);
      const fine = n(u * 98, v * 98) * 0.045 + r.range(-0.024, 0.024);
      let value, cloud = 0;
      if (giant) {
        // Differential winds shear the bands, with an oval vortex unique to this giant.
        const dx = x - stormX, dy = (y - stormY) * 1.9, d = Math.sqrt(dx * dx + dy * dy);
        const eye = Math.max(0, 1 - d * 4.2);
        const lat = y - z * 0.13 + 0.03 * b + 0.014 * a + eye * (dx * 1.3 - dy * 0.55);
        const stripe = n(lat * 13, 1) * 0.22 + n(lat * 53, 2) * 0.09 + n(lat * 145, 5) * 0.05;
        value = 0.53 + 0.14 * Math.sin(lat * 22 + phase) + stripe + b * 0.13 + fine * 0.6;
        if (eye) value = lerp(value, 0.36 + Math.sin(d * 54 + b * 4 + a * 3) * 0.16, eye);
      } else if (wet) {
        const height = a + b * 0.32 + fine;
        value = kind === 'ocean' ? 0.42 + height * 0.4 :
          height < 0 ? 0.28 + height * 0.46 : 0.49 + height * 0.72;
        const front = astraCloud(n, u * 4 + b * 0.6, v * 7 + a * 0.9 + 22);
        cloud = clamp((front + fine - 0.085) * 2.6, 0, 0.94);
        if (kind === 'temperate' && Math.abs(y) + b * 0.1 > 0.88) cloud = 0.95;
      } else if (kind === 'volcanic') {
        const fault = Math.abs(a + b * 0.32);
        value = 0.2 + b * 0.35 + fine + Math.max(0, 1 - fault * 16) * 0.81;
      } else {
        const ridge = Math.abs(a + b * 0.25);
        value = 0.52 + a * 0.48 + b * 0.26 + fine;
        if (kind === 'desert') value += 0.09 * Math.sin(46 * ridge + 10 * v);
        if (kind === 'frozen') value -= 0.37 * Math.max(0, 1 - ridge * 26);
        if (kind === 'barren') value += fine * 2.4 + 0.16 * n(u * 30, v * 30);
        if (kind === 'toxic') value += 0.1 * Math.cos(a * 16 - b * 5);
      }
      const colour = ramp[clamp(Math.round(value * 255), 0, 255)];
      for (let c = 0; c < 3; c++) data[i + c] = lerp(colour[c], 235 + 9 * c, cloud);
      data[i + 3] = Math.min(1, z2 * size * 0.3) * 255;
    }
  });
}

// A reusable shadow mask computed from the sphere's normal and a light above the orbital plane.
function astraNight() {
  return astraTexture('night', 640, 640, (data, size) => {
    for (let j = 0, i = 0; j < size; j++) for (let k = 0; k < size; k++, i += 4) {
      const x = (k + 0.5) * 2 / size - 1, y = (j + 0.5) * 2 / size - 1;
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      const dot = x * 0.97 + z * 0.28;
      const light = dot > 0.1 ? dot : Math.max(0, dot + 0.1) ** 2 * 2.5;
      data[i] = 4; data[i + 1] = 8; data[i + 2] = 22;
      data[i + 3] = 248 - 248 * Math.sqrt(light);
    }
  });
}

// Divide the rings into the part behind the sphere and the part crossing its face.
function astraRings(l, front, angle) {
  // Cache a full disc with enough samples to resolve the gaps. Only the lighting changes
  // during an orbit, in small steps. Draw the far and near halves from the same image.
  const light = Math.round(Math.cos(angle - l.tilt) * 24) / 24;
  const rings = astraCanvas(`rings:${l.seed}:${light}`, 2048, 560, g => {
    const r = RNG(l.seed + 6);
    g.translate(1024, 280); g.scale(512, 512 * 0.272);
    const shade = g.createLinearGradient(-light * 1.64, -0.42, light * 1.64, 0.42);
    shade.addColorStop(0, '#35324a'); shade.addColorStop(0.35, '#ad846a');
    shade.addColorStop(0.72, '#f1cf9a'); shade.addColorStop(1, '#fff7df');
    g.strokeStyle = shade; g.lineWidth = 0.012;
    for (let i = 0; i < 86; i++) {
      if ((i > 48 && i < 54) || i === 17 || i === 72) continue;
      g.globalAlpha = r.range(0.25, 0.92) * (i < 14 ? 0.34 : i > 74 ? 0.45 : 1);
      g.beginPath(); g.arc(0, 0, 1.14 + i * 0.009, 0, TAU); g.stroke();
    }
  });
  ctx.save(); ctx.rotate(l.tilt);
  const half = rings.height / 2, h = half / 512;
  ctx.drawImage(rings, 0, front ? half : 0, rings.width, half, -2, front ? 0 : -h, 4, h);
  ctx.restore();
}

function astraOrb(l, x, y, radius, angle, rogue = false) {
  const size = clamp(Math.ceil(l.radius * 3 / 64) * 64, 96, 896);
  const air = l.kind !== 'barren' && l.kind !== 'volcanic';
  const rim = ['gas', 'desert', 'toxic'].includes(l.kind) ? '#ffcc83' : '#68ceff';
  ctx.save(); ctx.translate(x, y);
  if (l.ring) {
    ctx.save(); ctx.scale(radius, radius); astraRings(l, false, angle); ctx.restore();
  }
  ctx.save(); ctx.rotate(angle);
  if (air) astraGlow(radius * 0.38, 0, radius * 1.14, rim, rogue ? 0.08 : 0.35);
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, TAU); ctx.clip();
  ctx.scale(radius, radius);
  ctx.save(); ctx.rotate((l.tilt || 0) - angle);
  ctx.drawImage(astraSurface(l, size), -1.002, -1.002, 2.004, 2.004);
  if (l.ring) {
    ctx.beginPath(); ctx.ellipse(0, -0.14, 1.49, 0.4, 0, 0, Math.PI);
    ctx.strokeStyle = 'rgba(13,12,26,0.36)'; ctx.lineWidth = 0.125; ctx.stroke();
  }
  ctx.restore();
  if (rogue) { ctx.fillStyle = 'rgba(4,8,24,0.78)'; ctx.fillRect(-1, -1, 2, 2); }
  else {
    if (l.kind === 'volcanic') ctx.globalAlpha = 0.75;
    ctx.drawImage(astraNight(), -1, -1, 2, 2);
    ctx.globalAlpha = 1;
  }
  if (air) {
    const edge = ctx.createRadialGradient(0, 0, 0.74, 0, 0, 1);
    edge.addColorStop(0, 'transparent'); edge.addColorStop(0.82, rim + '27'); edge.addColorStop(1, rim + 'c4');
    ctx.globalAlpha = rogue ? 0.24 : 0.52;
    ctx.fillStyle = edge; ctx.fillRect(-1, -1, 2, 2); ctx.globalAlpha = 1;
  }
  if (!rogue) {
    astraGlow(0.82, 0, 0.89, '#fff6d9', 0.22);
    astraArc(0.996, 0.011, '#faffffb8', -1.43, 1.43);
  }
  if (l.settle) {
    const r = RNG(l.seed + 3), colour = l.owner ? orgColor(l.owner) : '#ffdca1';
    for (let i = 0; i < 18; i++) {
      const a = r.range(-1.2, 1.2), d = r.range(0.42, 0.91);
      const cx = -Math.cos(a) * d, cy = Math.sin(a) * d, dot = Math.max(0.006, 1 / radius);
      astraGlow(cx, cy, 0.064, colour, 0.27);
      ctx.fillStyle = i % 2 ? colour : '#ffe3a0';
      for (let j = 0; j < 5; j++) ctx.fillRect(cx + gauss(r) * 0.022, cy + gauss(r) * 0.022, dot, dot);
    }
  }
  ctx.restore();
  if (l.ring) { ctx.scale(radius, radius); astraRings(l, true, angle); }
  ctx.restore();
}
