'use strict';
// Catalogue of items: upgrades, room, facilities and modules, engines, HUDs, transit wards,
// insurance, and gate kits.
const UPG = {
  armor: { name: 'Armor Plating', base: 1500, desc: '+35% hull integrity per level' },
  shield: { name: 'Shield Emitters', base: 2000, desc: '+40% shield capacity and faster regeneration' },
  reactor: { name: 'Reactor', base: 2200, desc: 'More power: weapons, shields, and afterburner draw on it' },
  engine: { name: 'Engines', base: 1800, desc: '+12% acceleration and top speed per level' },
  sensor: { name: 'Sensors', base: 1300, desc: '+radar range, scan range, and pickup reach' }
};
const upgPrice = (k, lv) => Math.round(UPG[k].base * Math.pow(lv + 1, 1.7) / 50) * 50;
// Room added to a hull at an outfitter. Each pod or quarters costs more than the last (base times the
// count once it is fitted), and none of it moves to the next hull.
const ROOM = {
  pod: { name: 'Cargo pods', base: 900, max: 8, cargo: 10, desc: '+10 cargo each' },
  cryo: { name: 'Cryobed Module', base: 1500, beds: 5, free: 5, space: 5, // free: how many fit before each takes this much space in the hold
    desc: 'Five beds sized for large humanoids. Sleepers eat nothing during jumps. Waking costs a little morale. Cold species and captains enjoy the beds. After five modules each takes 5 cargo.' },
  quarters: { name: 'Crew quarters', base: 1200, max: 5, berths: 2, desc: '+2 berths each' }
};
const FAC = {
  refinery: { name: 'Ore Refinery', price: 8000, desc: 'Turns raw ore into refined metals while you fly (2 ore to 1 metal, about one batch a day).' },
  galley: { name: 'Galley', price: 4000, desc: 'With a Galley a crate feeds 8 a day, 12 with a deckhand to work it, and 16 with a cook. A fed crew\'s morale settles at 80, or 90 with a cook.' },
  lab: { name: 'Science Lab', price: 9000, desc: '+50% value from surveys, anomalies, and derelict data.' },
  medbay: { name: 'Medbay', price: 6000, desc: 'Treats injuries: safer expeditions and safer alien cuisine.' },
  xlat: { name: 'Translator Matrix', price: 7000, desc: 'Better odds that an etiquette slip reads as an accident, and that hails calm things down.' },
  env1: { name: 'Env-suit Locker', price: 5000, desc: '+1 environment tolerance (cold, pressure, toxins).' },
  env2: { name: 'Hardsuit Bay', price: 14000, desc: '+2 environment tolerance. Stacks with the suit locker.' },
  flak: { name: 'Flak Turret', price: 6000, stack: true, desc: 'Fires on its own at hostile missiles within 450 m, drawing power as it fires. Never at ships. Fit more than one for more flak.' },
  tractor: { name: 'Tractor Array', price: 5000, desc: 'Triples the reach at which ore and salvage are pulled aboard.' },
  // Capital ships only (cap): people and drones. Residents and marines come from the port's people.
  habitat: { name: 'Habitat module', price: 60000, stack: true, cap: true, people: 5000, desc: 'Homes for 5,000 civilians from the port where it is fitted. They pay rent by their own civilisation\'s custom; post-scarcity peoples pay none.' },
  barracks: { name: 'Barracks module', price: 50000, stack: true, cap: true, people: 100, desc: '100 marines from the port where it is fitted, paid 2 cr a day each (post-scarcity marines serve for free). They hold the bridge against a mutiny, and walk off if payday is missed.' },
  drones: { name: 'Drone factory', price: 80000, stack: true, cap: true, drones: 4, desc: 'Builds and keeps 4 drones, piloted from inside the ship. They land on worlds too harsh for the crew, dive into gas giants and ice giants, where nothing can land, and carry cargo into habitats the crew can\'t enter. Lost drones are rebuilt, one a day.' }
};
// Built-in works of capital hulls: what they make each day.
const WORKS = {
  refinery: { name: 'Ore refinery', desc: 'Turns raw ore into refined metals (2 to 1, up to 6 a day; capital ships 30).' },
  factory: { name: 'Factory', desc: 'Turns refined metals into machinery (2 to 1, up to 10 a day).' },
  farm: { name: 'Farms', desc: 'Grow food staples: 8 crates a day on a fleet carrier, 30 on a worldship.' },
  missiles: { name: 'Missile works', desc: 'Builds a heavy guided missile every 20 seconds in flight, even mid-battle, from 2 refined metals and 1 machinery in the hold, until the magazine is full. While there is machinery aboard, the factory leaves it the metals.' },
  city: { name: 'City', desc: 'Thirty thousand people living aboard, six habitats\' worth: only a worldship is big enough for one. They pay rent by their own custom: 600 cr a day from the Guild\'s human townsfolk.' }
};
// The two kinds of engine sold at outfitters: price grows with the mount and the hull.
const THRUST = {
  side: { name: 'Strafe engines', mount: 'strafe', base: 4000, desc: 'Side engines: [Q] and [E] (or [A] and [D] with mouse aim) push the ship sideways without turning it.' },
  retro: { name: 'Forward engine', mount: 'fwd', base: 3500, desc: 'Faces forward: [S] backs the ship off along its nose, with no flip and burn.' }
};
const thrustPrice = (k, h) => { h = typeof h === 'string' ? HULL[h] : h; return Math.round(THRUST[k].base * h[THRUST[k].mount] * h.size / 12 / 100) * 100; };
// Two heads-up displays sold at outfitters, fitted on the console (no facility bay):
// the Tactical HUD turns the target readout into a list of the target, the three nearest
// threats, and every ally running a transponder; the Mining HUD tags valuable asteroids and
// unlooted derelicts. Ships run transponders in normal flight; warships go dark to fight,
// raiders never light theirs, smugglers fly dark, and a dark ship reads as a threat.
const HUDS = {
  tactical: { name: 'Tactical HUD', price: 7500, key: 'T', desc: 'The target readout lists the target, the three nearest enemies, and every ally running a transponder, coloured by side, out to radar range. A Tactician reads enemy power and weapons, and marks the zones other peoples keep round their ships.' },
  mining: { name: 'Mining HUD', price: 5000, key: 'O', desc: 'Tags isotope-rich and crystal asteroids and unlooted derelicts. With superior sensors (Mk 3 or better) it finds the asteroids hiding xeno-artifacts.' }
};
const WARD = { name: 'Transit ward', price: 6500, max: 3, desc: 'A one-use field cage from a high-tech dealer. If a gate link fails mid-transit, it burns out holding the ship together: you arrive badly damaged instead of not at all. It does nothing for ordinary rough transits.' };
// Halvorsen Mutual's mutiny rider, sold at shipyards: the basic policy excludes mutiny, and the
// rider covers one hull for a share of that hull's price.
const RIDER = { name: 'Mutiny rider', share: 0.05 };
// Gates a capital ship can carry: units of its gate cradle (HULL.gates), and the ring it makes.
const GATEKIT = {
  small: { name: 'Small gate', price: 220000, units: 1, ring: 1, desc: 'A whole standard gate, folded. Set it down anywhere clear of other gates to open a small link back to the system where it was bought.' },
  half: { name: 'Half of a medium gate', price: 520000, units: 2, ring: 2, desc: 'One half of a medium gate. Join it to a waiting half to open a medium link back to the system where it was bought. Only a worldship can carry one.' }
};
