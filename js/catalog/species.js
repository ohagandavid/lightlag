'use strict';
// Catalogue: the hand-written peoples, and the empires they hold.
const SP = {
  human: {
    name: 'Humans', adj: 'Human', polity: 'Meridian Compact', color: '#6cc4ff', reach: 22, home: ['temperate', 'ocean', 'desert'], hab: 0, hazText: 'Shirt-sleeve habitat',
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
    name: 'Freeholders', adj: 'Freeholder', polity: 'Freeholds', color: '#d9b37c', reach: 0, nopick: true, home: [], hab: 0, hazText: 'Patched, mostly breathable',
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
  // (js/system/specials.js). Never picked for anywhere else.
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
// A people's name as a describing word: "Human marines", "Kesh residents". Most names already
// read that way; a people whose name is a plural carries an adj.
const peopleAdj = sp => SP[sp].adj || SP[sp].name;
// The hand-written polities. Each is an empire whose id is also its species key.
const EMPIRES = ['human', 'kesh', 'vashti', 'thalm', 'oru', 'quiet'];
// Their alignment, size (target systems) and distance from the human capital, in light-years.
const AUTH = {
  human: { law: 'L', moral: 'G', n: 45, d: 0, rep: 10 }, kesh: { law: 'N', moral: 'N', n: 60, d: 34, rep: 0 }, vashti: { law: 'L', moral: 'N', n: 20, d: 36, rep: 0 },
  thalm: { law: 'N', moral: 'G', n: 30, d: 30, rep: 0 }, oru: { law: 'C', moral: 'G', n: 15, d: 42, rep: 0 }, quiet: { law: 'N', moral: 'N', n: 12, d: 50, rep: -10 }
};
