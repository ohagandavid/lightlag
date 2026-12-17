'use strict';
// Catalogue of items: guns, missiles, and warheads.
const WEAPONS = {
  pulse: { name: 'Pulse Laser', price: 3000, dmg: 8, rate: 0.17, speed: 950, range: 750, energy: 3, col: '#7ff6ff', mine: 1, sm: 1, am: 1 },
  mining: { name: 'Mining Laser', price: 2500, dmg: 5, rate: 0.1, speed: 1000, range: 420, energy: 2, col: '#ffd966', mine: 3.2, sm: 0.6, am: 0.8 },
  driver: { name: 'Mass Driver', price: 7500, dmg: 17, rate: 0.33, speed: 1150, range: 950, energy: 2, col: '#e8e8e8', mine: 1.5, sm: 0.6, am: 1.4 },
  ion: { name: 'Ion Scrambler', price: 9000, dmg: 13, rate: 0.28, speed: 850, range: 650, energy: 5, col: '#8fa8ff', mine: 0.3, sm: 2.2, am: 0.3 },
  seeker: { name: 'Seeker Missiles', price: 12500, dmg: 42, rate: 1.1, speed: 480, range: 1400, energy: 7, col: '#ffa04a', mine: 1, sm: 1, am: 1.1, homing: true },
  plasma: { name: 'Plasma Lance', price: 17000, dmg: 30, rate: 0.5, speed: 720, range: 680, energy: 9, col: '#ff6ef2', mine: 1.2, sm: 1.4, am: 1.1 }
};
const NPCW = { spit: { name: 'Spit', dmg: 10, rate: 0.7, speed: 520, range: 520, energy: 0, col: '#c6f06a', sm: 1, am: 1 } };
const wpn = id => WEAPONS[id] || NPCW[id];

// Missiles ride in a magazine and leave in salvos (X), one from each launch tube; B picks which
// kind the next salvo uses. The hull sets the launcher: the size of missile, how many tubes and
// how many missiles it carries. Every missile has a warhead and is guided or not. A guided
// missile has fuel for three manoeuvres; after that it flies straight on until it burns out.
// Any weapon shot can bring a missile down, and flak turrets do it on their own.
const MSIZE = {
  light: { name: 'Light', dmg: 35, hits: 1, speed: 620, blast: 250, reload: 1.5, gap: 0.25, price: 300, len: 8 },
  medium: { name: 'Medium', dmg: 90, hits: 3, speed: 520, blast: 340, reload: 2, gap: 0.35, price: 900, len: 11 },
  heavy: { name: 'Heavy', dmg: 220, hits: 8, speed: 420, blast: 450, reload: 3, gap: 0.5, price: 2400, len: 15 }
};
const MSIZES = ['light', 'medium', 'heavy'];
// mult: damage multiplier; blast: share of the size's blast radius (0 = none); price: multiplier
const WARHEAD = {
  conv: { name: 'Conventional', mult: 1, blast: 0, price: 1, min: 'light', col: '#ffa04a' },
  nuke: { name: 'Nuclear', mult: 4, blast: 1, price: 6, min: 'medium', col: '#a8ff6a' },
  anti: { name: 'Antimatter', mult: 10, blast: 2, price: 20, min: 'heavy', col: '#e98aff' }
};
// Magazine keys: warhead-guidance (g guided, u unguided), in the order B cycles through them.
const MKINDS = ['conv-u', 'conv-g', 'nuke-u', 'nuke-g', 'anti-u', 'anti-g'];
const kindOf = k => { const [wh, g] = k.split('-'); return { wh, guided: g === 'g' }; };
const kindKey = (wh, guided) => `${wh}-${guided ? 'g' : 'u'}`;
const kindName = k => { const { wh, guided } = kindOf(k); return `${guided ? 'guided' : 'unguided'} ${WARHEAD[wh].name.toLowerCase()}`; };
const fitsWarhead = (wh, size) => MSIZES.indexOf(size) >= MSIZES.indexOf(WARHEAD[wh].min);
const missilePrice = (k, size) => { const { wh, guided } = kindOf(k); return Math.round(MSIZE[size].price * WARHEAD[wh].price * (guided ? 1.5 : 1)); };
// One missile's punch: damage on a hit, blast radius (0: none), hits it takes to shoot down.
function missileStats(size, wh) { const S = MSIZE[size], W = WARHEAD[wh]; return { dmg: S.dmg * W.mult, blast: S.blast * W.blast, hits: S.hits, speed: S.speed }; }
