'use strict';
// A small program for tests/unit/fits-in-memory.test.js, which runs it in a process of its own
// (a second record in one process would spoil the first):
//   node play.js '<json>'
// The json says where the record goes and how the worker plays:
//   dir      the folder the record is written to
//   stories  how many games each story loads, as a list: [9, 1] is two stories
//   game     what a game is: the name of a part of the game ('port'), or 'page' for the whole page
//   end      true: storyEnded() after each story, as a worker of a measuring run does
//            false: keep the whole record to the end, as a worker used to
//   measure  true: weigh the process after each story (a forced collection is slow while a record is kept)
//   light    true: play nothing in each game but load it (a test that only counts games is quicker so)
//   ballast  true: each game (a page too) also runs a long script of its own, as a page runs far more code than this program
//            plays, so that a record that is kept grows by a good few MB for each game
//   holdOne  true: one game is made at the start and played again in every story (a step file that keeps a game
//            across stories), which the record must notice: the error is printed as `error` in that story's line
//   naive    true: write and restart the record as storyEnded() does, but leave the compiled scripts
//            as they are (the mistake that makes a record say too much ran); the test uses it to
//            show that it can tell
// Each game is played a little, and played differently from the last, so that only some of the
// scripts, and some of the functions in them, run. After each story it prints a line of JSON:
//   { story, games, written, files, ended, within, mb, error }
// the games loaded so far, the records written so far, the files in the folder now, what
// storyEnded() answered, the records written as each of the story's games was loaded, and the
// MB the process holds after a forced collection (null unless asked).
const fs = require('fs'), path = require('path'), v8 = require('v8'), vm = require('vm'), inspector = require('inspector');
const ROOT = path.join(__dirname, '..', '..', '..');
const { dir, stories, game, end, naive, ballast, light, measure, holdOne } = JSON.parse(process.argv[2]);
const harness = require(path.join(ROOT, 'tests', 'harness'));

// ----- the record, as the test stands in for it when it must not use the game's own -----
const own = { session: null, written: 0 };
const startOwn = () => {
  own.session = new inspector.Session(); own.session.connect();
  own.session.post('Profiler.enable'); own.session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
};
const writeOwn = () => {
  let result; own.session.post('Profiler.takePreciseCoverage', (e, r) => { result = r.result.filter(s => s.url.startsWith('js/')); });
  own.session.post('Profiler.stopPreciseCoverage'); own.session.post('Profiler.disable'); own.session.disconnect();
  if (result.length) fs.writeFileSync(path.join(dir, `own-${own.written++}.json`), JSON.stringify({ result }));
};
let record = null;
if (naive) { fs.mkdirSync(dir, { recursive: true }); startOwn(); process.on('exit', writeOwn); }
else { record = require(path.join(ROOT, 'tests', 'record')); record.keep(dir); }
const written = () => naive ? own.written : record.written();

// ----- what a game does: a little, and a little different each time -----
let played = 0;
const PLAYS = [
  '(() => { genUniverse({ seed: SEED, stars: 120 }); return U.gal.N; })()',
  '(() => { genUniverse({ seed: SEED, stars: 150, type: "elliptical" }); return region(U.start, 3, 400).length; })()',
  '(() => { genUniverse({ seed: SEED, stars: 120, type: "barred", age: "ancient" }); return links(U.start).length; })()',
  '(() => { genUniverse({ seed: SEED, stars: 120, type: "irregular", civ: "sparse" }); return region(U.start, 2, 300).length; })()',
  '(() => { genUniverse({ seed: SEED, stars: 150, type: "lenticular", empires: "common" }); return region(U.start, 4, 900).length; })()'
];
let BALLAST = '';
for (let i = 0; i < 20000; i++) BALLAST += `function f${i}(x) { if (x > ${i}) { return x * 2; } else { return x + ${i}; } } f${i}(${i % 7});\n`;
const hold = holdOne ? harness.part(game, { seed: 99 }) : null;
const playOne = () => {
  const n = played++, code = light ? '1' : PLAYS[n % PLAYS.length].replace(/SEED/g, String(n + 1));
  if (game === 'page') {
    const g = harness.load({ seed: n + 1 });
    g.frames(1 + n % 3);
    if (ballast) g.run(BALLAST);
    g.close();
  } else {
    const g = harness.part(game, { seed: n + 1 });
    g.run(code);
    if (ballast) g.run(BALLAST);
  }
};

// ----- the MB held, after a forced collection -----
v8.setFlagsFromString('--expose_gc'); const collect = vm.runInNewContext('gc'); v8.setFlagsFromString('--no-expose_gc');
const held = async () => { await new Promise(r => setTimeout(r, 5)); collect(); collect(); return Math.round(v8.getHeapStatistics().used_heap_size / 1048576); };

(async () => {
  const files = () => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.json')).length : 0;
  let games = 0, pending = 0;
  for (let story = 0; story < stories.length; story++) {
    const within = [];
    if (hold) hold.run(PLAYS[0].replace(/SEED/g, '99'));
    for (let i = 0; i < stories[story]; i++) { playOne(); games++; pending++; within.push(written()); }
    let ended = null, error = null;
    if (naive) { if (end && pending >= 10) { writeOwn(); startOwn(); pending = 0; ended = true; } else if (end) ended = false; }
    else if (end) { try { ended = await record.storyEnded(); } catch (e) { error = e.message; } }
    if (ended && !naive) pending = 0;
    console.log(JSON.stringify({ story, games, written: written(), files: files(), ended, within, mb: measure ? await held() : null, error }));
  }
})();
