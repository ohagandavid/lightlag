'use strict';
// Flight: the space round the ship right now, what the pilot is holding down, and messages to
// the captain.
const F = { ents: [], shots: [], mis: [], launchQ: [], tracers: [], flak: { bursts: 0, power: 0 }, parts: [], picks: [], roids: [], msgs: [], t: 0, firedT: -9, scan: null, nav: null, auto: false, spawnT: 0, target: null, dead: false, etiqT: 0, hailCD: 0, deadT: 0 };
const INPUT = { k: {}, mx: null, my: null, mdown: false, mouseAim: false, pad: {} }; // pad: held gamepad controls (gamepad.js)
function msg(text, col = '#cfe8ff', log = false) {
  if (G && G.mode === 'dock' && typeof UI !== 'undefined' && UI.loc) UI.notes.push(text);
  F.msgs.push({ text, col, t: F.t });
  if (F.msgs.length > 7) F.msgs.shift();
  if (log) logAdd({ d: G.day, text });
}
// The captain's log (console, Log tab): newest first, capped so saves stay small.
function logAdd(e) { G.log.unshift(e); if (G.log.length > 80) G.log.pop(); }
function msgFrom(e, text) { msg(`${e.name} (${e.fac === 'raider' || e.fac === 'fauna' ? orgName(e.org) : SP[e.fac].name}): ${text}`, e.fac === 'raider' ? SP.raider.color : SP[e.fac].color); }
