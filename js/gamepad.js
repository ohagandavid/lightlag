'use strict';
// Gamepad: any controller the browser reports in the standard layout (buttons named the Xbox way,
// as on the GameSir G8). Read once a frame by padTick() from the main loop. Flight reads held
// controls from INPUT.pad; one-off actions replay the keyboard's own key, so a button does just
// what its key does. In panels and menus an outline marks the chosen button (PAD.focus).
const PAD_DEAD = 0.2; // a stick ignores the first 20% of its travel, so a worn one doesn't drift
// standard-layout button numbers
const PB = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const PAD = { id: null, last: false, held: [], focus: null, focusAt: 0, rep: { dir: null, t: 0 } };

// The key a hint names, or the gamepad button that does the same once the pad is in use.
const PAD_NAMES = { F: 'A', J: 'A', H: 'B', X: 'X', B: 'D-pad left', M: 'View', I: 'left stick click', N: 'D-pad down', Z: 'D-pad up', C: 'D-pad right', Esc: 'Menu', S: 'left stick down', Tab: 'Y', T: 'View+↑', O: 'View+→', P: 'View+↓' };
function keyName(k) { return PAD.last && PAD_NAMES[k] ? PAD_NAMES[k] : k; }

function padFind() {
  let list = [];
  try { list = navigator.getGamepads ? [...navigator.getGamepads()] : []; } catch (e) { }
  return list.find(p => p && p.connected !== false && p.mapping === 'standard') || list.find(p => p && p.connected !== false) || null;
}
const dz = v => Math.abs(v || 0) < PAD_DEAD ? 0 : v;
const padBtn = (p, i) => { const b = p.buttons[i]; return !!b && (b.pressed || b.value > 0.3); };

// Replays a key through the keyboard's handler, marked as coming from the pad.
function padKey(code) {
  for (const type of ['keydown', 'keyup']) {
    const e = new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true });
    e.fromPad = true; document.body.dispatchEvent(e);
  }
}

function padTick(dt) {
  const p = padFind();
  if (!p) { if (PAD.id) { PAD.id = null; PAD.held = []; padClear(); } return; }
  if (PAD.id !== p.id) { PAD.id = p.id; PAD.held = p.buttons.map((b, i) => padBtn(p, i)); if (typeof UI !== 'undefined') UI.toast('Gamepad connected.'); return; }
  const now = p.buttons.map((b, i) => padBtn(p, i));
  const prev = PAD.held, hit = i => now[i] && !prev[i];
  const ax = p.axes.map(dz);
  const used = now.some(Boolean) || ax.some(v => v !== 0);
  if (used && !PAD.last) padUsed(true);
  PAD.held = now;
    if (!G || F.transit || F.spool) {
    if (!G && UI.open) padMenu(p, now, hit, ax, dt);
    return;
  }
  if (UI.open) return padMenu(p, now, hit, ax, dt);
  padClear();
  if (G.mode === 'map') return padMap(p, hit, ax, dt);
  if (G.mode !== 'fly' || F.dead) return;
  // held controls
  const [lx, ly, , ry] = ax;
  INPUT.pad = {
    turn: lx, thrust: ly < 0 ? -ly : 0, back: ly > 0.5,
    strafe: (now[PB.RB] ? 1 : 0) - (now[PB.LB] ? 1 : 0),
    fire: now[PB.RT], burn: now[PB.LT]
  };
  if (ry) CAM.z = clamp(CAM.z * Math.exp(-ry * 1.5 * dt), 0.2, 1.6);
  // one-off actions, the same as their keys
  if (hit(PB.A)) padKey(nearestInteract() ? 'KeyF' : 'KeyJ');
  // View held with the D-pad switches the HUDs and the transponder; a tap of View alone opens
  // the map when it is let go
  if (hit(PB.VIEW)) PAD.chord = false;
  if (now[PB.VIEW]) {
    const chord = { [PB.UP]: 'KeyT', [PB.RIGHT]: 'KeyO', [PB.DOWN]: 'KeyP' };
    for (const i in chord) if (hit(+i)) { padKey(chord[i]); PAD.chord = true; }
    if (hit(PB.LEFT)) PAD.chord = true;
  } else if (prev[PB.VIEW]) { const tap = PAD.chord === false; PAD.chord = null; if (tap) { padKey('KeyM'); return; } }
  const keys = now[PB.VIEW] ? { [PB.B]: 'KeyH', [PB.X]: 'KeyX', [PB.Y]: 'Tab', [PB.R3]: 'KeyR', [PB.L3]: 'KeyI', [PB.MENU]: 'Escape' }
    : { [PB.B]: 'KeyH', [PB.X]: 'KeyX', [PB.Y]: 'Tab', [PB.R3]: 'KeyR', [PB.L3]: 'KeyI', [PB.UP]: 'KeyZ', [PB.DOWN]: 'KeyN', [PB.LEFT]: 'KeyB', [PB.RIGHT]: 'KeyC', [PB.MENU]: 'Escape' };
  for (const i in keys) if (hit(+i)) { padKey(keys[i]); if (UI.open || G.mode !== 'fly') return; }
}

// A direction from the D-pad, or the left stick pushed well over: held, it repeats.
function padDir(now, ax, dt) {
  const [lx, ly] = ax;
  const d = now[PB.UP] || ly < -0.5 ? 'up' : now[PB.DOWN] || ly > 0.5 ? 'down' : now[PB.LEFT] || lx < -0.5 ? 'left' : now[PB.RIGHT] || lx > 0.5 ? 'right' : null;
  const r = PAD.rep;
  if (d !== r.dir) { r.dir = d; r.t = 0.35; return d; }
  if (!d) return null;
  r.t -= dt; if (r.t <= 0) { r.t = 0.12; return d; }
  return null;
}

// ---------- panels and menus ----------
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
  const where = UI.open + ':' + (UI.open === 'dock' ? UI.tab : UI.open === 'ship' ? UI.sub : '');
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
  let best = null, bs = Infinity;
  for (const e of items) {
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
  if (hit(PB.B)) { padKey('Escape'); return; }
  if (hit(PB.MENU) && G && UI.open === 'menu') { padKey('Escape'); return; }
  if (hit(PB.L3) && G && UI.open === 'ship') { padKey('KeyI'); return; }
}

// ---------- the gate map ----------
// The nearest system that way on the screen from the selected one (or your own).
function mapStep(dir) {
  const from = MAP.proj.find(q => q.id === (MAP.sel != null ? MAP.sel : G.sys)) || MAP.proj.find(q => q.id === G.sys);
  if (!from) return;
  const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
  let best = null, bs = Infinity;
  for (const q of MAP.proj) {
    if (q.id === from.id) continue;
    const dx = q.x - from.x, dy = q.y - from.y, along = dx * v[0] + dy * v[1], across = Math.abs(dx * v[1] - dy * v[0]);
    if (along < 4 || across > along) continue; // within 45 degrees of the way pressed
    const s = along + across * 2;
    if (s < bs) { bs = s; best = q; }
  }
  if (best) { MAP.sel = best.id; UI.mapSide(); }
}
function padMap(p, hit, ax, dt) {
  const [lx, ly, rx, ry] = ax;
  if (lx) mapTurn(1, -lx * 1.2 * dt);
  if (ly) mapTurn(0, -ly * 0.8 * dt);
  if (rx) mapTurn(2, -rx * 1.2 * dt);
  if (ry) mapZoomBy(-ry * 12 * dt, 0.05); // 0.6 of the scale a second, and on in past the Gate Network
  const d = padDir(PAD.held, [0, 0], dt); if (d) mapStep(d);
  if (hit(PB.A) && MAP.sel != null && MAP.sel !== G.sys) { plotRoute(MAP.sel); UI.mapSide(); }
  if (hit(PB.X)) padKey('KeyJ');
  if (hit(PB.Y)) padKey('Tab');
  if (hit(PB.B) || hit(PB.VIEW)) padKey('KeyM');
  if (hit(PB.MENU)) padKey('Escape');
}
// Hints and the outline follow whichever was used last, the pad or the keyboard.
function padUsed(on) { PAD.last = on; document.body.classList.toggle('pad', on); }
addEventListener('gamepadconnected', () => padUsed(true));
