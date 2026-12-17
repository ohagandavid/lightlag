'use strict';
// Catalogue of crew: roles and wages, residents' rent, marines' pay, and what makes a crew
// mutiny.
const ROLES = {
  gunner: { name: 'Gunner', desc: '+12% weapon damage', fee: 600, wage: 14 },
  engineer: { name: 'Engineer', desc: '+15% shield and power regeneration', fee: 700, wage: 16 },
  pilot: { name: 'Pilot', desc: '+8% thrust and turning', fee: 650, wage: 15 },
  linguist: { name: 'Xenolinguist', desc: '+translation and hail success', fee: 900, wage: 18 },
  tactician: { name: 'Tactician', desc: 'Reads enemy power and weapons on a Tactical HUD', fee: 850, wage: 17 },
  medic: { name: 'Medic', desc: 'Keeps the crew healthy; safer expeditions', fee: 750, wage: 15 },
  hand: { name: 'Deckhand', desc: 'Crews the ship', fee: 120, wage: 5 }
};
// Residents' rent, in cr per thousand a day, by civilisation. 0: post-scarcity, nobody pays.
// Marines draw pay where rent is charged, and serve for free where it isn't. Peoples generated
// with a new galaxy take one of the customs at random (from their name).
const RENT = { human: 20, kesh: 30, vashti: 15, free: 25, thalm: 0, oru: 0, quiet: 0 };
const MARINE_PAY = 2;
const rentOf = sp => sp in RENT ? RENT[sp] : [0, 15, 20, 30][hashStr(sp) % 4];
// A crew whose morale stays under MUTINY.low for MUTINY.days days running takes the ship, the
// first moment the captain is out in open space. Morale back up to MUTINY.calm calms them.
const MUTINY = { low: 10, calm: 25, days: 3 };
// A crew member aboard: a name, a people (a species key), and a role. Their wage is the role's.
const crewMember = (name, sp, role) => ({ name, sp, role });
