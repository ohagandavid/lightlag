'use strict';
// The three things every part of the game shares: units, the generated universe, and the saved
// game.
const AU = 1000;        // in-system units per astronomical unit
// Everything here is generated on demand from galaxy.js stubs and cached in U.
const DAY_SEC = 20; // real seconds per in-game day while flying

// A galaxy can hold up to trillions of stars, so nothing is generated up front.
// Space is cut into cubic cells; each cell's gated systems, their gate links and
// everything built on them are generated on demand, deterministically from the
// settings, and cached. Positions are in light-years, with the galaxy centred on
// the origin and its disc in the x-y plane. The player flies in 2D inside a
// system, but the systems themselves sit in this 3D galaxy.
let U = null; // generated universe: settings and caches
let G = null; // dynamic game state (saved)

let difficulty = 'medium';
const diff = () => DIFFICULTY[difficulty];
