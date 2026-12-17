'use strict';
// Catalogue: the news that happens, the rumours and lore, and the difficulty levels.
const EVT = {
  famine: { w: 3, goods: { food: 2.3, protein: 1.7, delic: 1.5 }, dur: 45, t: 'Crop blight at %L. Food prices are soaring.' },
  plague: { w: 2, goods: { meds: 2.6 }, dur: 40, t: 'Fever outbreak at %L. Medicines desperately needed.' },
  boom: { w: 3, goods: { ore: 0.45, iso: 0.6, crystal: 0.7 }, dur: 45, t: 'Rich lode struck near %L. Ore prices collapsing.' },
  festival: { w: 3, goods: { spirits: 2.0, delic: 1.8, textile: 1.4 }, dur: 24, t: 'Festival season at %L. They will drink anything.' },
  accident: { w: 2, goods: { mach: 1.9, metal: 1.5, elec: 1.4 }, dur: 33, t: 'Reactor accident at %L. Machinery and metals wanted.' },
  drought: { w: 2, goods: { water: 2.6, food: 1.3 }, dur: 36, t: 'Ice-hauler fleet lost; %L is rationing water.' },
  breakthrough: { w: 2, goods: { data: 0.6, artifact: 2.0, crystal: 1.5 }, dur: 38, t: 'Research breakthrough at %L. Labs paying a premium for artifacts and crystal.' },
  glut: { w: 2, goods: { elec: 0.55, mach: 0.7 }, dur: 30, t: 'Overproduction at %L. Electronics being dumped cheap.' },
  pirates: { w: 2, dur: 30, pirates: true, t: '%C raiders striking traffic around %S.' },
  gatewear: { w: 1.1, dur: 60, t: 'Gate upkeep lapsed at %S. Its links are degrading; transits there are getting rough.' },
  war: { w: 1.2 }, peace: { w: 0 }
};
const LORE = [
  'They say the oldest gates were raised by peoples dead a billion years. Somebody still builds new ones.',
  'A gate transit is nine days of nothing. Most crews sleep through it. The ones who stay awake come out strange.',
  'My sister sent a letter from three systems over. It arrived forty days later. She\'s probably remarried by now.',
  'By the time news of a war reaches the border, sometimes the war is already over. Nobody tells the soldiers.',
  'There are more stars than there are minds to visit them. Most gates open onto silence.',
  'Ever met the Quiet? No? Good. Keep it that way.',
  'The Oru can hear radio. All of it. All the time. Imagine.',
  'A Kesh once challenged my cousin to a duel for sneezing. Cousin won, though. Got a brood-share out of it.',
  'Somebody says they found a gate that opens onto nothing. Not empty space. Nothing.',
  'Translators can turn "sorry" into "your mother is a comet." Keep a linguist aboard.',
  'The mail packet only leaves when its hold is full. Out on the edge, news can sit on a station for a week waiting for a ride.'
];
const DERELICT_LOGS = [
  'Last entry: "Drive failed on approach. Too close to the cinder to burn out. We took the boat toward the gate. Tell them we tried."',
  'Last entry: "Radiation alarms for nine days now. The captain says the readings were worth it. Abandoning ship in the boats."',
  'Last entry: "The pull is worse than the charts said. Crew transferred to the tender. Leaving her to drift."'
];
const MARVEL = ['The stargazers crowd the viewports, silent, as %S fills the sky.', 'Someone in the hold starts to sing. %S burns on, indifferent and beautiful.', 'The stargazers watch %S wheel past its companion and forget to breathe.'];

// A per-browser setting (not part of the save). Medium is the original balance.
// dmgTaken: damage the player's ship takes · raiders: raider spawn chance
// deductible: insurance cost on death, as a share of the hull price · sellRatio: sell price vs buy price
const DIFFICULTY = {
  easy: { name: 'Easy', dmgTaken: 0.6, raiders: 0.6, deductible: 0.06, sellRatio: 0.94 },
  medium: { name: 'Medium', dmgTaken: 1, raiders: 1, deductible: 0.12, sellRatio: 0.9 },
  hard: { name: 'Hard', dmgTaken: 1.4, raiders: 1.5, deductible: 0.25, sellRatio: 0.85 }
};
const validDiff = d => typeof d === 'string' && Object.prototype.hasOwnProperty.call(DIFFICULTY, d);
