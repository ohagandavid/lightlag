'use strict';
// The catalogue: every kind of ship, item, celestial object, and crew member in the game, in
// one place. Four families, each with its shelves; an entry is found as
// CATALOG.<family>.<shelf>.<id>, and every entry carries its own id and a name. The tables
// themselves are the ones the rest of this folder declares (HULL, WEAPONS, PK, ROLES, ...),
// so a new kind of thing is added once, to its table, and turns up here.
const byId = list => Object.fromEntries(list.map(e => [e.id, e]));
const CATALOG = {
  ships: {
    builders: CORPS,
    hulls: byId(HULLS.filter(h => !h.cap)),
    capitals: byId(HULLS.filter(h => h.cap)),
    wild: NPCH,
    craft: CRAFT
  },
  items: {
    goods: GOOD, weapons: WEAPONS, upgrades: UPG, rooms: ROOM, facilities: FAC, engines: THRUST,
    missiles: MSIZE, warheads: WARHEAD, huds: HUDS, wards: { ward: WARD }, policies: { rider: RIDER }, gatekits: GATEKIT
  },
  celestial: {
    galaxies: GALTYPE, stars: STARCLASS, wells: WELL, planets: PK, asteroids: ROID, gates: GATECLS,
    settlements: SETTLEMENTS, structures: STRUCTURES
  },
  crew: { hired: ROLES, aboard: ABOARD }
};
for (const [family, shelves] of Object.entries(CATALOG)) for (const [shelf, entries] of Object.entries(shelves)) for (const [id, e] of Object.entries(entries)) {
  if (!e.name) throw new Error(`Catalogue: ${family}.${shelf}.${id} has no name`);
  if (e.id == null) e.id = id;
}
// The entry with this id on any shelf of a family, or undefined: catalogued('ships', 'kestrel').
const catalogued = (family, id) => { for (const shelf of Object.values(CATALOG[family])) if (Object.hasOwn(shelf, id)) return shelf[id]; };
