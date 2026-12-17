'use strict';
// Catalogue of ships: builders, hulls for sale, capital ships, alien and wild hulls, and hangar
// craft.
const CORPS = {
  halvorsen: { name: 'Halvorsen Yards', blurb: 'Reliable, repairable, beloved by nobody.' },
  meridian: { name: 'Meridian Heavy Industries', blurb: 'If it hauls, it\'s Meridian.' },
  brood: { name: 'Kesh Brood-foundry', blurb: 'Hulls grown, not built. Self-sealing chitin.' },
  lumen: { name: 'Lumen Drift Co.', blurb: 'Buoyant field geometry. Rated for crushing atmospheres.' },
  tide: { name: 'Tide-choir Wrights', blurb: 'Each hull is sung into shape over a season.' },
  lattice: { name: 'Lattice Works', blurb: 'Grown crystal. Centuries of deliberation per design.' },
  guild: { name: 'Cartographers\' Guild', blurb: 'Built for going where nobody has.' },
  wake: { name: 'Ashen Wake Surplus', blurb: 'Previous owners not available for comment.' }
};
const HULLS = [
  { id: 'skiff', name: 'Wren Skiff', corp: 'halvorsen', price: 9000, armor: 60, shield: 40, cargo: 20, crew: 3, minCrew: 1, ws: 1, bays: 1, acc: 230, turn: 3.6, vmax: 380, size: 12, env: 1, shape: 'skiff', col: '#c9d3dc', desc: 'The ship everyone learns on and nobody admits to missing.' },
  { id: 'pelican', name: 'Pelican Hauler', corp: 'halvorsen', price: 30000, armor: 130, shield: 60, cargo: 80, crew: 5, minCrew: 2, ws: 1, bays: 3, acc: 150, turn: 2.3, vmax: 300, size: 20, env: 1, shape: 'hauler', col: '#d8c79a', desc: 'A flying warehouse with opinions about parking.' },
  { id: 'kestrel', name: 'Kestrel Interceptor', corp: 'halvorsen', price: 46000, armor: 100, shield: 110, cargo: 15, crew: 2, minCrew: 1, ws: 3, bays: 1, acc: 340, turn: 4.4, vmax: 520, size: 13, env: 1, shape: 'dart', col: '#e0e6ee', desc: 'Three hardpoints bolted to an engine.' },
  { id: 'sclerite', name: 'Hivewright Sclerite', corp: 'brood', price: 62000, armor: 230, shield: 80, cargo: 60, crew: 6, minCrew: 2, ws: 2, bays: 3, acc: 175, turn: 2.6, vmax: 330, size: 20, env: 1, shape: 'kesh', col: '#d7924a', desc: 'Grown chitin that slowly heals between fights. Smells faintly of honey.' },
  { id: 'drifter', name: 'Lumen Drifter', corp: 'lumen', price: 54000, armor: 80, shield: 170, cargo: 50, crew: 8, minCrew: 2, ws: 1, bays: 4, acc: 200, turn: 3.0, vmax: 360, size: 18, env: 2, shape: 'oru', col: '#9fe6d2', desc: 'Pressure-rated field hull. Built by beings who live inside storms.' },
  { id: 'tidecaller', name: 'Tidecaller', corp: 'tide', price: 88000, armor: 170, shield: 170, cargo: 70, crew: 10, minCrew: 3, ws: 2, bays: 4, acc: 195, turn: 2.8, vmax: 370, size: 21, env: 2, shape: 'thalm', col: '#5fb8d8', desc: 'Wet-rated corridors. Your crew will learn to sing or learn to swim.' },
  { id: 'lancer', name: 'Facet Lancer', corp: 'lattice', price: 125000, armor: 140, shield: 250, cargo: 30, crew: 3, minCrew: 1, ws: 4, bays: 2, acc: 270, turn: 3.4, vmax: 450, size: 16, env: 1, shape: 'shard', col: '#c4b6ff', desc: 'Designed over three centuries. Delivered on time, by Vashti reckoning.' },
  { id: 'atlas', name: 'Atlas Freighter', corp: 'meridian', price: 140000, armor: 320, shield: 150, cargo: 220, crew: 12, minCrew: 3, ws: 2, bays: 5, acc: 115, turn: 1.6, vmax: 270, size: 30, env: 1, shape: 'freighter', col: '#b8c0c8', desc: 'Moves cities. Turns like one.' },
  { id: 'corsair', name: 'Wake Corsair', corp: 'wake', price: 76000, armor: 150, shield: 120, cargo: 35, crew: 4, minCrew: 1, ws: 3, bays: 2, acc: 310, turn: 4.0, vmax: 480, size: 15, env: 1, shape: 'corsair', col: '#a86a5a', desc: 'Fast, mean, and the transponder has been filed off.' },
  { id: 'pathfinder', name: 'Guild Pathfinder', corp: 'guild', price: 165000, armor: 190, shield: 210, cargo: 60, crew: 8, minCrew: 2, ws: 2, bays: 6, acc: 235, turn: 3.0, vmax: 420, size: 19, env: 2, shape: 'path', col: '#e8d7a8', sensor: 2, desc: 'Long-range explorer with deep sensor wells and room for every facility.' },
  { id: 'tug', name: 'Halvorsen Bollard Tug', corp: 'halvorsen', price: 38000, armor: 210, shield: 70, cargo: 25, crew: 4, minCrew: 1, ws: 1, bays: 2, acc: 250, turn: 2.6, vmax: 300, size: 17, env: 1, shape: 'tug', col: '#e0b04a', desc: 'Pushes, pulls, and parks things bigger than towns. Engines on every face.' },
  { id: 'rambeak', name: 'Hivewright Rambeak', corp: 'brood', price: 58000, armor: 300, shield: 60, cargo: 20, crew: 4, minCrew: 1, ws: 2, bays: 1, acc: 280, turn: 2.8, vmax: 400, size: 18, env: 1, shape: 'rambeak', col: '#c4743a', desc: 'A beak of grown chitin with engines on its shoulders. Hits first, apologises never.' },
  // Capital ships (cap: 1-3): too big for small gates, and every one has a hyperdrive. mass in
  // kilotonnes; power adds to the reactor's output; hangar: [largest craft class, craft carried];
  // works: facilities built into the hull; gates: the gate cradle, in small-gate units (half
  // of a medium gate fills two); city: people living aboard.
  { id: 'ironside', name: 'Ironside Cruiser', corp: 'halvorsen', price: 650000, armor: 1300, shield: 700, cargo: 400, crew: 40, minCrew: 3, ws: 5, bays: 6, acc: 70, turn: 0.9, vmax: 210, size: 46, env: 2, shape: 'cruiser', col: '#9aa7b4', cap: 1, mass: 90, power: 20, hangar: ['light', 2], works: ['refinery', 'factory', 'missiles'], gates: 0, desc: 'A warship with a foundry in its belly. Fixes its own dents.' },
  { id: 'concord', name: 'Concord Fleet Carrier', corp: 'meridian', price: 1600000, armor: 2400, shield: 1300, cargo: 900, crew: 120, minCrew: 4, ws: 7, bays: 8, acc: 50, turn: 0.65, vmax: 175, size: 62, env: 2, shape: 'fleetcarrier', col: '#b7c3cf', cap: 2, mass: 260, power: 35, hangar: ['medium', 4], works: ['refinery', 'factory', 'farm', 'missiles'], gates: 1, desc: 'Flight decks, factory decks, and a farm deck, stacked like a city block.' },
  { id: 'worldship', name: 'Wayfarer Worldship', corp: 'guild', price: 4200000, armor: 4600, shield: 2400, cargo: 2000, crew: 400, minCrew: 6, ws: 10, bays: 10, acc: 34, turn: 0.45, vmax: 140, size: 84, env: 3, shape: 'worldship', col: '#e2d3a6', cap: 3, mass: 900, power: 60, hangar: ['large', 6], works: ['refinery', 'factory', 'farm', 'city'], gates: 2, city: 30000, desc: 'A town of thirty thousand with an engine at one end. It only just fits a medium gate.' }
];
const HULL = Object.fromEntries(HULLS.map(h => [h.id, h]));
// Strafe and forward engines each hull can carry, as a share of its main drive's thrust
// ([strafe, forward]; 0 = no mount). Traders lean on the angled output of the main drive;
// tugs and ramships push sideways nearly as hard as forwards, and come with them fitted
// (stock). These are not the manoeuvring jets the autopilot and docking clamps use.
const ENGINES = {
  skiff: [0.35, 0], pelican: [0, 0], kestrel: [0.5, 0.5], sclerite: [0.4, 0], drifter: [0.4, 0], tidecaller: [0.35, 0],
  lancer: [0.55, 0.5], atlas: [0, 0], corsair: [0.6, 0.6], pathfinder: [0.4, 0],
  tug: [0.9, 0.9, 'stock'], rambeak: [0.85, 0, 'stock'],
  ironside: [0.5, 0.5], concord: [0.5, 0.5], worldship: [0.5, 0.5]
};
for (const h of HULLS) { const e = ENGINES[h.id] || [0, 0]; h.strafe = e[0]; h.fwd = e[1]; h.stock = e[2] === 'stock'; }
// Size classes, by hull length: only a large-class hull has room to chill a hall for cold-loving guests.
const HCLASS = { light: 'Light', medium: 'Medium', large: 'Large', cruiser: 'Cruiser', carrier: 'Fleet carrier', worldship: 'Worldship' };
const CAPCLASS = ['', 'cruiser', 'carrier', 'worldship'];
const isCapital = h => !!(typeof h === 'string' ? HULL[h] : h).cap;
function hullClass(h) { h = typeof h === 'string' ? HULL[h] : h; if (h.cap) return CAPCLASS[h.cap]; const z = h.size; return z < 16 ? 'light' : z <= 20 ? 'medium' : 'large'; }
// Big enough to chill a hall for cold aliens: a large hull or any capital ship.
const roomy = h => ['large', 'cruiser', 'carrier', 'worldship'].includes(hullClass(h));
// The launcher a hull carries: missile size, tubes (missiles a salvo), magazine (missiles carried).
function launcher(h = G.p.hull) {
  h = typeof h === 'string' ? HULL[h] : h;
  if (h.cap) return { size: 'heavy', tubes: [0, 4, 6, 8][h.cap], mag: [0, 32, 48, 80][h.cap] };
  const c = hullClass(h);
  return c === 'light' ? { size: 'light', tubes: 1, mag: 4 } : c === 'medium' ? { size: 'light', tubes: 2, mag: 6 } : { size: 'medium', tubes: 2, mag: 12 };
}
const hasWorks = (h = G.p.hull) => ((typeof h === 'string' ? HULL[h] : h).works || []).includes('missiles');
// Hangar craft: escorts launched against raiders. Class order: light < medium < large.
const CRAFT = { light: { name: 'Kestrel escort', hull: 'kestrel' }, medium: { name: 'Sclerite escort', hull: 'sclerite' }, large: { name: 'Atlas gunship', hull: 'atlas' } };
const CRAFTORDER = ['light', 'medium', 'large'];
// Hulls nobody sells: the Quiet's own ships, and the two beasts that live in the dark.
const NPCH = {
  quiet: { name: 'Quiet vessel', size: 17, shape: 'quiet', col: '#e4e4ea', armor: 220, shield: 280, acc: 260, turn: 3, vmax: 420 },
  ray: { name: 'Void-ray', size: 34, shape: 'ray', col: '#c6f06a', armor: 170, shield: 0, acc: 150, turn: 2.0, vmax: 250 },
  worm: { name: 'Lithovore', size: 24, shape: 'worm', col: '#c2a878', armor: 120, shield: 0, acc: 210, turn: 2.8, vmax: 300 }
};
