'use strict';
// Stellar granulation, coronal streamers and light in the throat of a gate.
function astraSun(st, p, radius) {
  const size = st.r <= 100 ? 256 : 640;
  const surface = astraTexture('sun:' + st.cls, size, size, data => {
    const n = astraNoise(hashStr(st.cls)), colour = astraRGB(st.c);
    for (let j = 0, i = 0; j < size; j++) for (let k = 0; k < size; k++, i += 4) {
      const x = (k + 0.5) * 3 / size - 1.5, y = (j + 0.5) * 3 / size - 1.5;
      const d = Math.sqrt(x * x + y * y);
      if (d >= 1) {
        // Compress the noise along the radius to pull hot filaments out from the limb.
        if (d >= 1.5) continue;
        const u = x / d, v = y / d;
        const stream = astraCloud(n, u * 29 + d * 3, v * 29 + d * 2);
        const falloff = Math.max(0, 1 - 2 * (d - 1));
        data[i] = colour[0]; data[i + 1] = colour[1]; data[i + 2] = colour[2];
        data[i + 3] = (0.54 + stream * 1.34) * 255 * falloff ** 4;
        continue;
      }
      const z = Math.sqrt(1 - d * d), u = x * 18 / (1 + z), v = y * 18 / (1 + z);
      const gas = astraCloud(n, u, v), cells = astraCloud(n, u * 3 + gas, v * 3 - gas);
      const heat = (0.37 + 0.63 * z + gas * 0.7 + cells * 0.52) * (st.cls === 'BD' ? 0.55 : 1);
      for (let c = 0; c < 3; c++) data[i + c] = colour[c] * (0.7 + heat * 0.48) + 85 * heat * heat;
      data[i + 3] = 255;
    }
  });
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(radius, radius);
  astraGlow(0, 0, st.cls === 'NS' ? 9 : 4, st.c, 0.38);
  astraGlow(0, 0, 1.8, st.c, 0.82);
  ctx.save(); ctx.rotate(F.t * 0.012);
  ctx.drawImage(surface, -1.5, -1.5, 3, 3);
  ctx.restore();
  astraArc(1, 0.014, st.c);
  if (st.cls === 'NS') {
    ctx.rotate(F.t * 4);
    for (let i = 0; i < 2; i++) {
      ctx.rotate(Math.PI);
      const jet = ctx.createLinearGradient(0, 0, 30, 0);
      jet.addColorStop(0, '#ddffff'); jet.addColorStop(1, 'transparent');
      ctx.fillStyle = jet;
      poly([[0, -0.1], [30, -0.62], [30, 0.62], [0, 0.1]], 0, 0, 0, 1); ctx.fill();
    }
  }
  ctx.restore();
}

function astraHole(p, radius) {
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(0.28); ctx.scale(radius, radius);
  astraGlow(0, 0, 5.8, '#ff6930', 0.29);
  astraGlow(0, 0, 2.4, '#ffdf96', 0.72);
  // Lensed back of the disc above the shadow, with a fainter counter-image below.
  ctx.save(); ctx.scale(1, 0.93);
  for (let i = 0; i < 23; i++) {
    ctx.globalAlpha = 0.92 * (1 - i / 23) ** 2;
    astraArc(1.25 + i * 0.029, 0.038, i < 4 ? '#fff8e4' : '#ff943d', Math.PI, TAU);
    ctx.globalAlpha *= 0.45;
    astraArc(1.23 + i * 0.019, 0.021, '#ffb861', 0, Math.PI);
  }
  ctx.restore();
  ctx.save(); ctx.scale(1, 0.23);
  const disc = ctx.createLinearGradient(-5, 0, 6, 0);
  disc.addColorStop(0, '#ff632a'); disc.addColorStop(0.33, '#fff8ca'); disc.addColorStop(0.7, '#ff963d'); disc.addColorStop(1, '#c13524');
  const r = RNG(522);
  for (let i = 0; i < 90; i++) {
    const rad = 1.45 + i * 0.06, a = F.t * 2 / rad + r.f() * TAU;
    ctx.globalAlpha = (1 - i / 90) ** 2;
    astraArc(rad, 0.08, disc);
    ctx.globalAlpha *= r.f();
    astraArc(rad, 0.065, '#fff7e4', a, a + 1.8);
  }
  ctx.restore();
  ctx.fillStyle = '#010107'; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
  astraArc(1.036, 0.035, '#fffde9'); astraArc(1.088, 0.04, '#ffab5c');
  ctx.restore();
}

function astraTunnel(x, y, radius, time, colour) {
  ctx.save(); ctx.translate(x, y);
  const mist = astraTexture('gas', 896, 576, astraNebula);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.rotate(time * 0.18);
  ctx.drawImage(mist, -radius, -radius, radius * 2, radius * 2);
  ctx.restore();
  // Successive coils wind out of the vanishing point. Keep the middle clear for the readout.
  const alpha = ctx.globalAlpha;
  for (let i = 0; i < 36; i++) {
    const z = (i / 36 + time * 0.44) % 1, a = i * TAU / 9 + z * 2.8;
    const r = radius * z * z;
    ctx.globalAlpha = alpha * Math.sin(z * Math.PI) * 0.65;
    astraArc(r, 3 + z * 18, i % 3 ? '#715ddd42' : '#61b6ff42', a, a + 2.1);
    astraArc(r, 1 + z * 3, i % 3 ? '#ccedff' : colour, a, a + 1.3);
  }
  ctx.restore();
}
