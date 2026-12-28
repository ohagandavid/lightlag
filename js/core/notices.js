'use strict';
// The toolbox: the notice board. The game posts what has happened (the ship has come alongside
// a station, a sound should play, the game should be saved) and whoever cares listens. So the
// game never has to know there is a GUI, and plays the same without one.
//   alongside (loc)       the ship has pulled up to something it can dock at, land on, or board
//   docked (loc)          the ship is berthed at a settlement
//   papers (papers)       a new career has begun: who the captain is and what she flies
//   landed (loc)          the ship is down on a world with no settlement, or holding station over a giant
//   boarded (loc, found)  the crew are aboard a derelict; found is what they turned up
//   away                  the ship is in open space again, whatever window was open
//   gate-choice (gate)    the captain must pick where a gate's ring leads
//   gate-exit (summary)   the ship has come out of a gate
//   ship-lost             the ship is gone and the captain is in the escape pod
//   links-changed         a gate link was opened or closed
//   sound (name)          something worth hearing happened
//   save                  a good moment to save the game
const NOTICES = {};
function listen(what, fn) { (NOTICES[what] || (NOTICES[what] = [])).push(fn); }
function announce(what, ...args) { for (const fn of NOTICES[what] || []) fn(...args); }
// A sound, by name: the GUI's audio knows how each one goes.
const sfx = name => announce('sound', name);
