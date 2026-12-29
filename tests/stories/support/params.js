'use strict';
// Words the stories use, turned into values the game understands.
const { defineParameterType } = require('@cucumber/cucumber');

// The captain: a name ("Ilse", "Ilse Varga") or a pronoun. Every scenario has one captain;
// a name that is not theirs is a mistake in the story.
defineParameterType({
  name: 'captain',
  regexp: /[A-Z][a-z]+(?: [A-Z][a-z]+)?|she|he|they|her|him|them/,
  transformer(s) {
    if (this && this.cast && /^[A-Z]/.test(s) && !this.cast.names.includes(s)) throw new Error(`"${s}" is not in this story: the captain is ${this.cast.names[0]}`);
    return s;
  }
});

// Amounts like 12,345 or 1,000,000.
defineParameterType({ name: 'amount', regexp: /\d{1,3}(?:,\d{3})+|\d+/, transformer: s => +s.replace(/,/g, '') });

// Goods, by their in-game names in lower case.
const GOODS = {
  'water ice': 'water', 'food staples': 'food', 'synth-protein': 'protein', delicacies: 'delic', spirits: 'spirits', medicines: 'meds',
  textiles: 'textile', 'raw ore': 'ore', 'refined metals': 'metal', machinery: 'mach', electronics: 'elec', 'rare isotopes': 'iso',
  'lattice crystal': 'crystal', 'data cores': 'data', 'xeno-artifacts': 'artifact', dreamspore: 'narc'
};
defineParameterType({ name: 'good', regexp: new RegExp(Object.keys(GOODS).join('|')), transformer: s => GOODS[s] });

// What a captain has, as a list: "5,000 credits, 40 crates of food staples and 3 transit wards".
const ITEM = String.raw`(?:\d[\d,]* credits?|\d[\d,]* crates? of [a-z-]+(?: [a-z-]+)?|\d+ transit wards?|\d+ cargo pods?|\d+ deckhands?|a crew morale of \d+|plenty of food|an empty hold|no food in the hold|no deckhands)`;
defineParameterType({
  name: 'inventory', regexp: new RegExp(`${ITEM}(?:(?:,? and |, )${ITEM})*`),
  transformer(s) {
    const inv = { cargo: {} };
    for (const item of s.split(/,? and |, /)) {
      let m;
      if ((m = item.match(/^([\d,]+) credits?$/))) inv.credits = +m[1].replace(/,/g, '');
      else if ((m = item.match(/^([\d,]+) crates? of (.+)$/))) { if (!GOODS[m[2]]) throw new Error(`no such goods: ${m[2]}`); inv.cargo[GOODS[m[2]]] = +m[1].replace(/,/g, ''); }
      else if ((m = item.match(/^(\d+) transit wards?$/))) inv.wards = +m[1];
      else if ((m = item.match(/^(\d+) cargo pods?$/))) inv.pods = +m[1];
      else if ((m = item.match(/^(\d+) deckhands?$/))) inv.hands = +m[1];
      else if ((m = item.match(/^a crew morale of (\d+)$/))) inv.morale = +m[1];
      else if (item === 'plenty of food') inv.cargo.food = 200;
      else if (item === 'an empty hold') inv.empty = true;
      else if (item === 'no food in the hold') inv.nofood = true;
      else if (item === 'no deckhands') inv.hands = 0;
    }
    return inv;
  }
});

// The major species, as the stories name them (a proper name, or "human" in a sentence).
const SPECIES = { human: 'human', Human: 'human', Humans: 'human', Quiet: 'quiet', 'The Quiet': 'quiet' };
for (const k of ['ossrek', 'sessari', 'ommarin', 'enneth', 'vashti', 'kesh', 'oru', 'thalm', 'tasseth', 'nereth', 'skeer', 'baruun', 'ilsaru', 'dvae', 'tirrim', 'lhum', 'ulvaar', 'kiriit', 'hyrrha', 'burrin', 'gorrum', 'sulaan', 'pirrik', 'chelth']) SPECIES[k[0].toUpperCase() + k.slice(1)] = k;
defineParameterType({ name: 'species', regexp: new RegExp('\\b(?:' + Object.keys(SPECIES).sort((a, b) => b.length - a.length).join('|') + ')\\b'), transformer: s => SPECIES[s] });

const HULLS = {
  'Wren Skiff': 'skiff', 'Pelican Hauler': 'pelican', 'Kestrel Interceptor': 'kestrel', 'Hivewright Sclerite': 'sclerite', 'Lumen Drifter': 'drifter',
  Tidecaller: 'tidecaller', 'Facet Lancer': 'lancer', 'Atlas Freighter': 'atlas', 'Wake Corsair': 'corsair', 'Guild Pathfinder': 'pathfinder',
  'Halvorsen Bollard Tug': 'tug', 'Hivewright Rambeak': 'rambeak'
};
const CAPITALS = { 'Ironside Cruiser': 'ironside', 'Concord Fleet Carrier': 'concord', 'Wayfarer Worldship': 'worldship' };
defineParameterType({ name: 'capital', regexp: new RegExp(Object.keys(CAPITALS).join('|')), transformer: s => CAPITALS[s] });
defineParameterType({ name: 'hull', regexp: new RegExp(Object.keys(HULLS).join('|')), transformer: s => HULLS[s] });

// Keys, as a player names them: "J", "Escape", "2".
defineParameterType({
  name: 'key', regexp: /Escape|Esc|Enter|Tab|Space|Backspace|[A-Z]|[0-9]/,
  transformer: s => s === 'Esc' ? 'Escape' : /^[A-Z]$/.test(s) ? 'Key' + s : /^[0-9]$/.test(s) ? 'Digit' + s : s
});

// A galaxy's look: "barred spiral", "ancient elliptical", "young irregular galaxy".
defineParameterType({
  name: 'shape', regexp: /(?:(young|mature|ancient) )?(spiral|barred spiral|elliptical|lenticular|irregular)(?: galaxy)?/,
  transformer: (age, type) => ({ age: age || 'mature', type: type === 'barred spiral' ? 'barred' : type })
});
// A count of stars: "a million", "10 thousand", "200 billion".
const BIG = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
defineParameterType({
  name: 'stars', regexp: /(a|\d+) (thousand|million|billion|trillion)/,
  transformer: (n, unit) => (n === 'a' ? 1 : +n) * BIG[unit]
});

// Small numbers in words or digits.
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
defineParameterType({ name: 'count', regexp: new RegExp(Object.keys(WORDS).join('|') + '|\\d+'), transformer: s => WORDS[s] || +s });
