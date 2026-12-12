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
    name: 'Oru', polity: 'Oru Drift', color: '#8fe8d0', reach: 13, home: ['gas', 'icegiant'], hab: 4, hazText: 'Cloud-reef at 40 atmospheres',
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
    name: 'The Quiet', polity: 'The Quiet', color: '#e4e4ea', reach: 11, home: ['barren', 'toxic'], hab: 9, hazText: 'Unknown. No docking.',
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
    name: 'Freeholders', polity: 'Freeholds', color: '#d9b37c', reach: 0, home: [], hab: 0, hazText: 'Patched, mostly breathable',
    etiq: null, temper: 0.35,
    desc: 'Misfits, smugglers and pioneers of every species, living outside any empire\'s reach.',
    greet: ['Freeport traffic. Pay your docking fee and keep your nose clean.', 'What do you want? We\'re busy.', 'Got anything interesting? We buy interesting.'],
    calm: ['Eh. Forget it.', 'Fine, fine. No harm done.'],
    names: ['Rust Bucket', 'Lucky Seven', 'Nobody\'s Business', 'Shell Game', 'Hard Bargain', 'Ma Kettle'],
    crewNames: ['One-Eye Dace', 'Rook', 'Bettany Sloane', 'Grax (ex-Kesh)', 'Lefty Moreau', 'Sable'],
    food: [['Mystery stew', 10, 2, 1], ['Freeport fry-up', 25, 5]],
    drink: [['Rotgut', 8, 4], ['Dreamspore tea', 60, 12, 1]],
    likes: ['narc', 'spirits', 'mach', 'meds'], corps: ['guild', 'wake']
  },
  raider: {
    name: 'Ashen Wake', polity: 'Ashen Wake raiders', color: '#ff5b4f', desc: 'Raiders who prey on the slow traffic between gates.',
    greet: ['Cut your engines and open your holds.', 'Nice ship. Be a shame if it were ours.', 'Heh. Fresh meat.'],
    names: ['Cinder Debt', 'Ashen Ghast', 'Grudge', 'Bad Weather', 'No Refunds', 'Widowmaker', 'Smokeskull'], etiq: null
  },
  fauna: { name: 'Void fauna', color: '#c6f06a', desc: 'Space-adapted life: void-rays graze on starlight; lithovores chew through asteroid belts.', etiq: null, greet: ['(a low, vibrating moan)'] }
};
const CIVIL = ['human', 'vashti', 'kesh', 'oru', 'thalm', 'quiet', 'free'];
const EMPIRES = ['human', 'kesh', 'vashti', 'thalm', 'oru', 'quiet'];

// ---------- goods ----------
const GOODS = [
  { id: 'water', name: 'Water ice', base: 12 },
  { id: 'food', name: 'Food staples', base: 22 },
  { id: 'protein', name: 'Synth-protein', base: 15 },
  { id: 'delic', name: 'Delicacies', base: 85 },
  { id: 'spirits', name: 'Spirits', base: 60 },
  { id: 'meds', name: 'Medicines', base: 115 },
  { id: 'textile', name: 'Textiles', base: 35 },
  { id: 'ore', name: 'Raw ore', base: 18 },
  { id: 'metal', name: 'Refined metals', base: 46 },
  { id: 'mach', name: 'Machinery', base: 98 },
  { id: 'elec', name: 'Electronics', base: 140 },
  { id: 'iso', name: 'Rare isotopes', base: 210 },
  { id: 'crystal', name: 'Lattice crystal', base: 160 },
  { id: 'data', name: 'Data cores', base: 185 },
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
  brood: { name: 'Kesh Brood-Foundry', blurb: 'Hulls grown, not built. Self-sealing chitin.' },
  lumen: { name: 'Lumen Drift Co.', blurb: 'Buoyant field geometry. Rated for crushing atmospheres.' },
  tide: { name: 'Tide-Choir Wrights', blurb: 'Each hull is sung into shape over a season.' },
  lattice: { name: 'Lattice Works', blurb: 'Grown crystal. Centuries of deliberation per design.' },
  guild: { name: 'Cartographers\' Guild', blurb: 'Built for going where nobody has.' },
  wake: { name: 'Ashen Wake surplus', blurb: 'Previous owners not available for comment.' }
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
  quiet: [[1, 0], [0, 0.7], [-1, 0], [0, -0.7]],
  ray: [[0.8, 0], [0.2, 0.5], [-0.3, 1.2], [-0.4, 0.4], [-1.4, 0], [-0.4, -0.4], [-0.3, -1.2], [0.2, -0.5]],
  worm: [[1, 0.2], [0.6, 0.4], [-0.2, 0.35], [-1, 0.15], [-1.2, 0], [-1, -0.15], [-0.2, -0.35], [0.6, -0.4], [1, -0.2]]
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
  { id: 'pathfinder', name: 'Guild Pathfinder', corp: 'guild', price: 165000, armor: 190, shield: 210, cargo: 60, crew: 8, minCrew: 2, ws: 2, bays: 6, acc: 235, turn: 3.0, vmax: 420, size: 19, env: 2, shape: 'path', col: '#e8d7a8', sensor: 2, desc: 'Long-range explorer with deep sensor wells and room for every facility.' }
];
const HULL = Object.fromEntries(HULLS.map(h => [h.id, h]));

const WEAPONS = {
  pulse: { name: 'Pulse laser', price: 3000, dmg: 8, rate: 0.17, speed: 950, range: 750, energy: 3, col: '#7ff6ff', mine: 1, sm: 1, am: 1 },
  mining: { name: 'Mining laser', price: 2500, dmg: 5, rate: 0.1, speed: 1000, range: 420, energy: 2, col: '#ffd966', mine: 3.2, sm: 0.6, am: 0.8 },
  driver: { name: 'Mass driver', price: 7500, dmg: 17, rate: 0.33, speed: 1150, range: 950, energy: 2, col: '#e8e8e8', mine: 1.5, sm: 0.6, am: 1.4 },
  ion: { name: 'Ion scrambler', price: 9000, dmg: 13, rate: 0.28, speed: 850, range: 650, energy: 5, col: '#8fa8ff', mine: 0.3, sm: 2.2, am: 0.3 },
  seeker: { name: 'Seeker missiles', price: 12500, dmg: 42, rate: 1.1, speed: 480, range: 1400, energy: 7, col: '#ffa04a', mine: 1, sm: 1, am: 1.1, homing: true },
  plasma: { name: 'Plasma lance', price: 17000, dmg: 30, rate: 0.5, speed: 720, range: 680, energy: 9, col: '#ff6ef2', mine: 1.2, sm: 1.4, am: 1.1 }
};
const UPG = {
  armor: { name: 'Armor plating', base: 1500, desc: '+35% hull integrity per level' },
  shield: { name: 'Shield emitters', base: 2000, desc: '+40% shield capacity and faster regeneration' },
  reactor: { name: 'Reactor', base: 2200, desc: 'More power: weapons, shields and afterburner draw on it' },
  engine: { name: 'Engines', base: 1800, desc: '+12% acceleration and top speed per level' },
  sensor: { name: 'Sensors', base: 1300, desc: '+radar range, scan range and pickup reach' }
};
const upgPrice = (k, lv) => Math.round(UPG[k].base * Math.pow(lv + 1, 1.7) / 50) * 50;
const FAC = {
  refinery: { name: 'Ore refinery', price: 8000, desc: 'Turns raw ore into refined metals while you fly (2 ore to 1 metal, about one batch a day).' },
  galley: { name: 'Galley', price: 4000, desc: 'Halves food use and lifts crew morale every day.' },
  lab: { name: 'Science lab', price: 9000, desc: '+50% value from surveys, anomalies and derelict data.' },
  medbay: { name: 'Medbay', price: 6000, desc: 'Treats injuries: safer expeditions and safer alien cuisine.' },
  xlat: { name: 'Translator matrix', price: 7000, desc: 'Better odds that an etiquette slip reads as an accident, and that hails calm things down.' },
  env1: { name: 'Env-suit locker', price: 5000, desc: '+1 environment tolerance (cold, pressure, toxins).' },
  env2: { name: 'Hardsuit bay', price: 14000, desc: '+2 environment tolerance. Stacks with the suit locker.' },
  tractor: { name: 'Tractor array', price: 5000, desc: 'Triples the reach at which ore and salvage are pulled aboard.' }
};
const ROLES = {
  gunner: { name: 'Gunner', desc: '+12% weapon damage', fee: 600, wage: 14 },
  engineer: { name: 'Engineer', desc: '+15% shield and power regeneration', fee: 700, wage: 16 },
  pilot: { name: 'Pilot', desc: '+8% thrust and turning', fee: 650, wage: 15 },
  linguist: { name: 'Xenolinguist', desc: '+translation and hail success', fee: 900, wage: 18 },
  medic: { name: 'Medic', desc: 'Keeps the crew healthy; safer expeditions', fee: 750, wage: 15 },
  hand: { name: 'Deckhand', desc: 'Crews the ship', fee: 120, wage: 5 }
};

// ---------- worlds ----------
const STARS = [
  { c: '#ffd27a', n: 'Yellow dwarf', r: 260 }, { c: '#ff8a5c', n: 'Red dwarf', r: 170 }, { c: '#ff8a5c', n: 'Red dwarf', r: 160 },
  { c: '#bcd6ff', n: 'Blue-white star', r: 340 }, { c: '#fff4e0', n: 'White star', r: 230 }, { c: '#ff5a3c', n: 'Red giant', r: 520 },
  { c: '#ffe9b0', n: 'Orange dwarf', r: 220 }
];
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
const LOCT = { city: 'Surface city', colony: 'Lunar colony', station: 'Orbital station', oneill: 'O\'Neill cylinder', carrier: 'Carrier-ship', outpost: 'Asteroid outpost', derelict: 'Derelict', anomaly: 'Anomaly', node: 'Quiet node', gate: 'Gate', concourse: 'Visitor concourse', reef: 'Cloud-reef' };

// ---------- events / news ----------
const EVT = {
  famine: { w: 3, goods: { food: 2.3, protein: 1.7, delic: 1.5 }, dur: 30, t: 'Crop blight at %L. Food prices are soaring.' },
  plague: { w: 2, goods: { meds: 2.6 }, dur: 26, t: 'Fever outbreak at %L. Medicines desperately needed.' },
  boom: { w: 3, goods: { ore: 0.45, iso: 0.6, crystal: 0.7 }, dur: 30, t: 'Rich lode struck near %L. Ore prices collapsing.' },
  festival: { w: 3, goods: { spirits: 2.0, delic: 1.8, textile: 1.4 }, dur: 16, t: 'Festival season at %L. They will drink anything.' },
  accident: { w: 2, goods: { mach: 1.9, metal: 1.5, elec: 1.4 }, dur: 22, t: 'Reactor accident at %L. Machinery and metals wanted.' },
  drought: { w: 2, goods: { water: 2.6, food: 1.3 }, dur: 24, t: 'Ice-hauler fleet lost; %L is rationing water.' },
  breakthrough: { w: 2, goods: { data: 0.6, artifact: 2.0, crystal: 1.5 }, dur: 25, t: 'Research breakthrough at %L. Labs paying a premium for artifacts and crystal.' },
  glut: { w: 2, goods: { elec: 0.55, mach: 0.7 }, dur: 20, t: 'Overproduction at %L. Electronics being dumped cheap.' },
  pirates: { w: 2, dur: 20, pirates: true, t: 'Ashen Wake raiders striking traffic around %S.' },
  war: { w: 1.2 }, peace: { w: 0 }
};

// ---------- rumours & lore ----------
const LORE = [
  'They say the gates were here before any of us. Nobody built them, or nobody remembers building them.',
  'A gate transit takes most ships nine days of nothing. You came through like it was a doorway. How?',
  'My sister sent a letter from three systems over. It arrived forty days later. She\'s probably remarried by now.',
  'By the time news of a war reaches the border, sometimes the war is already over. Nobody tells the soldiers.',
  'There are more stars than there are minds to visit them. Most gates open onto silence.',
  'Ever met the Quiet? No? Good. Keep it that way.',
  'The Oru can hear radio. All of it. All the time. Imagine.',
  'A Kesh once challenged my cousin to a duel for sneezing. Cousin won, though. Got a brood-share out of it.',
  'Somebody says they found a gate that opens onto nothing. Not empty space. Nothing.',
  'Translators can turn "sorry" into "your mother is a comet." Keep a linguist aboard.',
  'Old spacers call it the Threadwake: the thing some ships have that makes the gates let them straight through. Folk say it\'s a blessing. Folk who don\'t have one say it\'s a curse.'
];
