'use strict';
// Flight: the space round the ship right now, what the pilot is holding down, and messages to
// the captain.
const F = { ents: [], shots: [], mis: [], launchQ: [], tracers: [], flak: { bursts: 0, power: 0 }, parts: [], picks: [], roids: [], msgs: [], t: 0, firedT: -9, scan: null, nav: null, auto: false, spawnT: 0, target: null, dead: false, lost: null, etiqT: 0, hailCD: 0, deadT: 0, sysT: 0, stay: {} };
// What the pilot is holding down. The GUI's keyboard, mouse, and gamepad write it; flight reads it.
// k: keys held, by code; pad: held gamepad controls; aimAt(): where in space the mouse points.
const INPUT = { k: {}, mx: null, my: null, mdown: false, mouseAim: false, pad: {}, aimAt: null };
// What a control is called in a hint: the key's own letter, until a gamepad says otherwise.
let keyName = k => k;
// Keep each button in a controller combination in its own brackets.
const keyHint = k => `[${keyName(k).replace(/\+(?=.)/g, ']+[')}]`;
// Where the ship is berthed, if it is, and what this visit has turned up. Not saved: a loaded
// game starts in open space. js/port adds what a captain can do there.
//   loc: the settlement; tether: trading through a cargo tether because the crew can't go in;
//   drones: the drones go in for them; notes: what to tell the captain; rumors: the cantina's gossip
const PORT = { loc: null, tether: false, drones: false, notes: [], rumors: [] };
function note(t) { PORT.notes.push(t); }
function msg(text, col = '#cfe8ff', log = false) {
  if (G && G.mode === 'dock' && PORT.loc) PORT.notes.push(text);
  F.msgs.push({ text, col, t: F.t });
  if (F.msgs.length > 7) F.msgs.shift();
  if (log) logAdd({ d: G.day, text });
}
// The captain's log (console, Log tab): newest first, capped so saves stay small.
function logAdd(e) { G.log.unshift(e); if (G.log.length > 80) G.log.pop(); }
function msgFrom(e, text) { msg(`${e.name} (${e.fac === 'raider' || e.fac === 'fauna' ? orgName(e.org) : SP[e.fac].name}): ${text}`, e.fac === 'raider' ? SP.raider.color : SP[e.fac].color); }
