'use strict';
// The catalogue's checks (tests/stories/the-catalogue-adds-up.feature). This script runs inside
// the game, beside the tables of js/catalog, with only js/core and js/catalog loaded: no page,
// and no game in progress. It reads the tables and says what is wrong with them, one line to a
// complaint, naming the row: "HULLS.kestrel.price is missing".
//   AUDIT.read(names)   the tables to read, by the names js/catalog declares them with
//   AUDIT.check()       every complaint of every rule; an empty list when the catalogue adds up
//   AUDIT.run(rule)     the complaints of one rule
//   AUDIT.refs          every place one table names a row of another, as the story lists them
// Something new to check goes in the rule it belongs with (or a row in REFS), and in the story.
const AUDIT = (() => {
  let names = [];
  const value = code => (0, eval)(code);
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  const missing = v => v === undefined || v === null;
  const credits = v => Number.isInteger(v) && v > 0;
  const show = v => typeof v === 'string' ? `"${v}"` : Array.isArray(v) ? `[${v.join(', ')}]` : String(v);
  // The rows of a table, each with the id it goes by: a list's rows by their own id, or their place.
  const rows = t => Array.isArray(t) ? t.map((e, i) => [e && e.id != null ? e.id : i, e]) : Object.entries(t);
  const ids = t => rows(t).map(([id]) => String(id));
  const hull = id => HULLS.find(h => h.id === id);

  // Every figure and word in every table, each once: fn(value, path). Rows that two tables share
  // (HULL and HULLS, everything in CATALOG) are read under the name declared first.
  function leaves(fn) {
    const seen = new Set();
    let n = 0;
    const walk = (v, path) => {
      if (typeof v === 'function') return;
      if (v && typeof v === 'object') { if (seen.has(v)) return; seen.add(v); for (const [k, e] of rows(v)) walk(e, `${path}.${k}`); }
      else { n++; fn(v, path); }
    };
    for (const name of names) walk(value(name), name);
    return n;
  }

  // What is wrong with a figure, or null: "ROLES.gunner.wage is "14", not a number".
  const figure = (p, v) => missing(v) ? `${p} is missing` : !isNum(v) ? `${p} is ${show(v)}, not a number` : null;
  const above = (out, p, v) => { if (isNum(v) && !(v > 0)) out.push(`${p} is ${v}, not above zero`); };
  const more = (out, p, v, q, w) => { if (isNum(v) && isNum(w) && !(v > w)) out.push(`${p} is ${v}, no more than ${q} (${w})`); };
  const less = (out, p, v, q, w) => { if (isNum(v) && isNum(w) && !(v < w)) out.push(`${p} is ${v}, no less than ${q} (${w})`); };
  const noRow = (table, id, what) => `${table} has no row for "${id}", one of ${what}`;
  const HEX = /^#[0-9a-f]{6}$/i;
  const colour = (out, p, v) => { if (missing(v)) out.push(`${p} is missing`); else if (!HEX.test(v)) out.push(`${p} is ${show(v)}, not a colour`); };
  // A running order by name: MSIZES must run light, medium, heavy.
  const runs = (out, what, got, want) => { if (got.join(', ') !== want.join(', ')) out.push(`${what} run ${got.join(', ')}, not ${want.join(', ')}`); };

  // The figures every row of a table must have.
  const FIGURES = {
    HULLS: ['price', 'armor', 'shield', 'cargo', 'crew', 'minCrew', 'ws', 'bays', 'acc', 'turn', 'vmax', 'size', 'env'],
    NPCH: ['size', 'armor', 'shield', 'acc', 'turn', 'vmax'], ENGINES: [0, 1], GOODS: ['base'],
    WEAPONS: ['price', 'dmg', 'rate', 'speed', 'range', 'energy', 'mine', 'sm', 'am'], NPCW: ['dmg', 'rate', 'speed', 'range', 'energy', 'sm', 'am'],
    MSIZE: ['dmg', 'hits', 'speed', 'blast', 'reload', 'gap', 'price', 'len'], WARHEAD: ['mult', 'blast', 'price'],
    UPG: ['base'], ROOM: ['base'], FAC: ['price'], THRUST: ['base'], HUDS: ['price'], GATEKIT: ['price', 'units', 'ring'],
    STARCLASS: ['r', 'm', 'L', 'w', 'wy'], WELL: ['gm', 'deep', 'planets', 'clear', 'gate'], PK: ['hz'], GATECLS: ['size'],
    ROLES: ['fee', 'wage'], GALTYPE: ['size', 'neb', 'sf'], GALAGE: ['feh', 'young', 'oldMul', 'civAge'],
    DIFFICULTY: ['dmgTaken', 'raiders', 'deductible', 'sellRatio'], RGKIND: ['w'], EVT: ['w']
  };
  const ALONE = ['ROOM.pod.max', 'ROOM.quarters.max', 'ROOM.cryo.beds', 'ROOM.cryo.free', 'ROOM.cryo.space', 'WARD.price', 'WARD.max', 'RIDER.share', 'MARINE_PAY', 'MUTINY.low', 'MUTINY.calm', 'MUTINY.days', 'ABOARD.marine.wage'];
  function figures() {
    const out = [];
    for (const [t, fields] of Object.entries(FIGURES)) for (const [id, e] of rows(value(t))) for (const f of fields) out.push([`${t}.${id}.${f}`, e[f]]);
    for (const t of ['STARHAB']) for (const [id, v] of rows(value(t))) out.push([`${t}.${id}`, v]);
    for (const p of ALONE) out.push([p, value(p)]);
    return out;
  }

  // ---------- wherever one table names a row of another ----------
  // from(): [where it is written, the name written there, the names it may be].
  const each = (table, list, among) => rows(value(table)).flatMap(([id, e]) => [].concat(list(e) || []).map(v => [`${table}.${id}`, v, among]));
  const field = (table, f, among) => rows(value(table)).filter(([, e]) => !missing(e[f])).flatMap(([id, e]) => [].concat(e[f]).map(v => [`${table}.${id}.${f}`, v, among]));
  const keys = (table, among) => ids(value(table)).map(id => [table, id, among]);
  const caps = () => HULLS.filter(h => h.cap);
  const REFS = [
    ['hulls for sale', 'builder', 'the builders', () => field('HULLS', 'corp', ids(CORPS))],
    ['hulls, sold and wild', 'outline', 'the hull outlines', () => field('HULLS', 'shape', ids(SHAPES)).concat(field('NPCH', 'shape', ids(SHAPES)))],
    ['engine mounts', 'hull', 'the hulls for sale', () => keys('ENGINES', ids(HULLS))],
    ['capital ships', 'hangar craft', 'the hangar craft', () => caps().map(h => [`HULLS.${h.id}.hangar`, (h.hangar || [])[0], ids(CRAFT)])],
    ['capital ships', 'built-in work', 'the capital works', () => caps().flatMap(h => (h.works || []).map(w => [`HULLS.${h.id}.works`, w, ids(WORKS)]))],
    ['hangar craft', 'hull', 'the hulls for sale', () => field('CRAFT', 'hull', ids(HULLS))],
    ['economies', 'good made or wanted', 'the trade goods', () => field('ECON', 'prod', ids(GOODS)).concat(field('ECON', 'cons', ids(GOODS)))],
    ['the crew\'s rations', 'good', 'the trade goods', () => FOODS.map(g => ['FOODS', g, ids(GOODS)])],
    ['news events', 'good whose price moves', 'the trade goods', () => rows(EVT).flatMap(([id, e]) => Object.keys(e.goods || {}).map(g => [`EVT.${id}.goods`, g, ids(GOODS)]))],
    ['asteroid kinds', 'good a rock breaks up into', 'the trade goods', () => field('ROID', 'gives', ids(GOODS))],
    ['expedition finds', 'world', 'the planet kinds', () => keys('EXPO', ids(PK))],
    ['expedition finds', 'good', 'the trade goods', () => each('EXPO', e => e, ids(GOODS))],
    ['warheads', 'smallest missile', 'the missile sizes', () => field('WARHEAD', 'min', ids(MSIZE))],
    ['the magazine\'s order', 'warhead', 'the warheads', () => MKINDS.map(k => ['MKINDS', k.split('-')[0], ids(WARHEAD)])],
    ['engines', 'mount', 'a hull\'s engine mounts', () => field('THRUST', 'mount', ['strafe', 'fwd'])],
    ['gate kits', 'ring', 'the gate sizes', () => field('GATEKIT', 'ring', ids(GATECLS))],
    ['gravity wells', 'star', 'the star classes', () => keys('WELL', ids(STARCLASS))],
    ['welcomes to life', 'star', 'the star classes', () => keys('STARHAB', ids(STARCLASS))],
    ['planet kinds', 'hazard', 'the hazard scale', () => field('PK', 'hz', ids(HAZ))],
    ['peoples', 'builder sold for', 'the builders', () => field('SP', 'corps', ids(CORPS))],
    ['peoples', 'favourite good', 'the trade goods', () => field('SP', 'likes', ids(GOODS))],
    ['peoples', 'home world', 'the planet kinds', () => field('SP', 'home', ids(PK))],
    ['peoples', 'trait', 'the traits', () => field('SP', 'traits', ids(TRAITS))],
    ['traits', 'rule of etiquette', 'the rules of etiquette', () => field('TRAITS', 'etiq', ids(ETIQUETTE))],
    ['roving organisations', 'kind', 'the kinds of organisation', () => keys('RGKIND', ids(ORGKIND))],
    ['roving organisations', 'law and morals', 'the alignments', () => rows(RGKIND).flatMap(([id, k]) => (k.al || []).flatMap(a => [[`RGKIND.${id}.al`, a[0], ids(LAW)], [`RGKIND.${id}.al`, a[1], ids(MORAL)]]))],
    ['the creator\'s defaults', 'galaxy type, age, and setting', 'the choices it offers', () => [['GEN_DEFAULT.type', GEN_DEFAULT.type, ids(GALTYPE)], ['GEN_DEFAULT.age', GEN_DEFAULT.age, ids(GALAGE)]]
      .concat(rows(GENOPT).map(([k, o]) => [`GEN_DEFAULT.${k}`, GEN_DEFAULT[k], ids(o[1])]))]
  ].map(([where, every, of, from]) => ({ in: where, every, of, from }));

  const RULES = {
    // ---------- every figure is a sensible number ----------
    real() {
      const out = figures().map(([p, v]) => figure(p, v)).filter(Boolean);
      leaves((v, p) => { if (typeof v === 'number' && !Number.isFinite(v)) out.push(`${p} is ${v}, not a number`); });
      return out;
    },
    negative() {
      const out = [], may = p => /^SHAPES\./.test(p) || /^GALAGE\.\w+\.feh$/.test(p);
      leaves((v, p) => { if (typeof v === 'number' && v < 0 && !may(p)) out.push(`${p} is ${v}, below zero`); });
      return out;
    },
    shares() {
      const list = [['RIDER.share', RIDER.share]];
      for (const [k, d] of rows(DIFFICULTY)) list.push([`DIFFICULTY.${k}.deductible`, d.deductible], [`DIFFICULTY.${k}.sellRatio`, d.sellRatio]);
      for (const [k, v] of rows(STARHAB)) list.push([`STARHAB.${k}`, v]);
      for (const [k, s] of rows(SP)) list.push([`SP.${k}.temper`, s.temper]);
      for (const [k, e] of rows(ENGINES)) list.push([`ENGINES.${k}.0`, e[0]], [`ENGINES.${k}.1`, e[1]]);
      return list.filter(([, v]) => isNum(v) && (v < 0 || v > 1)).map(([p, v]) => `${p} is ${v}, not between 0 and 1`);
    },
    colours() {
      const out = [], known = new Set(), need = (p, v) => { known.add(p); colour(out, p, v); };
      for (const [t, f] of [['HULLS', 'col'], ['NPCH', 'col'], ['WEAPONS', 'col'], ['NPCW', 'col'], ['WARHEAD', 'col'], ['ROID', 'col'], ['STARCLASS', 'c'], ['SP', 'color']])
        for (const [id, e] of rows(value(t))) need(`${t}.${id}.${f}`, e[f]);
      for (const [id, k] of rows(PK)) for (const i of [0, 1]) need(`PK.${id}.c.${i}`, (k.c || [])[i]);
      leaves((v, p) => { if (typeof v === 'string' && v[0] === '#' && !known.has(p)) colour(out, p, v); });
      return out;
    },
    // ---------- every price is a whole number of credits ----------
    prices() {
      // a warhead's price is a multiplier of its missile's, not credits
      const out = [], money = p => (/\.(price|base|fee|wage)$/.test(p) || p === 'MARINE_PAY') && !/^WARHEAD\./.test(p);
      leaves((v, p) => { if (money(p) && isNum(v) && !credits(v)) out.push(`${p} is ${v}, not a whole number of credits above zero`); });
      return out;
    },
    menus() {
      const out = [];
      for (const t of ['SP']) for (const [id, s] of rows(value(t))) for (const m of ['food', 'drink']) (s[m] || []).forEach((d, i) => {
        const p = `${t}.${id}.${m}.${i}`, why = figure(`${p}.1`, d[1]);
        if (typeof d[0] !== 'string' || !d[0]) out.push(`${p}.0 is missing`);
        if (why) out.push(why); else if (!credits(d[1])) out.push(`${p}.1 is ${d[1]}, not a whole number of credits above zero`);
      });
      return out;
    },
    rents: () => rows(SP).filter(([, s]) => isNum(s.rent) && !(Number.isInteger(s.rent) && s.rent >= 0)).map(([k, s]) => `SP.${k}.rent is ${s.rent}, not a whole number of credits`),
    worked() {
      const out = [], price = (what, v) => { if (!credits(v)) out.push(`${what} is ${show(v)}, not a whole number of credits above zero`); };
      for (const k of ids(UPG)) for (let lv = 0; lv < 5; lv++) price(`upgPrice("${k}", ${lv})`, upgPrice(k, lv));
      for (const [k, t] of rows(THRUST)) for (const h of HULLS) if (h[t.mount] > 0) price(`thrustPrice("${k}", "${h.id}")`, thrustPrice(k, h));
      for (const k of MKINDS) for (const s of MSIZES) if (WARHEAD[kindOf(k).wh] && MSIZE[s]) price(`missilePrice("${k}", "${s}")`, missilePrice(k, s));
      return out;
    },
    upgrades() {
      const out = [];
      for (const k of ids(UPG)) for (let lv = 1; lv < 5; lv++) more(out, `upgPrice("${k}", ${lv})`, upgPrice(k, lv), `upgPrice("${k}", ${lv - 1})`, upgPrice(k, lv - 1));
      return out;
    },
    // ---------- every hull's figures hang together ----------
    hulls() {
      const out = [];
      for (const h of HULLS) {
        const p = `HULLS.${h.id}`;
        if (isNum(h.minCrew) && h.minCrew < 1) out.push(`${p}.minCrew is ${h.minCrew}, less than 1`);
        if (isNum(h.minCrew) && isNum(h.crew) && h.minCrew > h.crew) out.push(`${p}.minCrew is ${h.minCrew}, more than ${p}.crew (${h.crew})`);
        for (const f of ['ws', 'bays', 'cargo']) if (isNum(h[f]) && !credits(h[f])) out.push(`${p}.${f} is ${h[f]}, not a whole number of at least 1`);
        if (isNum(h.env) && ![1, 2, 3].includes(h.env)) out.push(`${p}.env is ${h.env}, not 1, 2, or 3`);
      }
      return out;
    },
    craft: () => rows(CRAFT).filter(([k, c]) => hull(c.hull) && hullClass(hull(c.hull)) !== k).map(([k, c]) => `CRAFT.${k}.hull is "${c.hull}", a ${hullClass(hull(c.hull))} hull, not a ${k} one`),
    magazines() {
      const out = [];
      for (const h of HULLS) {
        const L = launcher(h), p = `launcher("${h.id}")`;
        if (!MSIZE[L.size]) { out.push(`${p}.size names ${show(L.size)}, which is not one of the missile sizes`); continue; }
        if (!(L.tubes >= 1)) out.push(`${p}.tubes is ${L.tubes}, less than 1`);
        if (!(L.mag >= L.tubes)) out.push(`${p}.mag is ${L.mag}, less than a salvo of ${L.tubes}`);
        if (!ids(WARHEAD).some(w => fitsWarhead(w, L.size))) out.push(`${p}.size is "${L.size}", which no warhead fits`);
      }
      return out;
    },
    capitals() {
      const out = [];
      for (const h of caps()) {
        const p = `HULLS.${h.id}`;
        if (![1, 2, 3].includes(h.cap)) out.push(`${p}.cap is ${show(h.cap)}, not 1, 2, or 3`);
        for (const f of ['mass', 'power', 'gates']) { const why = figure(`${p}.${f}`, h[f]); if (why) out.push(why); }
        above(out, `${p}.mass`, h.mass); above(out, `${p}.power`, h.power);
        if (isNum(h.gates) && !Number.isInteger(h.gates)) out.push(`${p}.gates is ${h.gates}, not a whole number of gate cradle units`);
        if (!Array.isArray(h.hangar)) out.push(`${p}.hangar is missing`);
        else if (!credits(h.hangar[1])) out.push(`${p}.hangar.1 is ${show(h.hangar[1])}, not a whole number of craft of at least 1`);
        if (!Array.isArray(h.works) || !h.works.length) out.push(`${p}.works is missing`);
      }
      return out;
    },
    classes() {
      const out = [], all = caps();
      runs(out, 'CAPCLASS', CAPCLASS.slice(1).map(c => String(HCLASS[c]).toLowerCase()), ['cruiser', 'fleet carrier', 'worldship']);
      for (const n of [1, 2, 3]) if (!all.some(h => h.cap === n)) out.push(`no capital ship is a ${String(HCLASS[CAPCLASS[n]]).toLowerCase()} (HULLS.*.cap ${n})`);
      for (const a of all) for (const b of all) if (b.cap === a.cap + 1) {
        const A = `HULLS.${a.id}`, B = `HULLS.${b.id}`;
        for (const f of ['price', 'mass', 'size', 'cargo', 'crew', 'gates']) more(out, `${B}.${f}`, b[f], `${A}.${f}`, a[f]);
        more(out, `${B}.hangar.1`, (b.hangar || [])[1], `${A}.hangar.1`, (a.hangar || [])[1]);
        for (const f of ['acc', 'turn', 'vmax']) less(out, `${B}.${f}`, b[f], `${A}.${f}`, a[f]);
      }
      return out;
    },
    dearer() {
      const out = [], top = HULLS.filter(h => !h.cap && isNum(h.price)).sort((a, b) => b.price - a.price)[0];
      if (top) for (const c of caps()) more(out, `HULLS.${c.id}.price`, c.price, `HULLS.${top.id}.price`, top.price);
      return out;
    },
    // ---------- guns, missiles, and warheads ----------
    guns() {
      const out = [];
      for (const t of ['WEAPONS', 'NPCW']) for (const [id, w] of rows(value(t))) for (const f of ['dmg', 'rate', 'speed', 'range']) above(out, `${t}.${id}.${f}`, w[f]);
      return out;
    },
    missiles() {
      const out = [];
      runs(out, 'MSIZES', MSIZES.map(k => String((MSIZE[k] || {}).name).toLowerCase()), ['light', 'medium', 'heavy']);
      for (let i = 1; i < MSIZES.length; i++) {
        const a = MSIZES[i - 1], b = MSIZES[i], A = MSIZE[a] || {}, B = MSIZE[b] || {};
        for (const f of ['dmg', 'hits', 'blast', 'price']) more(out, `MSIZE.${b}.${f}`, B[f], `MSIZE.${a}.${f}`, A[f]);
        less(out, `MSIZE.${b}.speed`, B.speed, `MSIZE.${a}.speed`, A.speed);
      }
      return out;
    },
    warheads() {
      const out = [], all = rows(WARHEAD), size = w => MSIZES.indexOf(w.min);
      runs(out, 'WARHEAD', all.map(([, w]) => String(w.name).toLowerCase()), ['conventional', 'nuclear', 'antimatter']);
      for (let i = 1; i < all.length; i++) {
        const [a, A] = all[i - 1], [b, B] = all[i];
        for (const f of ['mult', 'price']) more(out, `WARHEAD.${b}.${f}`, B[f], `WARHEAD.${a}.${f}`, A[f]);
        if (size(A) >= 0 && size(B) >= 0 && size(B) < size(A)) out.push(`WARHEAD.${b}.min is "${B.min}", a smaller missile than WARHEAD.${a}.min ("${A.min}")`);
      }
      return out;
    },
    // ---------- stars, worlds, and gates ----------
    stars() {
      const out = [], whole = n => Number.isInteger(n) && n >= 0;
      for (const [k, s] of rows(STARCLASS)) {
        above(out, `STARCLASS.${k}.r`, s.r); above(out, `STARCLASS.${k}.m`, s.m);
        if (!(Array.isArray(s.pl) && s.pl.length === 2 && whole(s.pl[0]) && whole(s.pl[1]) && s.pl[0] <= s.pl[1])) out.push(`STARCLASS.${k}.pl is ${show(s.pl)}, not a count that runs from a low number to one no lower`);
      }
      return out;
    },
    weights: () => [['w', 'an old'], ['wy', 'a young']].filter(([f]) => !Object.values(STARCLASS).some(s => s[f] > 0)).map(([f, what]) => `no star class turns up in ${what} galaxy (STARCLASS.*.${f})`),
    wells() {
      const out = ['BH', 'NS'].filter(k => !WELL[k]).map(k => noRow('WELL', k, 'the stars with a gravity well'));
      for (const [k, w] of rows(WELL)) {
        const p = `WELL.${k}`;
        more(out, `${p}.clear`, w.clear, `${p}.deep`, w.deep); more(out, `${p}.planets`, w.planets, `${p}.clear`, w.clear); more(out, `${p}.gate`, w.gate, `${p}.planets`, w.planets);
      }
      return out;
    },
    gates() {
      const out = [], all = rows(GATECLS).sort((a, b) => a[0] - b[0]);
      runs(out, 'GATECLS', all.map(([, g]) => String(g.name).toLowerCase().split(' ')[0]), ['standard', 'heavy', 'great']);
      for (let i = 1; i < all.length; i++) more(out, `GATECLS.${all[i][0]}.size`, all[i][1].size, `GATECLS.${all[i - 1][0]}.size`, all[i - 1][1].size);
      return out;
    },
    kits() {
      const big = HULLS.filter(h => isNum(h.gates)).sort((a, b) => b.gates - a.gates)[0], most = big ? big.gates : 0;
      return rows(GATEKIT).filter(([, k]) => isNum(k.units) && !(k.units >= 1 && k.units <= most))
        .map(([id, k]) => `GATEKIT.${id}.units is ${k.units}, which fits no gate cradle (the largest is ${big ? `HULLS.${big.id}.gates, ` : ''}${most})`);
    },
    places: () => ids(SETTLEMENTS).filter(k => Object.hasOwn(STRUCTURES, k)).map(k => `"${k}" is both a settlement (SETTLEMENTS) and a structure (STRUCTURES)`),
    // ---------- crews and peoples ----------
    roles() {
      const out = [], hand = ROLES.hand || {};
      for (const [k, r] of rows(ROLES)) {
        more(out, `ROLES.${k}.fee`, r.fee, `ROLES.${k}.wage`, r.wage);
        for (const f of ['fee', 'wage']) if (isNum(r[f]) && isNum(hand[f]) && r[f] < hand[f]) out.push(`ROLES.${k}.${f} is ${r[f]}, less than ROLES.hand.${f} (${hand[f]})`);
      }
      return out;
    },
    mutiny() { const out = []; more(out, 'MUTINY.calm', MUTINY.calm, 'MUTINY.low', MUTINY.low); return out; },
    peoples() {
      const out = [], words = (v, n) => typeof v === 'string' && v.length >= n;
      for (const [k, s] of rows(SP)) {
        if (!words(s.name, 2)) out.push(`SP.${k}.name is missing`);
        colour(out, `SP.${k}.color`, s.color);
        if (!words(s.desc, 10)) out.push(`SP.${k}.desc is missing`);
        if (!(Array.isArray(s.greet) && s.greet.length && s.greet.every(g => words(g, 1)))) out.push(`SP.${k}.greet is missing`);
      }
      // a people who can live at a port or build one is also described to a captain: three sentences
      for (const k of MAJOR.concat(['free', 'vesper'])) {
        const t = SP[k] && SP[k].port, n = typeof t === 'string' ? t.split(/(?<=[.!?])\s+/).length : 0;
        if (typeof t !== 'string' || !t) out.push(`SP.${k}.port is missing`);
        else if (n !== 3) out.push(`SP.${k}.port has ${n} sentences, not three`);
      }
      return out;
    },
    etiquette() {
      const out = [], lines = v => Array.isArray(v) && v.length && v.every(l => typeof l === 'string' && l);
      for (const [k, s] of rows(SP)) if (s.etiq) {
        if (typeof s.etiqText !== 'string' || !s.etiqText) out.push(`SP.${k}.etiqText is missing`);
        for (const f of ['offend', 'forgive']) if (!lines(s[f])) out.push(`SP.${k}.${f} is missing`);
      }
      return out;
    },
    room() {
      const out = [], lines = v => Array.isArray(v) && v.length && v.every(l => typeof l === 'string' && l);
      for (const [k, s] of rows(SP)) if (s.manners && (s.manners.kind === 'hail' || s.manners.kind === 'proximity')) {
        for (const f of ['spare', 'ask']) if (!lines(s[f])) out.push(`SP.${k}.${f} is missing`);
      }
      return out;
    },
    // ---------- wherever one table names a row of another ----------
    refs: () => REFS.flatMap(r => r.from().filter(([, v, among]) => !among.includes(String(v))).map(([p, v]) => `${p} names ${show(v)}, which is not one of ${r.of}`)),
    // ---------- nothing is left hanging ----------
    engines: () => ids(HULLS).filter(id => !Object.hasOwn(ENGINES, id)).map(id => noRow('ENGINES', id, 'the hulls for sale')),
    builders() {
      const out = [];
      for (const c of ids(CORPS)) {
        if (!HULLS.some(h => h.corp === c)) out.push(`CORPS.${c} builds no hull`);
        if (!Object.values(SP).some(s => (s.corps || []).includes(c))) out.push(`CORPS.${c} has no people to sell for it`);
      }
      return out;
    },
    outlines: () => ids(SHAPES).filter(k => !HULLS.concat(Object.values(NPCH)).some(h => h.shape === k)).map(k => `SHAPES.${k} is flown by no hull`),
    works: () => ids(WORKS).filter(k => !caps().some(h => (h.works || []).includes(k))).map(k => `WORKS.${k} is built into no capital ship`),
    welcomes: () => ids(STARCLASS).filter(k => !Object.hasOwn(STARHAB, k)).map(k => noRow('STARHAB', k, 'the star classes')),
    finds: () => ids(PK).filter(k => !(Array.isArray(EXPO[k]) && EXPO[k].length)).map(k => noRow('EXPO', k, 'the planet kinds')),
    magazine: () => ids(WARHEAD).flatMap(w => [`${w}-u`, `${w}-g`]).filter(k => MKINDS.filter(m => m === k).length !== 1).map(k => `MKINDS does not list "${k}" once, a kind of ${String((WARHEAD[k.split('-')[0]] || {}).name).toLowerCase()} missile`),
    orders() {
      const out = [];
      for (const [order, table, what] of [['MSIZES', 'MSIZE', 'the missile sizes'], ['CRAFTORDER', 'CRAFT', 'the hangar craft']])
        for (const k of ids(value(table))) if (value(order).filter(o => o === k).length !== 1) out.push(`${order} has no one place for "${k}", one of ${what}`);
      return out;
    },
    traits() {
      const out = [];
      for (const [k, sp] of rows(SP)) if (MAJOR.includes(sp.id || k)) {
        const t = sp.traits || [];
        if (t.length !== 2) out.push(`SP.${k}.traits has ${t.length} traits, not two`);
        if (t.filter(x => TRAITS[x] && TRAITS[x].etiq).length > 1) out.push(`SP.${k}.traits has more than one etiquette`);
      }
      return out;
    },
    titles() {
      const out = [], list = v => Array.isArray(v) && v.length > 0;
      for (const l of ids(LAW)) for (const m of ids(MORAL)) if (!list(GOVNAMES[l + m])) out.push(noRow('GOVNAMES', l + m, 'the pairings of law and morals'));
      for (const m of ids(MORAL)) if (!list(EMPNAMES[m])) out.push(noRow('EMPNAMES', m, 'the morals'));
      return out;
    }
  };
  // A rule that cannot even run has found something: say so, rather than stop the others.
  const run = rule => { try { return RULES[rule](); } catch (e) { return [`the rule "${rule}" could not be checked: ${e.message}`]; } };
  return {
    read(list) { names = list.filter(n => typeof value(n) !== 'function'); return names; },
    rules: Object.keys(RULES),
    refs: REFS.map(r => ({ in: r.in, every: r.every, of: r.of })),
    run,
    check: () => [...new Set(Object.keys(RULES).flatMap(run))],
    // How much was read: the tables, and the figures and words in them.
    size: () => ({ tables: names.slice(), leaves: leaves(() => { }) }),
    // The row of a table that goes by this name in the game: AUDIT.named('HULLS', 'Kestrel Interceptor').
    named(table, name) {
      const hit = rows(value(table)).find(([, e]) => e && e.name === name);
      if (!hit) throw new Error(`${table} has no row named "${name}"`);
      return hit[1];
    }
  };
})();
