'use strict';
// Catalogue of crew: roles and wages, residents' rent, marines' pay, and what makes a crew
// mutiny.
// The roles a captain hires for in a cantina. fee: paid once; wage: cr a day.
const ROLES = {
  gunner: { name: 'Gunner', desc: '+12% weapon damage', fee: 600, wage: 14 },
  engineer: { name: 'Engineer', desc: '+15% shield and power regeneration', fee: 700, wage: 16 },
  pilot: { name: 'Pilot', desc: '+8% thrust and turning; flies the autopilot in straight burns, and keeps it through gates', fee: 650, wage: 15 },
  linguist: { name: 'Xenolinguist', desc: '+translation and hail success', fee: 900, wage: 18 },
  tactician: { name: 'Tactician', desc: 'Reads enemy power and weapons on a Tactical HUD, and marks the zones other peoples keep round their ships', fee: 850, wage: 17 },
  medic: { name: 'Medic', desc: 'Keeps the crew healthy; safer expeditions', fee: 750, wage: 15 },
  cook: { name: 'Cook', desc: 'With a Galley aboard, one crate feeds 16 a day, and a fed crew\'s morale settles at 90', fee: 500, wage: 12 },
  hand: { name: 'Deckhand', desc: 'Crews the ship, and works the Galley when there is no cook', fee: 120, wage: 5 }
};
// How a crew is fed and cheered: the mouths one crate of food feeds in a day, and the morale a
// fed crew settles at, with no galley, with a Galley, with a Galley and a deckhand to work it, and
// with a Galley and a cook (one is enough).
const MESS = { mouths: { none: 4, galley: 8, hand: 12, cook: 16 }, morale: { none: 60, galley: 80, hand: 80, cook: 90 } };
// Residents' rent, in cr per thousand a day, by their people's custom (SP.rent). 0: a Post-scarcity
// people, whose residents pay nothing. Marines draw pay where rent is charged, and serve for free
// where it isn't.
const MARINE_PAY = 2;
const rentOf = sp => SP[sp].postScarcity ? 0 : SP[sp].rent || 0;
// The people who come aboard a capital ship with its modules, rather than by hiring.
// wage: cr a day each; rent is a people's own custom (SP.rent).
const ABOARD = {
  marine: { name: 'Marine', desc: 'Holds the bridge against a mutiny', wage: MARINE_PAY },
  resident: { name: 'Resident', desc: 'Lives aboard in a habitat or a city, and pays rent by their own people\'s custom', rent: 'by the custom of their people' }
};
// A crew whose morale stays under MUTINY.low for MUTINY.days days running takes the ship, the
// first moment the captain is out in open space. Morale back up to MUTINY.calm calms them.
const MUTINY = { low: 10, calm: 25, days: 3 };
// A crew member aboard: a name, a people (a species key), and a role. Their wage is the role's.
const crewMember = (name, sp, role) => ({ name, sp, role });
