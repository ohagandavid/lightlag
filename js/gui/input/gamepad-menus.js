'use strict';
// GUI: the gamepad in panels, menus, and the gate map.
function padItems() {
  return [...$panel.querySelectorAll('button, input, select, textarea')].filter(e => !e.disabled && !(e.closest('.hide')));
}
function padClear() { if (PAD.focus) PAD.focus.classList.remove('padfocus'); PAD.focus = null; PAD.panel = null; }
function padSet(el) {
  if (PAD.focus && PAD.focus !== el) PAD.focus.classList.remove('padfocus');
  PAD.focus = el; if (!el) return;
  PAD.focusAt = padItems().indexOf(el);
  el.classList.add('padfocus');
  if (el.scrollIntoView) try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { }
}
// The outline's button, kept across a panel redrawing itself: the same place in the list.
function padCurrent() {
  const items = padItems();
  if (PAD.focus && items.includes(PAD.focus)) { PAD.focus.classList.add('padfocus'); return PAD.focus; }
  // a new panel (or tab) starts on its open tab or its main button; the same one redrawn keeps the place
  const where = UI.open + ':' + (UI.open === 'dock' ? UI.tab : UI.open === 'ship' ? UI.sub : '') + (encShowing() ? ':' + ENC.here() : '');
  const same = PAD.panel === where; PAD.panel = where;
  const start = $panel.querySelector('.tabs button.on') || $panel.querySelector('button.big:not(:disabled)');
  const el = same && PAD.focusAt >= 0 && items[PAD.focusAt] ? items[PAD.focusAt] : (start || items[0] || null);
  padSet(el);
  return el;
}
// The nearest item that way on the screen; without a layout (no sizes at all), the next or
// previous one in the list.
function padMove(dir) {
  const cur = padCurrent(), items = padItems(); if (!cur) return;
  const r0 = cur.getBoundingClientRect();
  const laidOut = items.some(e => { const r = e.getBoundingClientRect(); return r.width || r.height; });
  if (!laidOut) { const i = items.indexOf(cur) + (dir === 'down' || dir === 'right' ? 1 : -1); if (items[i]) padSet(items[i]); return; }
  const c0 = { x: r0.left + r0.width / 2, y: r0.top + r0.height / 2 };
  const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
  // up and down inside a scrolling body look first among that body's own items; the tabs and the footer only when none lies that way
  const body = (dir === 'up' || dir === 'down') && cur.closest ? cur.closest('.body') : null;
  const pick = list => {
    let best = null, bs = Infinity;
    for (const e of list) {
      if (e === cur) continue;
      const r = e.getBoundingClientRect(); if (!r.width && !r.height) continue;
      // the nearest edge-to-edge gap along the direction, the centres across it
      const along = dir === 'down' ? r.top - r0.bottom : dir === 'up' ? r0.top - r.bottom : dir === 'right' ? r.left - r0.right : r0.left - r.right;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const ahead = (cx - c0.x) * v[0] + (cy - c0.y) * v[1];
      if (ahead <= 2 || along < -Math.min(r.height, r.width, r0.height, r0.width) / 2) continue;
      const across = Math.abs(v[0] ? cy - c0.y : cx - c0.x);
      const s = Math.max(0, along) + across * 2.2;
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  };
  const best = (body && pick(items.filter(e => body.contains(e)))) || pick(items);
  if (best) padSet(best);
}
function padScroll(dy) {
  let el = PAD.focus && PAD.focus.closest ? PAD.focus.closest('.body') : null;
  el = el || $panel.querySelector('.body') || $panel;
  el.scrollTop += dy;
}
function padTab(step) {
  const tabs = [...$panel.querySelectorAll('.tabs button')]; if (!tabs.length) return;
  const i = Math.max(0, tabs.findIndex(b => b.classList.contains('on')));
  const b = tabs[(i + step + tabs.length) % tabs.length]; b.click();
  PAD.focus = null; PAD.focusAt = -1; padCurrent();
}
function padMenu(p, now, hit, ax, dt) {
  const cur = padCurrent();
  const d = padDir(now, ax, dt); if (d) padMove(d);
  if (ax[3]) padScroll(ax[3] * 900 * dt);
  if (hit(PB.LB)) return padTab(-1);
  if (hit(PB.RB)) return padTab(1);
  if (hit(PB.A) && cur) {
    if (cur.tagName === 'BUTTON') { cur.click(); padCurrent(); }
    else cur.focus();
    return;
  }
  if (hit(PB.B)) { padKey(encShowing() ? 'Backspace' : 'Escape'); return; } // in the encyclopedia B is Back, and Back from the first step closes it
  if (hit(PB.VIEW) && G.mode === 'dock' && (UI.open === 'dock' || UI.open === 'enc')) { padKey('KeyM'); return; } // the gate map, from the dock
  if (hit(PB.MENU) && G && UI.open === 'menu') { padKey('Escape'); return; }
  if (hit(PB.L3) && G && ['ship', 'dock', 'enc'].includes(UI.open)) { padKey('KeyI'); return; }
}

// The nearest system on the view that way on the screen from the selected one (or your own). With none further
// that way, the nearest arrow lying further that way, at any angle (js/gui/map/arrows.js).
function mapStep(dir) {
  const sel = MAP.sel != null ? MAP.sel : G.sys;
  const from = MAP.arrows.find(a => a.id === sel) || MAP.proj.find(q => q.id === sel) || MAP.proj.find(q => q.id === G.sys);
  if (!from) return;
  const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
  let best = null, bs = Infinity;
  for (const q of MAP.proj) {
    if (q.id === from.id || !mapInView(q.x, q.y)) continue;
    const dx = q.x - from.x, dy = q.y - from.y, along = dx * v[0] + dy * v[1], across = Math.abs(dx * v[1] - dy * v[0]);
    if (along < 4 || across > along) continue; // within 45 degrees of the way pressed
    const s = along + across * 2;
    if (s < bs) { bs = s; best = q; }
  }
  if (!best) for (const a of MAP.arrows) {
    if (a.id === from.id || (a.x - from.x) * v[0] + (a.y - from.y) * v[1] <= 0) continue;
    const d = hyp(a.x - from.x, a.y - from.y);
    if (d < bs) { bs = d; best = a; }
  }
  if (best) { MAP.sel = best.id; UI.mapSide(); }
}
function padMap(p, hit, ax, dt) {
  const [lx, ly, rx, ry] = ax;
  if (lx) mapTurn(1, -lx * 1.2 * dt);
  if (ly) mapTurn(0, -ly * 0.8 * dt);
  if (rx) mapTurn(2, -rx * 1.2 * dt);
  if (ry) mapZoomBy(-ry * 12 * dt, 0.05); // 0.6 of the scale a second, and on in past the gate network
  const d = padDir(PAD.held, [0, 0], dt); if (d) mapStep(d);
  if (hit(PB.A) && MAP.sel != null && MAP.sel !== G.sys) UI.mapPlot(MAP.sel);
  if (hit(PB.RB) && MAP.sel != null) UI.mapAddStop(MAP.sel);
  if (hit(PB.X)) padKey('KeyJ');
  if (hit(PB.L3)) padKey('KeyI');
  if (hit(PB.Y)) padKey('Tab');
  if (hit(PB.B) || hit(PB.VIEW)) padKey('KeyM');
  if (hit(PB.MENU)) padKey('Escape');
}
