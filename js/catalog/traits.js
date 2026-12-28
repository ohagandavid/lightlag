'use strict';
// Catalogue: the traits a people can have. A people has two. Ten of them do something in the
// game (five etiquettes, Post-scarcity, Cloud-dwelling, Closed ports, Hibernation, and
// Heat-drinkers, whom no cryobed can hold); every other trait is a name and a sentence in the
// encyclopedia for now.
const TRAITS = {
  // ---------- the five etiquettes: what offends them ----------
  speedshy: { name: 'Speed-shy', etiq: 'speed', desc: 'They read speed as a shout: keep under 170 near their ships.' },
  duellists: { name: 'Duellists', etiq: 'weapons', desc: 'A weapon fired near them is a formal challenge: hold fire within 800 of their ships.' },
  sweepshy: { name: 'Sweep-shy', etiq: 'scan', desc: 'An active sensor sweep is an assault on the body: never scan their ships.' },
  hailfirst: { name: 'Hail-first', etiq: 'hail', desc: 'A silent approach is how predators come: hail them before coming within 380.' },
  perimeter: { name: 'Perimeter', etiq: 'proximity', desc: 'They keep a strict perimeter round their vessels: do not come within 320.' },
  // ---------- the three customs ----------
  postscarcity: { name: 'Post-scarcity', postScarcity: true, desc: 'Their residents pay no rent aboard a capital ship, and their marines serve for free.' },
  cloud: { name: 'Cloud-dwelling', reef: true, desc: 'They live in reefs in the clouds of gas giants and ice giants.' },
  closed: { name: 'Closed ports', closed: true, desc: 'They let no captain dock but one of their own, and think little of outsiders from the start.' },
  hibernation: { name: 'Hibernation', hibernates: true, desc: 'They sleep through jumps without a bed or food and wake without losing morale.' },
  // ---------- a name and a sentence, for now ----------
  adaptable: { name: 'Adaptable', desc: 'At home, more or less, wherever the air holds.' },
  twicerisen: { name: 'Twice-risen', desc: 'Their first civilisation fell, and they climbed back from castles to spaceships.' },
  grudge: { name: 'Grudge-keepers', desc: 'A wrong done to one is remembered by all, for generations.' },
  uplifted: { name: 'Uplifted', desc: 'Someone no longer around gave them their minds.' },
  machineborne: { name: 'Machine-borne', desc: 'They think, speak, and travel through a machine body.' },
  rangefinder: { name: 'Rangefinder', desc: 'They judge distance exactly, with a ranging eye.' },
  allround: { name: 'All-round sight', desc: 'They see in every direction at once and have no blind side.' },
  slowminded: { name: 'Slow-minded', desc: 'They think slowly and deeply, and will not be hurried.' },
  borntraders: { name: 'Born traders', desc: 'Every one of them is in business, and the business is doing well.' },
  wingborne: { name: 'Wingborne', desc: 'They fly, and build for those who fly.' },
  networked: { name: 'Networked', desc: 'Many bodies share one mind.' },
  rememberers: { name: 'Rememberers', desc: 'Nothing their line has learnt is ever lost.' },
  burrowers: { name: 'Burrowers', desc: 'They build downward, and are at ease underground.' },
  packbonded: { name: 'Pack-bonded', desc: 'They are never alone by choice, and do badly when parted.' },
  heatdrinkers: { name: 'Heat-drinkers', desc: 'They feed on heat, and furnace temperatures are comfortable.' },
  vacuumhardy: { name: 'Vacuum-hardy', desc: 'They can stand open space for a while with no suit.' },
  longlived: { name: 'Long-lived', desc: 'They count their lives in centuries.' },
  regenerating: { name: 'Regenerating', desc: 'They grow back what they lose.' },
  sunfed: { name: 'Sun-fed', desc: 'They live on light, and need little else.' },
  echosighted: { name: 'Echo-sighted', desc: 'They see by sound, and the dark is nothing to them.' },
  nomadic: { name: 'Nomadic', desc: 'They keep no fixed home, and carry what matters with them.' },
  skinspeakers: { name: 'Skin-speakers', desc: 'They talk in colour and pattern across their skin.' },
  shortlived: { name: 'Short-lived', desc: 'Their lives are a handful of years, lived quickly.' },
  pairedminds: { name: 'Paired minds', desc: 'Each person is two creatures who think as one.' },
  packminded: { name: 'Pack-minded', desc: 'Each person is a pack of bodies that thinks as one, and a lone body is not quite anyone.' }
};
for (const [id, t] of Object.entries(TRAITS)) t.id = id;
// How a people with an etiquette trait is told of it: %N is the people's name.
const ETIQUETTE = {
  speed: '%N read speed as a shout. Keep under 170 near their ships.',
  weapons: 'A weapon fired near a %N ship is a formal challenge. Hold fire within 800 of them.',
  scan: '%N feel an active sensor sweep as an assault. Never scan their ships.',
  hail: '%N treat a silent approach as predation. Always hail (H) before you come within 380.',
  proximity: '%N keep a strict perimeter round their vessels. Do not come within 320.'
};
