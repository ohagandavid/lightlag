#!/usr/bin/env node
'use strict';
// Builds docs/Lightlag-design.fodt (flat OpenDocument) from the game's own data
// and the latest test screenshots. run: node docs/make-design-doc.js
// and converts it to docs/Lightlag-design.odt when soffice is installed.
const fs = require('fs'), path = require('path');
const { load, ROOT } = require('../tests/harness');
const g = load({ seed: 1 });
const D = g.run(`({ encKinds: ENC_KINDS.map(k => k[1]), HUDS, TAC, WELL, BINARY_P, TERNARY_P, BH_SHARE, ELDER_CHANCE, QUEST_HOPS, QUEST_CHANCE, SUN_VIEW, rings: Object.fromEntries(['skiff', 'kestrel', 'atlas', 'worldship'].map(id => [id, [noGoR(WELL.BH, HULL[id].acc), noGoR(WELL.NS, HULL[id].acc)]])), MAJOR, GALACTIC, TRAITS, MARINE_PAY, MUTINY, MSIZE, WARHEAD, MANOEUVRES, ARM_DIST, FLAK_RANGE, FLAK_RATE, FLAK_POWER, WORKS_EVERY, MLIFE, launchers: Object.fromEntries(HULLS.map(h => [h.id, launcher(h)])), mprices: Object.fromEntries(MSIZES.map(z => [z, Object.fromEntries(MKINDS.map(k => [k, fitsWarhead(k.split('-')[0], z) ? missilePrice(k, z) : 0]))])), AFTERBURN_DRAIN, PILOT, SHIELD_POWER, SHIELD_START, FLIP_HOLD, THRUST, thrustPrices: Object.fromEntries(HULLS.filter(h => h.strafe || h.fwd).map(h => [h.id, [h.strafe ? thrustPrice('side', h) : 0, h.fwd ? thrustPrice('retro', h) : 0]])), DIFFICULTY, CONTRAIL_DAYS, CONTRAIL_MIN, CHEATS, RIME_CHANCE, COLD_PAY, COLD_REP, HCLASS, cls: Object.fromEntries(HULLS.map(h => [h.id, hullClass(h)])), SP, HULLS, WEAPONS, GOODS, ECON, EVT, FAC, UPG, ROLES, PK, EXPO, HAZ, LOCT, CORPS, DAY_SEC, AU, GATECLS, GALTYPE, GALAGE, GENOPT, STARCLASS, ORGSIZE, ORGKIND, WARD, LAG_MAX, HYPERLIGHT, SPOOL, STRAIN, DEEP_GAP, GATEKIT, WORKS, CRAFT, NEWS_FRESH, NEWS_STALE,
  upg: Object.fromEntries(Object.keys(UPG).map(k => [k, [0,1,2,3,4].map(l => upgPrice(k, l))])) })`);
// statistics over many generated galaxies
// The galaxy is generated lazily, so statistics sample the gated systems within 8 jumps of the start.
const ST = g.run(`(() => { const out = []; for (let s = 1; s <= 24; s++) { genUniverse({ seed: s * 7919, type: Object.keys(GALTYPE)[s % 5], age: Object.keys(GALAGE)[s % 3] });
  const ss = nearSystems(8, 400), locs = ss.flatMap(x => x.locs), L = ss.flatMap(x => links(x.id)), st = k => ss.filter(x => x.status === k).length / ss.length;
  out.push({ n: ss.length, R: U.gal.R, links: L.length / ss.length, dmin: Math.min(...L.map(e => e.days)), dmax: Math.max(...L.map(e => e.days)),
    cls2: ss.filter(x => x.cls === 2).length / ss.length, cls3: ss.filter(x => x.cls === 3).length / ss.length, sharing: ss.filter(x => groupOf(x.id).length > 1).length / ss.length, gates: ss.reduce((t, x) => t + x.locs.filter(l => l.type === 'gate').length, 0) / ss.length, rogue: ss.filter(x => x.rogue).length / ss.length,
    emp: ss.filter(x => x.owner && ORG(x.owner).size === 'empire').length / ss.length, gov: ss.filter(x => x.owner && ORG(x.owner).kind === 'govt').length / ss.length,
    multi: ss.filter(x => x.govs.length > 1).length / ss.length, ally: ss.filter(x => x.ally).length / ss.length,
    wild: st('wild'), prim: st('primitive'), aband: st('abandoned'), claimed: st('claimed'),
    shared: ss.flatMap(x => x.locs.filter(l => l.pops && l.pops.length > 1 && l.pops[1].share > 0.3)).length / Math.max(1, locs.filter(l => l.pops && l.pops.length).length),
    settle: locs.filter(l => l.settle).length / ss.length, planets: locs.filter(l => l.type === 'planet' && !l.moon).length / ss.length, moons: locs.filter(l => l.moon).length / ss.length,
    derel: locs.filter(l => l.type === 'derelict').length / ss.length, anom: locs.filter(l => l.type === 'anomaly').length / ss.length, species: MAJOR.length }); }
  genUniverse(1); return out; })()`);
const avg = k => (ST.reduce((a, s) => a + s[k], 0) / ST.length);
// unit tests: the count from the last run's log, else the test() calls in the source (a loop counts once)
const unitLog = path.join(ROOT, 'tests/out/unit.log'), ran = fs.existsSync(unitLog) && fs.readFileSync(unitLog, 'utf8').match(/^ℹ tests (\d+)$/m);
const testCount = ran ? +ran[1] : fs.readdirSync(path.join(ROOT, 'tests/unit')).map(f => (fs.readFileSync(path.join(ROOT, 'tests/unit', f), 'utf8').match(/\btest\(/g) || []).length).reduce((a, b) => a + b, 0);
// coverage: the last full run's measure (tests/out/coverage.json); a narrowed run's says little, so it is left out
const covFile = path.join(ROOT, 'tests/out/coverage.json'), COV = fs.existsSync(covFile) && JSON.parse(fs.readFileSync(covFile, 'utf8'));
const cov = COV && !COV.narrowed && COV.game.ran ? COV : null;
// rule tests: the tests named for a rule in tests/unit/rules-<subject>.test.js
const ruleCount = fs.readdirSync(path.join(ROOT, 'tests/unit')).filter(f => /^rules-.*\.test\.js$/.test(f)).map(f => (fs.readFileSync(path.join(ROOT, 'tests/unit', f), 'utf8').match(/^rule\(/gm) || []).length).reduce((a, b) => a + b, 0);
// the stories: every scenario a normal run plays (outline rows count one each; @long rows only run with --soak)
const STORIES = path.join(ROOT, 'tests/stories'), features = fs.readdirSync(STORIES).filter(f => f.endsWith('.feature'));
function scenarios(file) {
  let n = 0, tags = '', rows = -1;
  for (const line of fs.readFileSync(path.join(STORIES, file), 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    if (t.startsWith('@')) { tags = t; continue; }
    if (t.startsWith('|')) { if (rows >= 0 && rows++ > 0) n++; continue; }
    rows = -1;
    if (/^Scenario:/.test(t)) n++;
    if (/^Examples:/.test(t) && !tags.includes('@long')) rows = 0;
    tags = '';
  }
  return n;
}
const storyCount = features.filter(f => f !== 'screens.feature').reduce((a, f) => a + scenarios(f), 0);
const scenCount = scenarios('screens.feature');
// The plan of the code, as js/README.md tables it: each folder, what it holds, what it may
// build on; with the scripts and lines in each, counted here.
const scriptsIn = dir => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(e => e.isDirectory() ? scriptsIn(`${dir}/${e.name}`) : e.name.endsWith('.js') ? [`${dir}/${e.name}`] : []);
const linesOf = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\n$/, '').split('\n').length;
const plan = fs.readFileSync(path.join(ROOT, 'js', 'README.md'), 'utf8').split('\n').filter(l => /^\| `js\/\w+`/.test(l)).map(l => l.split('|').slice(1, 4).map(c => c.trim().replace(/`/g, '')));
const loc = plan.map(([dir, holds, on]) => { const fl = scriptsIn(dir); return [dir, fl.length, fl.reduce((a, f) => a + linesOf(f), 0), holds, on]; }).concat([['js/main.js', 1, linesOf('js/main.js'), 'the main loop, and the title screen', 'everything']]);

// ---------------- tiny ODF writer ----------------
const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = s => x(s).replace(/\*\*(.+?)\*\*/g, '<text:span text:style-name="Strong">$1</text:span>').replace(/`(.+?)`/g, '<text:span text:style-name="Code">$1</text:span>').replace(/\*(.+?)\*/g, '<text:span text:style-name="Em">$1</text:span>');
const body = [];
let fig = 0, tab = 0;
const H = (lvl, t) => body.push(`<text:h text:style-name="Heading_20_${lvl}" text:outline-level="${lvl}">${x(t)}</text:h>`);
const P = (t, st = 'Text_20_body') => body.push(`<text:p text:style-name="${st}">${inline(t)}</text:p>`);
const L = items => body.push(`<text:list text:style-name="Bullets">${items.map(i => `<text:list-item><text:p text:style-name="List_20_text">${inline(i)}</text:p></text:list-item>`).join('')}</text:list>`);
const Note = t => P(t, 'Note');
function T(head, rows, widths, caption) {
  const n = ++tab, total = 17.19, sum = widths.reduce((a, b) => a + b, 0);
  autos.push(`<style:style style:name="Tab${n}" style:family="table"><style:table-properties style:width="${total}cm" table:align="margins" fo:margin-top="0.1cm" fo:margin-bottom="0.15cm"/></style:style>`);
  widths.forEach((w, i) => autos.push(`<style:style style:name="Tab${n}.C${i}" style:family="table-column"><style:table-column-properties style:column-width="${(w / sum * total).toFixed(2)}cm"/></style:style>`));
  const cell = (c, h, odd) => `<table:table-cell table:style-name="${h ? 'TH' : odd ? 'TDo' : 'TD'}" office:value-type="string"><text:p text:style-name="${h ? 'Table_20_Heading' : 'Table_20_Contents'}">${inline(c)}</text:p></table:table-cell>`;
  if (caption) body.push(`<text:p text:style-name="Table_20_caption">Table ${n}. ${inline(caption)}</text:p>`);
  body.push(`<table:table table:name="Table${n}" table:style-name="Tab${n}">${widths.map((_, i) => `<table:table-column table:style-name="Tab${n}.C${i}"/>`).join('')}
    <table:table-header-rows><table:table-row>${head.map(c => cell(c, true)).join('')}</table:table-row></table:table-header-rows>
    ${rows.map((r, ri) => `<table:table-row>${r.map(c => cell(c, false, ri % 2)).join('')}</table:table-row>`).join('')}</table:table>`);
}
function IMG(file, widthCm, caption) {
  const f = path.join(ROOT, 'tests/out', file);
  const verdict = f.replace(/\.png$/, '.json'); // written beside each picture by the screen stories
  if (!fs.existsSync(f) || !fs.existsSync(verdict)) { Note(`(Screenshot ${file} missing: run ./docker-test.sh --shots first.)`); return; }
  const v = JSON.parse(fs.readFileSync(verdict, 'utf8'));
  if (!v.ok) { console.error(`refusing ${file}: ${v.problems.join('; ') || 'its screen story failed'} (run ./docker-test.sh --shots)`); process.exit(1); }
  const buf = fs.readFileSync(f), w = buf.readUInt32BE(16), h = buf.readUInt32BE(20), hc = widthCm * h / w;
  body.push(`<text:p text:style-name="Figure"><draw:frame draw:style-name="fr1" draw:name="Figure${++fig}" text:anchor-type="as-char" svg:width="${widthCm}cm" svg:height="${hc.toFixed(2)}cm" draw:z-index="0"><draw:image><office:binary-data>${buf.toString('base64')}</office:binary-data></draw:image></draw:frame></text:p>`);
  body.push(`<text:p text:style-name="Caption">Figure ${fig}. ${inline(caption)}</text:p>`);
}
const autos = [];
const cr = n => Math.round(n).toLocaleString('en-US');
const pct = n => Math.round(n * 100) + '%';
const andList = a => a.length < 3 ? a.join(' and ') : `${a.slice(0, -1).join(', ')}, and ${a[a.length - 1]}`;
const peoplesWith = f => andList(D.MAJOR.filter(sp => f(D.SP[sp])).map(sp => (D.SP[sp].name || cap(sp)).replace(/^The /, 'the ')));
const today = new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD

// ---------------- content ----------------
body.push(`<text:p text:style-name="Cover_20_kicker">Game design document</text:p>`);
body.push(`<text:p text:style-name="Title">Lightlag</text:p>`);
body.push(`<text:p text:style-name="Subtitle">A top-down space opera of gates, other minds, and slow news</text:p>`);
IMG('map.png', 17.19, 'The local gate network in 3D: systems within seven jumps, with drop-lines to the player\'s plane and links coloured by their condition.');
body.push(`<text:p text:style-name="Cover_20_meta">Written after the fact from the shipped build and its test suite · ${today}</text:p>`);
body.push(`<text:p text:style-name="Cover_20_meta">Generated entirely by Claude (Anthropic's AI model, Claude Opus 5.5) in Claude Code, from a concept and direction by David O'Hagan.</text:p>`);
body.push(`<text:p text:style-name="Cover_20_meta">Every number in this document is generated from the game's source data (docs/make-design-doc.js), so it matches the build it was made from.</text:p>`);
body.push(`<text:p text:style-name="Break"/>`);

H(1, 'Contents');
const toc = ['1. Summary', '2. Design pillars', '3. Setting', '4. Core loop', '5. The galaxy', '6. Species and etiquette', '7. Information and lightlag', '8. Economy', '9. Flight and combat', '10. Ships, outfitting, and crew', '11. Activities', '12. Reputation, risk, and failure', '13. Interface and presentation', '14. Technical architecture', '15. Testing', '16. Known gaps and next steps', 'Appendix A. Parameter reference'];
toc.forEach(t => P(t, 'Contents_20_1'));

H(1, '1. Summary');
P('**Lightlag** is an open-ended space trading and combat game seen from above. The player flies a small ship between star systems linked by gates, docking at planets, orbital stations, O\'Neill cylinders, carrier-ships, lunar colonies, and asteroid outposts. They trade, take contracts, mine, explore, fight, hire crew, and buy better ships from the corporations of the 26 major species.');
P('**Authorship.** Lightlag was generated entirely by Claude (Anthropic\'s AI model, Claude Opus 5.5) working in Claude Code: the game code, procedural art, sound, automated tests, and this design document. David O\'Hagan supplied the concept and direction through prompts; no code or assets were written by hand. The document itself is generated from the game\'s source data.');
P('One rule sets it apart. Crossing a gate takes days, for the player as for everyone else, and the only faster-than-light signal, hyperlight, is far slower than a ship. **News moves mostly as fast as ordinary ships**, and at every station it waits for the next ship heading out. Every star system lives on information that is weeks old. Information is cargo like any other: whoever sails the hour they hear something delivers it first. That information gap drives trading, diplomacy, and the setting\'s politics.');
T(['Aspect', 'Choice'], [
  ['Genre', 'Top-down 2D space trading and combat, open-ended career'],
  ['Platform', 'Any modern browser on Linux or Windows; also installable as a desktop app'],
  ['Technology', 'Plain JavaScript and HTML5 canvas, no build step, no dependencies'],
  ['Session', 'Real-time flight; time stops while docked, on the map, and in menus'],
  ['World', 'A lazily generated 3D galaxy of 10 thousand to a trillion stars, with the type, age, civilisation density, empires, gate upkeep, and lawlessness chosen at the start'],
  ['Win state', 'None. The player sets their own goals: wealth, ships, exploration, standing'],
  ['Authorship', 'Generated entirely by Claude (Anthropic) in Claude Code; concept and direction by David O\'Hagan'],
  ['Play online', 'https://ohagandavid.github.io/lightlag/'],
], [4, 12]);

H(1, '2. Design pillars');
P('Four pillars come straight from the brief. Every system in the game serves at least one of them.');
T(['Pillar', 'What it means in play', 'Where it lives'], [
  ['**Outrun the news**', 'Gates take days for every ship, and the one faster-than-light signal, hyperlight, crawls slower than any of them. News also waits at each station for a ship to carry it on, so whoever sails the hour they hear it delivers it first. Prices, wars, and rumours reach each system on a delay, and knowing first is power.', 'Events, knowledge model, news sharing, courier contracts, war state'],
  ['**Other minds**', 'Translation lets species talk but cannot stop accidents. Each species reads some ordinary action as aggression.', 'Etiquette rules, translator odds, hailing, the Encyclopedia Galactica'],
  ['**More stars than minds**', 'Slow communications keep most governments small: a single system, sometimes an alliance of neighbours. Empires exist but are the exception, and much of the galaxy is wild, abandoned, or primitive.', 'System governments, alliances, rare empires, wild and abandoned systems, rogue planets, derelicts, surveys'],
  ['**Not everywhere is for you**', 'Some homes are too cold, wet, toxic, or crushing for a human, even in a suit, and gear only partly closes the gap.', 'Hazard ratings, environment tolerance, cargo-tether trading, expeditions'],
], [3.2, 8, 5]);

H(1, '3. Setting');
P('Gates ring every star. They are the work of high-technology civilisations. Many of the oldest were raised billions of years ago by species long extinct and still hold, but new gates are made to this day: capital ships carry small and medium gates to new systems, and large ones are built where they stand. A ship entering a gate is held in its throat for days while the universe moves on, and arrives at the paired gate in the next system. Signals do not cross gates any faster than ships do, so every message, price list, and declaration of war travels as cargo.');
P('The player starts a new game as a newly made captain docked at the capital of a civilisation of her own species (a Human, by default): a Wren Skiff that is paid off (mostly), a crew to pay, and a name nobody has heard yet. The ship plays by the same rules as every other. A crossing takes the same days for it as for anyone, and the crew eat and draw wages through every one of them. Information is cargo like any other, and the first hold to carry it sets the price. News waits on each station until the next mail run or trader heads the right way, for half a day at a capital up to four days in empty space, so whoever sails the hour they hear something delivers it first, ahead of the news by those waits at each hop.');
P('The new game opens on the captain\'s papers, a window over the docked screen that says who she is, with her people, their body, size, and traits, her civilisation and standing, and the port and system she starts at, and what her ship is: its hull, builder, armour, shield, hold, weapons, berths, and crew. Enter, Space, Esc, or the button To the dock puts them away.');
IMG('papers.png', 15, 'The captain\'s papers at the start of a career: who you are, and your ship.');
P('In play a crossing lasts about two seconds: the ship dives into the ring, the throat of the gate rushes past while a day counter climbs through the crossing, and the gate opens onto the next system. Afterwards the log sums up the days spent, the wages paid, and the rations eaten. Contract deadlines, route plotting, and the gate map all count gate days.');
P('Because news is slow, empires are small. A polity can only hold systems within a few weeks\' lightlag of its capital; beyond that, orders arrive too late to matter. The galaxy is therefore mostly unclaimed: empty stars, raider dens, wildlife, and the wreckage of ships that never arrived.');

H(1, '4. Core loop');
T(['Step', 'Player activity', 'Systems involved'], [
  ['1. Dock', 'Hear the news, read prices, check the contract board, eat and drink, hire crew, refit', 'Markets, cantina, jobs, outfitter, shipyard'],
  ['2. Decide', 'Pick an opportunity: a famine to feed, a contract, a raider bounty, an unexplored system', 'Gate map, known news with ages, remembered prices'],
  ['3. Travel', 'Fly across the system to a gate, jump (days pass in the gate), repeat. Autopilot follows a plotted route, which takes the fewest gate days between each of its stops (up to 6, in the order the captain adds them); the stops are struck as she reaches them', 'Flight, nav, autopilot, gates'],
  ['4. Encounter', 'Traffic, patrols, raiders, wildlife, etiquette slips, asteroids, derelicts, anomalies', 'NPC AI, combat, etiquette, mining, scanning'],
  ['5. Cash in', 'Sell cargo, deliver contracts, sell exploration data, sell news nobody has yet', 'Markets, contracts, cartography office, news sharing'],
  ['6. Grow', 'Upgrade systems, buy a bigger or stranger hull, raise environment tolerance, build reputation', 'Outfitting, shipyard, reputation'],
], [2.4, 8, 6]);
P('A slow outer loop runs underneath: every one to three days a new event happens somewhere and starts spreading. Each visit to a cantina shows a slightly different, slightly stale picture of the galaxy.');
IMG('fly.png', 15, 'Flight view: system name and owner, news and messages, shield, hull, and power bars, and a system minimap with sensor range.');

H(1, '5. The galaxy');
H(2, '5.1 Advanced world generation');
P('The intro screen starts a standard galaxy or opens **Advanced World Generation**, which previews the galaxy face-on and edge-on with its diameter, mean metallicity, and star mix before play. Everything is generated on demand from the settings and a seed, so a trillion-star galaxy costs no more than a small one.');
T(['Setting', 'Choices', 'Effect'], [
  ['Galaxy type', Object.values(D.GALTYPE).map(t => t.name).join(', '), 'Shape (disc, arms, bar, bulge, triaxial swarm, star-forming knots), nebula count, and the share of young, hot stars'],
  ['Age', Object.values(D.GALAGE).map(a => `${a.name} (${a.yrs})`).join(', '), 'Metallicity (so planet counts and belts), young versus dead stars (white dwarfs, neutron stars, red giants), and how old civilisations are'],
  ['Stars', '10 thousand to 1 trillion (log slider)', 'Galaxy diameter grows with the cube root of the star count; local stellar density, and so play, stays similar'],
  ['Civilisations', Object.values(D.GENOPT.civ[1]).map(o => o[0]).join(', '), 'Chance a gated system is inhabited'],
  ['Empires', Object.values(D.GENOPT.empires[1]).map(o => o[0]).join(', '), 'How many multi-system empires seed the galaxy'],
  ['Gate upkeep', Object.values(D.GENOPT.upkeep[1]).map(o => o[0]).join(', '), 'How fast unmaintained gate links degrade'],
  ['Lawlessness', Object.values(D.GENOPT.lawless[1]).map(o => o[0]).join(', '), 'Share of chaotic and evil organisations, raiders, and smugglers'],
], [3, 6, 8], 'World generation settings.');
P(`The galaxy is a true 3D density model in light-years (disc with log-spiral arms, Plummer bulge and halo, and Gaussian bars and knots) with hashed nebulae that raise density and young-star share. Across the ${ST.length} sample galaxies the radius ranged from ${cr(Math.min(...ST.map(s => s.R)))} to ${cr(Math.max(...ST.map(s => s.R)))} ly. The player flies a 2D system map, but the gate map is a 3D view with drop-lines to the player\'s plane that turns freely about the player\'s own system (drag like a trackball, arrows and WASD to swing round, Q and E to roll, Home to level, right over to see the galaxy from below), and Tab switches to the whole galaxy. The wheel and + − zoom on past the whole gate network, a quarter closer a notch, until the view reaches a quarter beyond the player\'s farthest gate neighbour (never closer than 5 ly round them). That limit is set in light-years, so every screen shows the same neighbourhood at full zoom, and a large screen spreads it wider.`);
T(['Star class', 'Mass (suns)', 'Planets', 'Notes'], Object.entries(D.STARCLASS).map(([k, c]) => [c.name, c.m, `${c.pl[0]}–${c.pl[1]}`, k === 'NS' ? 'Pulsar beam; a deep gravity well; one or two gates' : k === 'BH' ? `Collapsed giant; ${pct(D.BH_SHARE)} of the neutron-star rolls` : k === 'BD' ? 'Barely a star; dim' : k === 'RG' || k === 'WD' ? 'Common in old galaxies' : k === 'O' || k === 'A' ? 'Common in young galaxies and nebulae' : '']), [4, 2.5, 2.5, 8], 'Star classes. Mass sets the gravity well and so how far out the gates sit.');
H(2, '5.2 Gate network');
P(`Each 10 ly cell holds a Poisson number of gated systems; the gated share saturates in dense regions, so the galactic core and nebulae are not overrun. **Every gate is one end of exactly one link**: it stands in one system, is paired with one far gate of the same size, and a ship that enters it always comes out of that one gate. In sparse space each system has a **${D.GATECLS[1].name.toLowerCase()}** for each of its two or three nearest neighbours. Where stars crowd, neighbouring stars are bound into **multiple-star groups** that share one big map: each group gathers round a host star (a deterministic maximal independent set by system rank, so groups never overlap), usually two or three stars in crowded regions and three to five in the core. The group keeps one gate for each neighbouring group, standing beside the member star that faces the far group, with a pull toward the host star. A group's stars lie some 30 to 40 AU apart in its map (22.5 AU plus 3 AU for every light-year between them, at least 36 AU, so every star's gates stay on its own side of the midpoint), and ships **crawl** between them below lightspeed on their own engines, five or six game days; route plotting and the autopilot treat a crawl like any other leg, and bring the ship in to the far star's main port. Out between the suns the minimap switches to the whole group, every sun and the ship crossing between them. Gates are **${D.GATECLS[2].name.toLowerCase()}s** in crowded regions and **${D.GATECLS[3].name.toLowerCase()}s** in the core and dense nebulae. **Town and country:** life crowds toward the gates. A star with a gate of its own is a town (half as likely again to be settled, an extra station, 1.8 times the people); a star a crawl from any gate is countryside (about a third as likely to be settled, fewer settlements, a third of the people), though now and then a far star is busy anyway. Rogue planets carry gates only rarely, usually with one or two links, occasionally as a surprise hub; gates captains set down link only their own system.`);
P(`Gates sit at least 2 AU (1 AU = ${cr(D.AU)} units) from the star, scaled up for heavier stars and larger gate classes, and outside planet orbits. They are hard to see: the **gravitic assist HUD** (G) built into every modern starship marks them with condition-coloured rings. Over the sample, a system has ${avg('links').toFixed(1)} links on average; links cost ${Math.min(...ST.map(s => s.dmin))}–${Math.max(...ST.map(s => s.dmax))} days to cross; ${pct(avg('cls2'))} of systems near the start lie in crowded regions and ${pct(avg('cls3'))} in core-like density, ${pct(avg('sharing'))} belong to multiple-star groups, a system has ${avg('gates').toFixed(1)} gates on average, and ${pct(avg('rogue'))} are rogue planets.`);
P(`**Link condition.** Civilisations at both ends maintain a link; unmaintained links start worse and degrade over time (faster with crumbling upkeep, and great gates need the most). Gate-wear events damage links further. Collapsed links refuse transit. Below 55% a transit can be **catastrophic**: the ship is lost unless it carries a one-use **transit ward** (${cr(D.WARD.price)} cr, up to ${D.WARD.max}, sold by high-tech and research stations), and rough transits can damage the hull whatever you carry.`);
H(2, '5.3 Governments, alliances, and empires');
P(`Most inhabited systems govern themselves. Young civilisations often have several rival governments in one system; old ones are usually unified. Very close systems sometimes form alliances. Empires exist, from a few dozen to hundreds of systems, but are the exception, and not every claimed system is inhabited: claims include abandoned systems and new colonies. Organisations are aligned on the law (Lawful, Neutral, Chaotic) and moral (Good, Neutral, Evil) axes and range in size: from ${D.ORGSIZE.lone.toLowerCase()} to ${D.ORGSIZE.empire.toLowerCase()}. Clans, smuggling rings, merchant leagues, mercenary companies, pilgrim orders, and guilds operate across regions; companies, lone traders, and pirate ships work single systems.`);
T(['Measure (near the start, ${ST.length} galaxies)'.replace('${ST.length}', ST.length), 'Share of systems'], [
  ['Run by a system government', pct(avg('gov'))], ['Held by an empire', pct(avg('emp'))], ['Several rival governments', pct(avg('multi'))], ['In an alliance', pct(avg('ally'))],
  ['Claimed but uninhabited', pct(avg('claimed'))], ['Abandoned', pct(avg('aband'))], ['Primitive natives only', pct(avg('prim'))], ['Wild (no one)', pct(avg('wild'))],
], [12, 5], 'Politics. Eight to ten civilisations, the captain\'s own among them, are pinned around the start so a new game always meets them, which makes empires commoner near the start than in the galaxy at large.');
P(`Planets can have several peoples: natives, settlers, peaceful migrants, conquerors and the conquered, refugees, and imperial citizens. About ${pct(avg('shared'))} of inhabited worlds have a second people with a large share. The ${Math.round(avg('species'))} major species are the same in every galaxy: five are galactic, at home in half of the galaxy's twelve sectors, and the others each have one homeworld, met near it. A galaxy founds its own civilisations from its seed.`);
H(2, '5.4 Star systems');
P(`Planets are placed outward from the star in three zones: hot inner worlds (volcanic, barren, toxic, desert), temperate middle worlds (temperate, ocean, desert, toxic), and cold outer worlds (gas and ice giants, frozen). Giants get moons and sometimes rings, and asteroid belts fill gaps. Star luminosity sets the zone boundaries and metallicity the number of worlds; rogue planets have no star at all. A typical system has ${avg('planets').toFixed(1)} planets, ${avg('moons').toFixed(1)} moons, ${avg('settle').toFixed(1)} settlements, ${avg('derel').toFixed(2)} derelicts and ${avg('anom').toFixed(2)} anomalies.`);
T(['World type', 'Hazard', 'Surface'], Object.values(D.PK).map(k => [k.name, `${k.hz} (${D.HAZ[k.hz]})`, k.ht]), [5, 4, 8], 'Planet types and their surface hazard.');
P('Gas giants and ice giants have no surface at all. A ship cannot land on one: pressing F beside a giant that nobody lives on only brings it to a halt above the cloud tops. No landing party goes down, whatever the crew\'s environment tolerance, and only a capital ship\'s drones dive into the clouds (see 10.4). A giant with a cloud-reef is a port like any other, and its moons are landed on as usual.');
P(`Everything in a system moves. Planets circle the star (inner worlds faster, by Kepler's third law), moons and stations circle their planets or moons, and O'Neill cylinders and carrier-ships drift round the star. Each draws a faint **contrail** along its orbit, brightest at the body and fading to nothing behind it: the ground it has crossed in the last ${D.CONTRAIL_DAYS} of a day, at least ${Math.round(D.CONTRAIL_MIN * 180 / Math.PI)}° of arc so slow outer worlds still show their way, and never more than a quarter of the orbit.`);
IMG('contrails.png', 15, 'Contrails round a capital world: two stations and a moon sweep round the planet, and the planet\'s own contrail trails along its orbit round the star.');
H(2, '5.5 Places to visit');
P('Settlements depend on the system\'s status and its peoples. Each species settles the world types it was born to; humans and Kesh also dig lunar colonies; peoples with Cloud-dwelling build reefs only; governments build orbital stations; capitals add a showpiece, and every capital has a port of its own people with an outfitter and a shipyard. Capitals of peoples whose habitat needs gear always include a shirt-sleeve **visitor concourse**. Abandoned systems leave ruins; primitive worlds cannot be landed on; outposts appear in otherwise empty space.');
T(['Location', 'Who builds it', 'Notes'], [
  ['Surface city', 'All species on their home world types', 'Night-side city lights; the halls\' hazard is the builders\' habitat'],
  ['Lunar colony', 'Humans, Kesh', 'Mining, research, and refinery economies'],
  ['Orbital station', 'All empires, freeports', 'Orbits a planet; often has an outfitter, sometimes a shipyard'],
  ['O\'Neill cylinder', 'Human and Thalm capitals, and some other peoples\' capitals', 'Huge rotating habitat; luxury or high-tech economy'],
  ['Carrier-ship', 'Kesh capitals, some other peoples\' capitals, and some ordinary systems', 'A moving town on a slow orbit; you dock on the run'],
  ['Cloud-reef', `Peoples with Cloud-dwelling (${peoplesWith(sp => sp.reef)}), on gas and ice giants`, 'Hazard 4: needs serious environmental gear'],
  ['Asteroid outpost', 'Empires, freeholders, lone prospectors', 'Sits in a belt; mining and frontier trade'],
  ['Visitor concourse', 'Peoples whose habitat needs gear', 'Hazard 0 trade ring for air-breathers'],
  ['Quiet node', `Peoples with Closed ports (${peoplesWith(sp => sp.nodock)})`, 'Accepts docking only from a captain of its own people'],
  ['Derelict', 'Nobody, any more', 'Board once for salvage, a story, sometimes an ambush'],
  ['Anomaly', 'Unknown', 'Scan once for valuable data and a strange effect'],
  ['Ruin', 'A civilisation that left or died', 'A derelict settlement in an abandoned system'],
  ['Primitive world', 'Natives below spaceflight', 'Scan from orbit; landing is forbidden'],
  ['Horizon Station', 'A deep-well institute', 'Research station in a wide orbit round a black hole'],
  ['Stillwater Hermitage', 'Hermits of every kind', 'Outpost in a scoured neutron-star system, settled for the quiet'],
  ['Elder hall', 'The ancient Vesperi', 'Close round their white dwarf, in its last warmth'],
  ['Gate', 'Unknown', 'Standard, heavy, or great gate, paired with one far gate; visible with the gravitic HUD'],
], [4, 5.5, 7.5]);
P('**Who lives at a port, and their quarters.** A port\'s overview lists every people living there with its share, a full description of the largest, and a sentence on each of the others. Every people have quarters there at their own habitat\'s hazard, beside the builders\' halls, and the Interior row lists them. A concourse is one shirt-sleeve ring. A captain goes aboard wherever her own people built the port or live there, or wherever any quarters are within her ship\'s tolerance (section 12), and a note on arrival says which quarters she goes in by.');
IMG('quarters.png', 15, 'A station the Thalm built, where most of the people are Human, boarded by a Human captain through the Human quarters.');

H(2, '5.6 Gate sizes and the cylinder in the dark');
P(`Gates come in three sizes. **Small** gates (the ${D.GATECLS[1].name.toLowerCase()}s) take light, medium, and large hulls but no capital ship. **Medium** gates (${D.GATECLS[2].name.toLowerCase()}s) take capital ships too, though a worldship only just scrapes through and loses 3% of its hull doing it. **Large** gates (${D.GATECLS[3].name.toLowerCase()}s) take anything. A link is as small as the smaller of its two rings, so a capital ship needs a medium or large ring at both ends: in practice only in the crowded core and the dense nebulae, far from a new captain. Small gates can be carried whole and medium gates in two halves (section 10.4); large gates are built where they stand.`);
P(`Every galaxy has one **giant O'Neill cylinder in the dark**: a habitat of tens of millions, 22 to 32 ly from the start, in a pocket of empty space where no gated system lies within ${D.DEEP_GAP} ly. It has no star. Ten small gates link it to the ten nearest systems beyond the pocket, at least one of them within five jumps of the start, so no capital ship can reach it except by hyperdrive. Half of a medium gate hangs beside it, unfinished and dark, waiting for a worldship to bring the other half.`);
IMG('deep.png', 15, 'A Wayfarer Worldship beside the giant cylinder in the dark: no star, ten small gates round it (the minimap), and the unfinished half of a medium gate.');

H(2, '5.7 Black holes, neutron stars, white dwarfs, and bound suns');
P(`Stellar cinders and multiple suns are worth a visit (\`js/flight/gravity.js\` and \`js/flight/quests.js\`). **Neutron stars** are rare, every one the cinder of a sun that went supernova. The blast wrecked the old gates, so a lone neutron star keeps only its one or two nearest links, and in a multiple-star group its gates were moved to the other stars. Its worlds are scoured barren, the system is usually abandoned, and now and then a **Stillwater Hermitage** of people seeking peace and quiet has resettled it. **Black holes** are rarer still (${pct(D.BH_SHARE)} of what would have been neutron stars) and mostly abandoned, but ${pct(0.7)} of them have a **Horizon Station** run by a deep-well institute in a wide orbit. **White dwarfs** are common in old galaxies; ${pct(D.ELDER_CHANCE)} of them shelter an **elder hall** of the ancient **Vesperi**, who stayed with their sun as it swelled, burned, and shrank to an ember.`);
P(`**Gravity.** Only black holes and neutron stars pull hard enough to matter in flight. The pull is GM/r², and the gravitic-assist HUD (G) rings the **no-go zone** for the ship you fly: where the pull equals its own thrust without the afterburner. Inside the **deep well** (${D.WELL.BH.deep / D.AU} AU round a black hole, ${D.WELL.NS.deep / D.AU} AU round a neutron star) the pull steepens past anything a ship can make. Just inside the ring the afterburner can still drag a ship out, but its power lasts a second or two. The event horizon swallows a ship; touching neutronium destroys it in a flash; neither can be cheated. A white dwarf's pull is ordinary and unmarked, but flying through one tears the hull with degenerate matter, straight through the shields. The autopilot swings round a no-go ring rather than crossing it: the ship's computer skims it at 1.3 times its radius, and a hired pilot keeps ${D.PILOT.berth} times where there is room (section 9.1). Worlds start ${(D.WELL.BH.planets / D.AU).toFixed(1)} AU out from a black hole and ${(D.WELL.NS.planets / D.AU).toFixed(1)} AU from a neutron star, and gates ${D.WELL.BH.gate / D.AU} AU and ${D.WELL.NS.gate / D.AU} AU out.`);
T(['Hull', 'No-go ring, black hole', 'No-go ring, neutron star'], Object.entries(D.rings).map(([id, [b, n]]) => [D.HULLS.find(h => h.id === id).name, `${(b / D.AU).toFixed(1)} AU`, `${(n / D.AU).toFixed(1)} AU`]), [5, 5, 5], 'The no-go ring for a few hulls, before engine upgrades and pilots.');
IMG('blackhole.png', 15, 'A black hole and its accretion disc, with the no-go ring for a Wren Skiff dashed in red, and the deep well inside it.');
P(`**Bound suns.** About one ordinary star in ${Math.round(1 / D.BINARY_P)} has a companion: a **binary**, the two suns wheeling round their common centre every few days, the planets circling both. About one in ${Math.round(1 / D.TERNARY_P)} is a **ternary**: the close pair, and a third sun on a wide, slow orbit beyond the planets, with the gates set clear of its path. The multiple-star groups of crowded regions are not binaries: their stars share a map and gates but never orbit each other. Each sun burns a ship that strays too close.`);
IMG('binary.png', 15, 'Between the twin suns of a binary system; the system line names both.');
P(`**Quests.** A contract board within ${D.QUEST_HOPS} jumps of one of these places keeps to one of its quests, posted ${pct(D.QUEST_CHANCE)} of the time: carry a researcher to a Horizon Station without crossing the no-go ring; scan a derelict adrift close to a neutron star (outside a small ship's ring) and read its last log; carry a historian to the Vesperi, who tell of their sun when it was young (the Encyclopedia Galactica records the meeting); or fly stargazers across a binary or ternary system, in by one gate, within ${D.SUN_VIEW / D.AU} AU of every sun, and out by another. Cheat codes go straight to each: \`goto blackhole\`, \`goto neutron-star\`, \`goto white-dwarf\`, \`goto binary-system\`, and \`goto ternary-system\`.`);

H(1, '6. Species and etiquette');
P('The 26 major species are the fixed element of every galaxy; civilisations are not. Each has a proper name and a common one, a mass, a height, a body type, a home environment, a habitat hazard, preferred goods, its own food, and two **traits**: five traits are the five etiquettes, and three do something else (Post-scarcity, Cloud-dwelling, Closed ports). Freeholders, raiders, the Vesperi, and wildlife are not major species. Five are galactic, spread over half of the galaxy, and may have lost their homeworld.');
T(['Species', 'Habitat (hazard)', 'Traits'], D.MAJOR.map(sp => [`**${D.SP[sp].proper}** (${D.SP[sp].common})${D.SP[sp].galactic ? ', galactic' : ''}`, `${D.SP[sp].hazText} (${D.SP[sp].hab >= 9 ? 'no access' : D.SP[sp].hab})`, D.SP[sp].traits.map(t => D.TRAITS[t].name).join(', ')]), [4.6, 5.4, 7], 'The major species, the habitats they keep their quarters at, and their traits.');
H(2, '6.1 How misunderstandings play out');
L([
  'The game checks etiquette five times a second for every non-hostile ship near the player, by its people\'s etiquette trait: Speed-shy (over 170 within 450 units), Duellists (weapons fire within 800), Hail-first (coming within 380 of an unhailed ship), Perimeter (coming within 320), and Sweep-shy (scanning it offends at once). A people with no etiquette trait takes offence at none of them.',
  'Each slip rolls against the **translation** chance: 25% base, +25% with a translator matrix, +12% per xenolinguist, capped at 90%. On success the alien says, in translation, that it will assume an accident, and the ship is flagged as warned. A second slip with the same ship gets only 35% of the usual chance.',
  'On failure the ship turns hostile in its own voice ("YOUR VELOCITY IS A SHOUT. WE WILL ANSWER IT."), nearby ships of the same species may join it, and standing drops by 3.',
  'The first slip with any species writes its rule into that people\'s entry in the Encyclopedia Galactica (section 13.4). Cantina tips can teach the rule in advance.',
  'A stray shot that hits a ship you weren\'t targeting can also be read as an accident (60% of the translation chance) before the ship fights back.',
  'Hailing (H) a hostile ship tries to calm it: `0.25 + 0.6 × translation + standing / 200`, minus 10% per failed attempt, between 5% and 92%. Failures are comic ("Your apology translated as an insult to their grandmother.").',
]);
Note('Design intent: aggression in Lightlag is usually an accident between minds that cannot fully read each other. The tools that fix it (translators, linguists, knowledge) are investments rather than dialogue puzzles.');
IMG('alien.png', 15, 'A cantina among another people: the food is from their menu, some of it flagged "unfamiliar" for crews of other peoples.');
H(2, '6.2 Cold company');
P(`Rogue planets have no star, and most are empty. But ${pct(D.RIME_CHANCE)} of the frozen worlds and ice giants among them are home to a cold-loving people: the Vashti, or another cold-loving major species from frozen worlds whose habitat is hazard 2 or worse. They live in an **ice-hold** under the surface, run by their own small government, and the only way in is through the rogue planet's gate. They greet every captain who docks, but meet a stranger in person only aboard a **large-class** hull, the only kind with a hold big enough to chill into a hall for their envoys. Hosting them pays ${cr(D.COLD_PAY)} credits of first-contact data (half as much again with a science lab), raises standing with their government by ${D.COLD_REP}, and writes the meeting into the Encyclopedia Galactica. Each ice-hold receives a captain only once.`);
Note('Design intent: a reason to own a big, slow ship beyond cargo space, and a destination at the far end of the gate network that rewards the long trip with a meeting rather than a market.');
IMG('icehold.png', 15, 'Docked at the ice-hold of a cold-loving people on a rogue planet, in an Atlas Freighter: the halls are too cold to board, so trade goes through a tether, but the envoys will come aboard a large-class ship.');

H(1, '7. Information and lightlag');
H(2, '7.1 Events');
P('Every 1.2 to 3 days of game time a new event happens in a random inhabited system. New games are seeded with 70 days of history so news is already in flight when play starts. Market events change prices only in the system where they happen, while they last.');
T(['Event', 'Weight', 'Duration', 'Price effects at origin'], Object.entries(D.EVT).filter(([k]) => k !== 'peace').map(([k, e]) => [cap(k), e.w, e.dur ? `${e.dur} days` : 'until peace', e.goods ? Object.entries(e.goods).map(([gd, f]) => `${D.GOODS.find(q => q.id === gd).name} ×${f}`).join(', ') : k === 'pirates' ? 'More raiders in that system' : k === 'gatewear' ? 'None: the system\'s gate links degrade and transits get rough' : 'Empires fight in border systems']), [3, 2, 3, 9], 'Event types. A war between two empires becomes a peace treaty the next time that pair is rolled.');
H(2, '7.2 Who knows what');
P(`**Hyperlight.** Every settled system also beams its news out at hyperlight, ${D.HYPERLIGHT} days a light-year. That is slower than any ship that sails the hour it hears (the winding gate routes near the start run up to about 7 days a light-year), but it never stops, so news reaches every system in the end, even ones that no ship carrying the news reaches within ${D.LAG_MAX} days. A system's lightlag is the sooner of the two. Capital ships' hyperdrives travel at the same speed.`);
P('A system knows an event once `now ≥ event time + lightlag(origin, system)`, or once the player has told it. Lightlag is the cheapest gate path where each hop costs the gate\'s days plus the time news waits for a departure from the system it is leaving: 0.5 days at a capital, 1.5 in other empire systems, 2 at freeports, 3 in Quiet space, and 4 in unclaimed space. The player pays only the gate days, so news is never faster than a captain who sails the hour they hear it. That one rule drives everything below.');
L([
  '**Player knowledge.** The player learns what a system knows on arrival and when docking, and news keeps arriving while they sit still. Friendly ships sometimes pass on news when hailed. The console\'s News tab shows each item\'s age and when the player heard it.',
  '**Gossip.** Cantina gossip lists the system\'s four most recent known events with full provenance ("happened 19 days ago in Vorfi, 1 jump away; reached here 8 days ago"), plus tips, price hints, derelict and anomaly rumours, and lore.',
  `**Selling news.** Each cantina offers to buy anything the player knows that hasn\'t reached it yet, paying \`clamp(120 + 28 × days early, 100, 1200)\` credits plus a little standing. **Old news is worthless**: the price holds for ${D.NEWS_FRESH} days after the event, then falls to nothing at ${D.NEWS_STALE} days, and the cantina will not buy it.`,
  '**Wars follow the news.** Warships appear in a border system only once that system has heard of the war, and keep fighting until the peace treaty reaches it. Delivering peace news early ends the fighting there. The flight code calls `warState()`, not the true state, so this is a real behaviour, not flavour text.',
  '**Courier contracts** pay for carrying a message now instead of waiting for the mail runs.',
]);
IMG('cantina.png', 15, 'Cantina: food and drink lift morale; gossip carries the lightlag provenance of each item; "Share your news" pays for being first.');

H(1, '8. Economy');
P(`${D.GOODS.length} goods trade across ${Object.keys(D.ECON).length} economy types. A settlement\'s economy decides what it makes (cheap, plentiful) and what it imports (dear, scarce), and each species also prefers certain goods.`);
T(['Good', 'Base price', 'Notes'], D.GOODS.map(q => [q.name, cr(q.base), q.illegal ? 'Contraband: traded only by chaotic or evil polities and at outposts; customs may confiscate it' : q.id === 'artifact' ? 'Rare: found on expeditions, in derelicts, and in asteroids' : ['food', 'protein', 'delic'].includes(q.id) ? 'Feeds the crew' : '']), [5, 3, 9], 'Goods.');
T(['Economy', 'Produces', 'Imports'], Object.values(D.ECON).map(e => [e.name, e.prod.map(id => D.GOODS.find(q => q.id === id).name).join(', '), e.cons.map(id => D.GOODS.find(q => q.id === id).name).join(', ')]), [3, 7, 7], 'Economy types.');
H(2, '8.1 Price model');
L([
  'Buy price = base × economy factor × event factor × `clamp((equilibrium stock / stock)^0.3, 0.6, 2.3)`. Produced goods are ×0.62, imported ×1.45, and goods the owning species likes a further ×1.25.',
  'Equilibrium stock is 260 for produced goods, 40 for imports, and 110 otherwise (artifacts 4, dreamspore 25). Every unit bought or sold moves stock, so big trades push their own price.',
  'Stock relaxes toward equilibrium by `1 − 0.92^days`, computed lazily when the market is next opened.',
  'Sell price is 90% of buy price on Medium difficulty (section 13.1), so there is never a profit in buying and selling at the same counter.',
  'Each market screen shows the best price the player has seen for each good elsewhere, and how many days ago they saw it: stale by design.',
  'Trading through a cargo tether (when no quarters at the port are mild enough to board) costs 18% more to buy and pays 18% less on sales.',
]);
IMG('market.png', 15, 'Market: export and import tags, news flags, live stock, and remembered prices elsewhere with their age.');

H(1, '9. Flight and combat');
H(2, '9.1 Flight');
P(`Flight is Newtonian with assists: thrust along the nose, free rotation, soft top-speed limits, and an afterburner (Shift) that drains ${D.AFTERBURN_DRAIN} power a second for ×1.8 thrust and ×1.6 top speed. Letting go of the afterburner keeps the speed it built up: the ship coasts on above its normal top speed until thrust against its course sheds it. One game day is ${D.DAY_SEC} seconds of flight. Docking needs relative speed under 170 within reach of the target; gates need only proximity. Autopilot (Z) flies to the nav target, matches its velocity, slows near Vashti, and switches off on contact with hostiles or manual input. Mouse aim is optional (V). F docks, lands, or boards.`);
P(`**A pilot at the helm.** The ship's own computer flies the autopilot on its manoeuvring jets, pushing the ship whichever way its sums point: the drive is switched dozens of times on a short run, and in the gravity well of a black hole or a neutron star the nose swings away from the course to fight the pull while the drive flickers. With a **Pilot** on the crew an engaged autopilot is the pilot's hands instead (\`js/flight/pilot.js\`), and the HUD names who has the helm. A pilot flies in straight burns: the ship turns onto its course, and the main drive pushes only along the nose, and only once the nose is within ${D.PILOT.aim} radians of the burn. A run is one burn out, a coast with the drive dark, a flip, and one burn to brake, so the drive is lit twice. On a run of more than ${D.PILOT.far.toLocaleString('en')} m the pilot lights the afterburner once, on the way out, if at least ${pct(D.PILOT.light)} of the reactor's power is in hand, and lets go with ${pct(D.PILOT.reserve)} left or at the afterburner's top speed; the speed it built is kept through the coast, so a pilot's ship arrives sooner. The pilot flips once the room left is what the ship needs to turn about and stop at ${pct(D.PILOT.margin)} of its thrust. In a gravity well the pilot leans the nose into the pull by just enough to hold the line, keeps the drive lit instead of coasting, and gives the no-go ring a berth of ${D.PILOT.berth} times its radius. The pilot slows to ${D.PILOT.polite} m/s before coming within ${D.PILOT.room} m of a peaceful Vashti ship. Measured in a Wren Skiff: across a black-hole system the computer switched its drive on hundreds of times with its nose more than 20 degrees off its line of flight for most of the crossing, and the pilot lit the drive a handful of times and arrived sooner.`);
P(`**Through a gate.** The order to jump stays the captain's (J): a crossing costs days, wages, and rations, and a worn link can cost the ship. When the autopilot brought the ship to the gate under a pilot, it is engaged again as the ship comes out, making for the next gate of the route. It stays off if the captain flew to the gate by hand, at the end of the route, and whenever no pilot is aboard. Whoever is flying, a touch of the helm, a hostile ship within 1,100 m, or a hit from another ship gives the ship back to the captain.`);
P(`There is no magic brake. **Flip and burn:** a ship with no forward engine slows down by turning round. Hold S for ${D.FLIP_HOLD} second and the ship swings 180 degrees at its own turn rate (a Wren Skiff in under a second, an Atlas Freighter in two, a worldship in seven), then its main drive fires. Keep holding and the burn carries on through a standstill up to top speed the other way; let go and the thrust stops; let go during the swing and the ship stays facing wherever it had got to, its speed untouched. The HUD shows FLIPPING and REVERSE BURN. W always thrusts the way the ship faces. A ship with a **forward engine** fires it with S instead and backs off along its nose at once.`);
P(`**Strafe engines** push a ship sideways without turning it: Q and E, or A and D with mouse aim on (the mouse does the turning). They are bought at outfitters. Each hull has a mount for a strafe engine of a given size, as a share of its main drive's thrust, and some have room for a forward engine too. Traders lean on the angled output of their main drive and have neither; tugs and ramships push sideways almost as hard as forwards and come with the engines fitted. On ordinary hulls the engines draw on the reactor; capital ships have power to spare but give up a facility bay for each set. Engines move to a new hull that has the mounts for them, and are otherwise sold at half price. None of this is the manoeuvring jets that the autopilot and docking clamps use, which stay automatic.`);
T(['Hull', 'Strafe', 'Forward', 'Strafe price', 'Forward price'], D.HULLS.map(h => [h.name + (h.stock ? ' (fitted)' : ''), h.strafe ? `${Math.round(h.strafe * 100)}%` : 'none', h.fwd ? `${Math.round(h.fwd * 100)}%` : 'none', D.thrustPrices[h.id] && D.thrustPrices[h.id][0] ? `${cr(D.thrustPrices[h.id][0])} cr` : '', D.thrustPrices[h.id] && D.thrustPrices[h.id][1] ? `${cr(D.thrustPrices[h.id][1])} cr` : '']), [4, 1.5, 1.5, 2, 2], `Engine mounts as a share of the main drive's thrust. Price: ${cr(D.THRUST.side.base)} cr (strafe) or ${cr(D.THRUST.retro.base)} cr (forward) × mount × hull length / 12 m.`);
IMG('strafe.png', 12, 'A Halvorsen Bollard Tug strafing left on Q while backing off on its forward engine: the flame from the right-hand pod and the nozzle at the nose.');
H(2, '9.2 Weapons and damage');
P('Every weapon fires together on Space or left click, each on its own cooldown and power cost. Damage hits shields first, multiplied by the weapon\'s shield factor; the rest goes to hull with its armour factor. Seeker Missiles are a power-fed launcher: each shot is a light guided missile that homes on the current target or the nearest hostile, gets the same three manoeuvres as any guided missile, and can be shot down.');
T(['Weapon', 'Price', 'Damage', 'Shots/s', 'Range', 'Power', 'Shield ×', 'Hull ×', 'Mining ×'], Object.values(D.WEAPONS).map(w => [w.name + (w.homing ? ' (homing)' : ''), cr(w.price), w.dmg, (1 / w.rate).toFixed(1), w.range, w.energy, w.sm, w.am, w.mine]), [4.2, 1.8, 1.6, 1.6, 1.5, 1.4, 1.6, 1.5, 1.6], 'Player weapons.');
H(2, '9.3 Missiles and flak');
P(`Missiles are bought by the missile at outfitters and carried in a magazine. **X** fires a salvo, one missile from each launch tube; **B** picks which kind in the magazine the next salvo uses. The hull sets the launcher: light hulls fire light missiles, medium hulls light missiles from two tubes, large hulls medium missiles, and capital ships heavy missiles from many tubes. The tubes of a salvo fire one after another, ${D.MSIZE.light.gap}, ${D.MSIZE.medium.gap} or ${D.MSIZE.heavy.gap} seconds apart by missile size, so a salvo streams out as a line of missiles, each pointing where its launcher points as it leaves; raiders fire theirs the same way. The launcher reloads in ${D.MSIZE.light.reload}, ${D.MSIZE.medium.reload} or ${D.MSIZE.heavy.reload} seconds once the last tube has fired. Missiles carry fuel for ${D.MLIFE} seconds and then burn out.`);
T(['Size', 'Damage', 'Hits to shoot down', 'Speed', 'Nuclear blast'], Object.values(D.MSIZE).map(m => [m.name, m.dmg, m.hits, m.speed, `${m.blast} m`]), [3, 2, 3, 2, 3], 'Missile sizes. Antimatter blasts reach twice as far as nuclear ones.');
T(['Hull', 'Missile size', 'Tubes', 'Magazine'], D.HULLS.map(h => [h.name, D.launchers[h.id].size, D.launchers[h.id].tubes, D.launchers[h.id].mag]), [6, 3, 2, 2], 'Launchers by hull.');
T(['Warhead', 'Damage ×', 'Needs', 'Light', 'Medium', 'Heavy'], Object.entries(D.WARHEAD).map(([k, w]) => [w.name, w.mult, w.min === 'light' ? 'any launcher' : `a ${w.min} launcher${k === 'anti' ? '' : ' or bigger'}`, ...['light', 'medium', 'heavy'].map(z => D.mprices[z][k + '-u'] ? `${cr(D.mprices[z][k + '-u'])} / ${cr(D.mprices[z][k + '-g'])}` : '')]), [3, 2, 4, 2.5, 2.5, 2.5], 'Warheads and prices per missile, unguided / guided.');
L([
  `**Unguided** missiles fly straight. **Guided** missiles steer for the target, but their thrusters only have fuel for ${D.MANOEUVRES} manoeuvres (course corrections, including the turn off the rail): once spent, the missile flies on straight until it burns out, so a ship that dodges after the last one has escaped. A guided missile with a live target strikes only that target.`,
  `**Nuclear** and **antimatter** warheads burst, hurting every ship within the blast, the launcher included, so they arm only ${D.ARM_DIST} m from the launching ship. An unarmed missile that hits breaks up harmlessly.`,
  `**Shooting missiles down**: any shot of the player's or an escort's that meets an enemy missile damages it, and a missile shot down breaks up without detonating. A **flak turret** (a facility; several can be fitted) fires on its own every ${D.FLAK_RATE} s at the nearest hostile missile within ${D.FLAK_RANGE} m, drawing ${D.FLAK_POWER} power a burst; each burst may miss, and its puff catches any other missile close by. Turrets never fire at ships. Patrol ships carry one.`,
  'Raiders sometimes carry a light launcher with two guided conventional missiles, which they fire from between 220 and 1,100 m.',
  `The **missile works** of the Ironside Cruiser and the Concord Fleet Carrier builds a heavy guided conventional missile every ${D.WORKS_EVERY} seconds of flight, mid-battle too, from 2 refined metals and 1 machinery in the hold, until the magazine is full. While there is machinery aboard, the factory leaves the metals to it. The Wayfarer Worldship has none.`,
]);
IMG('missiles.png', 15, 'A raider\'s salvo of six guided missiles meets the flak of an Atlas Freighter (the puffs between the ship and the planet) while the Atlas\'s own two missiles curve away towards the raider.');
H(2, '9.4 Who fights whom');
L([
  'NPC roles: **traders** fly between settlements and gates and flee when damaged; **patrols** wander and engage enemies; **raiders** hunt traders and the player; **wildlife** (void-rays, lithovores) drifts and attacks only when provoked or approached.',
  'Raiders fight everyone except wildlife. Empires fight each other only when the local system believes they are at war. Wildlife fights only whoever provoked it. Any ship that is shot holds a grudge against the shooter.',
  'NPCs aim with target lead, circle-strafe at about half their weapon range, and fire within a small aiming cone.',
  'Traffic follows the system: the owner\'s traders and patrols scale with settlement count; raiders come from the system\'s pirate rating (higher in unclaimed space and dens, and during raider events); wildlife is commonest in unclaimed belts.',
  'Flying too close to the star burns through shields and then hull.',
  `**Transponders.** Ships broadcast their names in normal flight. Patrols switch theirs off when they engage an enemy and light them again ${D.TAC.fightDark} seconds after the fight; raiders never light theirs; one passing trader in ${Math.round(1 / D.TAC.smugglers)} is a smuggler carrying Dreamspore with its transponder off. A dark ship is read as a threat. Wildlife carries none.`,
  `**Flying dark.** The captain can switch the transponder off (P). Hostile ships then notice the ship at half their usual range, which lets a smuggler slip past raiders; but a lawful patrol (of an empire that is not chaotic) within ${cr(D.TAC.challenge)} m challenges a dark ship, and after ${D.TAC.grace} seconds still dark treats it as hostile. Lighting the transponder again stands the patrol down. A ship that Halvorsen Mutual replaces, after a battle or a mutiny, leaves port with its transponder on.`,
]);
H(2, '9.5 Mining');
P('Belts hold clusters of asteroids of four kinds: rock (ore), ice (water), crystal, and rich rock (isotopes). Shots chip them; large ones split in two; each break drops pickups that the tractor pulls aboard. Mining lasers deal 3.2× damage to rock. One asteroid in 25, other than plain rock, hides a xeno-artifact, which it always gives up when broken (the pieces hold none). Belts regenerate every eight days.');
IMG('combat.png', 15, 'Combat with three raiders: target bracket and readout, edge markers for off-screen hostiles, hostile contacts in red on the minimap.');

H(1, '10. Ships, outfitting, and crew');
H(2, '10.1 Hulls');
P(`${D.HULLS.length} hulls from ${Object.keys(D.CORPS).length} manufacturers. Each shipyard sells the hulls of its owner's corporations; concourses, cylinders, and freeports also stock Halvorsen. The current hull trades in at 60% of its price, plus part of the cost of pods and quarters. Upgrade levels, weapons, and facilities move to the new hull where they fit; anything that doesn't fit is sold at half price.`);
P(`Hulls come in three size classes, by length: **light** (under 16 m), **medium** (16 to 20 m), and **large** (over 20 m). Only a large-class hull (or a capital ship) can host the envoys of a cold-loving people (section 6.2). Capital ships have classes of their own (section 10.4).`);
T(['Hull', 'Maker', 'Class', 'Price', 'Hull', 'Shield', 'Hold', 'Crew', 'Guns', 'Bays', 'Thrust', 'Speed', 'Env'], D.HULLS.filter(h => !h.cap).map(h => [h.name, D.CORPS[h.corp].name, D.HCLASS[D.cls[h.id]], cr(h.price), h.armor, h.shield, h.cargo, `${h.crew} (${h.minCrew})`, h.ws, h.bays, h.acc, h.vmax, h.env]), [2.6, 2.6, 1.7, 1.6, 1.1, 1.5, 1.2, 1.3, 1.2, 1.2, 1.5, 1.4, 1.0], 'Hulls. Crew is berths, with the minimum crew (including the captain) in brackets. The player starts in a Wren Skiff.');
Note('Special traits: the Hivewright Sclerite\'s chitin slowly heals hull damage; the Guild Pathfinder has extra sensor depth; the Lumen Drifter, Tidecaller, and Pathfinder are rated for environment 2.');
H(2, '10.2 Upgrades and power');
T(['System', 'Effect per level', 'Mk 1', 'Mk 2', 'Mk 3', 'Mk 4', 'Mk 5'], Object.entries(D.UPG).map(([k, u]) => [u.name, u.desc, ...D.upg[k].map(cr)]), [3, 6, 1.6, 1.6, 1.6, 1.6, 1.6], 'Upgrade costs: base × (level + 1)^1.7.');
P('Power links the systems. Reactor output is `10 + 5 × reactor level`; draw is `4 + 1.5 × shield + 1.2 × engine + 0.6 × sensor levels + half of each weapon\'s power cost + 0.8 per facility + 1.5 for strafe engines + 1.2 for a forward engine (none on capital ships)`. When draw exceeds output, shield and power regeneration fall in proportion. Charging shields also spends ' + D.SHIELD_POWER + ' power for each point (a quarter of that on a capital ship, whose emitters run off its power plant), from the same store as the guns, the flak, and the afterburner. Shields take only what is left after the guns and the afterburner have fired, nothing while the afterburner is held (even while it sputters for want of power, firing again each time the store passes 5), and with the store empty no more than the reactor makes, so a star crossing or a fight on the afterburner leaves a ship slow to recover. A Wren Skiff\'s stock shields draw about 10 of its 18 power a second while they climb; top-level Shield Emitters outrun the reactor. The Power bar reads "Shields charging" while they draw on it. Shields charge for free in dock. K switches the shields off: they drop to nothing and draw no power, leaving the whole reactor to the guns and the drive. Switching them on costs ' + D.SHIELD_START * D.SHIELD_POWER + ' power at once to start the emitters (a quarter of that on a capital ship), and they won\'t start with less; the Shields bar reads "Shields off" meanwhile, and docking starts them again for free. Cargo pods (+10 cargo each, up to 8) and crew quarters (+2 berths each, up to 5) are bought separately.');
T(['Facility', 'Price', 'Effect'], Object.values(D.FAC).map(f => [f.name + (f.cap ? ' (capital ships)' : ''), cr(f.price), f.desc]), [4, 2, 11], 'Facilities take one bay each. Flak turrets, habitats, barracks, and drone factories can be fitted more than once; the last three only on capital ships.');
P('An outfitter buys back what it sells for half the price: weapons, facilities, strafe and forward engines, and HUDs. A facility sold back frees its bay, and a habitat, barracks, or drone factory takes its people or drones with it. Engines built into a hull (the Bollard Tug\'s and the Rambeak\'s) are part of it, and are not the outfitter\'s to buy.');
IMG('outfit.png', 15, 'Outfitter: upgrade levels, power budget and efficiency, hardpoints, and facility bays.');
H(2, '10.3 Crew');
P('Officers are hired in cantinas from the species around them; Deckhands fill bunks. Everyone draws a daily wage, and the crew eat about one unit of Food Staples, Synth-protein, or Delicacies per four people per day from the hold (half with a Galley). Fed crews settle toward morale 60 (80 with a galley); hunger costs 6 morale a day and unpaid wages cost 8. Below 25 morale the ship performs at 82%, above 80 at 105%. Fewer hands than the hull\'s minimum crew cuts performance to 70%. Treating the crew at a cantina lifts morale, but unfamiliar alien food can make them ill unless there is a Medic or Medbay aboard.');
P('**In port.** The services desk mends the hull for 3 cr a point, as far as the purse reaches; shields and power recharge free in dock. Shore leave lifts morale by 4 for one day or by 12 for five. The days pass as they would anywhere: the crew eat and draw their pay, the market moves on, and the desk says how many new items of news arrived meanwhile.');
P(`**Mutiny.** A crew will not work forever. Each day that ends with morale below ${D.MUTINY.low}, with anyone aboard but the captain, counts toward a mutiny; morale back to ${D.MUTINY.calm} or more resets the count. After the first day the crew are muttering behind closed doors, after the second the ringleaders stop hiding it, and after the ${D.MUTINY.days === 3 ? 'third' : D.MUTINY.days + 'th'} they take the ship the first moment it is in open space (a crew that comes to the boil in port waits until the captain casts off). They are decent about it: the captain goes over the side in an escape pod with a few days of rations, and the mutineers fly the ship to the farthest gate with its cargo and the whole crew. Halvorsen Mutual's basic policy excludes mutiny (barratry), so the captain wakes at the last port with a borrowed used Wren Skiff and no payout. A **mutiny rider**, sold at any shipyard for 5% of the hull's price, covers one hull: with it, a ship lost to mutiny is replaced like one lost in battle, for the usual deductible. Either way the crew are gone and must be hired again.`);
T(['Role', 'Effect', 'Typical fee', 'Wage/day'], Object.values(D.ROLES).map(r => [r.name, r.desc, cr(r.fee), r.wage]), [3, 8, 3, 2.5], 'Crew roles. Bonuses stack up to three or four officers of a role.');

H(2, '10.4 Capital ships');
P(`Three capital ships, sold only at empire capitals' shipyards, in three classes of their own: **cruiser**, **fleet carrier**, and **worldship**. Each class is heavier, holds more, mounts more weapons, and has a bigger power plant than the one below. All have a **hyperdrive**, a **hangar** of escort craft, and **works** built into the hull: an ore refinery and a factory, plus farms on the two bigger classes and a city of thirty thousand on the worldship.`);
T(['Ship', 'Class', 'Price', 'Mass', 'Hull', 'Shield', 'Hold', 'Guns', 'Power', 'Hangar', 'Works', 'Gate cradle'], D.HULLS.filter(h => h.cap).map(h => [h.name, D.HCLASS[D.cls[h.id]], cr(h.price), `${h.mass} kt`, h.armor, h.shield, h.cargo, h.ws, `+${h.power}`, `${h.hangar[1]} ${D.CRAFT[h.hangar[0]].name.toLowerCase()}s`, h.works.map(w => D.WORKS[w].name).join(', '), h.gates ? `${h.gates} small or ${h.gates / 2 >= 1 ? 'half a medium' : 'no medium'}` : 'none']), [2.6, 1.6, 1.6, 1.1, 1, 1, 1, 0.8, 0.9, 2, 2.6, 1.8], 'Capital ships.');
L([
  `**Works.** ${Object.values(D.WORKS).map(w => `${w.name}: ${w.desc.charAt(0).toLowerCase() + w.desc.slice(1)}`).join(' ')}`,
  `**People aboard.** Any capital ship can give its free bays to Habitat modules (${D.FAC.habitat.people.toLocaleString("en-US")} civilians each), Barracks modules (${D.FAC.barracks.people} marines each), and Drone factories (${D.FAC.drones.drones} drones each). The worldship's City, home to ${D.HULLS.find(h => h.city).city.toLocaleString("en-US")}, is bigger than any habitat and built only into a worldship. People who move aboard come from the port where the module is fitted and keep their own civilisation's customs. Residents pay rent each day, per thousand: ${D.MAJOR.filter(k => D.SP[k].rent && !D.SP[k].postScarcity).map(k => `${D.SP[k].name} ${D.SP[k].rent} cr`).join(', ')}. The ${D.MAJOR.filter(k => D.SP[k].postScarcity).map(k => D.SP[k].name).join(' and ')} are post-scarcity: their residents pay nothing and their marines serve for free; other marines draw ${D.MARINE_PAY} cr a day each and walk off when payday is missed, leaving the barracks empty until more are recruited at an outfitter. While a barracks is manned, a mutiny is put down: the marines hold the bridge, the ringleaders go to the brig and morale is reset to ${D.MUTINY.calm}.`,
  `**Drones.** Drones are piloted from inside the ship. On a world the crew could not survive, or instead of a landing party, they go down and bring back what they find; if things go wrong a drone is lost rather than a crew member, and the factory builds a replacement each day. A medic, who halves the risk to a landing party, is no help to a drone. At a station whose interior would kill the crew, the drones carry the cargo and the talking, so the ship trades at full prices without a cargo tether. Only drones go into a **gas giant** or an **ice giant**: with the ship holding station above the cloud tops, they dive for half a day and bring back ${D.EXPO.gas.map(k => D.GOODS.find(q => q.id === k).name.toLowerCase()).join(' and ')} from a gas giant, ${D.EXPO.icegiant.map(k => D.GOODS.find(q => q.id === k).name.toLowerCase()).join(' and ')} from an ice giant (6 to 11 crates of each, as far as the hold has room), now and then a xeno-artifact found adrift in the clouds, and from the first dive an atmospheric survey worth 450 cr. Giants are the most dangerous places there are (hazard ${D.PK.gas.hz}, ${D.HAZ[D.PK.gas.hz]}): a cruiser as built loses a drone on one dive in two. The same giant gives nothing more for 20 days, and where pre-spaceflight natives live in the clouds the drones stay aboard.`,
  '**Hangar.** When raiders come within 1.6 km the hangar launches its craft (Kestrels from a cruiser, Sclerites from a fleet carrier, Atlas gunships from a worldship). They fight beside the ship and land again once it has been quiet for six seconds. Lost craft are replaced at any shipyard, each for the price of its hull.',
  `**Hyperdrive.** Pick a system on the gate map and click **Set Hyperdrive Target** beside Plot route here (or press J); the button turns lilac and reads **Hyperdrive Target** while that system is the target. Away from the gates, press J. The drive spools for ${D.SPOOL} seconds: shields drop to nothing, the helm locks (no thrust, turning, firing, or menu) and the ship is swung round to face the jump, faster than its own helm could turn it. A full about-face wrenches the hull for up to ${pct(D.STRAIN)} of its strength. Escorts are called home; any still out when the drive fires are left behind. The jump then takes ${D.HYPERLIGHT} days a light-year, with the crew fed and paid as in a gate.`,
  '**At a gate.** Pressing J at a gate lists its one destination. A capital ship crosses where the ring is medium or large; where it is small, picking a destination makes it the hyperdrive target instead.',
  `**Carrying gates.** A gate bought at a shipyard is tied to that system: ${Object.values(D.GATEKIT).map(k => `${k.name.toLowerCase()} ${cr(k.price)} cr`).join(', ')}. Set a small gate down anywhere 1.5 km clear of other gates (ship console), or fly a half-gate to a waiting half and press F. The new link opens at once; the people there pay for it and hold a festival, and the far end celebrates when the first ship comes through.`,
]);
IMG('capitalyard.png', 15, 'The capital ships at an empire capital\'s shipyard, with the gates a fleet carrier can carry.');
IMG('modules.png', 15, 'Habitat, Barracks, and Drone factory modules at an outfitter, offered to a fleet carrier.');
IMG('giant.png', 15, 'An Ironside Cruiser holding station over a gas giant: its drones are back from the clouds, and the report lists what they found.');
IMG('dock-map.png', 15, 'The Gate Network over the dock: the contract board\'s offers are marked with dotted diamonds, and "Back to port (M)" puts the captain back where she was.');
IMG('route-stops.png', 15, 'Two courier runs along one route: "Your route" lists each stop with its jumps, gate days, and day of arrival, and the days to spare under each contract.');
IMG('hypertarget.png', 15, 'The gate map with a hyperdrive target set: the lit Hyperdrive Target button beside Plot route here.');
H(2, '10.5 HUDs');
P(`Outfitters sell two heads-up displays. They sit on the ship's console, so they take no facility bay and draw no power worth counting; each can be switched off and on in flight, and sells back at half price.`);
T(['HUD', 'Price', 'Key', 'Effect'], Object.values(D.HUDS).map(h => [h.name, cr(h.price), h.key, h.desc]), [3, 2, 1.2, 10.8], 'Heads-up displays.');
L([
  `**Tactical HUD.** The target readout under the minimap becomes a list: the targeted ship first, then the ${D.TAC.enemies} nearest threats (hostile ships, dark ships, and angry wildlife), then every ally running its transponder, nearest first, each with its role or "transponder off", its distance, and its shield and hull bars. A coloured edge marks the side: red for enemies, blue for allies, and green for wildlife. It sees out to radar range, so every Sensors level (+700 m) finds enemies farther out. Without it the readout shows only the target.`,
  '**Tactician.** A Tactician on the crew adds a line under each enemy: its power (drained by every shot it fires, recharging between), its weapon, hot (fired in the last three seconds) or cold, and any missiles it still carries.',
  `**Mining HUD.** Brackets and names the isotope-rich and crystal asteroids within radar range, and every unlooted derelict in the system, with its distance (an arrow at the screen's edge when it is off screen). With superior sensors (Mk 3 or better, counting a hull's own sensor depth) it tags the asteroids hiding xeno-artifacts in gold.`,
]);
IMG('tactical-hud.png', 15, 'The Tactical HUD with a Tactician aboard: the targeted patrol first, three dark raiders with their power and weapons, and a trader running its transponder.');
IMG('mining-hud.png', 15, 'The Mining HUD with superior sensors: isotope-rich and crystal asteroids tagged, and one asteroid hiding a xeno-artifact tagged in gold.');
IMG('spool.png', 15, 'A fleet carrier spooling its hyperdrive under fire: shields at zero, the helm locked, escorts out.');

H(1, '11. Activities');
T(['Activity', 'How it works', 'Reward'], [
  ['Trading', 'Buy where goods are produced or a glut struck, sell where they are imported or an event bit', 'Margin; better with fresh news'],
  ['Delivery', 'Sealed freight (takes hold space) to a settlement 1–4 jumps away', '`140 × jumps + 25% of cargo value + 150`'],
  ['Courier', 'A sealed message 2–6 jumps away, carried now instead of waiting for the mail runs', '`300 + 170 × jumps + 12 × lag days`'],
  ['Passengers', '1–4 passengers (take berths, eat food)', '`260 × passengers × jumps + 200`'],
  ['Bounty', 'A raider pack of 2–5, out in the target system each time you enter it until the last is destroyed; signed at a port of that same system, the pack is waiting when you leave the dock. A kill by any ship counts', '`1,200 + 650 × raiders`'],
  ['Mining contract', 'Bring raw ore, water, crystal, or isotopes back to the issuer', '1.9 × base value'],
  ['Survey contract', 'Scan, or survey on foot, 2–3 unsurveyed worlds in a system up to 4 jumps away', '`700 + 420 × worlds` (+500 if unclaimed)'],
  ['Exploration', 'First visit to a system; scan planets (C); study anomalies', '200 / 600 cr (claimed / unclaimed); 140 + 90 × hazard per world; 1,100–2,600 per anomaly'],
  ['Expeditions', 'Land on an uninhabited world within your tolerance; half a day, and the site is picked over for 20', 'Planet-typed resources, ground survey, rare artifacts; a risk of injury, or of a deckhand lost where no medic stands by'],
  ['Drone dives', 'Hold station over a gas giant or an ice giant (F) and send a capital ship\'s drones into the clouds; half a day', 'Rare isotopes and water ice, an atmospheric survey, rare artifacts; a drone may be lost, never a crew member'],
  ['Derelicts', 'Board once: credits, goods, flight recorder data, a story', 'Three in ten are bait: two raiders, and one more for each tier of the wreck. About one in six has a nest: two angry creatures wake 300–600 from the ship'],
  ['Raider hunting', 'Destroy raiders in claimed space', 'Local bounty 120–380 cr; standing with every empire'],
], [3, 8, 6], 'Activities. Exploration data is sold at any cartography office, 30% more at research stations; a science lab adds 50%.');
P('Contract boards refresh every five days and are deterministic per settlement, so the same board can be planned around. A contract that is taken leaves the board, and the others stay as they were. Deadlines allow the gate days of the fastest route plus about two days of flying per system for delivery and passengers (1.8 for couriers); a missed deadline costs standing.');

H(1, '12. Reputation, risk, and failure');
L([
  'Each polity tracks standing from −100 to 100. Below −30 its ships attack on sight and its settlements refuse docking.',
  'Contracts, sharing news, and killing raiders raise standing. Etiquette slips, firing on ships, killing civilians (−12), and contracts abandoned (−3) or left to expire (−4) lower it; a contract completed is worth +4. Killing one side in a war earns a little standing with its enemy.',
  'Docking is refused while a hostile ship is within 900. At a port of a lawful government, customs find dreamspore 40% of the time: it is confiscated, with a fine of 300 cr and 40 more for each crate (never more than the captain has) and 5 standing lost. A lawful evil government searches 60% of the time and fines double. Other governments do not look, and a ship trading through a cargo tether is not searched.',
  'Environment tolerance is the hull\'s rating plus the suit locker (+1) and hardsuit bay (+2). A captain goes aboard wherever her own people built the port or live there, or wherever the mildest quarters of any people living there are within her tolerance, going in by those quarters; below that, only tether trading is possible; below a planet\'s hazard, no landing party. No tolerance is enough for a gas giant or an ice giant: there is no surface, and only drones go down.',
  'Death is not the end. The escape pod reaches the last place the player docked. Insurance replaces the ship for a 12% deductible (on Medium difficulty); a captain who can\'t pay gets a used Wren Skiff. Cargo, freight, and passenger contracts are lost and morale drops. A ship lost to mutiny is not covered by the basic policy (see 10.3).',
]);
IMG('tether.png', 15, 'Docked at a port where no quarters suit the crew: only the Overview and Market tabs are open, and trade goes through a cargo tether.');

H(1, '13. Interface and presentation');
L([
  '**Flight HUD**: system and polity, day counter, route progress, message feed, shield, hull, and power bars, credits, cargo, crew, speed, a system minimap with sensor range, target readout (a tactical list with a Tactical HUD), a warning while the transponder is off, off-screen markers for the nav target and hostiles, and a context prompt for docking or jumping.',
  '**Docked screen**: tabs for Overview, Market, Cantina, Jobs, Shipyard, Outfitter, and Services (keys 1–7), tinted in the owner species\' colour.',
  '**Gate map** (M): fog-of-war galaxy view, in flight and docked (docked, it is a look and no departure: it marks where the contract board\'s offers are bound with dotted diamonds, and Escape or M, or the Back to port button that stays at the top of the side panel as it scrolls, puts the captain back at her berth); owners show only for visited and neighbouring systems; markers for known news, contracts, and derelict rumours; side panel with transit days, lightlag days, known news, and settlements; route plotting by fewest gate days, with up to 6 stops ("Plot route here" starts a route, and where no safe chain of gates reaches, the route she has stands and she is told; "Add to route" adds a stop, RB on a gamepad does the same) and "Your route" in the side panel: each stop with its jumps, gate days, and day of arrival, and the contracts held and offers on the board there, with their days to spare or days late.',
  '**Captain\'s console** (I): ship stats, cargo with jettison, crew (with dismissal), contracts (plot a route, or abandon), the news archive, the Encyclopedia Galactica (section 13.4), and the captain\'s log. Jettisoned crates are pushed clear astern: the tractor never draws them back and the scoop leaves them alone for ten seconds, after which flying over them takes them aboard again.',
  '**Art**: no image assets. Everything is drawn procedurally on canvas: planet textures from the seed, lit from the star with terminators, rings, and city lights; rotating stations; O\'Neill cylinders with mirrors; species ship silhouettes; gates tinted toward their destination\'s owner; nebula-tinted backgrounds with parallax stars.',
  '**Audio**: synthesized sound effects (WebAudio oscillators and filtered noise), on by default (the browser lets it play from the first key or click), with a switch in the menu\'s settings.',
  '**Saving**: autosave on docking, undocking, and jumping, held in the browser\'s storage, plus text export and import to move a career between browsers or machines.',
]);
H(2, '13.1 Settings and difficulty');
P('The pause menu (Esc) has a **Settings** section. Each setting belongs to the browser, not to the career: it is kept in the browser\'s storage, survives a new game, and is not written into saves.');
L([
  '**Difficulty**: Easy, Medium, or Hard (Medium is the original balance). It changes how hard the ship is hit, how often raiders turn up, what insurance costs, and how much a market pays for what it buys.',
  '**Pause on gate exit** (on by default): after a crossing the game holds on a summary of the days spent, wages paid, and rations eaten until the captain continues. If a worn or failing link damaged the ship, that damage leads the news on arrival in red and the panel\'s header turns red. Off, the ship flies straight on.',
  '**Sound** (on by default): mutes or restores every sound effect.',
]);
T(['Difficulty', 'Damage taken', 'Raiders', 'Insurance deductible', 'Sell price'], Object.values(D.DIFFICULTY).map(d => [d.name, `×${d.dmgTaken}`, `×${d.raiders}`, pct(d.deductible) + ' of the hull price', pct(d.sellRatio) + ' of the buy price']), [3, 3, 2.5, 4.5, 4], 'Difficulty levels.');
H(2, '13.2 Cheat codes');
P('Testing a story by hand shouldn\'t take weeks of hauling. The pause menu (Esc) has a box for cheat codes that stage conditions at once. A career that uses one is marked for good: each code is written into the captain\'s log, and the menu says the career has cheated. Invisibility ends the moment the captain opens fire.');
P('The warship code stages a fight in one line. Plain `warship` puts the captain in an Ironside Cruiser, "a warship with a foundry in its belly", and `warship NAME` arms any other hull in the same way, found by the first word typed, as the hull code finds one (`warship lancer`, `warship concord`), as far as it has the hardpoints, bays, magazine, hangar, berths, and hold for it. Every system goes to Mk 5, every hardpoint is armed, the magazine is full of guided missiles, the hangar and the transit wards are full, the crew is topped up to 13 specialists while berths are free, a Tactical HUD is fitted, and the purse is raised to 100,000 credits to pay the crew. Whatever the captain flew before goes, and nothing is paid for it. Entered again, the code puts the same ship right. A Facet Lancer warship is small enough to use every gate; the Ironside and the other capital ships are too big for small ones, and have hyperdrives instead.');
T(['Code', 'Effect'], Object.values(D.CHEATS).map(([c, e]) => [c, e]), [5.5, 11.5], 'Cheat codes.');

H(2, '13.3 Gamepad');
P('The whole game can be played with a gamepad and no keyboard or mouse, so it plays on a phone clipped into a controller such as the GameSir G8. Any controller the browser reports in the standard layout works, through the Gamepad API, read once a frame. Buttons are named the Xbox way. Keyboard and mouse keep working alongside it. A stick ignores the first ' + pct(0.2) + ' of its travel so a worn stick does not drift; past that the left stick turns as fast as the keys and thrusts in proportion to how far it is pushed.');
T(['Control', 'In flight'], [
  ['Left stick', 'Turn; push up to thrust (harder the further), pull down to back off or flip and burn'],
  ['LB, RB', 'Strafe left and right'], ['Right trigger', 'Fire all weapons'], ['Left trigger', 'Afterburner'],
  ['A', 'Dock, land, board, or jump; with nothing in reach, start the hyperdrive'], ['B', 'Hail'], ['X', 'Missile salvo'], ['Y', 'Next target'],
  ['Right stick', 'Zoom (up and down); click: nearest hostile'], ['Left stick click', 'Captain\'s console'],
  ['D-pad', 'Up: autopilot. Down: next nav target. Left: missile kind. Right: scan'], ['View, Menu', 'Gate map, in flight (on letting go of View) and docked, pause menu'],
  ['View held + D-pad', 'Up: Tactical HUD. Right: Mining HUD. Down: transponder'],
], [4, 12], 'Gamepad controls in flight.');
P('In every panel and menu a bright outline marks the chosen button. The D-pad or the left stick moves it to the nearest button that way on the screen, A presses it, B goes back (undocks, leaves, or closes), LB and RB change tabs, and the right stick scrolls. On the gate map the left stick turns the view, the right stick zooms and rolls, the D-pad moves the selection to the nearest system that way, A plots a route, X sets the hyperdrive target, Y switches between the gate network and the whole galaxy, and B or View closes the map (docked, back to port). Once the pad has been used, the hints and the docking prompt name its buttons ("[A] Dock at") until a key is pressed again.');
IMG('gamepad-dock.png', 12, 'Docked, on a phone in landscape (844 by 390), with the gamepad: the outline on the +1 button of the market.');
P('The overview of a port opens with who lives there, not who built it: a count of the peoples in words, then an entry for each, largest share first, the largest described in full and every other by its opening sentence. On a phone held upright it all stacks in one column, with the Peoples and Built by rows below the entries.');
IMG('gamepad-phone.png', 12, 'Flying on a phone in landscape with a gamepad: the hint line at the bottom names the pad\'s buttons.');

H(2, '13.4 The Encyclopedia Galactica');
P(`A captain forgets: who the Ossrek are, where the Kesh come from, what a Facet Lancer is, which way a star lies. Every name the game puts on a panel is a **link** to its entry in the Encyclopedia Galactica, underlined with a dotted line in the place the panel already shows it, so nothing is added and no column grows wider. Links are on the captain's papers, every docked tab (the market, the cantina, and the contract board among them), the console's pages, and the gate map's side panel. Resting the pointer on one shows the entry's gist above it, clear of the pointer; pressing it opens the entry.`);
P(`There are ${D.encKinds.length} kinds of entry: ${D.encKinds.map(k => k[0].toLowerCase() + k.slice(1)).join('; ')}. An entry gives a gist of at most 100 characters, its facts, and *See also*, a button for every other entry it links to. A captain moves from one to the next, and Back (Backspace, or B on a gamepad) retraces her steps one at a time. Close (Esc) puts her straight back on the tab, the console page, the papers, or the map she left. I opens the index in flight and docked, and the entry of the system picked on the gate map. Above the index is a box that finds an entry by any part of its name.`);
IMG('entry-species.png', 15, 'A people\'s entry: every underlined word, and every button under See also, leads to another entry.');
L([
  '**Where a star is**: a system\'s entry gives its jumps, light-years, height above or below the ship, days in gates by the fastest route, and days of lightlag, with a button that shows it on the gate map, in flight and docked.',
  '**It tells no more than she knows.** A people she has not met has an entry of two things, its name and that it has not been contacted; a system she has not visited is marked uncharted and says what the gate map would. The index and the box list only what she has met or visited.',
  '**Free text** (a contract, a line of gossip, a piece of news, the log) links what its own record is about first: a contract\'s destination, the system a rumour tells of, even when she has never been there. Then it links the names it can find in the words: whole words only, the longest name first, and each entry once, at its first mention.',
  '**It is worked out, not written.** Each gist comes from the entry\'s kind and figures, so a new row in the catalogue has an entry the day it is added. What the captain has opened is never saved, and reading changes nothing in the career.',
]);
IMG('market-gist.png', 15, 'The market, with the pointer resting on a good: its gist, without leaving the screen.');

H(1, '14. Technical architecture');
P('The game is plain JavaScript in classic script tags sharing one global scope, so it runs from a double-clicked `index.html` with no server and no build step on Linux or Windows. The UI font is Alegreya Sans, self-hosted in `fonts/` under the SIL Open Font License, so the game needs no network connection. Its figures are old-style and set slightly larger.');
P(`The code is laid out to a plan, written down in \`js/README.md\`. Each part of the game has a folder of its own under \`js/\`, the page loads the folders in the order below, and a script may use only what its own folder and the folders before it declare. So the galaxy creator runs with only the toolbox and the catalogue loaded, the in-system map generator with the galaxy creator added, and the whole game can be played from code, with no page, with everything but the drawing code and the GUI. In all there are ${loc.reduce((a, r) => a + r[1], 0)} scripts and ${loc.reduce((a, r) => a + r[2], 0).toLocaleString('en-US')} lines; no script is longer than 300 lines.`);
T(['Folder', 'Scripts', 'Lines', 'Holds', 'May build on'], loc.map(([dir, n, lines, holds, on]) => [dir, n, lines.toLocaleString('en-US'), holds[0].toUpperCase() + holds.slice(1), on[0].toUpperCase() + on.slice(1)]), [2.4, 1.3, 1.3, 7, 5], 'The folders of the code, in the order the page loads them.');
L([
  'Only the drawing code (`js/render`), the GUI (`js/gui`), and `js/main.js` touch the page, the canvas, the speakers, or the browser\'s storage.',
  'The game never calls the GUI. It posts a notice (`announce(\'docked\', place)`) to a small notice board in `js/core`, and the GUI listens for it (`listen(\'docked\', ...)`): docking, landing, boarding, a gate\'s choice of destinations, leaving a gate, losing the ship, a sound to play, and a moment to save.',
  'The GUI holds no rules. A button\'s handler calls one function that does the work (`PORT.buy`, `PORT.hire`, `PORT.buyShip`, `jump`) and redraws; prices, limits, and what changes live in `js/port`, `js/flight`, and `js/society`.',
  'Every kind of ship, item, celestial object, and crew member is an entry in the catalogue, `CATALOG` in `js/catalog`: four families (ships, items, celestial, crew), each with its shelves (hulls, capital ships, wild hulls; trade goods, weapons, facilities; star classes, planet kinds, gate sizes; roles), and every entry has an id and a name. A new kind of thing is one new entry in its table.',
  'The story *A place for everything* holds the code to this plan on every test run: the folders and their order, the 300-line limit, the three parts running on their own, and the catalogue.',
]);
H(2, '14.1 State');
L([
  '`U`, the universe, is rebuilt from the generation settings whenever needed and never saved. Nothing is generated up front: cells, systems, organisations, and graph searches are computed on demand and cached, with caches trimmed as the player travels.',
  '`G`, the game state, is everything that changes, saved as JSON: day, player ship and cargo, events, what the player and each system have been told, market stocks, remembered prices, visits, surveys, contracts, standing, species and civilisations met, and log. A save is typically 40–60 KB.',
  '`F`, the flight state, is transient: NPCs, shots, missiles, flak tracers, particles, pickups, asteroids. Entering a system regenerates it.',
  'Market stocks and the news reach of every system are evaluated lazily from timestamps, so the whole galaxy keeps "running" while only the player\'s system is simulated.',
]);

H(1, '15. Testing');
P(`The tests are built from standard libraries, each doing one job: Cucumber runs stories written in Gherkin, jsdom gives the game a real DOM inside Node, Playwright drives headless Firefox for the screenshots, and Node's own test runner checks low-level invariants. \`./docker-test.sh\` runs everything in a container that has exactly those tools, and exits with a failure code if anything breaks; \`--quick\` skips the photographs, and \`--soak\` adds the long haul.`);
P(`The high-level tests read like plot summaries: "Tomas has cast off from the capital. When a famine breaks out in his home system, the home system knows of it at once, but the system with the longest lightlag within six jumps has not heard." Each line of a story plays the real game the way a person would, pressing keys, clicking buttons, and running real frames of the main loop, and a gate crossing takes its days in a story just as it does in play.`);
T(['Layer', 'What it does', 'Size'], [
  ['Syntax', 'Every script parses; every script index.html loads exists', 'All JS files'],
  ['Unit tests (node:test)', 'Each part of the game on its own, with no page: generation invariants across seven kinds of galaxy, market pricing for every good, a gate transit, the difficulty levels, the port\'s rules for refits, repairs, and shore leave, who may go down into a gas giant or an ice giant and what a dive brings back, the six rules the small print changed, and the toolbox every part builds on (seeded dice, hashes, number wording, escaping, and the notice board, loaded alone and pinned to what a seed has always given). On the whole page: the settings in the menu, and the test harness itself', `${testCount} tests`],
  ['Rule tests (node:test)', 'Among the unit tests, one small test for each rule of combat, missiles and flak, mutiny, the hyperdrive, contracts, and a pilot\'s helm. Each is named for its rule in a plain sentence that holds the rule\'s numbers, and plays the rule directly: a ship in open space or a contract board, with only the folders it needs and no page', `${ruleCount} rules`],
  ['Stories (Cucumber, jsdom)', 'Lightlag and the news, gates, markets, outfitting, refits, repairs, and shore leave, HUDs and transponders, contracts, crew upkeep, mutiny, other minds, insurance, landings, drone dives into the giants, and derelicts, a pilot at the helm of the autopilot, the small print (customs, refused berths, contracts dropped or paid off, landing parties that come to grief, and trade-ins refused), saved careers, world generation, the galactic species and the civilisations each galaxy founds, the shape of whole galaxies, and an inspector who opens every screen at every port within five jumps in two galaxies, failing on visible "undefined", "NaN", or "[object Object]"', `${storyCount} scenarios in ${features.length - 1} features`],
  ['The long haul', 'A restless captain flies at random through 25 systems in each of three galaxies, thrusting, firing, hailing, scanning, docking, dying, and jumping, checking for exceptions, NaN state, and runaway entity counts', '3 galaxies (10 with --soak, 60 systems each)'],
  ['Screens (Cucumber, Playwright)', 'Short stories played in headless Firefox and photographed. A picture passes when its story finished without an error, the screen shows no "undefined" or "NaN", the picture is not blank, and it matches its approved baseline (pixelmatch); a changed screen fails with a picture of only the changed area, before and after. The run writes a contact sheet, changed screens first', `${scenCount} screens, including phone width`],
  ['Coverage', 'Node keeps its own record of the code that the unit tests and stories ran. From it, the last stage of a full run reports the share of the game\'s code that ran, folder by folder, and lists the functions no test called. It reports and never fails a run', cov ? `${cov.game.share.toFixed(1)}% of the game's code` : 'Every full run'],
], [3.4, 10.2, 3.4], 'Test layers.');
P('The unit tests check the rules one part at a time. A unit test loads only its own part of the game, which is one folder and the folders that one builds on, into a bare JavaScript context with no page (`part(\'galaxy\')` in `tests/harness.js`), so a failing test points at its own part, and nothing in the GUI can cause the failure or hide it. Only the unit tests of the GUI itself (the difficulty button, the pause on gate exit, and the sound button) and of the harness load the whole page, and the story *One part at a time* fails a run in which any other does.');
if (cov) {
  const stageName = { unit: 'Unit tests alone', stories: 'Stories alone', soak: 'The long haul alone' }, pc = n => `${n < 100 ? Math.min(99, Math.round(n)) : 100}%`;
  P('The coverage stage counts code in characters, leaving out comments and blank space, over every script the page loads. The photographs taken in a browser are not measured, so every run also stages the screens in jsdom, without pictures. A function counts as never run when no test called it, though the code around it ran.');
  T(['Folder', 'All tests', ...cov.stages.map(s => stageName[s] || s), 'Functions never run'],
    [...cov.folders.map(f => [`js/${f.name}`, pc(f.share), ...cov.stages.map(s => pc(f.by[s])), String(f.never)]),
      ['The game', `${cov.game.share.toFixed(1)}%`, ...cov.stages.map(s => `${cov.game.by[s].toFixed(1)}%`), String(cov.game.never)]],
    [3.4, ...Array(cov.stages.length + 2).fill(13.6 / (cov.stages.length + 2))], 'Share of the game\'s code that the last full test run ran, by folder.');
}
P('Two checks keep the suite cheap to read. In jsdom the canvas draws nothing, but it notes every drawing slip: a coordinate that is NaN or Infinity, a negative radius (which a browser rejects), and text reading "undefined", so every story checks its drawing, not only the screens. And each screen is compared with an approved baseline kept beside the repository, one set per browser: an unchanged screen needs no look at all, a new one is looked at once and accepted with `--accept`, and a changed one shows a small before-and-after crop of what changed. A run that nobody watches in a terminal is quiet: one line of totals per stage and the details of anything that failed, so a passing full run reads in six lines instead of some two hundred and forty.');
P('The catalogue is checked on its own. Every table in `js/catalog` is read with no game running: every figure must be a real number and none below zero, every price a whole number of credits, and missiles, warheads, gates, and the three classes of capital ship must run in order. Wherever one table names a row of another (a hull\'s builder, the good an asteroid breaks up into, a people\'s home worlds), that row must be there. A slip fails the run with one line naming the row, and the story plants fourteen slips in a copy of the catalogue, one at a time, to show that each is caught.');
P('The suite was checked against deliberately planted bugs: breaking the lightlag rule failed five of the news stories, and making the market screen throw failed eleven stories, among them the inspector\'s tour, the market screenshots, and every long haul. Writing the stories also turned up real defects: a new career knows its starting news on day 0 and, because the day is stored as the time it heard, treats that news as never heard (it is missing from the news console and arrives a second time on day 1); a new captain in some galaxies starts docked at a habitat their crew cannot enter; and most stations that circle a moon swing inside the moon\'s planet for part of each orbit. All three are fixed, and each now has a story that keeps it fixed (the loose ends feature). An earlier version of the suite caught the player\'s faction tag overwriting their list of installed facilities. Testing the toolbox on its own turned up three slips in how numbers read: 999,999 stars written as "1000 thousand", a little under nothing written as "-0", and long ages written without commas. All three are fixed, and each of 48 bugs then planted in the toolbox, one at a time, was caught by its new tests. Stories for refits, repairs, and shore leave turned up two more: shore leave never said how much news had arrived, because each day of it had already taken the news in, and the people aboard a capital ship were called "Humans marines" and "Humans residents". Both are fixed.');
P('The rule tests are checked the same way on every run. A story changes one number in a copy of the game as it loads, such as the standing lost for firing on a peaceful ship, the distance at which a nuclear warhead arms, or a courier\'s pay for each jump, and exactly the test named for that rule must fail. Writing them turned up one more defect: a contract board that had a contract taken drew the contracts after it one place early, so the work just signed for was offered again under the next number, and the board\'s last contract was dropped. It is fixed, and a rule test and a story keep it fixed.');

{
  // who does which kind of work: the table of CLAUDE.md's section 4, read as the tests read it
  const jobs = require('../tests/agents').rows(fs.readFileSync(path.join(ROOT, 'CLAUDE.md'), 'utf8'));
  const tidy = s => s.replace(/`/g, '');
  P('The work on the game is shared out as deliberately as the code is. Each kind of work has an agent, a short file in `.claude/agents/` that names the Claude model it runs on and, for some, an effort level, so that handing a job over is what puts it on that model. The session that owns a task coordinates it and hands the other jobs out, and `CLAUDE.md` lists them in the same table for that session to read.');
  T(['Job', 'Who does it', 'Model', 'Effort'], jobs.map(j => [tidy(j.job), tidy(j.who), tidy(j.model || ''), j.effort || 'the session\'s']), [8.2, 3.6, 3.4, 1.8], 'Each kind of work, and the Claude model it runs on.');
  P('The story *A model for every job* holds the agents\' files and that table to each other on every run, so a job cannot be moved to another model in one place and not the other, and it plants six such slips in a copy to show that each is caught by name. The agents that only look (the test runner, the screen describer, and the reviewer) are given no tool for editing a file and are told to change nothing, and the one that pushes does so only on David\'s word.');
}

H(1, '16. Known gaps and next steps');
T(['Area', 'Current state', 'Possible next step'], [
  ['Balance', 'Prices, damage, and pay are tuned by reasoning, not by human playtesting', 'Playtest the first hour; log credits per hour by activity'],
  ['NPC travel', 'NPCs arrive and leave at gates but are not tracked across systems', 'Persistent convoys that physically carry news, so blockades delay information'],
  ['News economics', 'Events change prices only at their origin', 'Neighbouring systems react speculatively once the news arrives'],
  ['The Quiet', 'Unreachable by design, with no payoff', 'A long-form mystery: what the nodes are listening to'],
  ['Story', 'Lore and gossip only; no authored missions', 'Multi-step contract chains built on the lightlag (outrun an assassin\'s order, deliver a pardon in time)'],
  ['Diplomacy', 'Hailing is one roll', 'Species-specific hail choices informed by the Encyclopedia Galactica'],
  ['Input', 'Keyboard and mouse, or a standard-layout gamepad; no touch controls', 'On-screen touch controls for phones without a controller'],
  ['Saves', 'Per browser, plus manual export', 'Optional save file download in the desktop app'],
  ['Capital ships', 'Only the player flies them; gates near the start are all small', 'NPC capital ships and carrier battles; contracts to carry gates where governments want them'],
  ['Wars', 'Fleets spawn as encounters', 'Front lines that move system by system as news and reinforcements arrive'],
], [2.8, 7, 7.2], 'Known gaps.');

H(1, 'Appendix A. Parameter reference');
T(['Parameter', 'Value'], [
  ['Real seconds per game day (flight)', D.DAY_SEC],
  ['Gate distance from star', `≥ 2 AU × max(1, √mass) × class factor + star radius; 1 AU = ${cr(D.AU)} units`],
  ['Gate link lightlag', '`round(2 + ly × {1.05, 1.25, 1.5})` days by gate class'],
  ['Lightlag search', `exact up to ${D.LAG_MAX} days, estimated beyond`],
  ['Transit ward', `${cr(D.WARD.price)} cr, up to ${D.WARD.max}; prevents total loss below 55% condition`],
  ['New event interval', '1.2–3 days'],
  ['Pre-game news history', '70 days'],
  ['Docking', 'relative speed ≤ 170, within 110 of the surface (gates 170)'],
  ['Afterburner', `×1.8 thrust, ×1.6 top speed, ${D.AFTERBURN_DRAIN} power/s; the speed is kept after letting go`],
  ['Player hull and shield', '×(1 + 0.35 × level), ×(1 + 0.4 × level)'],
  ['Power capacity and recharge', '100 + 40 × reactor, 18 + 9 × reactor per second'],
  ['Shield charging', `${D.SHIELD_POWER} power a point (capital ships ${D.SHIELD_POWER / 4}); none while the afterburner is held; switching them on costs ${D.SHIELD_START * D.SHIELD_POWER} (K)`],
  ['Engines', '+12% thrust and top speed per level'],
  ['Radar and scan range', '2,600 + 700 × sensor level; 380 + 160 × sensor level'],
  ['Tactical HUD', `target, ${D.TAC.enemies} nearest threats, all transponder allies, out to radar range`],
  ['Transponders', `patrols dark while fighting and ${D.TAC.fightDark} s after; 1 trader in ${Math.round(1 / D.TAC.smugglers)} a dark smuggler; a dark player is noticed at half range; challenge within ${cr(D.TAC.challenge)} m, hostile after ${D.TAC.grace} s`],
  ['Artifact asteroids', '1 in 25 of crystal, ice, and rich rock; tagged with a Mining HUD and Sensors Mk 3+'],
  ['Starting position', '3,000 cr, Wren Skiff, Pulse Laser, one Deckhand, human capital'],
  ['Hostile threshold', 'standing below −30'],
  ['Death deductible', '12% of hull price'],
  ['Mutiny', 'morale below 10 for 3 days; rider 5% of hull price'],
  ['Expedition cooldown', '20 days per world'],
  ['Expedition risk', '8% + 7% per hazard level − 5% per level of tolerance to spare, at least 3%; halved for a landing party by a medic or medbay'],
  ['Contract board refresh', 'every 5 days; at most 6 active contracts'],
], [8, 9]);

function cap(s) { return s[0].toUpperCase() + s.slice(1); }

// ---------------- document shell ----------------
const ACC = '#2b2f6b', ACC2 = '#6a4fc4', RULE = '#c9c3e6';
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" office:version="1.3" office:mimetype="application/vnd.oasis.opendocument.text">
<office:meta><dc:title>Lightlag game design document</dc:title><dc:subject>Game design</dc:subject><meta:generator>docs/make-design-doc.js</meta:generator></office:meta>
<office:font-face-decls>
 <style:font-face style:name="Liberation Sans" svg:font-family="'Liberation Sans'" style:font-family-generic="swiss" style:font-pitch="variable"/>
 <style:font-face style:name="Liberation Serif" svg:font-family="'Liberation Serif'" style:font-family-generic="roman" style:font-pitch="variable"/>
 <style:font-face style:name="Liberation Mono" svg:font-family="'Liberation Mono'" style:font-family-generic="modern" style:font-pitch="fixed"/>
</office:font-face-decls>
<office:styles>
 <style:default-style style:family="paragraph"><style:paragraph-properties fo:hyphenation-ladder-count="no-limit" style:writing-mode="lr-tb"/><style:text-properties style:font-name="Liberation Serif" fo:font-size="11pt" fo:language="en" fo:country="US" fo:hyphenate="false"/></style:default-style>
 <style:default-style style:family="table"><style:table-properties table:border-model="collapsing"/></style:default-style>
 <style:style style:name="Standard" style:family="paragraph" style:class="text"/>
 <style:style style:name="Text_20_body" style:display-name="Text body" style:family="paragraph" style:parent-style-name="Standard" style:class="text"><style:paragraph-properties fo:margin-top="0cm" fo:margin-bottom="0.24cm" fo:line-height="130%" fo:orphans="2" fo:widows="2"/></style:style>
 <style:style style:name="Note" style:family="paragraph" style:parent-style-name="Text_20_body"><style:paragraph-properties fo:margin-left="0.4cm" fo:padding-left="0.3cm" fo:border-left="0.08cm solid ${ACC2}" fo:margin-top="0.1cm" fo:margin-bottom="0.3cm"/><style:text-properties fo:font-style="italic" fo:color="#3a3a4a"/></style:style>
 <style:style style:name="List_20_text" style:display-name="List text" style:family="paragraph" style:parent-style-name="Text_20_body"><style:paragraph-properties fo:margin-bottom="0.14cm"/></style:style>
 <style:style style:name="Heading" style:family="paragraph" style:parent-style-name="Standard" style:next-style-name="Text_20_body" style:class="text"><style:paragraph-properties fo:keep-with-next="always"/><style:text-properties style:font-name="Liberation Sans" fo:font-weight="bold" fo:color="${ACC}"/></style:style>
 <style:style style:name="Heading_20_1" style:display-name="Heading 1" style:family="paragraph" style:parent-style-name="Heading" style:default-outline-level="1" style:class="text"><style:paragraph-properties fo:margin-top="0.75cm" fo:margin-bottom="0.25cm" fo:padding-bottom="0.08cm" fo:border-bottom="0.04cm solid ${RULE}"/><style:text-properties fo:font-size="18pt"/></style:style>
 <style:style style:name="Heading_20_2" style:display-name="Heading 2" style:family="paragraph" style:parent-style-name="Heading" style:default-outline-level="2" style:class="text"><style:paragraph-properties fo:margin-top="0.45cm" fo:margin-bottom="0.15cm"/><style:text-properties fo:font-size="13pt" fo:color="${ACC2}"/></style:style>
 <style:style style:name="Title" style:family="paragraph" style:parent-style-name="Standard" style:class="chapter"><style:paragraph-properties fo:margin-top="0.1cm" fo:margin-bottom="0.1cm"/><style:text-properties style:font-name="Liberation Sans" fo:font-size="44pt" fo:font-weight="bold" fo:color="${ACC}" fo:letter-spacing="0.03cm"/></style:style>
 <style:style style:name="Subtitle" style:family="paragraph" style:parent-style-name="Standard" style:class="chapter"><style:paragraph-properties fo:margin-bottom="0.8cm"/><style:text-properties style:font-name="Liberation Sans" fo:font-size="15pt" fo:color="${ACC2}"/></style:style>
 <style:style style:name="Cover_20_kicker" style:display-name="Cover kicker" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:margin-top="2.2cm"/><style:text-properties style:font-name="Liberation Sans" fo:font-size="11pt" fo:color="#6b6b80" fo:font-weight="bold"/></style:style>
 <style:style style:name="Cover_20_meta" style:display-name="Cover meta" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:margin-top="0.2cm"/><style:text-properties style:font-name="Liberation Sans" fo:font-size="10pt" fo:color="#55556a"/></style:style>
 <style:style style:name="Break" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:break-after="page"/></style:style>
 <style:style style:name="Contents_20_1" style:display-name="Contents 1" style:family="paragraph" style:parent-style-name="Standard" style:class="index"><style:paragraph-properties fo:margin-bottom="0.12cm"/><style:text-properties style:font-name="Liberation Sans" fo:font-size="11.5pt"/></style:style>
 <style:style style:name="Table_20_Contents" style:display-name="Table Contents" style:family="paragraph" style:parent-style-name="Standard" style:class="extra"><style:text-properties style:font-name="Liberation Sans" fo:font-size="9pt"/></style:style>
 <style:style style:name="Table_20_Heading" style:display-name="Table Heading" style:family="paragraph" style:parent-style-name="Table_20_Contents" style:class="extra"><style:text-properties fo:font-weight="bold" fo:color="#ffffff"/></style:style>
 <style:style style:name="Table_20_caption" style:display-name="Table caption" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:margin-top="0.3cm" fo:margin-bottom="0.08cm" fo:keep-with-next="always"/><style:text-properties style:font-name="Liberation Sans" fo:font-size="9.5pt" fo:font-weight="bold" fo:color="#44445a"/></style:style>
 <style:style style:name="Caption" style:family="paragraph" style:parent-style-name="Standard" style:class="extra"><style:paragraph-properties fo:margin-top="0.1cm" fo:margin-bottom="0.4cm"/><style:text-properties style:font-name="Liberation Sans" fo:font-size="9pt" fo:font-style="italic" fo:color="#44445a"/></style:style>
 <style:style style:name="Figure" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:margin-top="0.25cm" fo:text-align="center" fo:keep-with-next="always"/></style:style>
 <style:style style:name="Footer" style:family="paragraph" style:parent-style-name="Standard" style:class="extra"><style:paragraph-properties fo:text-align="end"/><style:text-properties style:font-name="Liberation Sans" fo:font-size="8.5pt" fo:color="#77778a"/></style:style>
 <style:style style:name="Strong" style:family="text"><style:text-properties fo:font-weight="bold"/></style:style>
 <style:style style:name="Em" style:family="text"><style:text-properties fo:font-style="italic"/></style:style>
 <style:style style:name="Code" style:family="text"><style:text-properties style:font-name="Liberation Mono" fo:font-size="9pt" fo:background-color="#efedf8"/></style:style>
 <text:list-style style:name="Bullets"><text:list-level-style-bullet text:level="1" text:bullet-char="•"><style:list-level-properties text:list-level-position-and-space-mode="label-alignment"><style:list-level-label-alignment text:label-followed-by="listtab" text:list-tab-stop-position="0.9cm" fo:text-indent="-0.5cm" fo:margin-left="0.9cm"/></style:list-level-properties><style:text-properties fo:color="${ACC2}"/></text:list-level-style-bullet></text:list-style>
</office:styles>
<office:automatic-styles>
 <style:page-layout style:name="pm1"><style:page-layout-properties fo:page-width="21.59cm" fo:page-height="27.94cm" fo:margin-top="1.8cm" fo:margin-bottom="1.4cm" fo:margin-left="2.2cm" fo:margin-right="2.2cm" style:print-orientation="portrait"/><style:footer-style><style:header-footer-properties fo:min-height="0.6cm" fo:margin-top="0.4cm"/></style:footer-style></style:page-layout>
 <style:style style:name="TH" style:family="table-cell"><style:table-cell-properties fo:background-color="${ACC}" fo:padding="0.1cm" fo:border="0.03cm solid ${ACC}"/></style:style>
 <style:style style:name="TD" style:family="table-cell"><style:table-cell-properties fo:padding="0.1cm" fo:border="0.03cm solid ${RULE}"/></style:style>
 <style:style style:name="TDo" style:family="table-cell"><style:table-cell-properties fo:background-color="#f4f2fb" fo:padding="0.1cm" fo:border="0.03cm solid ${RULE}"/></style:style>
 <style:style style:name="fr1" style:family="graphic"><style:graphic-properties style:vertical-pos="top" style:vertical-rel="baseline" fo:border="0.03cm solid #9a94c0"/></style:style>
 ${autos.join('\n ')}
</office:automatic-styles>
<office:master-styles><style:master-page style:name="Standard" style:page-layout-name="pm1"><style:footer><text:p text:style-name="Footer">Lightlag · game design document · page <text:page-number text:select-page="current"/></text:p></style:footer></style:master-page></office:master-styles>
<office:body><office:text>
${body.join('\n')}
</office:text></office:body></office:document>`;
const out = path.join(__dirname, 'Lightlag-design.fodt');
fs.writeFileSync(out, xml);
console.log(`wrote ${out}: ${tab} tables, ${fig} figures, ${(xml.length / 1024).toFixed(0)} KB`);
// convert to a regular .odt with LibreOffice/OpenOffice if available
try {
  require('child_process').execFileSync('soffice', ['--headless', '--convert-to', 'odt', out, '--outdir', __dirname], { stdio: 'pipe', timeout: 120000 });
  fs.unlinkSync(out); console.log('converted to ' + out.replace(/\.fodt$/, '.odt'));
} catch (e) { console.log(`soffice not available: open the .fodt in LibreOffice, or convert it with\n  soffice --headless --convert-to odt --outdir docs docs/${path.basename(out)}`); }
