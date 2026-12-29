'use strict';
// The catalogue adds up: every table in js/catalog is read on its own, with only the toolbox
// loaded beside it and no page (harness.bare). The rules themselves run inside that bare game,
// next to the tables (tests/stories/page/catalogue.js, there as AUDIT); these steps name one rule
// each, and say what it complained of.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const harness = require('../../harness'), layout = require('../../layout');

const RULES_JS = 'tests/stories/page/catalogue.js';
const rulesSource = fs.readFileSync(path.join(harness.ROOT, RULES_JS), 'utf8');
// The names each script of js/catalog declares: its tables, and the functions that go with them.
const declared = harness.SCRIPTS.filter(f => f.startsWith('js/catalog/')).map(f => ({ file: f, names: layout.read(f).declares }));
const none = (list, what) => assert.equal(list.length, 0, `${what}:\n  ${list.slice(0, 15).join('\n  ')}${list.length > 15 ? `\n  and ${list.length - 15} more` : ''}`);
// A step's words, matched to the letter (a Cucumber expression would read "js/catalog" as a choice of two words).
const words = text => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')}$`);

Given('the toolbox and the catalogue, with nothing else and no page', function () {
  this.cat = harness.bare(['core', 'catalog']);
  assert.deepEqual([...new Set(this.cat.scripts.map(layout.folderOf))], ['js/core', 'js/catalog'], 'only the toolbox and the catalogue are loaded');
  this.cat.run(rulesSource);
  this.cat.play(names => { AUDIT.read(names); }, declared.flatMap(d => d.names));
});

// ---------- the whole check ----------
When('the catalogue is checked', function () { this.complaints = this.cat.play(() => AUDIT.check()); });
Then('nothing is complained of', function () { none(this.complaints, 'The catalogue does not add up'); });
Then(words('every table in js/catalog has been read'), function () {
  const read = this.cat.play(() => AUDIT.size());
  for (const d of declared) assert.ok(d.names.some(n => read.tables.includes(n)), `no table of ${d.file} was read`);
  none(declared.flatMap(d => d.names).filter(n => !read.tables.includes(n) && this.cat.run(`typeof ${n}`) !== 'function'), 'Tables of js/catalog that were not read');
  assert.ok(read.tables.length >= 60 && read.leaves >= 2000, `only ${read.tables.length} tables and ${read.leaves} figures and words were read`);
  // and every rule had its turn: a rule that could not run says so among the complaints
  assert.ok(this.cat.play(() => AUDIT.rules.length) >= 35, 'the rules are all there');
});
Then(/^the check fails with: (.+)$/, function (complaint) {
  assert.ok(this.complaints.includes(complaint), `the check did not say "${complaint}". It said:\n  ${this.complaints.join('\n  ') || 'nothing: the catalogue passed'}`);
});

// ---------- one rule to a step ----------
const STEPS = {
  // every figure is a sensible number
  'every figure in every table is a real number, never missing, text, or infinite': 'real',
  'none is below zero, but for the points of a hull\'s outline, a galaxy\'s metal content, and a people\'s opening standing': 'negative',
  'every share and chance lies between 0 and 1: the mutiny rider\'s share of a hull\'s price, a difficulty\'s deductible and sell ratio, a star class\'s welcome to life, a people\'s temper, and a hull\'s engine mounts': 'shares',
  'every colour is a # and six hex digits, which every browser draws': 'colours',
  // every price is a whole number of credits
  'every price, base price, signing fee, and daily wage is a whole number of credits above zero': 'prices',
  'so is every dish and drink on a people\'s menu': 'menus',
  'every people\'s rent is a whole number of credits, or nothing at all': 'rents',
  'every price worked out from them is a whole number of credits above zero: each upgrade at each of its five levels, each engine on each hull with a mount for it, and each kind of missile in each size': 'worked',
  'an upgrade costs more at each level than at the level before': 'upgrades',
  // every hull's figures hang together
  'every hull for sale has berths for at least its minimum crew, a weapon mount, a facility bay, a hold, and an environment rating of 1, 2, or 3': 'hulls',
  'every hangar craft is a hull of the size class it is named for': 'craft',
  'every hull\'s magazine holds at least one full salvo, of a missile size that at least one warhead fits': 'magazines',
  'every capital ship has a mass, reactor power of its own, a hangar with craft in it, built-in works, and a figure for its gate cradle, if only none': 'capitals',
  'cruiser, fleet carrier, and worldship each cost more, weigh more, carry more, and handle more slowly than the class before': 'classes',
  'no capital ship costs less than a hull that is not one': 'dearer',
  // guns, missiles, and warheads
  'every gun does damage, and has a rate of fire, a shot speed, and a range above zero': 'guns',
  'missiles run light, medium, heavy: each hits harder, takes more hits to bring down, bursts wider, costs more, and flies slower than the size before': 'missiles',
  'warheads run conventional, nuclear, antimatter: each multiplies damage and price more than the one before, and needs a missile at least as large': 'warheads',
  // stars, worlds, and gates
  'every star class has a size and a mass above zero, and a count of planets that runs from a low number to one no lower': 'stars',
  'at least one star class turns up in an old galaxy, and at least one in a young one': 'weights',
  'round a black hole and round a neutron star, the deep well lies inside the space swept clear, the first worlds lie outside that, and the nearest gate stands outside them all': 'wells',
  'gates run standard, heavy, great: each ring is wider than the one before': 'gates',
  'every gate kit fits the gate cradle of at least one hull': 'kits',
  'no kind of place is both a settlement and a structure': 'places',
  // crews and peoples
  'every role\'s signing fee is more than its day\'s wage, and nobody is cheaper to sign or to pay than a deckhand': 'roles',
  'a crew calms down at a higher morale than the one at which it turns on its captain': 'mutiny',
  'every people has a name, a colour, a few words about them, and a greeting': 'peoples',
  'every people with a rule of etiquette has the words for it: the rule, what they say when it is broken, and what they say when they warn her off instead': 'etiquette',
  'every Hail-first or Perimeter people has what they say when they let it pass in close quarters, and what they say when they ask first': 'room',
  // nothing is left hanging
  'every hull for sale has a row of engine mounts, even when it has none to fit': 'engines',
  'every builder builds at least one hull, and at least one people sells for it': 'builders',
  'every hull outline is flown by some hull': 'outlines',
  'every built-in work is built into some capital ship': 'works',
  'every star class has its welcome to life': 'welcomes',
  'every kind of world has something for an expedition to bring back': 'finds',
  'every warhead is in the magazine\'s order twice, guided and unguided': 'magazine',
  'every missile size and every hangar class has its place in its running order': 'orders',
  'every people has two traits, and no more than one of them a rule of etiquette': 'traits',
  'every pairing of law and morals has names for a government, and every moral has names for an empire': 'titles'
};
for (const [text, rule] of Object.entries(STEPS)) {
  Then(words(text), function () {
    assert.ok(this.cat.play(r => AUDIT.rules.includes(r), rule), `there is no rule "${rule}"`);
    none(this.cat.play(r => AUDIT.run(r), rule), 'The catalogue does not add up');
  });
}

// ---------- wherever one table names a row of another ----------
Then('every name one table uses for another\'s row is found there, and these are all of them', function (table) {
  const row = r => `${r.in} | ${r.every} | ${r.of}`;
  const told = table.hashes().map(r => row({ in: r.in, every: r.every, of: r['is one of'] })), checked = this.cat.play(() => AUDIT.refs).map(row);
  none(checked.filter(r => !told.includes(r)), 'Names the check follows that the story does not list');
  none(told.filter(r => !checked.includes(r)), 'Names the story lists that the check does not follow');
  none(this.cat.play(() => AUDIT.run('refs')), 'Names of rows that are not there');
  // and every rule belongs to a step of this story: the ones above, and this one
  none(this.cat.play(() => AUDIT.rules).filter(r => r !== 'refs' && !Object.values(STEPS).includes(r)), 'Rules that no step of the story speaks for');
});

// ---------- a slip, planted in a copy ----------
// Each runs inside the bare game and changes its tables, which are thrown away with the scenario.
const SLIPS = {
  'the Kestrel Interceptor has no price': () => { delete AUDIT.named('HULLS', 'Kestrel Interceptor').price; },
  'the Pulse Laser costs 3,000.50 credits': () => { AUDIT.named('WEAPONS', 'Pulse Laser').price = 3000.5; },
  'the Atlas Freighter\'s top speed is -270': () => { AUDIT.named('HULLS', 'Atlas Freighter').vmax = -270; },
  'the Gunner\'s wage is the text "14"': () => { AUDIT.named('ROLES', 'Gunner').wage = '14'; },
  'the Yellow dwarf\'s colour is "#ffd27"': () => { AUDIT.named('STARCLASS', 'Yellow dwarf').c = '#ffd27'; },
  'the Pelican Hauler\'s builder is "halvorsn"': () => { AUDIT.named('HULLS', 'Pelican Hauler').corp = 'halvorsn'; },
  'the Kestrel Interceptor\'s engine mounts are filed under "kestrl"': () => { const id = AUDIT.named('HULLS', 'Kestrel Interceptor').id; ENGINES.kestrl = ENGINES[id]; delete ENGINES[id]; },
  'mining economies make "ores"': () => { const e = AUDIT.named('ECON', 'Mining'); e.prod[e.prod.indexOf('ore')] = 'ores'; },
  'a crop blight moves the price of "fod"': () => { const e = Object.values(EVT).find(e => /^Crop blight/.test(e.t)); e.goods.fod = e.goods.food; delete e.goods.food; },
  'the Kesh sell hulls for "brod"': () => { AUDIT.named('SP', 'Kesh').corps = ['brod']; },
  'the Nuclear warhead needs a "big" missile': () => { AUDIT.named('WARHEAD', 'Nuclear').min = 'big'; },
  'the Ironside Cruiser costs 65,000 credits': () => { AUDIT.named('HULLS', 'Ironside Cruiser').price = 65000; },
  'a Heavy missile does 22 damage': () => { AUDIT.named('MSIZE', 'Heavy').dmg = 22; },
  'gas giants are left out of the expedition finds': () => { if (AUDIT.named('PK', 'Gas giant').id !== 'gas' || !EXPO.gas) throw new Error('gas giants have no expedition finds to leave out'); delete EXPO.gas; }
};
Given(/^a copy of the catalogue in which (.+)$/, function (slip) {
  assert.ok(SLIPS[slip], `the story's slip "${slip}" is not one these steps know how to make`);
  none(this.cat.play(() => AUDIT.check()), 'The catalogue did not add up before the slip was made');
  this.cat.play(SLIPS[slip]);
});
