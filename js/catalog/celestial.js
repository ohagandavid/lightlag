'use strict';
// Catalogue of celestial objects: stars, gravity wells, planets, asteroids, gates, and
// structures.
// Star classes. w: weight in an old population, wy: in a young (star-forming) one.
// m: mass (sets the gravity well), L: luminosity (sets the habitable zone), pl: planet count range.
const STARCLASS = {
  O: { name: 'Blue giant', c: '#9db4ff', r: 430, m: 16, L: 2e4, w: 0, wy: 1.2, pl: [0, 2] },
  A: { name: 'White star', c: '#cad7ff', r: 300, m: 2, L: 20, w: 0.05, wy: 6, pl: [1, 5] },
  F: { name: 'Yellow-white star', c: '#fff4e0', r: 260, m: 1.3, L: 3, w: 1.2, wy: 9, pl: [2, 7] },
  G: { name: 'Yellow dwarf', c: '#ffd27a', r: 240, m: 1, L: 1, w: 7, wy: 10, pl: [2, 8] },
  K: { name: 'Orange dwarf', c: '#ffb067', r: 210, m: 0.75, L: 0.35, w: 12, wy: 12, pl: [2, 7] },
  M: { name: 'Red dwarf', c: '#ff8a5c', r: 165, m: 0.3, L: 0.03, w: 60, wy: 50, pl: [1, 5] },
  RG: { name: 'Red giant', c: '#ff5a3c', r: 560, m: 1.2, L: 300, w: 3, wy: 0.4, pl: [1, 4] },
  WD: { name: 'White dwarf', c: '#e8f0ff', r: 80, m: 0.6, L: 0.003, w: 10, wy: 0.8, pl: [0, 3] },
  NS: { name: 'Neutron star', c: '#b8f0ff', r: 45, m: 1.4, L: 0, w: 0.6, wy: 0.3, pl: [0, 2] },
  BD: { name: 'Brown dwarf', c: '#b0583a', r: 130, m: 0.05, L: 0.0001, w: 5, wy: 4, pl: [0, 3] },
  // never drawn by weight: a quarter of the neutron-star picks collapse further, into black holes
  BH: { name: 'Black hole', c: '#ffb070', r: 60, m: 10, L: 0, w: 0, wy: 0, pl: [0, 2] }
};
// How welcoming each star class is to civilisations (multiplies the chance a gated system is inhabited).
const STARHAB = { O: 0.35, A: 0.75, F: 0.97, G: 1, K: 1, M: 0.96, RG: 0.65, WD: 0.6, NS: 0.15, BD: 0.65, BH: 0.12 };
// Black holes and neutron stars pull hard enough to matter in flight (js/flight/gravity.js).
// The pull is GM/r²: the no-go ring for a ship is where it equals the ship's own thrust, so a
// Wren Skiff's ring is 3.7 AU round a black hole and 1.3 AU round a neutron star. Inside the
// deep well (2 AU, 0.5 AU) the pull steepens past anything a ship can make, afterburner and all.
// planets: where worlds begin; clear: where nothing else is left fixed or orbiting; gate: the
// nearest a gate stands.
const WELL = {
  BH: { name: 'Black hole well', gm: 230 * 3700 * 3700, deep: 2 * AU, planets: 7600, clear: 6200, gate: 12 * AU },
  NS: { name: 'Neutron star well', gm: 230 * 1300 * 1300, deep: 0.5 * AU, planets: 2600, clear: 2200, gate: 5.5 * AU }
};
// hz: how hostile the ground is (see HAZ); ht: what that is like. clouds: a giant, with no ground
// at all: nothing lands there, a ship can only hold station above it, and only drones go down.
const PK = {
  temperate: { name: 'Temperate world', c: ['#5aa36f', '#3e7fb8'], hz: 0, ht: 'Breathable air, mild' },
  ocean: { name: 'Ocean world', c: ['#2a6fb8', '#5ab4e0'], hz: 1, ht: 'Planet-wide ocean and storm belts' },
  desert: { name: 'Desert world', c: ['#d1a865', '#a8743f'], hz: 1, ht: 'Thin air, 60°C days' },
  barren: { name: 'Barren rock', c: ['#9a9590', '#5f5a56'], hz: 1, ht: 'Airless, hard vacuum' },
  frozen: { name: 'Frozen world', c: ['#dcecf5', '#9fc3d8'], hz: 2, ht: '-190°C nitrogen snow' },
  toxic: { name: 'Toxic world', c: ['#c4bf4f', '#8a7a2a'], hz: 3, ht: 'Corrosive sulfuric clouds' },
  volcanic: { name: 'Volcanic world', c: ['#5a2a22', '#f0642a'], hz: 4, ht: 'Lava plains, 480°C' },
  gas: { name: 'Gas giant', c: ['#e0b07a', '#a8704a'], hz: 5, clouds: true, ht: 'Crushing pressure, no surface' },
  icegiant: { name: 'Ice giant', c: ['#8cc4e0', '#5a8fc0'], hz: 5, clouds: true, ht: 'Methane winds, no surface' }
};
const HAZ = ['Safe', 'Suit needed', 'Hostile', 'Severe', 'Extreme', 'Lethal'];
// What an expedition brings back from each kind of world, first find first.
const EXPO = { gas: ['iso', 'water'], icegiant: ['water', 'iso'], barren: ['ore', 'iso'], frozen: ['water', 'crystal'], desert: ['ore', 'crystal'], volcanic: ['iso', 'metal'], toxic: ['iso', 'data'], temperate: ['food', 'delic', 'protein'], ocean: ['food', 'protein', 'water'] };
// Asteroid kinds: the colour of the rock, and the trade good it breaks up into.
const ROID = {
  ore: { name: 'Ore asteroid', col: '#8b7d6e', gives: 'ore' },
  ice: { name: 'Ice asteroid', col: '#b8d8e8', gives: 'water' },
  crystal: { name: 'Crystal asteroid', col: '#b48cff', gives: 'crystal' },
  rich: { name: 'Isotope-rich asteroid', col: '#d8a050', gives: 'iso' }
};
// Gate sizes. Small gates take light, medium and large hulls; medium gates capital ships too
// (a worldship only just scrapes through); large gates anything. Small gates can be carried
// whole and medium gates in two halves; large gates are built where they stand.
const GATECLS = {
  1: { name: 'Standard gate', size: 110, sz: 'small', gate: 'gate', desc: 'One ring paired with one far ring. Too small for any capital ship.' },
  2: { name: 'Heavy gate', size: 165, sz: 'medium', gate: 'heavy gate', desc: 'Crowded gravity wells: a larger ring, sited farther out, paired with one far ring. Capital ships fit; a worldship only just.' },
  3: { name: 'Great gate', size: 250, sz: 'large', gate: 'great gate', desc: 'Dense core or nebula: a huge ring far from the star, paired with one far ring, hungry for power and upkeep. Anything fits.' }
};
// Kinds of settlement: places with people, and usually a dock.
const SETTLEMENTS = {
  city: { name: 'Surface city' }, colony: { name: 'Lunar colony' }, station: { name: 'Orbital station' },
  oneill: { name: 'O\'Neill cylinder' }, carrier: { name: 'Carrier-ship' }, outpost: { name: 'Asteroid outpost' },
  node: { name: 'Quiet node' }, concourse: { name: 'Visitor concourse' }, reef: { name: 'Cloud-reef' },
  rimehold: { name: 'Ice-hold' }, elderhold: { name: 'Elder hall' }, giant: { name: 'Giant O\'Neill cylinder' }
};
// Kinds of structure and sight with nobody home, and the two kinds of world a planet kind
// doesn't name.
const STRUCTURES = {
  ruin: { name: 'Ruin' }, derelict: { name: 'Derelict' }, anomaly: { name: 'Anomaly' }, gate: { name: 'Gate' },
  gatehalf: { name: 'Unfinished gate' }, farstar: { name: 'Neighbouring star' }, moon: { name: 'Moon' }, rogue: { name: 'Rogue planet' }
};
// Every kind of place, by the type a system's map gives it.
const LOCT = Object.assign({}, SETTLEMENTS, STRUCTURES);
