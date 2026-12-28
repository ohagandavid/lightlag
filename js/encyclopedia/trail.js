'use strict';
// The Encyclopedia Galactica: what a captain can look up, and what leads where. ENC is the one
// name the rest of the game knows it by; its entries are made in the scripts beside this one, and
// the GUI only draws them. This script holds the trail Back follows: the pages she has opened,
// kept here and never in the saved career, so reading costs nothing and changes nothing.
// A page is 'index', 'list:<kind>', or the ref of an entry.
const ENC = {
  steps: [],
  open(page) { ENC.steps.push(page); return page; },
  // Steps back one page, and says which page is now open: null once she is past the first.
  back() { ENC.steps.pop(); return ENC.here(); },
  here() { return ENC.steps.length ? ENC.steps[ENC.steps.length - 1] : null; },
  trail() { return ENC.steps.slice(); },
  close() { ENC.steps = []; }
};
// The 13 kinds of entry, in the order of the index.
const ENC_KINDS = [
  ['species', 'Species'], ['traits', 'Traits'], ['civilisations', 'Civilisations'], ['organisations', 'Organisations'],
  ['systems', 'Star systems'], ['settlements', 'Settlements'], ['ships', 'Ships'], ['builders', 'Shipbuilders'], ['goods', 'Goods'],
  ['economies', 'Economies'], ['fittings', 'Weapons and fittings'], ['crew', 'Crew'], ['stars', 'Stars, worlds, and structures']
];
