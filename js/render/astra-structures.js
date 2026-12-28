'use strict';
// Rotating habitats, illuminated docking collars and the gravitic view of a gate.
// The caller has moved the origin to the structure and saved the canvas state.
function astraMetal(w) {
  const g = ctx.createLinearGradient(0, -w, 0, w);
  for (const [at, c] of [[0, '#415672'], [0.18, '#f2fbff'], [0.31, '#adc0d1'], [0.63, '#61778e'], [0.86, '#233349'], [1, '#0b1223']]) g.addColorStop(at, c);
  return g;
}
function astraStation(l, radius, col, t) {
  ctx.rotate(t * 0.15 + (l.seed % 10)); ctx.scale(radius, radius);
  const metal = astraMetal(1.1);
  astraArc(0.98, 0.26, '#111b2e');
  astraArc(1.09, 0.042, '#bfcfdd'); astraArc(0.85, 0.04, '#788da8');
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    astraArc(0.985, 0.16, metal, a - 0.164, a + 0.164);
    astraArc(0.99, 0.044, i % 4 ? '#203352' : col, a - 0.11, a + 0.11);
    astraArc(0.98, 0.026, '#fff0c0', a - 0.07, a + 0.04);
  }
  for (let i = 0; i < 4; i++) {
    ctx.rotate(TAU / 4);
    ctx.fillStyle = astraMetal(0.1); ctx.fillRect(0, -0.1, 0.89, 0.2);
    ctx.fillStyle = '#193353'; ctx.fillRect(0.2, -0.045, 0.59, 0.09);
    ctx.fillStyle = col; ctx.fillRect(0.46, -0.02, 0.27, 0.04);
    ctx.fillStyle = astraMetal(0.13); ctx.fillRect(0.83, -0.13, 0.34, 0.26);
    astraGlow(1.07, 0, 0.29, col, 0.72);
    ctx.fillStyle = '#dcffff'; ctx.fillRect(1.04, -0.058, 0.064, 0.116);
  }
  astraArc(0.26, 0.29, '#142139'); astraArc(0.315, 0.1, astraMetal(0.36));
  astraArc(0.22, 0.036, col);
  astraGlow(0, 0, 0.35, '#80daff', 0.78); astraArc(0.09, 0.12, '#e1ffff');
  if (l.type === 'concourse') astraArc(1.26, 0.028, '#ecffffce');
}

function astraCylinder(l, radius, col, t) {
  ctx.rotate((l.seed % 6) + t * 0.01); ctx.scale(radius, radius);
  // Two foreshortened mirror wings, each with its own truss and glass panes.
  for (const sg of [-1, 1]) {
    ctx.save(); ctx.scale(1, sg);
    const glass = ctx.createLinearGradient(-1, 0, 0.9, 0.48);
    glass.addColorStop(0, '#14325a'); glass.addColorStop(0.35, '#387aa4');
    glass.addColorStop(0.39, '#99dcff'); glass.addColorStop(0.53, '#456993'); glass.addColorStop(1, '#152244');
    for (let j = 0; j < 10; j++) {
      const x = (j - 5) * 0.188;
      poly([[x, 0.33], [x + 0.18, 0.33], [(x + 0.18) * 0.88, 0.7], [x * 0.88, 0.7]], 0, 0, 0, 1);
      ctx.fillStyle = glass; ctx.fill();
      ctx.lineWidth = 0.009; ctx.strokeStyle = '#b1cce7'; ctx.stroke();
    }
    ctx.fillStyle = '#b2ceea'; ctx.fillRect(-0.93, 0.5, 1.86, 0.015);
    for (const x of [-0.78, 0, 0.78]) ctx.fillRect(x - 0.017, 0.21, 0.034, 0.51);
    ctx.restore();
  }
  const shell = astraMetal(0.28);
  ctx.fillStyle = shell; ctx.beginPath(); ctx.roundRect(-1.1, -0.28, 2.2, 0.56, 0.26); ctx.fill();
  ctx.fillStyle = '#101f37'; ctx.fillRect(-0.83, -0.19, 1.66, 0.38);
  // Habitat strips roll round the axis under the structural hoops.
  for (let i = 0; i < 6; i++) {
    const phase = i * TAU / 6 + t * 0.6;
    if (Math.cos(phase) <= 0) continue;
    const w = 0.16 * Math.cos(phase), y = 0.175 * Math.sin(phase) - w / 2;
    ctx.fillStyle = i % 2 ? '#519877' : '#658db5'; ctx.fillRect(-0.82, y, 1.64, w);
    for (let j = 0; j < 26; j++) {
      ctx.fillStyle = j % 3 ? '#c5fffc' : '#ffe1a5'; ctx.fillRect(-0.81 + j * 0.063, y, 0.032, w * 0.36);
    }
  }
  for (let i = -3; i <= 3; i++) {
    ctx.fillStyle = shell; ctx.fillRect(i * 0.265 - 0.029, -0.29, 0.058, 0.58);
  }
  for (const sg of [-1, 1]) {
    ctx.fillStyle = col; ctx.fillRect(sg * 0.91 - 0.026, -0.18, 0.052, 0.36);
    astraGlow(sg * 1.09, 0, 0.21, col, 0.8);
    ctx.fillStyle = '#dffaff'; ctx.fillRect(sg * 1.09 - 0.035, -0.045, 0.07, 0.09);
  }
}

function astraGate(radius, colour, count, speed, live) {
  ctx.save(); ctx.scale(radius, radius);
  const light = ctx.createRadialGradient(0, 0, 0.48, 0, 0, 1.3);
  light.addColorStop(0, 'transparent'); light.addColorStop(0.43, colour); light.addColorStop(1, 'transparent');
  ctx.globalAlpha = live ? 0.25 : 0.07; ctx.fillStyle = light; ctx.fillRect(-1.3, -1.3, 2.6, 2.6);
  ctx.rotate(speed);
  ctx.globalAlpha = 0.84; astraArc(0.89, 0.025, colour);
  astraArc(0.96, 0.115, '#141c31');
  const step = TAU / count, metal = astraMetal(1);
  for (let i = 0; i < count; i++) {
    const a = step * i;
    astraArc(0.964, 0.086, metal, a, a + step * 0.85);
    astraArc(0.957, 0.048, '#212c45', a, a + step * 0.75);
    astraArc(0.947, 0.021, colour, a, a + step * 0.61);
    if (live && i % 3 === 0) astraGlow(Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0.14, colour, 0.96);
  }
  if (live) {
    ctx.rotate(-speed * 3.4);
    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5;
      astraArc(0.806, 0.012, '#ecffff', a, a + 0.42);
      astraArc(0.778, 0.006, colour, a + 0.1, a + 1.1);
    }
  }
  ctx.restore();
}
