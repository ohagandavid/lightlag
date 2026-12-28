'use strict';
// Runs the loop, and opens the title screen.
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try {
    padTick(dt);
    if (G && U) {
      const paused = UI.open === 'menu' || UI.open === 'ship' || UI.open === 'help' || UI.open === 'intro' || UI.open === 'gate' || UI.open === 'transit' || UI.open === 'papers' || UI.open === 'enc' || UI.open === 'death';
      if (G.mode === 'fly' && !paused) updateFlight(dt);
      if (mapOn()) drawMap();
      else { drawWorld(); if (G.mode === 'fly') { drawHUD(); drawTransit(); } }
    } else {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = '#04050b'; ctx.fillRect(0, 0, VW, VH);
      CAM.x += 0.4; CAM.y += 0.1;
      if (astra) astraTitle(); else drawStars();
    }
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
UI.intro();
requestAnimationFrame(frame);
