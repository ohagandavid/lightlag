'use strict';
// Keys in square brackets (tests/stories/keys-in-brackets.feature): what its unit test and its steps share.
// A script read as the game's text, and the 24 wordings of the story's table, each with the script it stands in.
const fs = require('fs'), path = require('path');
const acorn = require('acorn'), walk = require('acorn-walk');
const layout = require('./layout');
const { ROOT } = require('./harness');

// A script as the game's text: its comments blanked out, and a hint made with keyHint('F') written as [F].
function code(file) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8'), blank = [];
  acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', onComment: (block, text, start, end) => blank.push([start, end]) });
  let out = src;
  for (const [a, b] of blank.reverse()) out = out.slice(0, a) + ' '.repeat(b - a) + out.slice(b);
  return out.replace(/\$\{keyHint\('([^']+)'\)\}/g, '[$1]');
}

// A wording is written with <place> and the like for what the game works out, and ... never as a regular expression.
const WORDINGS = [
  ['the notice when N picks a place', 'js/flight/actions.js', 'Destination: <place> (<kind>)', 'Nav: <place> (<kind>)'],
  ['the notice when Z finds nothing picked', 'js/flight/pilot.js', 'Choose a destination with [N] or plot a route on the gate map [M].', 'Set a nav target first (N, or plot a route on the map).'],
  ['the notice when J finds no gate in reach', 'js/gui/input/keyboard.js', 'Move closer to a gate to jump.', 'No gate in range.'],
  ['the same notice, aboard a capital ship', 'js/gui/input/keyboard.js', 'Move closer to a gate to jump, or set a hyperdrive target on the gate map [M].', 'No gate in range. Set a hyperdrive target on the gate map (M).'],
  ['the notice when G turns gravitic assist on', 'js/gui/input/keyboard.js', 'Gravitic assist enabled. Gate markers restored.', 'Gravitic assist on: gates marked.'],
  ['the notice when G turns it off', 'js/gui/input/keyboard.js', 'Gravitic assist disabled. Press [G] to restore gate markers.', 'Gravitic assist off. Good luck finding the gates.'],
  ['the notice when she is too fast to dock', 'js/flight/actions.js', 'Too fast to dock. Hold [S] to match speed with a flip and burn or your forward engine.', 'Too fast to dock. Match speed first (S: flip and burn, or your forward engine).'],
  ['the first day\'s notice', 'js/flight/career.js', 'Dock [F] to trade, find contracts, and hear the news. [M] Gate map · [I] Captain’s console', 'Dock (F) to trade, find contracts, and hear the news. Press M for the gate map, I for your ship.'],
  ['the flight view\'s day line, with gravitic assist off', 'js/gui/hud/hud.js', 'Gravitic assist disabled [G]', 'gravitic assist OFF (G)'],
  ['the same line, flying dark', 'js/gui/hud/tactical.js', 'Transponder off [P]', 'TRANSPONDER OFF (P)'],
  ['the flight view\'s hyperdrive line, aboard a capital ship', 'js/gui/hud/hud.js', '· [J] Jump away from gates', '(J away from gates)'],
  ['the flight view\'s missile line', 'js/gui/hud/hud.js', '([X] Fire salvo · [B] Choose missile)', '(X fire, B choose)'],
  ['the docked screen\'s fourth tab at the capital', 'js/gui/panels/dock.js', 'jobs: \'Contracts\'', 'jobs: \'Jobs\''],
  ['the button beside a contract, and on a star system\'s entry', ['js/gui/panels/jobs.js', 'js/gui/panels/encyclopedia.js'], 'Show on gate map', 'Show on the map'],
  ['the gate map\'s heading, close in', 'js/gui/map/draw.js', 'Gate network', 'Gate Network'],
  ['the gate map\'s view button', 'js/gui/map/side.js', '\'Whole galaxy [Tab]\' : \'Gate network [Tab]\'', 'Whole Galaxy (Tab)'],
  ['the gate map\'s hyperdrive button, unlit and lit', 'js/gui/map/side.js', '>Hyperdrive target</button>\' : sbtn(\'hyper\', sid, \'Set hyperdrive target\')', 'Set Hyperdrive Target'],
  ['a gate\'s list of far ends, beside a gate too small for her', 'js/gui/panels/gate.js', '\'Set hyperdrive target\'', 'Hyperdrive target\''],
  ['the title screen\'s button, and that screen\'s heading', 'js/gui/panels/intro.js', '<h2>Advanced world generation</h2>', 'Advanced World Generation'],
  ['the button of the captain\'s papers', 'js/gui/panels/papers.js', 'Continue to dock [Enter]', 'To the dock (Enter)'],
  ['the pause menu\'s button', 'js/gui/panels/menu.js', 'btn(\'help\', \'\', \'How to play\')', 'Controls &'],
  ['the button beside the cheat codes\' box', 'js/gui/panels/menu.js', 'btn(\'cheat\', \'\', \'Apply code [Enter]\')', 'btn(\'cheat\', \'\', \'Enter\')'],
  ['the console\'s heading', 'js/gui/panels/ship.js', '<h2>Captain’s console</h2>', 'Captain\'s console'],
  ['the hint under a gate crossing\'s summary', 'js/gui/panels/gate.js', 'To skip this pause, open the menu [Esc] and turn off “Pause on gate exit” under Settings.', 'Paused. This can be turned off in the menu (Esc), under Settings.']
];
// <place> and <kind> stand for what the game works out: anything up to the next fixed word.
const reading = w => new RegExp(w.split(/<\w+>/).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+?'));

// Every piece of text in a script: each string literal, and each fixed part of a template literal.
function texts(file) {
  const out = [];
  walk.simple(acorn.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'), { ecmaVersion: 'latest', sourceType: 'script' }), {
    Literal(n) { if (typeof n.value === 'string') out.push(n.value); },
    TemplateElement(n) { out.push(n.value.cooked); }
  });
  return out;
}

// The texts that name a key wrongly, as 'file: "where"': in round brackets ('round'), or bare after press, hold, or with ('bare').
function namedWrong(how) {
  const KEY = '(?:[A-Z0-9]|Esc|Escape|Enter|Tab|Space|Shift|Home|[←↑→↓])';
  const re = how === 'round' ? new RegExp(`\\(${KEY}\\)`) : new RegExp(`\\b(?:[Pp]ress|[Hh]old|[Ww]ith) ${KEY}(?![A-Za-z0-9])`);
  const bad = [];
  for (const f of layout.files()) for (const t of texts(f)) {
    const m = t.match(re);
    if (m) bad.push(`${f}: "${t.slice(Math.max(0, m.index - 20), m.index + 30).replace(/\s+/g, ' ')}"`);
  }
  // a key named by the controls in her hands, (${keyName('H')}), comes out of the game in round brackets too
  const made = how === 'round' ? /\(\$\{keyName\([^)]*\)\}/g : /\b(?:[Pp]ress|[Hh]old|[Ww]ith) \$\{keyName\(/g;
  for (const f of layout.files()) for (const m of code(f).matchAll(made)) bad.push(`${f}: "${m[0]}"`);
  return bad;
}
// What is wrong with some of these wordings (all of them when none are given): each must read as given in its script, and its old words must not.
function problems(rows = WORDINGS) {
  const bad = [];
  for (const [where, files, now, was] of rows) {
    const list = [].concat(files), sources = list.map(code);
    list.forEach((f, i) => { if (!reading(now).test(sources[i])) bad.push(`${where}: ${f} does not read "${now}"`); });
    list.forEach((f, i) => { if (reading(was).test(sources[i])) bad.push(`${where}: ${f} still reads "${was}"`); });
  }
  return bad;
}
module.exports = { code, WORDINGS, reading, problems, namedWrong };
