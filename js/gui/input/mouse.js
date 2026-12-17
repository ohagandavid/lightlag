'use strict';
// GUI: the mouse.
INPUT.aimAt = () => screenToWorld(INPUT.mx, INPUT.my);
cv.addEventListener('mousemove', e => {
  INPUT.mx = e.clientX; INPUT.my = e.clientY;
  if (G && G.mode === 'map') {
    const d = MAP.drag;
    if (d) {
      // turn by each move, faster the quicker the pointer moves (up to 3x), so fine aiming stays slow
      const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
      const ex = e.clientX - d.lx, ey = e.clientY - d.ly; d.lx = e.clientX; d.ly = e.clientY;
      const gx = 1 + 2 * Math.min(1, Math.abs(ex) / 30), gy = 1 + 2 * Math.min(1, Math.abs(ey) / 30);
      // dragging grabs the map, like a trackball: the near side follows the pointer
      mapTurn(1, ex * MAP.sens * gx); mapTurn(0, ey * MAP.sens * 0.75 * gy);
    }
    else MAP.hover = mapPick(e.clientX, e.clientY);
  }
});
cv.addEventListener('mousedown', e => {
  initAudio();
  if (!G) return;
  if (G.mode === 'map') { MAP.drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false }; return; }
  if (e.button === 0 && G.mode === 'fly' && !UI.open) INPUT.mdown = true;
});
addEventListener('mouseup', e => {
  INPUT.mdown = false;
  if (G && G.mode === 'map' && MAP.drag) { const d = MAP.drag; MAP.drag = null; if (!d.moved && MAP.u > 0.5) { const s = mapPick(e.clientX, e.clientY); if (s != null) { MAP.sel = s; UI.mapSide(); } } }
});
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => {
  if (G && G.mode === 'fly') { CAM.z = clamp(CAM.z * (e.deltaY > 0 ? 0.9 : 1.1), 0.2, 1.6); e.preventDefault(); }
  else if (G && G.mode === 'map') { mapZoomStep(e.deltaY > 0 ? -1 : +1, 0.05); e.preventDefault(); }
}, { passive: false });
