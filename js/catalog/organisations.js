'use strict';
// Catalogue: alignments, the kinds and sizes of organisation, and what they call themselves.
const LAW = { L: 'Lawful', N: 'Neutral', C: 'Chaotic' }, MORAL = { G: 'Good', N: 'Neutral', E: 'Evil' };
const alignName = o => o.law === 'N' && o.moral === 'N' ? 'True Neutral' : `${LAW[o.law]} ${MORAL[o.moral]}`;
const ORGSIZE = { lone: 'A single ship working part of one system', local: 'One system', cluster: 'A few neighbouring systems', regional: 'A dozen or so systems', empire: 'Dozens to hundreds of systems' };
const ORGKIND = { empire: 'Empire', govt: 'System government', alliance: 'Alliance', clan: 'Raider clan', league: 'Trade league', mercs: 'Mercenary company', smugglers: 'Smuggling ring', pilgrims: 'Pilgrim order', guild: 'Explorers\' guild', company: 'Company', lone: 'Independent captain', pirate: 'Pirate crew' };
const GOVNAMES = {
  LG: ['Republic of %S', 'Commonwealth of %S', '%S Concord'], LN: ['%S Directorate', '%S Authority', 'Syndics of %S'], LE: ['%S Dominion', 'Hegemony of %S', '%S Iron Synod'],
  NG: ['%S Assembly', 'Free Communes of %S', '%S Stewardship'], NN: ['%S Compact', '%S Council', 'Federated %S'], NE: ['%S Cartel', 'Oligarchy of %S', '%S Combine'],
  CG: ['%S Free Fellowship', 'Commune of %S', '%S Open Moot'], CN: ['Freeholds of %S', '%S Free Port', '%S Anarchate'], CE: ['Warlords of %S', '%S Reaver Throne', 'Tyranny of %S']
};
// %S is the system of the capital, %N the people that founded it.
const EMPNAMES = { G: ['%S %N Federation', 'Grand %S %N Republic', '%S Star Union'], N: ['%S %N Collective', '%S Ascendancy', '%S %N Concordat'], E: ['%S %N Dominion', '%S Imperium', '%S Hegemony'] };
const ADJ = ['Red', 'Hollow', 'Iron', 'Silent', 'Ember', 'Bright', 'Grey', 'Seventh', 'Broken', 'Pale', 'Gilded', 'Black', 'Long', 'Drowned', 'Burning', 'Last'];
// Organisations spanning a handful of systems: raider clans, trade leagues, mercenaries...
const RGKIND = {
  clan: { w: 1, names: ['The %A Wake', '%A Lantern Clan', 'Sons of %N', '%N Reavers', 'The %A Fang'], al: [['C', 'E'], ['N', 'E'], ['C', 'E']] },
  smugglers: { w: 0.5, names: ['The %A Hand', '%N Runners', 'The Quiet %N Trade'], al: [['C', 'N'], ['N', 'E']] },
  league: { w: 0.7, names: ['%N Trade League', '%N Mercantile', 'Guild of %N Haulers'], al: [['L', 'N'], ['N', 'N'], ['N', 'G']] },
  mercs: { w: 0.4, names: ['%N Free Company', 'The %A Blades', '%N Lances'], al: [['N', 'N'], ['L', 'N'], ['N', 'E']] },
  pilgrims: { w: 0.3, names: ['Pilgrims of the %A Gate', 'Order of %N', 'The %A Procession'], al: [['L', 'G'], ['N', 'G'], ['C', 'G']] },
  guild: { w: 0.3, names: ['%N Wayfinders', '%A Cartographers', 'Society of %N Surveyors'], al: [['N', 'G'], ['C', 'G']] }
};
const STATUSN = { core: 'Capital', settled: 'Inhabited', colony: 'New colony', claimed: 'Claimed, uninhabited', abandoned: 'Abandoned', primitive: 'Pre-spaceflight world', outpost: 'Hideaway', wild: 'Unclaimed' };
// Who lives here: natives that evolved on these worlds, the government's people,
// settlers, conquerors and peaceful migrants.
const ORIGIN = { natives: 'natives of this system', settlers: 'settled here', migrants: 'migrated here peacefully', conquerors: 'arrived as conquerors', subjugated: 'natives, under conquest', refugees: 'arrived as refugees', citizens: 'natives, joined peacefully' };
