'use strict';
// The Encyclopedia Galactica: the entries of everything the catalogue holds: ships and the
// yards that build them, goods, weapons and fittings, crew, and stars, worlds, and structures.
// A gist is worked out from the kind of the row and its figures, so no row needs a sentence written.
const encShelfRefs = (family, shelves) => shelves.flatMap(s => Object.keys(CATALOG[family][s]).map(id => `${family}.${s}:${id}`));
ENC_LISTS.ships = () => encShelfRefs('ships', ['hulls', 'capitals', 'wild', 'craft']);
ENC_LISTS.builders = () => encShelfRefs('ships', ['builders']);
ENC_LISTS.goods = () => encShelfRefs('items', ['goods']);
ENC_LISTS.fittings = () => encShelfRefs('items', Object.keys(CATALOG.items).filter(s => s !== 'goods'));
ENC_LISTS.crew = () => encShelfRefs('crew', Object.keys(CATALOG.crew));
ENC_LISTS.stars = () => encShelfRefs('celestial', Object.keys(CATALOG.celestial));
const ENC_NOUN = {
  builders: 'Shipbuilder', hulls: 'Ship', capitals: 'Capital ship', wild: 'Ship that others fly', craft: 'Escort craft', goods: 'Good', weapons: 'Weapon',
  upgrades: 'Upgrade', rooms: 'Ship room', facilities: 'Ship facility', engines: 'Engine', missiles: 'Missile', warheads: 'Warhead', huds: 'HUD', wards: 'Ward',
  policies: 'Insurance rider', gatekits: 'Gate kit', hired: 'Crew role', aboard: 'Crew aboard', galaxies: 'Kind of galaxy', stars: 'Star class',
  wells: 'Gravity well', planets: 'Kind of world', asteroids: 'Asteroid', gates: 'Gate', settlements: 'Kind of settlement', structures: 'Structure'
};
const cr = v => `${fmt(v)} cr`, num = v => fmt(v);
const HULL_FIG = [['price', 'Price', cr], ['armor', 'Hull integrity', num], ['shield', 'Shields', num], ['cargo', 'Cargo', num], ['crew', 'Berths', num], ['minCrew', 'Minimum crew', num],
  ['ws', 'Weapon mounts', num], ['bays', 'Room bays', num], ['acc', 'Thrust', num], ['vmax', 'Top speed', num]];
// The figures of each shelf: [key, label, how it is written].
const ENC_FIG = {
  hulls: HULL_FIG, capitals: HULL_FIG.concat([['mass', 'Mass (kilotonnes)', num], ['power', 'Extra power', num]]),
  wild: [['armor', 'Hull integrity', num], ['shield', 'Shields', num], ['acc', 'Thrust', num], ['vmax', 'Top speed', num]],
  craft: [],
  weapons: [['price', 'Price', cr], ['dmg', 'Damage', num], ['rate', 'Seconds between shots', v => v], ['range', 'Range', num], ['speed', 'Shot speed', num], ['energy', 'Power drawn', num]],
  upgrades: [['base', 'Base price', cr]], rooms: [['base', 'Price', cr], ['max', 'At most', num], ['cargo', 'Cargo each', num], ['beds', 'Beds each', num], ['free', 'Fitted before they fill the hold', num], ['space', 'Cargo space each after that', num]], facilities: [['price', 'Price', cr]], engines: [['base', 'Base price', cr]],
  missiles: [['price', 'Price', cr], ['dmg', 'Damage', num], ['hits', 'Hits to kill', num], ['speed', 'Speed', num], ['blast', 'Blast radius', num], ['reload', 'Reload, in seconds', v => v]],
  warheads: [['price', 'Price', cr], ['mult', 'Damage multiple', v => `${v}×`], ['blast', 'Extra blast radius', num]],
  huds: [['price', 'Price', cr], ['key', 'Key', v => `[${v}]`]], wards: [['price', 'Price', cr], ['max', 'Most carried', num]], policies: [['share', 'Share of the day\'s earnings', v => `${Math.round(v * 100)}%`]],
  gatekits: [['price', 'Price', cr], ['units', 'Small-gate units', num], ['ring', 'Ring size', num]], hired: [['fee', 'Fee', cr], ['wage', 'Wage a day', cr]], aboard: [['wage', 'Wage a day', cr]],
  galaxies: [], stars: [['r', 'Radius', num], ['m', 'Mass (suns)', num], ['L', 'Luminosity (suns)', num]], wells: [['gm', 'Pull', num]],
  planets: [['hz', 'Ground', v => HAZ[v]]], asteroids: [], gates: [['size', 'Ring size', num]], settlements: [], structures: []
};
// What a key names in another table: [label, the shelf its value is a row of].
const ENC_REF = { corp: ['Builder', 'ships.builders'], gives: ['Yields', 'items.goods'], min: ['Smallest missile', 'items.missiles'] };
const encFigures = (shelf, row) => (ENC_FIG[shelf] || []).filter(([k]) => row[k] != null).map(([k, label, how]) => [label, how(row[k])]);
const encGist = (shelf, row, figs) => `${ENC_NOUN[shelf]}. ${figs.length ? figs.slice(0, 3).map(([l, v]) => `${l} ${v}`).join(', ') : row.desc || row.blurb || ''}`;
// The peoples whose yards sell a builder's hulls (those she has met, and how many she has not).
function encSoldBy(corp) {
  const has = Object.keys(SP).filter(k => (SP[k].corps || []).includes(corp)), met = has.filter(encMet), rest = has.length - met.length;
  const items = met.map(k => encLink('species:' + k)); if (rest) items.push(`${rest} ${rest === 1 ? 'people' : 'peoples'} not yet contacted`);
  return encField('Sold by', encList(items));
}
const encHullRef = id => `ships.${HULL[id].cap ? 'capitals' : 'hulls'}:${id}`;
const encNames = ids => encText(encList(ids));
ENC_ENTRY.row = function (id, ref) {
  const { family, shelf, row } = encRow(ref), title = ENC_RENAMED[ref] || row.name, kind = encRowKind({ family, shelf });
  const figs = encFigures(shelf, row), fields = [], extra = {};
  let gist = encGist(shelf, row, figs);
  if (shelf === 'builders') {
    fields.push(encField('About', row.blurb), encField('Hulls', encLinkList(HULLS.filter(h => h.corp === id).map(h => encHullRef(h.id)))), encSoldBy(id));
  } else if (shelf === 'hulls' || shelf === 'capitals') {
    fields.push(encField('Builder', encLink('ships.builders:' + row.corp)), encField('Class', `${HCLASS[hullClass(row)]} class`), encField('About', row.desc), encSoldBy(row.corp));
    if (G.p && G.p.hull === id) extra.mark = 'your ship';
  } else if (shelf === 'craft') {
    const h = HULL[row.hull]; if (h) { fields.push(encField('Flies as', encLink(encHullRef(row.hull)))); gist = `${ENC_NOUN.craft}. ${cap(aan(h.name))} flying escort.`; }
  } else if (shelf === 'goods') {
    const made = Object.keys(ECON).filter(e => ECON[e].prod.includes(id)), wanted = Object.keys(ECON).filter(e => ECON[e].cons.includes(id));
    gist = `Good. Usually ${cr(row.base)}.${made.length ? ` Made by ${encNames(made.map(e => ECON[e].name))} worlds.` : ''}`;
    fields.push(encField('Usual price', cr(row.base)), encField('Contraband', row.illegal ? 'Yes: illegal in most ports.' : 'No.'),
      encField('Made by', encLinkList(made.map(e => 'econ:' + e))), encField('Wanted by', encLinkList(wanted.map(e => 'econ:' + e))));
  }
  if (row.desc && !fields.some(f => f && f.label === 'About')) fields.push(encField('About', row.desc));
  for (const [k, [label, to]] of Object.entries(ENC_REF)) if (row[k] != null && encHas(`${to}:${row[k]}`) && !fields.some(f => f && f.label === label) && shelf !== 'hulls' && shelf !== 'capitals') fields.push(encField(label, encLink(`${to}:${row[k]}`)));
  if (shelf === 'planets') fields.push(encField('Conditions', `${row.ht}.`));
  if (shelf !== 'goods') fields.push(encField('Figures', figs.map(([l, v]) => `${l} ${v}.`).join(' ')));
  return encMake(ref, kind, title, gist, fields, extra);
};
