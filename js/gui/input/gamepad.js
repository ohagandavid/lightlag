'use strict';
// GUI: the gamepad in flight, and the names of its buttons in hints.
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
// Hints and the outline follow whichever was used last, the pad or the keyboard.
function padUsed(on) { PAD.last = on; document.body.classList.toggle('pad', on); }
addEventListener('gamepadconnected', () => padUsed(true));
