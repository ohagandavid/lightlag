'use strict';
// Catalogue: the peoples. The 26 major species are the fixed element of every galaxy: each is
// written in species-galactic.js, species-wild.js, and species-far.js, which
// add to SP, and species-roster.js lists them and works out what their traits do. Here are the
// peoples who are not major species: Freeholders, raiders, the Vesperi of the white dwarf, and
// void fauna. Minor species will come later.
const SP = {
  free: {
    name: 'Freeholders', adj: 'Freeholder', color: '#d9b37c', nopick: true, home: [], hab: 0, hazText: 'Patched, mostly breathable', rent: 25,
    temper: 0.35, traits: [],
    desc: 'Misfits, smugglers, and pioneers of every species, living outside any empire\'s reach.',
    port: 'Freeholders are misfits, smugglers, and pioneers of every species, living outside any empire\'s reach. Their ports are patched, mostly breathable, and run by whoever turned up first, under whatever rules they could agree on. They ask few questions, and they buy anything interesting.',
    greet: ['Freeport traffic. Pay your docking fee and keep your nose clean.', 'What do you want? We\'re busy.', 'Got anything interesting? We buy interesting.'],
    calm: ['Eh. Forget it.', 'Fine, fine. No harm done.'],
    names: ['Rust Bucket', 'Lucky Seven', 'Nobody\'s Business', 'Shell Game', 'Hard Bargain', 'Ma Kettle'],
    crewNames: ['One-Eye Dace', 'Rook', 'Bettany Sloane', 'Grax (ex-Kesh)', 'Lefty Moreau', 'Sable'],
    food: [['Mystery stew', 10, 2, 1], ['Freeport fry-up', 25, 5]],
    drink: [['Rotgut', 8, 4], ['Dreamspore tea', 60, 12, 1]],
    likes: ['narc', 'spirits', 'mach', 'meds'], corps: ['guild', 'wake']
  },
  raider: {
    name: 'Raiders', adj: 'Raider', color: '#ff5b4f', nopick: true, desc: 'Raiders who prey on the slow traffic between gates.',
    greet: ['Cut your engines and open your holds.', 'Nice ship. Be a shame if it were ours.', 'Heh. Fresh meat.'],
    names: ['Cinder Debt', 'Ashen Ghast', 'Grudge', 'Bad Weather', 'No Refunds', 'Widowmaker', 'Smokeskull'], traits: []
  },
  // The oldest people in the galaxy, living on in the waning light of their own white dwarf
  // (js/system/specials.js). Never picked for anywhere else.
  vesper: {
    name: 'Vesperi', color: '#f0e6c8', nopick: true, home: ['barren', 'frozen'], hab: 1, hazText: 'Warm, dim halls under a white sun', rent: 20,
    temper: 0.05, traits: [],
    desc: 'An ancient people who watched their sun swell, burn, and shrink to a white ember. They stayed with it, and have lived in its waning light for billions of years, patient, courteous, and unhurried.',
    port: 'The Vesperi are an ancient people who watched their sun swell, burn, and shrink to a white ember, and stayed with it. They have lived in its waning light for billions of years, in warm, dim halls turned toward it. They are patient, courteous, and unhurried, and they call every visitor a quick one.',
    greet: ['Be welcome, quick one. Sit in the light while it lasts.', 'Our sun remembers being young. So do we.', 'You came a long way to see an old fire.'],
    calm: ['No matter. We have time.', 'Forgiven, before you asked.'],
    names: ['Ember Vigil', 'Last Warmth', 'Slow Morning'], crewNames: [], food: [['Sun-dried lichen cake', 40, 6]], drink: [['Warm still-water', 20, 4]],
    likes: ['artifact', 'data'], corps: []
  },
  fauna: { nopick: true, name: 'Void Fauna', color: '#c6f06a', desc: 'Space-adapted life: void-rays graze on starlight; lithovores chew through asteroid belts.', traits: [], greet: ['(a low, vibrating moan)'] }
};
// A people's name as a describing word: "Human marines", "Kesh residents". Most names already
// read that way; a people whose name is a plural carries an adj.
const peopleAdj = sp => SP[sp].adj || SP[sp].name;
