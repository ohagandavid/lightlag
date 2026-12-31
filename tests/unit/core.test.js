'use strict';
// The toolbox (js/core), loaded alone with harness.bare(): the finer checks behind the stories
// in tests/stories/the-toolbox.feature. A galaxy is rebuilt from its seed every time a career is
// loaded, so what the seeded dice and the hashes give is pinned here, number for number; the
// rest is checked against its definition, or against a second way of working the same answer.
const test = require('node:test'), assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const { bare } = require('../harness'), layout = require('../layout');
const { code } = require('../wordings');

const core = opts => bare(['core'], opts);
const mean = v => v.reduce((a, b) => a + b, 0) / v.length;
const variance = v => { const m = mean(v); return mean(v.map(x => (x - m) ** 2)); };
const near = (got, want, slack, what) => assert.ok(Math.abs(got - want) <= slack, `${what}: ${got}, expected ${want} give or take ${slack}`);

// Every name js/core declares. A new tool belongs in this list, and in a test below.
const TOOLS = {
  'js/core/maths.js': ['TAU', 'clamp', 'lerp', 'hyp', 'angNorm', 'polar', 'dist3', 'hslHex'],
  'js/core/random.js': ['hashStr', 'hash32', 'RNG', 'R', 'gauss', 'poisson'],
  'js/core/text.js': ['fmt', 'fmtBig', 'esc', 'cap', 'ROMAN', 'SYL', 'genName', 'ago', 'article', 'aan', 'plural'],
  'js/core/state.js': ['AU', 'DAY_SEC', 'U', 'G'],
  'js/core/notices.js': ['NOTICES', 'listen', 'announce', 'sfx']
};

test('the toolbox stands alone, and every tool in it is tested here', () => {
  const g = core();
  assert.deepEqual([...g.scripts].sort(), Object.keys(TOOLS).sort(), 'the scripts of js/core');
  for (const f of g.scripts) assert.deepEqual(layout.read(f).declares.sort(), [...TOOLS[f]].sort(), `${f} declares a tool with no test: add it to TOOLS and test it`);
  for (const n of ['document', 'window', 'localStorage', 'setTimeout', 'CATALOG', 'UI']) assert.equal(g.run(`typeof ${n}`), 'undefined', n);
  assert.deepEqual(g.run('[U, G, AU > 0, DAY_SEC > 0, Object.keys(NOTICES).length]'), [null, null, true, true, 0], 'no galaxy, no career, and nobody listening yet');
});

// ---------- seeded dice ----------
test('seeded dice deal the numbers they have always dealt', () => {
  const deal = core().play(() => [0, 1, 21, 4294967295].map(s => { const r = RNG(s); return [r.f(), r.f(), r.f()]; }));
  assert.deepEqual(deal, [
    [0.26642920868471265, 0.0003297457005828619, 0.2232720274478197],
    [0.6270739405881613, 0.002735721180215478, 0.5274470399599522],
    [0.4322912215720862, 0.4470290595199913, 0.2832840313203633],
    [0.8964226141106337, 0.189478256739676, 0.7156526781618595]]);
});

test('a seed is read as a whole number of 32 bits, and each set of dice keeps its own place', () => {
  const r = core().play(() => {
    const first = s => RNG(s).f(), a = RNG(21), b = RNG(21), apart = [];
    for (let i = 0; i < 6; i++) { apart.push(a.f()); if (i % 2) apart.push(b.f()); } // b is thrown half as often
    const alone = RNG(21), six = Array.from({ length: 6 }, () => alone.f());
    return { same: [first(21.9), first(4294967296 + 21), first('21')].map(v => v === first(21)), wraps: first(-1) === first(4294967295), differs: first(22) !== first(21), apart, six };
  });
  assert.deepEqual(r.same, [true, true, true]); assert.ok(r.wraps && r.differs);
  assert.deepEqual(r.apart.filter((_, i) => i % 3 !== 2), r.six, 'the first set deals its six in order, whatever the second does');
  assert.deepEqual(r.apart.filter((_, i) => i % 3 === 2), r.six.slice(0, 3), 'the second set deals the same numbers at its own pace');
});

test('the dice deal evenly from 0 up to 1, with no pattern from one throw to the next', () => {
  const v = core().play(() => { const r = RNG(21); return Array.from({ length: 100000 }, () => r.f()); });
  assert.ok(v.every(x => x >= 0 && x < 1));
  const tenths = new Array(10).fill(0); for (const x of v) tenths[Math.floor(x * 10)]++;
  for (const n of tenths) near(n, 10000, 300, 'throws in a tenth of the span');
  near(mean(v), 0.5, 0.005, 'the mean'); near(variance(v), 1 / 12, 0.002, 'the variance');
  near(mean(v.slice(1).map((x, i) => (x - 0.5) * (v[i] - 0.5))) * 12, 0, 0.01, 'the link between one throw and the next');
});

test('each kind of draw throws the dice a fixed number of times', () => {
  // a draw that took more or fewer throws would shift everything made after it in a galaxy
  const used = core().play(() => {
    const used = draw => { const r = RNG(21); draw(r); const next = r.f(), s = RNG(21); for (let k = 0; k < 60; k++) if (s.f() === next) return k; return -1; };
    return {
      f: used(r => r.f()), range: used(r => r.range(1, 2)), int: used(r => r.int(1, 6)), pick: used(r => r.pick([1, 2, 3])), chance: used(r => r.chance(0.5)),
      wpick: used(r => r.wpick({ a: 1, b: 2 })), shuffleOfFive: used(r => r.shuffle([1, 2, 3, 4, 5])), shuffleOfOne: used(r => r.shuffle([1])),
      gauss: used(r => gauss(r)), poissonOfNone: used(r => poisson(r, 0)), poissonOfMany: used(r => poisson(r, 100))
    };
  });
  assert.deepEqual(used, { f: 1, range: 1, int: 1, pick: 1, chance: 1, wpick: 1, shuffleOfFive: 4, shuffleOfOne: 0, gauss: 2, poissonOfNone: 0, poissonOfMany: 2 });
});

test('range, int, pick, and chance keep to what was asked', () => {
  const r = core().play(() => {
    const r = RNG(5), n = 20000, many = draw => Array.from({ length: n }, draw), tally = v => { const t = {}; for (const k of v) t[k] = (t[k] || 0) + 1; return t; };
    const range = many(() => r.range(-3, 2));
    return {
      range: [Math.min(...range), Math.max(...range), range.reduce((a, b) => a + b, 0) / n], flat: [r.range(2, 2), r.int(3, 3)],
      int: tally(many(() => r.int(-2, 2))), pick: tally(many(() => r.pick(['ore', 'ice']))), one: r.pick(['only']), none: r.pick([]) === undefined,
      chance: [0, 0.1, 0.9, 1].map(p => many(() => r.chance(p)).filter(Boolean).length / n)
    };
  });
  assert.ok(r.range[0] >= -3 && r.range[0] < -2.99 && r.range[1] < 2 && r.range[1] > 1.99, `range drew from ${r.range[0]} to ${r.range[1]}`);
  near(r.range[2], -0.5, 0.05, 'the mean of a range from -3 to 2');
  assert.deepEqual(r.flat, [2, 3], 'a range or a whole number with no room gives its one value');
  assert.deepEqual(Object.keys(r.int).sort(), ['-1', '-2', '0', '1', '2'], 'a whole number from -2 to 2 includes both ends');
  for (const n of Object.values(r.int)) near(n, 4000, 250, 'times each whole number came up');
  near(r.pick.ore, 10000, 300, 'picks of the first of two'); assert.equal(r.one, 'only'); assert.ok(r.none, 'a pick from an empty list is nothing');
  assert.equal(r.chance[0], 0); near(r.chance[1], 0.1, 0.01, 'a chance of 0.1'); near(r.chance[2], 0.9, 0.01, 'a chance of 0.9'); assert.equal(r.chance[3], 1);
});

test('a shuffle moves the list it was given, and a weighted pick follows the weights', () => {
  const r = core().play(() => {
    const r = RNG(5), list = ['a', 'b', 'c', 'd', 'e', 'f'], back = r.shuffle(list), t = {};
    for (let i = 0; i < 20000; i++) { const k = r.wpick({ ore: 1, ice: 2, none: 0, gas: 5 }); t[k] = (t[k] || 0) + 1; }
    const firsts = {}; for (let i = 0; i < 12000; i++) { const k = r.shuffle([1, 2, 3])[0]; firsts[k] = (firsts[k] || 0) + 1; }
    return { same: back === list, list, small: [r.shuffle([]), r.shuffle(['x'])], t, firsts, only: r.wpick({ only: 0.001 }), unweighted: r.wpick({ a: 0, b: 0 }), empty: r.wpick({}) === undefined };
  });
  assert.ok(r.same, 'the shuffled list is the list that was given'); assert.deepEqual([...r.list].sort(), ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.notDeepEqual(r.list, ['a', 'b', 'c', 'd', 'e', 'f']); assert.deepEqual(r.small, [[], ['x']]);
  for (const n of Object.values(r.firsts)) near(n, 4000, 250, 'times each of three came first');
  assert.deepEqual(Object.keys(r.t).sort(), ['gas', 'ice', 'ore'], 'a weight of 0 is never picked');
  near(r.t.ore, 2500, 200, 'weight 1 of 8'); near(r.t.ice, 5000, 250, 'weight 2 of 8'); near(r.t.gas, 12500, 300, 'weight 5 of 8');
  assert.equal(r.only, 'only'); assert.equal(r.unweighted, 'a', 'with no weight anywhere, the first'); assert.ok(r.empty);
});

test('the game\'s everyday dice are a set like any other, thrown from the clock', () => {
  const everyday = seed => core({ seed }).run('[R.f(), R.int(1, 6), R.pick(["a", "b"]), Object.keys(R).sort().join() === Object.keys(RNG(1)).sort().join()]');
  const a = everyday(5), b = everyday(5), c = everyday(6);
  assert.ok(a[0] >= 0 && a[0] < 1 && a[1] >= 1 && a[1] <= 6 && ['a', 'b'].includes(a[2]) && a[3]);
  assert.deepEqual(a, b, 'a test that fixes the clock and Math.random gets the same throws every run'); assert.notEqual(a[0], c[0]);
});

// ---------- hashes ----------
test('hashStr is FNV-1a, 32 bits wide, over the characters of the string', () => {
  // a second way of working it, in whole numbers too big to overflow
  const fnv = s => { let h = 2166136261n; for (let i = 0; i < s.length; i++) h = ((h ^ BigInt(s.charCodeAt(i))) * 16777619n) & 0xffffffffn; return Number(h); };
  const words = ['', 'a', 'b', 'foobar', 'Lightlag', 'Wren Skiff', '21', 'é', '日本', '🚀', 'x'.repeat(500), 'cell 3.-4.1'];
  assert.deepEqual(core().play(list => list.map(hashStr), words), words.map(fnv));
  assert.deepEqual(['', 'a', 'foobar'].map(fnv), [0x811c9dc5, 0xe40c292c, 0xbf9cf968], 'the published FNV-1a values');
});

test('hash32 gives the numbers it has always given', () => {
  const h = core().play(() => [hash32(), hash32(''), hash32('', ''), hash32('Lightlag'), hash32(21, 'gate', 3), hash32('a', 'b'), hash32('b', 'a'), hash32(1, 2, 3), hash32('1.2.3'), hash32(21, 'c', '0.0.0')]);
  assert.deepEqual(h, [723595804, 2482659017, 97422820, 970062011, 696325041, 649081102, 3086954153, 950010408, 294157543, 491954460]);
  assert.equal(new Set(h).size, h.length, 'the order of the words, and where one ends and the next begins, both count');
});

test('hash32 scatters neighbours: no two cells alike, and half the bits change from one to the next', () => {
  const r = core().play(() => {
    const seen = new Set(), bits = x => { let c = 0; while (x) { c += x & 1; x >>>= 1; } return c; };
    let cells = 0, flips = 0, whole = true;
    for (let x = -20; x < 20; x++) for (let y = -20; y < 20; y++) for (let z = -6; z < 7; z++) { const h = hash32(21, 'c', x + '.' + y + '.' + z); seen.add(h); cells++; whole = whole && Number.isInteger(h) && h >= 0 && h <= 4294967295; }
    for (let i = 0; i < 4000; i++) flips += bits(hash32('sys', i) ^ hash32('sys', i + 1));
    return { cells, different: seen.size, whole, flips: flips / 4000, sameAsText: hash32(7, 1.5, true) === hash32('7', '1.5', 'true') };
  });
  assert.equal(r.different, r.cells, `${r.cells} neighbouring cells of a galaxy, each with its own hash`); assert.ok(r.whole && r.sameAsText);
  near(r.flips, 16, 0.5, 'bits of 32 that change between neighbours');
});

// ---------- scattered things ----------
test('bell-curve draws are standard normal, and never run off to infinity', () => {
  const r = core().play(() => { const r = RNG(21); return { v: Array.from({ length: 50000 }, () => gauss(r)), ends: [gauss({ f: () => 0 }), gauss({ f: () => 1 - 2 ** -32 })] }; });
  near(mean(r.v), 0, 0.02, 'the mean'); near(variance(r.v), 1, 0.03, 'the variance');
  const within = k => r.v.filter(x => Math.abs(x) < k).length / r.v.length;
  near(within(1), 0.6827, 0.01, 'the share within 1'); near(within(2), 0.9545, 0.005, 'the share within 2');
  near(r.v.filter(x => x > 0).length / r.v.length, 0.5, 0.01, 'the share above 0');
  assert.equal(r.ends[0], 0); near(r.ends[1], 6.66, 0.01, 'the farthest draw the dice can give');
  [-1.0056982742621055, -0.6032797099373222, 0.8859064986709441, -1.1439776704615723].forEach((want, i) => near(r.v[i], want, 1e-12, `draw ${i + 1} from seed 21, as it has always been`));
});

test('poisson counts have the mean, the spread, and the share of zeroes of the real thing', () => {
  const lams = [0.5, 2, 4, 39, 41, 400]; // 40 is where it turns from counting to a bell-curve estimate
  const r = core().play(lams => lams.map(lam => { const r = RNG(7); return Array.from({ length: 20000 }, () => poisson(r, lam)); }), lams);
  lams.forEach((lam, i) => {
    const v = r[i];
    assert.ok(v.every(k => Number.isInteger(k) && k >= 0), `whole counts at ${lam}`);
    near(mean(v) / lam, 1, 0.03, `the mean at ${lam}`); near(variance(v) / lam, 1, 0.05, `the variance at ${lam}`);
    near(v.filter(k => k === 0).length / v.length, Math.exp(-lam), 0.01, `the share of zeroes at ${lam}`);
  });
});

test('poisson counts are the ones a seed has always given, and nothing comes of nothing', () => {
  const r = core().play(() => {
    const r = RNG(21), counts = (n, lam) => Array.from({ length: n }, () => poisson(r, lam));
    return { few: counts(8, 4), dozen: counts(6, 12), forty: counts(4, 40), justOver: counts(4, 40.5), many: counts(4, 100), none: [0, -1, -100].map(lam => poisson(r, lam)), sure: poisson({ f: () => 0 }, 3) };
  });
  assert.deepEqual(r, { few: [4, 5, 3, 4, 4, 6, 4, 8], dozen: [10, 10, 8, 11, 10, 13], forty: [42, 60, 30, 42], justOver: [41, 32, 47, 43], many: [92, 106, 86, 103], none: [0, 0, 0], sure: 0 });
});

// ---------- numbers and words ----------
test('fmt writes a whole number with commas, and still shows a slip as a slip', () => {
  const cases = [[0, '0'], [0.4, '0'], [0.5, '1'], [-0.4, '0'], [-0.5, '0'], [-0.6, '-1'], [7, '7'], [999, '999'], [999.5, '1,000'], [1000, '1,000'], [12345.6, '12,346'],
    [-1234.4, '-1,234'], [1234567.4, '1,234,567'], [1e12, '1,000,000,000,000'], ['12.6', '13'], [NaN, 'NaN'], [undefined, 'NaN']];
  assert.deepEqual(core().run(`[${cases.map(c => c[0] === undefined ? 'undefined' : typeof c[0] === 'string' ? JSON.stringify(c[0]) : String(c[0])).join()}].map(fmt)`), cases.map(c => c[1]));
});

test('fmtBig rounds into words: never "1000 thousand", never far from the number, never out of order', () => {
  const g = core(), UNIT = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
  const cases = [[0, '0'], [1, '1'], [999, '999'], [999.4, '999'], [999.5, '1 thousand'], [1000, '1 thousand'], [1049, '1 thousand'], [1050, '1.1 thousand'], [9940, '9.9 thousand'], [9960, '10 thousand'],
    [12345, '12 thousand'], [99499, '99 thousand'], [99500, '100 thousand'], [250000, '250 thousand'], [999499, '999 thousand'], [999500, '1 million'], [999999, '1 million'], [1e6, '1 million'],
    [3e6, '3 million'], [999.6e6, '1 billion'], [2.5e9, '2.5 billion'], [4e11, '400 billion'], [999999999999, '1 trillion'], [1e12, '1 trillion'], [3.2e12, '3.2 trillion'], [9.994e14, '999 trillion'], [1e15, '1,000 trillion'], [2.5e16, '25,000 trillion']];
  assert.deepEqual(g.play(list => list.map(fmtBig), cases.map(c => c[0])), cases.map(c => c[1]));
  // every size from 1 to a thousand trillion, about 1% apart
  const ns = []; for (let n = 1; n < 1e15; n *= 1.011) ns.push(n);
  const words = g.play(list => list.map(fmtBig), ns), back = w => { const [num, unit] = w.split(' '); return +num.replace(/,/g, '') * (unit ? UNIT[unit] : 1); };
  let last = 0;
  ns.forEach((n, i) => {
    const w = words[i], v = back(w);
    assert.match(w, /^\d{1,3}$|^(\d{1,3}|\d\.\d) (thousand|million|billion|trillion)$/, `${n} is written "${w}"`);
    if (n < 999.5) assert.equal(w, String(Math.round(n)), `${n}`); else assert.ok(Math.abs(v - n) <= n * 0.05, `${n} is written "${w}", more than 5% off`);
    assert.ok(v >= last, `"${w}" for ${n} reads as less than the number before it`); last = v;
  });
});

test('ago tells an age in whole days', () => {
  const cases = [[-3, 'today'], [0, 'today'], [0.49, 'today'], [0.5, '1 day ago'], [1, '1 day ago'], [1.49, '1 day ago'], [1.5, '2 days ago'], [13, '13 days ago'], [999.4, '999 days ago'], [1400, '1,400 days ago'], [36525, '36,525 days ago']];
  assert.deepEqual(core().play(list => list.map(ago), cases.map(c => c[0])), cases.map(c => c[1]));
});

// ---------- "a" and "an", and a count of one (tests/stories/the-right-word.feature, rules 1, 2, and 5) ----------
// article(word) is "a" or "an", and aan(word) is that and a space before the word, as it was given:
// aan("iron-age") is "an iron-age", and aan("1,800") is "a 1,800". plural(n, one, many) is the count, a space,
// and the noun: "1 day", "0 days", "2 days"; many is for a noun that does not add an "s" ("1 person", "2 people").
// A tool of js/core declares no name of its own beyond these three: its helpers stay inside it.
test('A word or a number takes "an" when it is said with a vowel sound first, as 8, 11, 18, 8,400, 11,500, 18,000, hour, iron-age, and X-class are, and "a" when it is not, as 1, 110, 1,800, one-way, uranium, and Union are', () => {
  const AN = ['8', '11', '18', '8,400', '11,500', '18,000', 'hour', 'iron-age', 'X-class',
    // the numbers go by how they are said: eight, eleven, eighteen, and the eighties, eight hundreds, eight and eleven millions
    '80', '85', '88', '800', '811', '8,000', '8400', '18000', '11,000,000', '8,000,000', '18,500', '800,000',
    // the words go by their sound, and not by their first letter
    'honest', 'honour', 'heir', 'ancient spiral galaxy', 'Atlas Freighter', 'engineer', 'ore barge', 'umbrella', 'ounce', 'onyx', 'ugly', 'under',
    // a letter said with a vowel sound: ef, em, el, en, ar, ess, ex, and the vowels themselves
    'F-type', 'M-class', 'L-class', 'N-class', 'S-type', 'X-ray', 'A-class', 'O-type', 'R-class'];
  const A = ['1', '110', '1,800', 'one-way', 'uranium', 'Union', '0', '2', '7', '9', '12', '13', '19', '70', '100', '180', '1,000', '1,100', '1,180', '1,000,000', '1,800,000', '100,000', '12,000',
    'stone-age', 'hotel', 'hat', 'European', 'one', 'once', 'unit', 'usual', 'universe', 'user', 'Kestrel Interceptor', 'K-class', 'G-type', 'B-class', 'U-boat', 'D-class', 'Kesh'];
  const g = core();
  const said = g.play((an, a) => ({ an: an.map(w => [article(w), aan(w)]), a: a.map(w => [article(w), aan(w)]) }), AN, A);
  const wrong = [];
  AN.forEach((w, i) => { if (said.an[i][0] !== 'an' || said.an[i][1] !== `an ${w}`) wrong.push(`${w}: ${said.an[i]}, expected "an"`); });
  A.forEach((w, i) => { if (said.a[i][0] !== 'a' || said.a[i][1] !== `a ${w}`) wrong.push(`${w}: ${said.a[i]}, expected "a"`); });
  assert.deepEqual(wrong, []);
});

test('0 scripts in js/ write "a" or "an" themselves right before a name or a number that they put into a sentence', () => {
  assert.ok(layout.files().length > 100, 'the scripts of js/ were found');
  // what a script writes before a name or a number it puts in: "a ${name}", 'a ' + name, ['a ', link], and a choice of 'an' or 'a'
  const ways = [
    /\b[Aa]n? (<[^>\n]*>)*\$\{/, // a ${...} and an <b>${...}
    /['"`][^'"`\n]*\b[Aa]n? ['"`]\s*[+,]/, // 'a ' + name and ['a ', name]
    /\?\s*['"]an?['"]\s*:\s*['"]an?['"]/, // test ? 'an' : 'a'
    /\$\{[^}\n]*\?\s*['"]an?['"]\s*:\s*['"]an?['"]/,
    /\b[Aa]n? %[A-Z]/ // 'a %S'.replace('%S', name): the catalogues' own placeholders
  ];
  const found = [];
  for (const f of layout.files()) code(f).split('\n').forEach((line, i) => { if (ways.some(w => w.test(line))) found.push(`${f}:${i + 1}: ${line.trim().slice(0, 110)}`); });
  assert.deepEqual(found, [], 'places that write "a" or "an" before a name or number, where the toolbox\'s aan() or article() should');
});

test('A count of exactly 1 is followed by the singular ("1 day"), and every other count by the plural ("0 days", "2 days")', () => {
  const g = core();
  const cases = [[1, 'day', '1 day'], [0, 'day', '0 days'], [2, 'day', '2 days'], [3, 'jump', '3 jumps'], [11, 'stop', '11 stops'], [100, 'ration', '100 rations'],
    [1, 'cryobed module', '1 cryobed module'], [2, 'cryobed module', '2 cryobed modules'], [1.5, 'day', '1.5 days'], [0.5, 'day', '0.5 days'], [12, 'berth', '12 berths'],
    [1, 'stargazer', '1 stargazer'], [2, 'stargazer', '2 stargazers'], [1, 'passenger', '1 passenger']];
  assert.deepEqual(g.play(list => list.map(([n, w]) => plural(n, w)), cases), cases.map(c => c[2]));
  // a noun that does not add an "s" says its plural as the third word
  assert.deepEqual(g.play(() => [plural(1, 'person', 'people'), plural(2, 'person', 'people'), plural(0, 'person', 'people'), plural(1, 'people', 'peoples'), plural(5, 'people', 'peoples')]),
    ['1 person', '2 people', '0 people', '1 people', '5 peoples']);
  // it is a tool of the toolbox now, with the count of the flight's own gone: the part of the game that held it loads, and says the same
  assert.equal(layout.read('js/flight/navigation.js').declares.includes('plural'), false, 'js/flight/navigation.js no longer declares plural: it is in js/core');
});

test('esc changes five characters and nothing else, and what it writes reads back as what it was given', () => {
  const g = core(), CODES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const every = Array.from({ length: 0x3000 - 9 }, (_, i) => String.fromCharCode(i + 9)).join('');
  assert.equal(g.play(s => esc(s), every), every.replace(/[&<>"']/g, c => CODES[c]));
  assert.deepEqual(g.run('[esc(42), esc(-1.5), esc(true), esc(null), esc(undefined), esc(""), esc("&amp;")]'), ['42', '-1.5', 'true', 'null', 'undefined', '', '&amp;amp;']);
  // a real page: awkward strings, written as text and as an attribute in either kind of quote
  const awkward = ['<script>alert(1)</script>', '" onmouseover="x()', "' onclick='x()", '</p></div><b>out</b>', '&lt;b&gt; &amp;amp; &#39; &quot;', 'a<b>c&d"e\'f', '<!-- --> <![CDATA[x]]>', 'Tom & Jerry\'s "Ship" <3'];
  const pieces = ['<', '>', '&', '"', "'", '/', '=', ' ', 'a', 'p', '!', '-', ';', '#', 'lt', 'amp', 'script'];
  const made = g.play((pieces, n) => { const r = RNG(21); return Array.from({ length: n }, () => Array.from({ length: r.int(1, 12) }, () => r.pick(pieces)).join('')); }, pieces, 300);
  const texts = awkward.concat(made), escaped = g.play(list => list.map(esc), texts);
  const doc = new JSDOM('<div id="d"></div>').window.document, d = doc.getElementById('d');
  texts.forEach((t, i) => {
    const e = escaped[i];
    d.innerHTML = `<p>${e}</p><p title="${e}">x</p><p title='${e}'>y</p>`;
    assert.equal(d.querySelectorAll('*').length, 3, `"${t}" added an element`);
    assert.deepEqual([d.children[0].textContent, d.children[1].getAttribute('title'), d.children[2].getAttribute('title')], [t, t, t]);
    assert.deepEqual([...d.children].map(p => p.attributes.length), [0, 1, 1], `"${t}" added an attribute`);
  });
});

test('names: a capital letter, numerals to ten, and two or three syllables', () => {
  const g = core(), roman = n => [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((s, [v, w]) => { while (n >= v) { s += w; n -= v; } return s; }, '');
  assert.deepEqual(g.run('["wren", "Wren", "wREN", "", "é", "9 lives"].map(cap)'), ['Wren', 'Wren', 'WREN', '', 'É', '9 lives']);
  assert.deepEqual(g.run('ROMAN'), Array.from({ length: 10 }, (_, i) => roman(i + 1)), 'planets are numbered I to X');
  const syl = g.run('SYL');
  assert.ok(syl.length >= 40 && new Set(syl).size === syl.length && syl.every(s => /^[a-z]{2,3}$/.test(s)), 'the syllables are each two or three small letters, none twice');
  const r = g.play(() => {
    const count = seed => { const r = RNG(seed), name = genName(r), next = r.f(), s = RNG(seed); for (let k = 0; k < 9; k++) if (s.f() === next) return [name, k - 1]; };
    const dice = RNG(21); return { made: Array.from({ length: 4000 }, (_, i) => count(i + 1)), first: [genName(dice), genName(dice), genName(dice)] };
  });
  assert.deepEqual(r.first, ['Zanan', 'Morul', 'Uxzangol']);
  for (const [name, n] of r.made) {
    assert.ok(n === 2 || n === 3, `${name} has ${n} syllables`);
    assert.match(name, /^[A-Z][a-z]+$/); assert.ok(name.length >= 2 * n && name.length <= 3 * n, `${name} is ${n} syllables long`);
  }
  near(r.made.filter(m => m[1] === 2).length / r.made.length, 0.6, 0.03, 'the share of names with two syllables');
});

// ---------- a little maths ----------
test('clamp, lerp, hyp, polar, and dist3 give the textbook answers', () => {
  const g = core(), r = g.play(() => ({
    tau: TAU, clamp: [clamp(5, 0, 3), clamp(-1, 0, 3), clamp(2, 0, 3), clamp(0, 0, 3), clamp(3, 0, 3), clamp(-7, -5, -2), clamp(3.01, 0, 3), clamp(-0.01, 0, 3)],
    lerp: [lerp(10, 20, 0), lerp(10, 20, 1), lerp(10, 20, 0.25), lerp(20, 10, 0.25), lerp(10, 20, 1.5), lerp(-4, 4, 0.5)],
    hyp: [hyp(3, 4), hyp(-5, 12), hyp(0, 0)], dist: [dist3({ x: 0, y: 0, z: 0 }, { x: 1, y: 2, z: 2 }), dist3({ x: 1, y: 2, z: 2 }, { x: 0, y: 0, z: 0 }), dist3({ x: -1, y: 5, z: 2 }, { x: 2, y: 1, z: 14 }), dist3({ x: 4, y: 4, z: 4 }, { x: 4, y: 4, z: 4 })],
    polar: [0, 1, 2, 3, 4, 5, 6].map(a => { const p = polar(2.5, a); return [hyp(p.x, p.y), Math.atan2(p.y, p.x) - angNorm(a)]; }), east: polar(3, 0)
  }));
  assert.equal(r.tau, 2 * Math.PI);
  assert.deepEqual(r.clamp, [3, 0, 2, 0, 3, -5, 3, 0]); assert.deepEqual(r.lerp, [10, 20, 12.5, 17.5, 25, 0]);
  assert.deepEqual(r.hyp, [5, 13, 0]); assert.deepEqual(r.dist, [3, 3, 13, 0]); assert.deepEqual(r.east, { x: 3, y: 0 });
  for (const [rad, turn] of r.polar) { near(rad, 2.5, 1e-12, 'how far out the point is'); near(turn, 0, 1e-12, 'which way the point lies'); }
});

test('angNorm brings any angle within half a turn either way, pointing the same way', () => {
  const angles = []; for (let a = -40; a <= 40; a += 0.37) angles.push(a);
  const out = core().play(list => list.map(angNorm), angles.concat([0, Math.PI, -Math.PI, 3 * Math.PI, -3 * Math.PI, 7, -7]));
  angles.forEach((a, i) => {
    assert.ok(out[i] >= -Math.PI && out[i] <= Math.PI, `${a} came back as ${out[i]}`);
    near(Math.sin(out[i]), Math.sin(a), 1e-9, `the sine of ${a}`); near(Math.cos(out[i]), Math.cos(a), 1e-9, `the cosine of ${a}`);
  });
  const [zero, half, backHalf, , , seven, backSeven] = out.slice(angles.length);
  assert.deepEqual([zero, half, backHalf], [0, Math.PI, -Math.PI], 'an angle already within half a turn is left as it is');
  near(seven, 7 - 2 * Math.PI, 1e-12, '7 radians'); assert.equal(backSeven, -seven);
});

test('hslHex makes the web colour a browser would, for every hue the game mixes', () => {
  // a second way of working it: the chroma method from the CSS colour specification
  const rgb = (h, s, l) => {
    s /= 100; l /= 100; const c = (1 - Math.abs(2 * l - 1)) * s, hp = (h % 360) / 60, x = c * (1 - Math.abs(hp % 2 - 1)), m = l - c / 2;
    return [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(hp) % 6].map(v => (v + m) * 255);
  };
  const g = core(), grid = [];
  for (let h = 0; h <= 360; h += 7) for (const s of [0, 35, 60, 100]) for (const l of [0, 8, 14, 50, 65, 72, 100]) grid.push([h, s, l]);
  const hex = g.play(list => list.map(c => hslHex(...c)), grid);
  grid.forEach((c, i) => {
    assert.match(hex[i], /^#[0-9a-f]{6}$/, `hsl(${c}) is ${hex[i]}`);
    const got = [1, 3, 5].map(k => parseInt(hex[i].slice(k, k + 2), 16));
    rgb(...c).forEach((want, k) => assert.ok(Math.abs(got[k] - want) <= 0.5 + 1e-9, `hsl(${c}) is ${hex[i]}, where ${rgb(...c).map(Math.round)} was expected`));
  });
  assert.deepEqual(g.run('[hslHex(0, 100, 50), hslHex(60, 100, 50), hslHex(120, 100, 50), hslHex(180, 100, 25), hslHex(240, 100, 50), hslHex(360, 100, 50), hslHex(210, 50, 40), hslHex(77, 0, 100), hslHex(77, 100, 0)]'),
    ['#ff0000', '#ffff00', '#00ff00', '#008080', '#0000ff', '#ff0000', '#336699', '#ffffff', '#000000']);
});

// ---------- the notice board ----------
test('the notice board tells each listener, in the order they signed up, exactly what was posted', () => {
  const r = core().play(() => {
    const heard = [], place = { id: 'cap-1' }, twice = (...a) => heard.push(['twice', ...a]);
    listen('docked', (...a) => heard.push(['first', ...a])); listen('away', (...a) => heard.push(['away', ...a]));
    listen('docked', (loc, berth) => heard.push(['second', loc === place, berth])); listen('docked', twice); listen('docked', twice);
    const gave = [announce('docked', place, 7), announce('nobody-listens', 1), announce('away')];
    return { heard, gave: gave.map(v => v === undefined), listening: Object.keys(NOTICES).sort() };
  });
  assert.deepEqual(r.heard, [['first', { id: 'cap-1' }, 7], ['second', true, 7], ['twice', { id: 'cap-1' }, 7], ['twice', { id: 'cap-1' }, 7], ['away']]);
  assert.deepEqual(r.gave, [true, true, true], 'posting a notice gives nothing back');
  assert.deepEqual(r.listening, ['away', 'docked'], 'posting to nobody signs nobody up');
});

test('a sound is posted as a notice, and every game starts with a clean board', () => {
  const g = core(), heard = g.play(() => { const heard = []; listen('sound', (...a) => heard.push(a)); sfx('dock'); sfx('cash'); return heard; });
  assert.deepEqual(heard, [['dock'], ['cash']]);
  assert.deepEqual(core().run('(sfx("dock"), Object.keys(NOTICES))'), [], 'a sound with no audio listening is no trouble, and another game hears none of it');
});
