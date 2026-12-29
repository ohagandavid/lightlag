'use strict';
// Catalogue: the roster of the 26 major species, in the order the encyclopedia and the title screen
// list them, and what each people's traits do. Nothing is written by hand here: a people's
// etiquette, its reefs, its closed ports, its hibernation, and its rent come from its two traits, and
// whether a cryobed can hold it from its heat, its height, and its mass.
const MAJOR = ['human', 'ossrek', 'sessari', 'ommarin', 'enneth', 'vashti', 'kesh', 'oru', 'thalm', 'quiet', 'kiriit', 'hyrrha', 'burrin',
  'gorrum', 'sulaan', 'pirrik', 'chelth', 'tasseth', 'nereth', 'skeer', 'baruun', 'ilsaru', 'dvae', 'tirrim', 'lhum', 'ulvaar'];
// The species spread over half of every galaxy, with civilisations that have never heard of one another.
const GALACTIC = MAJOR.filter(k => SP[k].galactic);
for (const k of MAJOR) {
  const s = SP[k], held = s.traits.map(t => TRAITS[t]), etiq = held.find(t => t.etiq);
  s.id = k;
  s.hibernates = held.some(t => t.hibernates);
  if (s.traits.includes('heatdrinkers') || k === 'ossrek') s.cryoBlock = 'too hot';
  else if (s.height > 2.5 || s.mass > 1000) s.cryoBlock = 'too large';
  s.etiq = etiq ? etiq.etiq : null;
  s.manners = etiq ? { kind: etiq.etiq, r: etiq.r == null ? null : etiq.r, speed: etiq.speed == null ? null : etiq.speed } : null;
  s.etiqText = etiq ? ETIQUETTE[etiq.etiq].replace('%N', s.name) : null;
  s.reef = held.some(t => t.reef);
  s.nodock = held.some(t => t.closed);
  s.postScarcity = held.some(t => t.postScarcity);
}
// Advanced World Generation: which people the captain is. Human, unless she chooses.
// A people's size as the encyclopedia and the captain's papers give it: a note that only restates the
// height as another measurement stands alone, and any other follows the height.
function speciesSize(sp) {
  const restated = /^an? [a-z -]+ of ([\d.]+) m$/.exec(sp.sizeNote || '');
  return restated && +restated[1] === sp.height ? sp.sizeNote : `a height of ${sp.height} m${sp.sizeNote ? ` (${sp.sizeNote})` : ''}`;
}
GENOPT.species = ['Captain\'s species', Object.assign(Object.fromEntries(MAJOR.map(k => [k, [SP[k].proper, k]])), { random: ['Random', 'random'] })];
GEN_DEFAULT.species = 'human';
