'use strict';
// Catalogue of items: trade goods, and the economies that make and want them.
const GOODS = [
  { id: 'water', name: 'Water Ice', base: 12 },
  { id: 'food', name: 'Food Staples', base: 22 },
  { id: 'protein', name: 'Synth-protein', base: 15 },
  { id: 'delic', name: 'Delicacies', base: 85 },
  { id: 'spirits', name: 'Spirits', base: 60 },
  { id: 'meds', name: 'Medicines', base: 115 },
  { id: 'textile', name: 'Textiles', base: 35 },
  { id: 'ore', name: 'Raw Ore', base: 18 },
  { id: 'metal', name: 'Refined Metals', base: 46 },
  { id: 'mach', name: 'Machinery', base: 98 },
  { id: 'elec', name: 'Electronics', base: 140 },
  { id: 'iso', name: 'Rare Isotopes', base: 210 },
  { id: 'crystal', name: 'Lattice Crystal', base: 160 },
  { id: 'data', name: 'Data Cores', base: 185 },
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
