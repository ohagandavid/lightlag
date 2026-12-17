'use strict';
// Catalogue: the kinds of galaxy the creator can be asked for.
const GALTYPE = {
  spiral: { name: 'Spiral', size: 1, neb: 1, sf: 1, desc: 'A thin, star-forming disc wound into two to four arms around a modest bulge. Young blue stars and nebulae trace the arms; the core is old and crowded.' },
  barred: { name: 'Barred spiral', size: 1, neb: 0.9, sf: 0.9, desc: 'Two arms trailing from a long central bar of old stars. The bar and core are packed with gravity wells, so gates there are great hubs.' },
  elliptical: { name: 'Elliptical', size: 0.8, neb: 0.06, sf: 0.04, desc: 'A smooth, three-dimensional swarm of old red and orange stars with almost no gas. Few nebulae and few blue stars; metal-rich near the core.' },
  lenticular: { name: 'Lenticular', size: 0.9, neb: 0.25, sf: 0.2, desc: 'A thick disc without arms around a large bulge: a galaxy that has mostly stopped forming stars.' },
  irregular: { name: 'Irregular', size: 0.6, neb: 1.7, sf: 1.7, desc: 'A lumpy cloud of star-forming knots and bright nebulae, with no clear shape. Hot young stars everywhere.' }
};
const GALAGE = {
  young: { name: 'Young', yrs: '≈2 billion years', feh: -0.55, young: 0.4, oldMul: 0.4, civAge: 0.2, desc: 'Few generations of stars have lived and died, so metals are scarce: fewer rocky worlds and gas giants, poorer asteroid belts. Many hot blue stars. Civilisations are new, often several to a system.' },
  mature: { name: 'Mature', yrs: '≈8 billion years', feh: -0.05, young: 0.12, oldMul: 1, civAge: 0.55, desc: 'A balanced mix of stars and plenty of planets. Civilisations of every age, from new colonies to old empires.' },
  ancient: { name: 'Ancient', yrs: '≈13 billion years', feh: 0.15, young: 0.03, oldMul: 1.6, civAge: 0.85, desc: 'Metal-rich, with many red giants, white dwarfs, and neutron stars, and few young stars. Old civilisations, wide empires, and many abandoned systems.' }
};
// Advanced generation settings: key -> [label, { value: [label, number] }]
const GENOPT = {
  civ: ['Civilisations', { sparse: ['Sparse', 0.8], normal: ['Normal', 0.94], teeming: ['Teeming', 0.99] }],
  empires: ['Empires', { rare: ['Rare', 0.12], normal: ['Normal', 0.28], common: ['Common', 0.5] }],
  upkeep: ['Gate upkeep', { kept: ['Well kept', 0.4], normal: ['Normal', 1], crumbling: ['Crumbling', 2.2] }],
  lawless: ['Lawlessness', { low: ['Low', 0.55], normal: ['Normal', 1], high: ['High', 1.7] }]
};
const GEN_DEFAULT = { type: 'spiral', age: 'mature', stars: 2e11, civ: 'normal', empires: 'normal', upkeep: 'normal', lawless: 'normal' };
