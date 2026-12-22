'use strict';
// Catalogue: major species, continued: the Kiriit, Hyrrha, Burrin, Gorrum, Sulaan, Pirrik, and
// Chelth, each with the one homeworld it still lives on.
const WILD_PEOPLES = {
  kiriit: {
    name: 'Kiriit', proper: 'Kiriit', common: 'kites', mass: 18, height: 1.1, sizeNote: 'a wingspan of 3.0 m', body: 'Hollow-boned flyer',
    color: '#f2d25c', temper: 0.4, traits: ['hailfirst', 'wingborne'], rent: 20, corps: ['halvorsen', 'guild'],
    home: ['temperate', 'desert'], hab: 0, hazText: 'High, airy roost-towers',
    desc: 'Their cities are vertical, their manners are loud, and arriving unannounced is unthinkable.',
    greet: ['Wings up, traveller!', 'You fly well, for a wingless.', 'High winds to you.', 'Announce yourself, and you are welcome!'],
    offend: ['SILENT APPROACH! SOUND THE ROOST!', 'You come without a call! Hawk! Hawk!', 'No hail, no welcome!'],
    forgive: ['You came without a call. Call next time, long-legs.'],
    calm: ['The roost settles its feathers. Fly on.', 'Your call was late, but it came.'],
    names: ['Tall Roost', 'Updraft Courtesy', 'Seven Calls Ahead', 'The Loud Welcome', 'Thermal Debt', 'Feather and Ledger'],
    crewNames: ['Kree of the High Tower', 'Ssee-Alla', 'Pip Windcatcher', 'Orrow Loudcall', 'Tikka-Tak', 'Veer of Many Perches'],
    food: [['Seed-and-beetle roast', 25, 5], ['Roost-tower honeycake', 20, 4]],
    drink: [['Nectar wine', 30, 6]],
    likes: ['textile', 'delic', 'spirits']
  },
  hyrrha: {
    name: 'Hyrrha', proper: 'Hyrrha', common: 'moulds', mass: 40, height: 1.5, sizeNote: 'per walking body', body: 'Fruiting body of a mycelial network',
    color: '#a2c45a', temper: 0.3, traits: ['networked', 'rememberers'], rent: 15, corps: ['halvorsen', 'guild'],
    home: ['toxic', 'temperate'], hab: 3, hazText: 'Spore-thick acid gardens',
    desc: 'Networks that grow minds the way forests grow roots. They remember everyone.',
    greet: ['The network acknowledges you.', 'Spores to you, friend.', 'We remember everyone. Hello again, or for the first time.', 'A body walks to meet you; the rest of us are listening.'],
    calm: ['The network lets the matter sink into the soil.', 'We will remember this gently.'],
    names: ['Quiet Mycelium', 'Spore and Memory', 'The Slow Network', 'Fruiting Season', 'Under-Garden', 'Wide Root'],
    crewNames: ['Cap of the Third Garden', 'Hypha-Ull', 'Mere Sporebearer', 'Thalle-in-Rot', 'Stipe Nine', 'Gill and Remembrance'],
    food: [['Living mushroom broth', 35, 6, 1], ['Candied bracket-fungus', 22, 4]],
    drink: [['Spore beer', 25, 6]],
    likes: ['water', 'ore', 'meds']
  },
  burrin: {
    name: 'Burrin', proper: 'Burrin', common: 'cousins', mass: 40, height: 1.2, body: 'Furred, long-bodied burrower with four arms',
    color: '#c58f5e', temper: 0.35, traits: ['burrowers', 'packbonded'], rent: 20, corps: ['halvorsen', 'guild'],
    home: ['temperate'], hab: 0, hazText: 'Warm, humid burrow-cities',
    desc: 'Surprisingly like humans, and offended by the comparison. Mind the fur on the seats.',
    greet: ['Good orbit to you.', 'Welcome, cousin.', 'Mind the fur on the seats.', 'Come down into the warm, we have room.'],
    calm: ['Fine, fine. Family squabble.', 'Forgotten. We have a long evening to fill.'],
    names: ['Deep Warren', 'Good Burrow', 'Many Hands Home', 'Soft Landing', 'The Warm Way Down', 'Cousin\'s Promise'],
    crewNames: ['Burr of the Long Warren', 'Mossy Hollin', 'Tuck Fourhands', 'Dell and Dell', 'Pomm the Elder', 'Brindle Underhill'],
    food: [['Root stew with flatbread', 25, 6], ['Burrow-baked nut loaf', 18, 4]],
    drink: [['Fermented milk', 18, 4]],
    likes: ['delic', 'meds', 'spirits']
  },
  gorrum: {
    name: 'Gorrum', proper: 'Gorrum', common: 'boulders', mass: 2600, height: 1.6, body: 'Silicon slab that crawls, drinks heat, and eats stone',
    color: '#b8553a', temper: 0.3, traits: ['heatdrinkers', 'vacuumhardy'], rent: 25, corps: ['halvorsen', 'guild'],
    home: ['volcanic', 'barren'], hab: 4, hazText: 'Molten-rock caverns, 400°C',
    desc: 'You are soft. They will be careful.',
    greet: ['Rumble. Welcome.', 'You are soft. We will be careful.', 'Warm yourself by us.', 'Slowly, little warm one. Slowly.'],
    calm: ['Rumble. It settles.', 'We were not angry. We were merely heavy.'],
    names: ['Basalt Patience', 'Slow Magma', 'The Heavy Welcome', 'Cinder Courtesy', 'Stone Appetite', 'Warm Under Rock'],
    crewNames: ['Grum of the Deep Vent', 'Obsidian Hale', 'Tuff', 'Slag-Mother Orra', 'Pumice Ull', 'Fumarole Ten'],
    food: [['Basalt crumble (do not eat)', 20, 2, 1], ['Hot-vent gravel, lightly seasoned', 24, 4]],
    drink: [['Molten glass shot (look only)', 15, 3, 1]],
    likes: ['ore', 'iso', 'crystal']
  },
  sulaan: {
    name: 'Sulaan', proper: 'Sulaan', common: 'deepers', mass: 9000, height: 22, sizeNote: 'a length of 22 m', body: 'Leviathan of the dense deeps, a filter-feeder',
    color: '#5a79c8', temper: 0.2, traits: ['cloud', 'longlived'], rent: 20, corps: ['halvorsen', 'guild'],
    home: ['icegiant', 'gas'], hab: 4, hazText: 'Warm dark under the cloud decks',
    desc: 'They live below where the Oru dare, and have been composing the same thought since before your sun was catalogued.',
    greet: ['(a deep note, felt in the hull) You are small. Be welcome.', 'We have been composing a reply to your grandmother. Wait.', 'Descend, if you can. Hum, if you cannot.', 'The dark below is warm. Mind the pressure.'],
    calm: ['(a long, low note) Forgiven, over some decades.', 'The deep takes it in, and gives nothing back.'],
    names: ['Long Thought', 'Below the Choir', 'The Unfinished Chord', 'Warm Dark', 'Slow Sounding', 'Pressure and Patience'],
    crewNames: ['Ommm of the Seventh Deck', 'Low-Under Hale', 'Thrum', 'Deepmother Sul', 'Fathom-Ull', 'Basso Ixa'],
    food: [['Strained cloud-plankton, a season old', 55, 8, 1]],
    drink: [['Pressure-aged brine', 35, 6]],
    likes: ['water', 'data', 'meds']
  },
  pirrik: {
    name: 'Pirrik', proper: 'Pirrik', common: 'handfuls', mass: 3, height: 0.3, body: 'Six-limbed glider the size of a cat',
    color: '#e87aa0', temper: 0.45, traits: ['speedshy', 'packbonded'], rent: 20, corps: ['halvorsen', 'guild'],
    home: ['temperate'], hab: 0, hazText: 'Dense-air canopy forest',
    desc: 'Never met singly. Anything that comes at them fast is a hawk until proved otherwise.',
    greet: ['(a chorus of chirps) Welcome, welcome, welcome!', 'Slowly, please, slowly. Hello!', 'Come in out of the open. We are many; you are one.', 'We all say hello.'],
    offend: ['HAWK! HAWK! HAWK!', 'It comes fast! It comes fast!', 'Scatter, scatter, scatter!'],
    forgive: ['That was fast. We will pretend it was a leaf.'],
    calm: ['The flock settles. Chirp, chirp. Go slowly.', 'Not a hawk. Not a hawk after all.'],
    names: ['Many Wings Low', 'Canopy Chorus', 'Slow Leaf', 'Handful of Stars', 'The Whole Flock', 'Please Go Slowly'],
    crewNames: ['Pip-Pip-Pirr', 'Tuft of the Third Branch', 'Sweet Chirrik', 'Flit and Flit', 'Wren-Ull', 'Little Many'],
    food: [['Canopy-fruit salad', 18, 4], ['Seed cake, shared six ways', 15, 3]],
    drink: [['Sap-wine, thimble measures', 16, 3]],
    likes: ['textile', 'delic', 'water']
  },
  chelth: {
    name: 'Chelth', proper: 'Chelth', common: 'snails', mass: 300, height: 1.2, sizeNote: 'a length of 2.5 m', body: 'Armoured, shell-bearing mollusc',
    color: '#c9a65e', temper: 0.35, traits: ['borntraders', 'regenerating'], rent: 30, corps: ['halvorsen', 'guild'],
    home: ['toxic'], hab: 3, hazText: 'Chlorine fog and acid rain',
    desc: 'Slow across a floor and quick across a ledger. The shell is not for sale.',
    greet: ['Slowly, slowly, but at a fair price.', 'Come, trade. The fog hides nothing here.', 'Everything is for sale but the shell.', 'Mind the slime trail. It is also a contract.'],
    calm: ['A pity. A discount, then, for the inconvenience.', 'We have regrown from worse than you.'],
    names: ['Slow Ledger', 'Fair Margin in Fog', 'Chlorine Promise', 'The Patient Account', 'Shell Value', 'Acid Rain Dividend'],
    crewNames: ['Chell of the Fog Exchange', 'Brokk Slowtrail', 'Maelle Shellwright', 'Ort the Accountant', 'Sulk-Sulk', 'Nacre Ten'],
    food: [['Pickled fog-lichen on chlorine-cress', 38, 6, 1], ['Salt-crusted acid-weed', 26, 4]],
    drink: [['Brine-and-vinegar cordial', 22, 4]],
    likes: ['metal', 'spirits', 'artifact']
  }
};
Object.assign(SP, WILD_PEOPLES);
