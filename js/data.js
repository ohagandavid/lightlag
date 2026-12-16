'use strict';
// ---------- utilities ----------
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const hyp = Math.hypot;
const angNorm = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function RNG(seed) {
  let a = seed >>> 0;
  const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return {
    f, range: (x, y) => x + (y - x) * f(), int: (x, y) => Math.floor(x + (y - x + 1) * f()),
    pick: a => a[Math.floor(f() * a.length)], chance: p => f() < p,
    shuffle: a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
    wpick: (obj) => { let t = 0; for (const k in obj) t += obj[k]; let x = f() * t; for (const k in obj) { x -= obj[k]; if (x <= 0) return k; } return Object.keys(obj)[0]; }
  };
}
const R = RNG((Date.now() ^ (Math.random() * 1e9)) >>> 0);
const fmt = n => Math.round(n).toLocaleString('en-US');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const SYL = ['ka', 've', 'tha', 'ra', 'lo', 'mi', 'sen', 'dar', 'qu', 'is', 'or', 'an', 'tel', 'ux', 'yr', 'bel', 'co', 'zan', 'fi', 'mor', 'ak', 'ith', 'oss', 'em', 'rha', 'vel', 'sha', 'dun', 'pri', 'tal', 'ne', 'gol', 'ere', 'kai', 'nox', 'ul', 'vor', 'ba', 'li', 'sar'];
function genName(r) { let s = ''; const n = r.chance(0.6) ? 2 : 3; for (let i = 0; i < n; i++) s += r.pick(SYL); return cap(s); }

// ---------- species & polities ----------
const SP = {
  human: {
    name: 'Humans', polity: 'Meridian Compact', color: '#6cc4ff', reach: 22, home: ['temperate', 'ocean', 'desert'], hab: 0, hazText: 'Shirt-sleeve habitat',
    etiq: null, temper: 0.3,
    desc: 'Loud, curious, and everywhere the gates allowed. The Meridian Compact is a federation of human worlds held together by trade law and a shared fear of the dark between gates.',
    greet: ['Meridian traffic, go ahead.', 'Good to see a friendly transponder out here.', 'Keep it slow near the stations, captain.', 'You\'re a long way from anywhere, friend.'],
    calm: ['Fine. Keep your guns cold.', 'Alright. Misunderstanding logged.'],
    names: ['Halcyon', 'Second Chances', 'Margin Call', 'Ada\'s Promise', 'Long Haul', 'Bright Ledger', 'Kettle', 'Persistence', 'Mercy Run', 'Copper Sun'],
    crewNames: ['Ada Okafor', 'Jun Park', 'Mira Halvorsen', 'Teodor Brandt', 'Priya Nair', 'Sol Reyes', 'Ines Vidal', 'Kofi Mensah', 'Yuki Tanabe', 'Lars Eck', 'Noor Haddad', 'Wen Li'],
    food: [['Hydroponic noodle bowl', 30, 5], ['Vat-grown steak & real potatoes', 85, 12], ['Algae-crisp basket', 15, 3]],
    drink: [['Station-brewed lager', 12, 3], ['Old-Earth whisky (allegedly)', 70, 9]],
    likes: ['delic', 'spirits'], corps: ['halvorsen', 'meridian']
  },
  vashti: {
    name: 'Vashti', polity: 'Vashti Lattice', color: '#b7a4ff', reach: 15, home: ['frozen'], hab: 2, hazText: '-180°C resonance halls',
    etiq: 'speed', temper: 0.5,
    etiqText: 'Vashti perceive velocity as volume. Anything that approaches them fast is shouting a threat. Keep under 170 near their ships.',
    desc: 'Crystalline lattice-minds who think in slow harmonics. A Vashti sentence can take a day; a Vashti decision, a decade.',
    greet: ['WE HAVE BEEN CONSIDERING YOU FOR SOME TIME.', 'YOU ARE... ACCEPTABLE.', 'A SMALL QUICK THING. HELLO, SMALL QUICK THING.', 'WE WILL REPLY TO YOUR LAST HAIL NEXT WEEK.'],
    offend: ['YOUR VELOCITY IS A SHOUT. WE WILL ANSWER IT.', 'YOU APPROACH AS A HAMMER APPROACHES.', 'SUCH HASTE. SUCH HOSTILITY.'],
    forgive: ['We choose to hear your speed as youth. Slow down.', 'Your hurry is noted, and forgiven, once.'],
    calm: ['...WE RECONSIDER. IT TOOK SOME TIME.', 'THE SHOUTING HAS STOPPED. SO WILL WE.'],
    names: ['Patience of Quartz', 'Slow Refraction', 'The Long Consideration', 'Harmonic Seven', 'Cold Answer', 'Facet Unhurried', 'Deep Lattice'],
    crewNames: ['Seventh Facet', 'Low Chime', 'Clearwater Prism', 'Slowlight', 'Unbroken Spar', 'Twelfth Harmonic'],
    food: [['Resonance tasting: chilled mineral salts', 60, 6, 1]],
    drink: [['Liquid nitrogen sorbet (served with tongs)', 45, 5, 1], ['Hum-water', 20, 3]],
    likes: ['crystal', 'iso'], corps: ['lattice']
  },
  kesh: {
    name: 'Kesh', polity: 'Kesh Brood-Markets', color: '#ffb347', reach: 26, home: ['desert', 'volcanic'], hab: 1, hazText: 'Hot, ammonia-humid hive tunnels',
    etiq: 'weapons', temper: 0.6,
    etiqText: 'To discharge a weapon in a Kesh ship\'s presence is to issue a formal brood-challenge. Hold fire within 800 of them.',
    desc: 'Chitinous hive-merchants, each brood a corporation. Generous traders and fearsome duelists.',
    greet: ['Buying? Selling? The brood is always both.', 'Sweet margins to you, soft-shell.', 'Tk-tk. Your hull smells of profit.', 'Brood-Ledger acknowledges your existence. Fee waived.'],
    offend: ['Challenge received! The brood accepts!', 'You bare your stingers at us? Then we dance.', 'A duel! How generous!'],
    forgive: ['Was that a challenge or a twitch, little one? We will assume twitch.'],
    calm: ['Challenge withdrawn. Pity. You looked tasty.', 'The brood forgives. The ledger does not forget.'],
    names: ['Brood-Ledger 7', 'Sweet Margin', 'Hive-Courier Ttk', 'Nectar Debt', 'Chitin Promise', 'Twelve-Legged Bargain', 'Swarm of Coins'],
    crewNames: ['Tik-Arrak', 'Ssaval of Brood Ninth', 'Kkreth', 'Mmorrik the Lesser', 'Vatch-Tk', 'Ixxa'],
    food: [['Honey-cured larval skewers', 40, 7, 1], ['Fermented nectar comb', 35, 6]],
    drink: [['Brood-mead', 25, 6]],
    likes: ['delic', 'spirits', 'textile'], corps: ['brood']
  },
  oru: {
    name: 'Oru', polity: 'Oru Drift', color: '#8fe8d0', reach: 13, reef: true, home: ['gas', 'icegiant'], hab: 4, hazText: 'Cloud-reef at 40 atmospheres',
    etiq: 'scan', temper: 0.25,
    etiqText: 'The Oru experience an active sensor sweep as a violation of the body. Never scan their ships.',
    desc: 'Drifting gasbag colonies that float in the upper decks of gas giants. Gentle, communal, and many-voiced.',
    greet: ['The many-voices hum hello.', 'Drift warm, small hard one.', 'We taste your engine on the wind. Spicy.', 'Be buoyant.'],
    offend: ['(distressed harmonics) You are INSIDE us. Get OUT.', 'The many-voices recoil. Intruder!', 'Your eyes are knives!'],
    forgive: ['Your gaze was rude, but we feel no malice in it. Look away now.'],
    calm: ['The many-voices calm. Drift in peace.', 'We release our fear. Go gently.'],
    names: ['Drifts-Where-Warm', 'Many-Voices-Rising', 'Soft Updraft', 'The Swelling Choir', 'Seeds-in-Wind', 'Low Pressure Kindness'],
    crewNames: ['Warm-Drift', 'Little Updraft', 'Sixty Voices', 'Hums-Lowly', 'Bright Bladder'],
    food: [['Spore-mist inhalation session', 50, 10, 1]],
    drink: [['Sweet gas bladder (do not light)', 30, 6]],
    likes: ['water', 'data', 'meds'], corps: ['lumen']
  },
  thalm: {
    name: 'Thalm', polity: 'Thalm Tide-Choir', color: '#4fc6e8', reach: 19, home: ['ocean'], hab: 2, hazText: 'Flooded corridors, 4 atm brine',
    etiq: 'hail', temper: 0.4,
    etiqText: 'The Thalm treat silent approach as predation. Always hail (H) a Thalm ship before you come within 380.',
    desc: 'Aquatic choir-beings who navigate by song. Silence is how predators approach.',
    greet: ['We hear your song, small fish. Swim well.', 'The tide sings you welcome.', 'Your hull hums off-key. Charming.', 'Deep current and full nets to you.'],
    offend: ['A silent hunter approaches! Close the shoal!', 'You come without song. You come as teeth.', 'Predator! Predator!'],
    forgive: ['You are quiet... a deaf one? Sing next time, small fish.'],
    calm: ['Your song is strange but not hungry. Go.', 'The shoal opens again.'],
    names: ['Song of Deep Current', 'Tide That Remembers', 'Third Shoal Chorus', 'Brine Lullaby', 'Pressure Hymn', 'The Patient Net'],
    crewNames: ['Oolum of the Third Shoal', 'Vey-Saa', 'Deep Mother Iri', 'Haloon', 'Tess of Many Currents'],
    food: [['Brine-cured kelpfish platter', 45, 8], ['Living-shell soup', 55, 9, 1]],
    drink: [['Pressure-wine', 40, 7]],
    likes: ['meds', 'elec', 'mach'], corps: ['tide']
  },
  quiet: {
    name: 'The Quiet', polity: 'The Quiet', color: '#e4e4ea', reach: 11, nodock: true, nopick: true, home: ['barren', 'toxic'], hab: 9, hazText: 'Unknown. No docking.',
    etiq: 'proximity', temper: 0.8,
    etiqText: 'The Quiet keep a strict perimeter around their vessels. Do not come within 320.',
    desc: 'Machine minds of unknown origin. They hold their systems, keep strict perimeters, and almost never reply.',
    greet: ['[ ]', '[ACKNOWLEDGED]', '[PASS]'],
    offend: ['[PERIMETER]', '[NO]', '[ ]'],
    forgive: ['[WARNING]'],
    calm: ['[ACKNOWLEDGED]', '[STAND DOWN]'],
    names: ['Q-41', 'NODE 7/2', 'Q-unit ∅', 'Q-1089', 'Listener 3'],
    crewNames: [], food: [], drink: [], likes: [], corps: []
  },
  free: {
    name: 'Freeholders', polity: 'Freeholds', color: '#d9b37c', reach: 0, nopick: true, home: [], hab: 0, hazText: 'Patched, mostly breathable',
    etiq: null, temper: 0.35,
    desc: 'Misfits, smugglers, and pioneers of every species, living outside any empire\'s reach.',
    greet: ['Freeport traffic. Pay your docking fee and keep your nose clean.', 'What do you want? We\'re busy.', 'Got anything interesting? We buy interesting.'],
    calm: ['Eh. Forget it.', 'Fine, fine. No harm done.'],
    names: ['Rust Bucket', 'Lucky Seven', 'Nobody\'s Business', 'Shell Game', 'Hard Bargain', 'Ma Kettle'],
    crewNames: ['One-Eye Dace', 'Rook', 'Bettany Sloane', 'Grax (ex-Kesh)', 'Lefty Moreau', 'Sable'],
    food: [['Mystery stew', 10, 2, 1], ['Freeport fry-up', 25, 5]],
    drink: [['Rotgut', 8, 4], ['Dreamspore tea', 60, 12, 1]],
    likes: ['narc', 'spirits', 'mach', 'meds'], corps: ['guild', 'wake']
  },
  raider: {
    name: 'Raiders', polity: 'Ashen Wake raiders', color: '#ff5b4f', nopick: true, desc: 'Raiders who prey on the slow traffic between gates.',
    greet: ['Cut your engines and open your holds.', 'Nice ship. Be a shame if it were ours.', 'Heh. Fresh meat.'],
    names: ['Cinder Debt', 'Ashen Ghast', 'Grudge', 'Bad Weather', 'No Refunds', 'Widowmaker', 'Smokeskull'], etiq: null
  },
  // The oldest people in the galaxy, living on in the waning light of their own white dwarf
  // (universe.js, addElders). Never picked for anywhere else.
  vesper: {
    name: 'Vesperi', polity: 'The Vesper Remnant', color: '#f0e6c8', reach: 0, nopick: true, home: ['barren', 'frozen'], hab: 1, hazText: 'Warm, dim halls under a white sun',
    etiq: null, temper: 0.05,
    desc: 'An ancient people who watched their sun swell, burn, and shrink to a white ember. They stayed with it, and have lived in its waning light for billions of years, patient, courteous, and unhurried.',
    greet: ['Be welcome, quick one. Sit in the light while it lasts.', 'Our sun remembers being young. So do we.', 'You came a long way to see an old fire.'],
    calm: ['No matter. We have time.', 'Forgiven, before you asked.'],
    names: ['Ember Vigil', 'Last Warmth', 'Slow Morning'], crewNames: [], food: [['Sun-dried lichen cake', 40, 6]], drink: [['Warm still-water', 20, 4]],
    likes: ['artifact', 'data'], corps: []
  },
  fauna: { nopick: true, name: 'Void Fauna', color: '#c6f06a', desc: 'Space-adapted life: void-rays graze on starlight; lithovores chew through asteroid belts.', etiq: null, greet: ['(a low, vibrating moan)'] }
};
// The hand-written polities. Each is an empire whose id is also its species key.
const EMPIRES = ['human', 'kesh', 'vashti', 'thalm', 'oru', 'quiet'];
// Their alignment, size (target systems) and distance from the human capital, in light-years.
const AUTH = {
  human: { law: 'L', moral: 'G', n: 45, d: 0, rep: 10 }, kesh: { law: 'N', moral: 'N', n: 60, d: 34, rep: 0 }, vashti: { law: 'L', moral: 'N', n: 20, d: 36, rep: 0 },
  thalm: { law: 'N', moral: 'G', n: 30, d: 30, rep: 0 }, oru: { law: 'C', moral: 'G', n: 15, d: 42, rep: 0 }, quiet: { law: 'N', moral: 'N', n: 12, d: 50, rep: -10 }
};

// ---------- goods ----------
const GOODS = [
  { id: 'water', name: 'Water Ice', base: 12 },
  { id: 'food', name: 'Food Staples', base: 22 },
  { id: 'protein', name: 'Synth-protein', base: 15 },
  { id: 'delic', name: 'Delicacies', base: 85 },
  { id: 'spirits', name: 'Spirits', base: 60 },
  { id: 'meds', name: 'Medicines', base: 115 },
  { id: 'textile', name: 'Textiles', base: 35 },
  { id: 'ore', name: 'Raw Ore', base: 18 },
  { id: 'metal', name: 'Refined Metals', base: 46 },
  { id: 'mach', name: 'Machinery', base: 98 },
  { id: 'elec', name: 'Electronics', base: 140 },
  { id: 'iso', name: 'Rare Isotopes', base: 210 },
  { id: 'crystal', name: 'Lattice Crystal', base: 160 },
  { id: 'data', name: 'Data Cores', base: 185 },
  { id: 'artifact', name: 'Xeno-artifacts', base: 420 },
  { id: 'narc', name: 'Dreamspore', base: 260, illegal: true }
];
const GOOD = Object.fromEntries(GOODS.map(g => [g.id, g]));
const FOODS = ['food', 'protein', 'delic'];
const ECON = {
  agri: { name: 'Agricultural', prod: ['food', 'water', 'delic', 'textile'], cons: ['mach', 'meds', 'elec'] },
  mining: { name: 'Mining', prod: ['ore', 'water', 'iso', 'crystal'], cons: ['food', 'mach', 'spirits', 'meds'] },
  industrial: { name: 'Industrial', prod: ['metal', 'mach', 'textile'], cons: ['ore', 'food', 'water', 'iso'] },
  hightech: { name: 'High-tech', prod: ['elec', 'data', 'meds'], cons: ['metal', 'crystal', 'iso', 'delic'] },
  luxury: { name: 'Luxury', prod: ['spirits', 'delic', 'textile'], cons: ['food', 'elec', 'artifact', 'narc', 'water'] },
  research: { name: 'Research', prod: ['data', 'meds'], cons: ['artifact', 'crystal', 'iso', 'elec'] },
  frontier: { name: 'Frontier', prod: ['ore', 'protein'], cons: ['food', 'meds', 'mach', 'spirits', 'water'] },
  refinery: { name: 'Refinery', prod: ['metal', 'protein', 'iso'], cons: ['ore', 'water'] }
};

// ---------- ships ----------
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
const SHAPES = {
  skiff: [[1, 0], [-0.7, 0.6], [-0.4, 0], [-0.7, -0.6]],
  hauler: [[1, 0.25], [1, -0.25], [0.6, -0.5], [-1, -0.5], [-1, 0.5], [0.6, 0.5]],
  dart: [[1.2, 0], [-0.6, 0.8], [-0.3, 0.2], [-0.8, 0], [-0.3, -0.2], [-0.6, -0.8]],
  kesh: [[1, 0], [0.5, 0.5], [0, 0.35], [-0.4, 0.65], [-1, 0.3], [-0.8, 0], [-1, -0.3], [-0.4, -0.65], [0, -0.35], [0.5, -0.5]],
  oru: Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU, r = i % 2 ? 0.8 : 1; return [Math.cos(a) * r, Math.sin(a) * r * 0.85]; }),
  thalm: [[1, 0], [0.3, 0.4], [-0.2, 1], [-0.5, 0.5], [-1, 0.2], [-1, -0.2], [-0.5, -0.5], [-0.2, -1], [0.3, -0.4]],
  shard: [[1.3, 0], [0, 0.4], [-0.8, 0.7], [-0.5, 0], [-0.8, -0.7], [0, -0.4]],
  freighter: [[1, 0.3], [1, -0.3], [0.8, -0.6], [-1, -0.6], [-1, 0.6], [0.8, 0.6]],
  corsair: [[1.1, 0], [0.2, 0.3], [-0.2, 0.9], [-0.9, 0.4], [-0.6, 0], [-0.9, -0.4], [-0.2, -0.9], [0.2, -0.3]],
  path: [[1.1, 0], [0.4, 0.5], [-0.9, 0.5], [-1, 0], [-0.9, -0.5], [0.4, -0.5]],
  tug: [[0.9, 0.45], [0.9, -0.45], [0.5, -0.6], [-0.9, -0.6], [-1, -0.3], [-1, 0.3], [-0.9, 0.6], [0.5, 0.6]],
  rambeak: [[1.3, 0], [0.5, 0.35], [0.1, 0.75], [-0.7, 0.7], [-1, 0.25], [-1, -0.25], [-0.7, -0.7], [0.1, -0.75], [0.5, -0.35]],
  quiet: [[1, 0], [0, 0.7], [-1, 0], [0, -0.7]],
  ray: [[0.8, 0], [0.2, 0.5], [-0.3, 1.2], [-0.4, 0.4], [-1.4, 0], [-0.4, -0.4], [-0.3, -1.2], [0.2, -0.5]],
  worm: [[1, 0.2], [0.6, 0.4], [-0.2, 0.35], [-1, 0.15], [-1.2, 0], [-1, -0.15], [-0.2, -0.35], [0.6, -0.4], [1, -0.2]],
  cruiser: [[1.2, 0], [0.7, 0.3], [0.2, 0.32], [-0.2, 0.55], [-1, 0.5], [-1, -0.5], [-0.2, -0.55], [0.2, -0.32], [0.7, -0.3]],
  fleetcarrier: [[1, 0.2], [1, -0.2], [0.75, -0.45], [0.75, -0.7], [-1, -0.7], [-1, 0.7], [0.75, 0.7], [0.75, 0.45]],
  worldship: Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU, r = i % 2 ? 0.86 : 1; return [Math.cos(a) * r * 1.1, Math.sin(a) * r * 0.62]; })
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
// The two kinds of engine sold at outfitters: price grows with the mount and the hull.
const THRUST = {
  side: { name: 'Strafe engines', mount: 'strafe', base: 4000, desc: 'Side engines: Q and E (or A and D with mouse aim) push the ship sideways without turning it.' },
  retro: { name: 'Forward engine', mount: 'fwd', base: 3500, desc: 'Faces forward: S backs the ship off along its nose, with no flip and burn.' }
};
const thrustPrice = (k, h) => { h = typeof h === 'string' ? HULL[h] : h; return Math.round(THRUST[k].base * h[THRUST[k].mount] * h.size / 12 / 100) * 100; };
// Capital ships have the power to run engines on all four sides, but each set takes a bay.
const thrustBays = (p = G.p) => HULL[p.hull].cap ? (p.side ? 1 : 0) + (p.retro ? 1 : 0) : 0;
// Where the engines sit on a hull's outline, in its unit coordinates (x forward, y to the
// right): a pod on each flank sized by the strafe mount, a nozzle at the nose for a forward
// engine. side/retro say which are fitted (default: the mounts).
function enginePods(h, side = h.strafe > 0, retro = h.fwd > 0) {
  const pts = SHAPES[h.shape], w = Math.max(...pts.map(q => Math.abs(q[1]))), nose = Math.max(...pts.map(q => q[0])), out = { side: [], retro: null, w, nose };
  if (side && h.strafe) {
    const L = 0.25 + 0.4 * h.strafe, W = 0.1 + 0.18 * h.strafe, x0 = -0.15 - L / 2;
    for (const sg of [-1, 1]) out.side.push({ sg, pts: [[x0, sg * (w - 0.05)], [x0 + L, sg * (w - 0.05)], [x0 + L, sg * (w - 0.05 + W)], [x0, sg * (w - 0.05 + W)]], x: x0 + L / 2, y: sg * (w - 0.05 + W), W: L });
  }
  if (retro && h.fwd) { const W = 0.1 + 0.15 * h.fwd, n = nose - 0.1; out.retro = { pts: [[n - 0.2, -W], [n, -W * 0.7], [n, W * 0.7], [n - 0.2, W]], x: n, W }; }
  return out;
}
const freeBays = (p = G.p) => HULL[p.hull].bays - thrustBays(p);
// Size classes, by hull length: only a large-class hull has room to chill a hall for cold-loving guests.
const HCLASS = { light: 'Light', medium: 'Medium', large: 'Large', cruiser: 'Cruiser', carrier: 'Fleet carrier', worldship: 'Worldship' };
const CAPCLASS = ['', 'cruiser', 'carrier', 'worldship'];
const isCapital = h => !!(typeof h === 'string' ? HULL[h] : h).cap;
function hullClass(h) { h = typeof h === 'string' ? HULL[h] : h; if (h.cap) return CAPCLASS[h.cap]; const z = h.size; return z < 16 ? 'light' : z <= 20 ? 'medium' : 'large'; }
// Big enough to chill a hall for cold aliens: a large hull or any capital ship.
const roomy = h => ['large', 'cruiser', 'carrier', 'worldship'].includes(hullClass(h));
// Built-in works of capital hulls: what they make each day.
const WORKS = {
  refinery: { name: 'Ore refinery', desc: 'Turns raw ore into refined metals (2 to 1, up to 6 a day; capital ships 30).' },
  factory: { name: 'Factory', desc: 'Turns refined metals into machinery (2 to 1, up to 10 a day).' },
  farm: { name: 'Farms', desc: 'Grow food staples: 8 crates a day on a fleet carrier, 30 on a worldship.' },
  missiles: { name: 'Missile works', desc: 'Builds a heavy guided missile every 20 seconds in flight, even mid-battle, from 2 refined metals and 1 machinery in the hold, until the magazine is full. While there is machinery aboard, the factory leaves it the metals.' },
  city: { name: 'City', desc: 'Thirty thousand people living aboard, six habitats\' worth: only a worldship is big enough for one. They pay rent by their own custom: 600 cr a day from the Guild\'s human townsfolk.' }
};
// Hangar craft: escorts launched against raiders. Class order: light < medium < large.
const CRAFT = { light: { name: 'Kestrel escort', hull: 'kestrel' }, medium: { name: 'Sclerite escort', hull: 'sclerite' }, large: { name: 'Atlas gunship', hull: 'atlas' } };
const CRAFTORDER = ['light', 'medium', 'large'];

const WEAPONS = {
  pulse: { name: 'Pulse Laser', price: 3000, dmg: 8, rate: 0.17, speed: 950, range: 750, energy: 3, col: '#7ff6ff', mine: 1, sm: 1, am: 1 },
  mining: { name: 'Mining Laser', price: 2500, dmg: 5, rate: 0.1, speed: 1000, range: 420, energy: 2, col: '#ffd966', mine: 3.2, sm: 0.6, am: 0.8 },
  driver: { name: 'Mass Driver', price: 7500, dmg: 17, rate: 0.33, speed: 1150, range: 950, energy: 2, col: '#e8e8e8', mine: 1.5, sm: 0.6, am: 1.4 },
  ion: { name: 'Ion Scrambler', price: 9000, dmg: 13, rate: 0.28, speed: 850, range: 650, energy: 5, col: '#8fa8ff', mine: 0.3, sm: 2.2, am: 0.3 },
  seeker: { name: 'Seeker Missiles', price: 12500, dmg: 42, rate: 1.1, speed: 480, range: 1400, energy: 7, col: '#ffa04a', mine: 1, sm: 1, am: 1.1, homing: true },
  plasma: { name: 'Plasma Lance', price: 17000, dmg: 30, rate: 0.5, speed: 720, range: 680, energy: 9, col: '#ff6ef2', mine: 1.2, sm: 1.4, am: 1.1 }
};
const UPG = {
  armor: { name: 'Armor Plating', base: 1500, desc: '+35% hull integrity per level' },
  shield: { name: 'Shield Emitters', base: 2000, desc: '+40% shield capacity and faster regeneration' },
  reactor: { name: 'Reactor', base: 2200, desc: 'More power: weapons, shields, and afterburner draw on it' },
  engine: { name: 'Engines', base: 1800, desc: '+12% acceleration and top speed per level' },
  sensor: { name: 'Sensors', base: 1300, desc: '+radar range, scan range, and pickup reach' }
};
const upgPrice = (k, lv) => Math.round(UPG[k].base * Math.pow(lv + 1, 1.7) / 50) * 50;
const FAC = {
  refinery: { name: 'Ore Refinery', price: 8000, desc: 'Turns raw ore into refined metals while you fly (2 ore to 1 metal, about one batch a day).' },
  galley: { name: 'Galley', price: 4000, desc: 'Halves food use and lifts crew morale every day.' },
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
  drones: { name: 'Drone factory', price: 80000, stack: true, cap: true, drones: 4, desc: 'Builds and keeps 4 drones, piloted from inside the ship. They land on worlds too harsh for the crew and carry cargo into habitats the crew can\'t enter. Lost drones are rebuilt, one a day.' }
};
// Residents' rent, in cr per thousand a day, by civilisation. 0: post-scarcity, nobody pays.
// Marines draw pay where rent is charged, and serve for free where it isn't. Peoples generated
// with a new galaxy take one of the customs at random (from their name).
const RENT = { human: 20, kesh: 30, vashti: 15, free: 25, thalm: 0, oru: 0, quiet: 0 };
const MARINE_PAY = 2;
const rentOf = sp => sp in RENT ? RENT[sp] : [0, 15, 20, 30][hashStr(sp) % 4];
const ROLES = {
  gunner: { name: 'Gunner', desc: '+12% weapon damage', fee: 600, wage: 14 },
  engineer: { name: 'Engineer', desc: '+15% shield and power regeneration', fee: 700, wage: 16 },
  pilot: { name: 'Pilot', desc: '+8% thrust and turning', fee: 650, wage: 15 },
  linguist: { name: 'Xenolinguist', desc: '+translation and hail success', fee: 900, wage: 18 },
  tactician: { name: 'Tactician', desc: 'Reads enemy power and weapons on a Tactical HUD', fee: 850, wage: 17 },
  medic: { name: 'Medic', desc: 'Keeps the crew healthy; safer expeditions', fee: 750, wage: 15 },
  hand: { name: 'Deckhand', desc: 'Crews the ship', fee: 120, wage: 5 }
};

// ---------- worlds ----------
// Star classes. w: weight in an old population, wy: in a young (star-forming) one.
// m: mass (sets the gravity well), L: luminosity (sets the habitable zone), pl: planet count range.
const STARCLASS = {
  O: { n: 'Blue giant', c: '#9db4ff', r: 430, m: 16, L: 2e4, w: 0, wy: 1.2, pl: [0, 2] },
  A: { n: 'White star', c: '#cad7ff', r: 300, m: 2, L: 20, w: 0.05, wy: 6, pl: [1, 5] },
  F: { n: 'Yellow-white star', c: '#fff4e0', r: 260, m: 1.3, L: 3, w: 1.2, wy: 9, pl: [2, 7] },
  G: { n: 'Yellow dwarf', c: '#ffd27a', r: 240, m: 1, L: 1, w: 7, wy: 10, pl: [2, 8] },
  K: { n: 'Orange dwarf', c: '#ffb067', r: 210, m: 0.75, L: 0.35, w: 12, wy: 12, pl: [2, 7] },
  M: { n: 'Red dwarf', c: '#ff8a5c', r: 165, m: 0.3, L: 0.03, w: 60, wy: 50, pl: [1, 5] },
  RG: { n: 'Red giant', c: '#ff5a3c', r: 560, m: 1.2, L: 300, w: 3, wy: 0.4, pl: [1, 4] },
  WD: { n: 'White dwarf', c: '#e8f0ff', r: 80, m: 0.6, L: 0.003, w: 10, wy: 0.8, pl: [0, 3] },
  NS: { n: 'Neutron star', c: '#b8f0ff', r: 45, m: 1.4, L: 0, w: 0.6, wy: 0.3, pl: [0, 2] },
  BD: { n: 'Brown dwarf', c: '#b0583a', r: 130, m: 0.05, L: 0.0001, w: 5, wy: 4, pl: [0, 3] },
  // never drawn by weight: a quarter of the neutron-star picks collapse further, into black holes
  BH: { n: 'Black hole', c: '#ffb070', r: 60, m: 10, L: 0, w: 0, wy: 0, pl: [0, 2] }
};
// How welcoming each star class is to civilisations (multiplies the chance a gated system is inhabited).
const STARHAB = { O: 0.35, A: 0.75, F: 0.97, G: 1, K: 1, M: 0.96, RG: 0.65, WD: 0.6, NS: 0.15, BD: 0.65, BH: 0.12 };

// ---------- galaxy generation options ----------
const GALTYPE = {
  spiral: { n: 'Spiral', size: 1, neb: 1, sf: 1, desc: 'A thin, star-forming disc wound into two to four arms around a modest bulge. Young blue stars and nebulae trace the arms; the core is old and crowded.' },
  barred: { n: 'Barred spiral', size: 1, neb: 0.9, sf: 0.9, desc: 'Two arms trailing from a long central bar of old stars. The bar and core are packed with gravity wells, so gates there are great hubs.' },
  elliptical: { n: 'Elliptical', size: 0.8, neb: 0.06, sf: 0.04, desc: 'A smooth, three-dimensional swarm of old red and orange stars with almost no gas. Few nebulae and few blue stars; metal-rich near the core.' },
  lenticular: { n: 'Lenticular', size: 0.9, neb: 0.25, sf: 0.2, desc: 'A thick disc without arms around a large bulge: a galaxy that has mostly stopped forming stars.' },
  irregular: { n: 'Irregular', size: 0.6, neb: 1.7, sf: 1.7, desc: 'A lumpy cloud of star-forming knots and bright nebulae, with no clear shape. Hot young stars everywhere.' }
};
const GALAGE = {
  young: { n: 'Young', yrs: '≈2 billion years', feh: -0.55, young: 0.4, oldMul: 0.4, civAge: 0.2, desc: 'Few generations of stars have lived and died, so metals are scarce: fewer rocky worlds and gas giants, poorer asteroid belts. Many hot blue stars. Civilisations are new, often several to a system.' },
  mature: { n: 'Mature', yrs: '≈8 billion years', feh: -0.05, young: 0.12, oldMul: 1, civAge: 0.55, desc: 'A balanced mix of stars and plenty of planets. Civilisations of every age, from new colonies to old empires.' },
  ancient: { n: 'Ancient', yrs: '≈13 billion years', feh: 0.15, young: 0.03, oldMul: 1.6, civAge: 0.85, desc: 'Metal-rich, with many red giants, white dwarfs, and neutron stars, and few young stars. Old civilisations, wide empires, and many abandoned systems.' }
};
// Advanced generation settings: key -> [label, { value: [label, number] }]
const GENOPT = {
  civ: ['Civilisations', { sparse: ['Sparse', 0.8], normal: ['Normal', 0.94], teeming: ['Teeming', 0.99] }],
  empires: ['Empires', { rare: ['Rare', 0.12], normal: ['Normal', 0.28], common: ['Common', 0.5] }],
  upkeep: ['Gate upkeep', { kept: ['Well kept', 0.4], normal: ['Normal', 1], crumbling: ['Crumbling', 2.2] }],
  lawless: ['Lawlessness', { low: ['Low', 0.55], normal: ['Normal', 1], high: ['High', 1.7] }]
};
const GEN_DEFAULT = { type: 'spiral', age: 'mature', stars: 2e11, civ: 'normal', empires: 'normal', upkeep: 'normal', lawless: 'normal' };
// Gate sizes. Small gates take light, medium and large hulls; medium gates capital ships too
// (a worldship only just scrapes through); large gates anything. Small gates can be carried
// whole and medium gates in two halves; large gates are built where they stand.
const GATECLS = {
  1: { n: 'Standard gate', size: 110, sz: 'small', gate: 'gate', desc: 'One ring paired with one far ring. Too small for any capital ship.' },
  2: { n: 'Heavy gate', size: 165, sz: 'medium', gate: 'heavy gate', desc: 'Crowded gravity wells: a larger ring, sited farther out, paired with one far ring. Capital ships fit; a worldship only just.' },
  3: { n: 'Great gate', size: 250, sz: 'large', gate: 'great gate', desc: 'Dense core or nebula: a huge ring far from the star, paired with one far ring, hungry for power and upkeep. Anything fits.' }
};
// Gates a capital ship can carry: units of its gate cradle (HULL.gates), and the ring it makes.
const GATEKIT = {
  small: { name: 'Small gate', price: 220000, units: 1, ring: 1, desc: 'A whole standard gate, folded. Set it down anywhere clear of other gates to open a small link back to the system where it was bought.' },
  half: { name: 'Half of a medium gate', price: 520000, units: 2, ring: 2, desc: 'One half of a medium gate. Join it to a waiting half to open a medium link back to the system where it was bought. Only a worldship can carry one.' }
};

// ---------- organisations ----------
const LAW = { L: 'Lawful', N: 'Neutral', C: 'Chaotic' }, MORAL = { G: 'Good', N: 'Neutral', E: 'Evil' };
const alignName = o => o.law === 'N' && o.moral === 'N' ? 'True Neutral' : `${LAW[o.law]} ${MORAL[o.moral]}`;
const ORGSIZE = { lone: 'A single ship working part of one system', local: 'One system', cluster: 'A few neighbouring systems', regional: 'A dozen or so systems', empire: 'Dozens to hundreds of systems' };
const ORGKIND = { empire: 'Empire', govt: 'System government', alliance: 'Alliance', clan: 'Raider clan', league: 'Trade league', mercs: 'Mercenary company', smugglers: 'Smuggling ring', pilgrims: 'Pilgrim order', guild: 'Explorers\' guild', company: 'Company', lone: 'Independent captain', pirate: 'Pirate crew' };
const GOVNAMES = {
  LG: ['Republic Of %S', 'Commonwealth Of %S', '%S Concord'], LN: ['%S Directorate', '%S Authority', 'Syndics Of %S'], LE: ['%S Dominion', 'Hegemony Of %S', '%S Iron Synod'],
  NG: ['%S Assembly', 'Free Communes Of %S', '%S Stewardship'], NN: ['%S Compact', '%S Council', 'Federated %S'], NE: ['%S Cartel', 'Oligarchy Of %S', '%S Combine'],
  CG: ['%S Free Fellowship', 'Commune Of %S', '%S Open Moot'], CN: ['Freeholds Of %S', '%S Free Port', '%S Anarchate'], CE: ['Warlords Of %S', '%S Reaver Throne', 'Tyranny Of %S']
};
const EMPNAMES = { G: ['%N Federation', 'Grand %N Republic', '%N Star Union'], N: ['%N Collective', '%N Ascendancy', '%N Concordat'], E: ['%N Dominion', '%N Imperium', '%N Hegemony'] };
const SPECNAMES = ['ari', 'eth', 'oni', 'ul', 'ar', 'yn', 'esh', 'or', 'ith'];
const ADJ = ['Red', 'Hollow', 'Iron', 'Silent', 'Ember', 'Bright', 'Grey', 'Seventh', 'Broken', 'Pale', 'Gilded', 'Black', 'Long', 'Drowned', 'Burning', 'Last'];

// ---------- generated species ----------
// Templates for species the generator invents; %N is the species name.
const ARCH = {
  hive: { label: 'hive arthropods', home: ['desert', 'volcanic'], hab: 1, haz: ['Hot, humid brood-tunnels', 'Pheromone-thick warrens'], desc: '%N are chitinous hive-builders; each colony thinks a little like a single creature.', greet: ['The colony hears you.', 'Many legs, one welcome.', 'Your scent is logged, stranger.'], food: [['Honeyed grub-cakes', 30, 5, 1]], drink: [['Fermented royal jelly', 28, 6]], likes: ['delic', 'textile', 'food'], hulls: ['sclerite'] },
  aquatic: { label: 'aquatic', home: ['ocean'], hab: 2, haz: ['Flooded halls, warm brine', 'Pressurised kelp-gardens'], desc: '%N are ocean-born swimmers who build in water and treat air as a hostile vacuum.', greet: ['Current carries you to us.', 'Swim easy, dry one.', 'The deep says hello.'], food: [['Raw reef platter', 40, 7, 1]], drink: [['Kelp spirit', 30, 6]], likes: ['meds', 'elec', 'mach'], hulls: ['tidecaller'] },
  avian: { label: 'avian', home: ['temperate', 'desert'], hab: 0, haz: ['High, airy roost-towers'], desc: '%N are hollow-boned flyers. Their cities are vertical and their manners are loud.', greet: ['Wings up, traveller!', 'You fly well, for a wingless.', 'High winds to you.'], food: [['Seed-and-beetle roast', 25, 5]], drink: [['Nectar wine', 30, 6]], likes: ['textile', 'delic', 'spirits'], hulls: ['kestrel', 'skiff', 'pelican'] },
  cryo: { label: 'cryophilic', home: ['frozen'], hab: 2, haz: ['-150°C ice vaults', 'Nitrogen-snow galleries'], desc: '%N are slow, cold-blooded thinkers from frozen worlds, at home in liquid nitrogen.', greet: ['Cold greetings.', 'You burn so brightly. Welcome.', 'Slow down. Listen.'], food: [['Frozen methane sorbet', 45, 5, 1]], drink: [['Cryo-tea', 20, 3]], likes: ['crystal', 'iso'], hulls: ['lancer'] },
  floater: { reef: true, label: 'gas-floaters', home: ['gas', 'icegiant'], hab: 4, haz: ['Cloud-decks at 30 atmospheres'], desc: '%N drift in the clouds of giant planets, enormous and gentle.', greet: ['We drift near you.', 'Be buoyant, little one.', 'The winds told us you would come.'], food: [['Aerial plankton mist', 40, 8, 1]], drink: [['Sweet gas', 25, 5]], likes: ['water', 'data', 'meds'], hulls: ['drifter'] },
  fungal: { label: 'fungal collective', home: ['toxic', 'temperate'], hab: 3, haz: ['Spore-thick acid gardens'], desc: '%N are mycelial networks that grow minds the way forests grow roots.', greet: ['The network acknowledges you.', 'Spores to you, friend.', 'We remember everyone. Hello again, or for the first time.'], food: [['Living mushroom broth', 35, 6, 1]], drink: [['Spore beer', 25, 6]], likes: ['water', 'ore', 'meds'], hulls: ['pelican', 'atlas'] },
  saurian: { label: 'saurian', home: ['desert', 'temperate', 'volcanic'], hab: 1, haz: ['Sun-baked stone halls, 50°C'], desc: '%N are warm-blooded reptiles with long memories and longer grudges.', greet: ['Sun on your scales.', 'State your clan, warm one.', 'Hssst. Welcome.'], food: [['Spit-roasted lizard-eel', 35, 7]], drink: [['Cactus mead', 25, 5]], likes: ['metal', 'spirits', 'mach'], hulls: ['corsair', 'kestrel', 'pelican'] },
  synthetic: { label: 'synthetic', home: ['barren', 'toxic', 'frozen'], hab: 1, haz: ['Unheated server vaults'], desc: '%N are machine minds built by someone who is no longer around. They are polite and very busy.', greet: ['GREETING PROTOCOL ENGAGED.', 'Hello, organic.', 'Your ship is noted. Your ship is appreciated.'], food: [], drink: [['Lubricant flight (for guests: tea)', 15, 2]], likes: ['elec', 'data', 'metal'], hulls: ['atlas', 'kestrel'] },
  mammal: { label: 'mammalian', home: ['temperate', 'ocean'], hab: 0, haz: ['Warm, humid burrow-cities'], desc: '%N are furred, social omnivores, surprisingly similar to humans and offended by the comparison.', greet: ['Good orbit to you.', 'Welcome, cousin.', 'Mind the fur on the seats.'], food: [['Root stew with flatbread', 25, 6]], drink: [['Fermented milk', 18, 4]], likes: ['delic', 'meds', 'spirits'], hulls: ['pelican', 'skiff', 'pathfinder'] },
  lithic: { label: 'silicon-based', home: ['volcanic', 'barren'], hab: 4, haz: ['Molten-rock caverns, 400°C'], desc: '%N are slow silicon lifeforms who drink heat and eat stone.', greet: ['Rumble. Welcome.', 'You are soft. We will be careful.', 'Warm yourself by us.'], food: [['Basalt crumble (do not eat)', 20, 2, 1]], drink: [['Molten glass shot (look only)', 15, 3, 1]], likes: ['ore', 'iso', 'crystal'], hulls: ['sclerite', 'atlas'] }
};
const ETIQGEN = {
  speed: ['%N read velocity as aggression. Keep under 170 near their ships.', ['YOU CHARGE AT US.', 'Such speed means war!']],
  weapons: ['Firing any weapon near a %N ship is a formal challenge. Hold fire within 800 of them.', ['A challenge! Accepted!', 'You bare weapons at us?']],
  scan: ['%N feel an active sensor sweep as an assault. Never scan their ships.', ['Your eyes are knives!', 'Stop LOOKING at us!']],
  hail: ['%N treat a silent approach as predation. Always hail (H) before you come within 380.', ['A silent hunter! Close ranks!', 'You come without a word. You come as teeth.']],
  proximity: ['%N keep a strict perimeter around their vessels. Do not come within 320.', ['Perimeter breached!', 'Too close. Too close!']]
};

const PK = {
  temperate: { n: 'Temperate world', c: ['#5aa36f', '#3e7fb8'], hz: 0, ht: 'Breathable air, mild' },
  ocean: { n: 'Ocean world', c: ['#2a6fb8', '#5ab4e0'], hz: 1, ht: 'Planet-wide ocean and storm belts' },
  desert: { n: 'Desert world', c: ['#d1a865', '#a8743f'], hz: 1, ht: 'Thin air, 60°C days' },
  barren: { n: 'Barren rock', c: ['#9a9590', '#5f5a56'], hz: 1, ht: 'Airless, hard vacuum' },
  frozen: { n: 'Frozen world', c: ['#dcecf5', '#9fc3d8'], hz: 2, ht: '-190°C nitrogen snow' },
  toxic: { n: 'Toxic world', c: ['#c4bf4f', '#8a7a2a'], hz: 3, ht: 'Corrosive sulfuric clouds' },
  volcanic: { n: 'Volcanic world', c: ['#5a2a22', '#f0642a'], hz: 4, ht: 'Lava plains, 480°C' },
  gas: { n: 'Gas giant', c: ['#e0b07a', '#a8704a'], hz: 5, ht: 'Crushing pressure, no surface' },
  icegiant: { n: 'Ice giant', c: ['#8cc4e0', '#5a8fc0'], hz: 5, ht: 'Methane winds, no surface' }
};
const HAZ = ['Safe', 'Suit needed', 'Hostile', 'Severe', 'Extreme', 'Lethal'];
const LOCT = { ruin: 'Ruin', city: 'Surface city', colony: 'Lunar colony', station: 'Orbital station', oneill: 'O\'Neill cylinder', carrier: 'Carrier-ship', outpost: 'Asteroid outpost', derelict: 'Derelict', anomaly: 'Anomaly', node: 'Quiet node', gate: 'Gate', concourse: 'Visitor concourse', reef: 'Cloud-reef', rimehold: 'Ice-hold', elderhold: 'Elder hall', gatehalf: 'Unfinished gate', farstar: 'Neighbouring star' };

// ---------- events / news ----------
const EVT = {
  famine: { w: 3, goods: { food: 2.3, protein: 1.7, delic: 1.5 }, dur: 45, t: 'Crop blight at %L. Food prices are soaring.' },
  plague: { w: 2, goods: { meds: 2.6 }, dur: 40, t: 'Fever outbreak at %L. Medicines desperately needed.' },
  boom: { w: 3, goods: { ore: 0.45, iso: 0.6, crystal: 0.7 }, dur: 45, t: 'Rich lode struck near %L. Ore prices collapsing.' },
  festival: { w: 3, goods: { spirits: 2.0, delic: 1.8, textile: 1.4 }, dur: 24, t: 'Festival season at %L. They will drink anything.' },
  accident: { w: 2, goods: { mach: 1.9, metal: 1.5, elec: 1.4 }, dur: 33, t: 'Reactor accident at %L. Machinery and metals wanted.' },
  drought: { w: 2, goods: { water: 2.6, food: 1.3 }, dur: 36, t: 'Ice-hauler fleet lost; %L is rationing water.' },
  breakthrough: { w: 2, goods: { data: 0.6, artifact: 2.0, crystal: 1.5 }, dur: 38, t: 'Research breakthrough at %L. Labs paying a premium for artifacts and crystal.' },
  glut: { w: 2, goods: { elec: 0.55, mach: 0.7 }, dur: 30, t: 'Overproduction at %L. Electronics being dumped cheap.' },
  pirates: { w: 2, dur: 30, pirates: true, t: '%C raiders striking traffic around %S.' },
  gatewear: { w: 1.1, dur: 60, t: 'Gate upkeep lapsed at %S. Its links are degrading; transits there are getting rough.' },
  war: { w: 1.2 }, peace: { w: 0 }
};

// ---------- rumours & lore ----------
const LORE = [
  'They say the oldest gates were raised by peoples dead a billion years. Somebody still builds new ones.',
  'A gate transit is nine days of nothing. Most crews sleep through it. The ones who stay awake come out strange.',
  'My sister sent a letter from three systems over. It arrived forty days later. She\'s probably remarried by now.',
  'By the time news of a war reaches the border, sometimes the war is already over. Nobody tells the soldiers.',
  'There are more stars than there are minds to visit them. Most gates open onto silence.',
  'Ever met the Quiet? No? Good. Keep it that way.',
  'The Oru can hear radio. All of it. All the time. Imagine.',
  'A Kesh once challenged my cousin to a duel for sneezing. Cousin won, though. Got a brood-share out of it.',
  'Somebody says they found a gate that opens onto nothing. Not empty space. Nothing.',
  'Translators can turn "sorry" into "your mother is a comet." Keep a linguist aboard.',
  'The mail packet only leaves when its hold is full. Out on the edge, news can sit on a station for a week waiting for a ride.'
];
