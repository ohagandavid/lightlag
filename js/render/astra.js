'use strict';
// Astra's drawing tools. Only the art uses these noise fields, never the flight's random stream.
// Keep a bounded set of surfaces even after a long voyage. Generate them only at first sight.
const astraTextures = new Map();
function astraCanvas(key, width, height, draw) {
  if (astraTextures.has(key)) {
    const hit = astraTextures.get(key);
    astraTextures.delete(key);
    astraTextures.set(key, hit);
    return hit;
  }
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  draw(c.getContext('2d'));
  if (astraTextures.size >= 24) astraTextures.delete(astraTextures.keys().next().value);
  astraTextures.set(key, c);
  return c;
}

function astraTexture(key, width, height, paint) {
  return astraCanvas(key, width, height, g => {
    const image = g.createImageData(width, height);
    // A headless story can draw without a pixel buffer.
    if (!ArrayBuffer.isView(image.data)) return;
    paint(image.data, width, height);
    g.putImageData(image, 0, 0);
  });
}

// Smooth value noise repeating at a power of two. Periodic coordinates let the sky tile
// without a seam, even after the camera has flown several AU.
function astraNoise(seed) {
  const r = RNG(seed), grid = Float32Array.from({ length: 256 * 256 }, () => r.f() * 2 - 1);
  return (x, y, period = 256) => {
    const ix = Math.floor(x), iy = Math.floor(y), mask = period - 1;
    const x0 = ix & mask, x1 = (ix + 1) & mask, y0 = (iy & mask) << 8, y1 = ((iy + 1) & mask) << 8;
    let u = x - ix, v = y - iy;
    u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
    return lerp(lerp(grid[y0 + x0], grid[y0 + x1], u), lerp(grid[y1 + x0], grid[y1 + x1], u), v);
  };
}
function astraCloud(noise, x, y, period = 256) {
  let value = 0, weight = 0.52;
  for (let i = 0; i < 6; i++) {
    value += noise(x, y, period) * weight;
    x = x * 2 + 7; y = y * 2 + 3;
    weight *= 0.56; period = Math.min(period * 2, 256);
  }
  return value;
}
function astraRGB(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
function astraRamp(...colours) {
  const stops = colours.map(astraRGB);
  return Array.from({ length: 256 }, (_, i) => {
    const t = i / 255 * (stops.length - 1), j = Math.min(stops.length - 2, Math.floor(t));
    return stops[j].map((v, k) => lerp(v, stops[j + 1][k], t - j));
  });
}
function astraGlow(x, y, radius, colour, strength) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, colour); g.addColorStop(1, 'transparent');
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * strength;
  ctx.fillStyle = g; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = alpha;
}
function astraArc(radius, width, colour, from = 0, to = TAU) {
  ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.beginPath(); ctx.arc(0, 0, radius, from, to); ctx.stroke();
}
