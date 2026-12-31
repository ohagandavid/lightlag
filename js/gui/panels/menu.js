'use strict';
// GUI: the pause menu, saves, settings, cheat codes, and help.
UI.menu = function () {
  let has = false; try { has = !!localStorage.getItem(SAVE_KEY); } catch (e) { }
  UI.show(`<div class="dock small"><header class="dh"><div><h2>Paused</h2><p>Day ${G.day.toFixed(1)} · ${esc(SYS(G.sys).name)}</p></div></header><section class="body menu-b">
    ${btn('closeany', '', 'Resume', false, 'big')}${btn('help', '', 'How to play')}${btn('save', '', 'Save game')}${btn('loadgame', '', 'Load last save', !has)}
    ${btn('export', '', 'Export save as text')}${btn('import', '', 'Import save from text')}${btn('newgame', '', 'New game')}
    <h3>Settings</h3>${btn('mute', '', AUDIO.muted ? 'Sound: off' : 'Sound: on')}
    ${btn('difficulty', '', `Difficulty: ${diff().name}`)}
    ${btn('gatepause', '', `Pause on gate exit: ${GATEPAUSE.on ? 'on' : 'off'}`)}
    ${graphicsControl()}
    <h3>Cheat codes</h3><div class="cheat"><input id="cheat" type="text" autocomplete="off" spellcheck="false" placeholder="e.g. credits 500000, hull atlas, weapon plasma">${btn('cheat', '', 'Apply code [Enter]')}</div><div id="cheatout">${G.cheated ? '<p class="hint">This career has used cheat codes.</p>' : ''}</div>
    <div id="io"></div></section></div>`, 'menu', 'menu');
  const box = $panel.querySelector('#cheat'); if (box) box.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ACT.cheat(); } });
};
ACT.loadgame = () => { if (loadGame()) UI.close(); };
ACT.export = () => { const t = btoa(unescape(encodeURIComponent(JSON.stringify(G)))); $panel.querySelector('#io').innerHTML = `<p class="hint">Copy this text somewhere safe. Paste it into Import on any machine.</p><textarea readonly rows="5">${t}</textarea>${btn('copy', '', 'Copy')}`; };
ACT.copy = () => { const ta = $panel.querySelector('textarea'); ta.select(); navigator.clipboard && navigator.clipboard.writeText(ta.value).then(() => UI.toast('Copied.'), () => UI.toast('Select the text and copy it manually.')); };
ACT.import = () => { $panel.querySelector('#io').innerHTML = `<textarea rows="5" placeholder="Paste exported save text"></textarea>${btn('doimport', '', 'Load this save')}`; };
ACT.doimport = () => { try { const t = $panel.querySelector('textarea').value.trim(); const g = JSON.parse(decodeURIComponent(escape(atob(t)))); applySave(g); UI.close(); UI.toast('Save imported.'); persistLoadedCareer(); } catch (e) { UI.toast(saveError(e, 'That doesn\'t look like a Lightlag save.')); } };
ACT.mute = () => { setSound(AUDIO.muted); UI.menu(); };
ACT.gatepause = () => { GATEPAUSE.on = !GATEPAUSE.on; try { localStorage.setItem('lightlag.gatepause', GATEPAUSE.on ? '1' : '0'); } catch (e) { } UI.menu(); };
ACT.difficulty = () => { const ks = Object.keys(DIFFICULTY); setDifficulty(ks[(ks.indexOf(difficulty) + 1) % ks.length]); UI.menu(); };
ACT.newgame = () => UI.intro(true);
ACT.cheat = () => {
  const box = $panel.querySelector('#cheat'); if (!box) return;
  const r = runCheat(box.value); box.value = '';
  if (G.mode === 'dock' && UI.open === 'dock') { UI.toast(r.text); return; }
  const out = $panel.querySelector('#cheatout'); if (out) out.innerHTML = `<p class="${r.ok ? 'tip' : 'bad'}">${esc(r.text)}</p>`;
  if (r.ok) msg(r.text, '#ffe28a');
};
ACT.help = () => UI.help();
UI.help = function () {
  const keys = [
    ['[W] / [↑]', 'Thrust'],
    ['[A] [D] / [←] [→]', 'Turn (with mouse aim, [A] [D] strafe)'],
    ['[Q] [E]', 'Strafe (needs strafe engines)'],
    ['[S] / [↓]', 'Hold: flip and burn, or fire a forward engine'],
    ['[Shift]', 'Use afterburner (drains power)'],
    ['[K]', 'Toggle shields (costs power to restart)'],
    ['[Space] / [Left click]', 'Fire all weapons'],
    ['[X]', 'Fire a missile salvo'],
    ['[B]', 'Choose missile type'],
    ['[V]', 'Toggle mouse aim'],
    ['[F]', 'Dock, land, or board'],
    ['[J]', 'Jump through a gate'],
    ['[N]', 'Cycle destination'],
    ['[Z]', 'Toggle autopilot for the selected destination'],
    ['[Tab] / [R]', 'Cycle target / Select nearest hostile'],
    ['[H]', 'Hail target or nearest ship'],
    ['[C]', 'Scan a world, anomaly, or ship'],
    ['[G]', 'Toggle gravitic assist to show or hide gate markers'],
    ['[T] / [O]', 'Toggle tactical HUD / Toggle mining HUD (when fitted)'],
    ['[P]', 'Toggle transponder'],
    ['[M]', 'Open the gate map in flight or at the dock. [Tab] switches between the gate network and the whole galaxy. At the dock, the map marks contract destinations. Press [Esc] or [M] to return'],
    ['On the map', 'Drag or use [←] [→] [↑] [↓] to turn, [Q] and [E] to roll, [Home] to level'],
    ['[I]', 'Open the captain’s console'],
    ['[Wheel] or [+] [−]', 'Zoom out to the galaxy, in to your gates, and closer to your neighbours'],
    ['[L]', 'Switch graphics between Classic and Astra in flight'],
    ['[Esc]', 'Open menu / Close current screen']
  ];
  const pad = [
    ['[Left stick]', 'Turn; push up to thrust (harder the further), pull down to flip and burn'],
    ['[LB] [RB]', 'Strafe'],
    ['[Right trigger]', 'Fire all weapons'],
    ['[Left trigger]', 'Use afterburner'],
    ['[A]', 'Dock, land, board, or jump; hyperdrive with nothing in reach'],
    ['[B]', 'Hail'],
    ['[X]', 'Fire a missile salvo'],
    ['[Y] / [Right stick click]', 'Cycle target / Select nearest hostile'],
    ['[D-pad]', '[↑] Toggle autopilot · [↓] Cycle destination · [←] Choose missile type · [→] Scan'],
    ['[Right stick]', 'Zoom'],
    ['[Left stick click]', 'Open the captain’s console'],
    ['[View] / [Menu]', 'Open gate map in flight or at the dock / Open menu'],
    ['[View] + [D-pad]', '[↑] Toggle tactical HUD · [→] Toggle mining HUD · [↓] Toggle transponder'],
    ['In menus', '[D-pad] or [Left stick] Move selection · [A] Select · [B] Go back · [LB] [RB] Switch tabs · [Right stick] Scroll'],
    ['On the map', '[Left stick] Rotate · [Right stick] Zoom and roll · [D-pad] Select system · [A] Plot route · [RB] Add to route · [X] Set hyperdrive target · [Y] Switch view · [B] or [View] Close map']
  ];
  UI.show(`<div class="dock"><header class="dh"><div><h2>How to play</h2><p>Lightlag</p></div></header><section class="body"><div class="cols"><div>
    <h3>Controls</h3><dl class="keys">${keys.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    <h3>Gamepad</h3><dl class="keys">${pad.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div><div>
    <h3>The lightlag</h3><p>Every ship, yours included, spends days in the throat of a gate. News rides in the holds of ordinary ships, and at every station it waits for the next one heading out. The only faster-than-light signal, hyperlight, crawls at 10 days a light-year: slower than any ship that sails the hour it hears, but it reaches places ships never go. Old news is worth nothing. So each system lives in its own out-of-date world, and famines, festivals, wars, and treaties ripple across the network over weeks.</p>
    <p>Information is cargo like any other, and the first hold to carry it sets the price. Hear about a famine, sail that hour with food. Carry word of a peace treaty to a border still fighting. Sell fresh news in cantinas. Take courier contracts. Time spent in gates is paid for: wages continue throughout a crossing. Fit cryobeds at an outfitter to save food. Hibernating species sleep for free, and everyone awake still eats.</p>
    <h3>Gates</h3><p>Gates are the work of high-technology civilisations. The oldest were raised billions of years ago by species long extinct and still hold; new ones are still built, and capital ships carry small ones to new systems. They are dark rings a couple of AU or more from any gravity well. You can barely see them; your gravitic assist [G] marks them. Every gate is paired with exactly one far gate. Where stars crowd they are bound into multiple-star groups sharing one big map: heavy gates in crowded regions, great gates in the core and dense nebulae, bigger, farther out, and hungry for upkeep, each beside the star facing its far gate. Between a group's stars you crawl on your own engines, for days; life crowds toward the gates, and the far stars are quiet country. Links that nobody maintains degrade. Crossing takes the same days for you as for anyone. A failing link can shake your hull apart; a transit ward from a high-tech dealer saves the ship, though not its paint job.</p>
    <h3>Getting by</h3><p>Trade goods between economies, mine asteroids (shoot them, fly over the pieces), haul contracts, hunt raiders, and survey unclaimed systems for the cartographers. Feed your crew: they eat food from your hold. A mining HUD from an outfitter tags the rich rocks and the derelicts; with superior sensors it finds the rare asteroid hiding a xeno-artifact.</p>
    <h3>Transponders</h3><p>Ships broadcast their names on transponders in normal flight. Warships switch theirs off to fight, raiders never light theirs, and smugglers fly dark, so a dark ship is read as a threat. You can fly dark too [P]: hostiles are slower to notice you, but a lawful patrol will challenge you, and fire if you stay dark. A tactical HUD lists the nearest threats and every friendly transponder around you; a tactician on the crew reads their power and weapons.</p>
    <h3>Other minds</h3><p>Each species has its own etiquette, and translators don't always help. Slips can turn a friendly ship hostile. Hail [H] to apologise. A gate or a busy port leaves no room, so a ship that is crowded asks you to hail or pull back before it takes offence. Learn the customs in cantinas, or the hard way. With a tactical HUD fitted, a tactician on the crew marks the zones other peoples keep round their ships, so her marks are a way to learn the customs: a solid amber ring is a no-go zone, a dashed yellow one a slow zone, a dotted white one a hold-fire zone, and some peoples ask only that you do not scan them. A ring turns red when you need to act, and the line under your ship says what to do. The autopilot slows for a slow zone, and does not steer round a no-go zone. Every people at a port have quarters that suit them, and you can go aboard wherever your own people live or any quarters are mild enough for your crew. Everywhere else is too cold, wet, or crushing to board without environmental gear.</p></div></div></section>
    <footer>${btn(G && G.mode ? 'closeany' : 'introback', '', 'Back', false, 'big')}</footer></div>`, 'help');
};

// Keep the same buttons in the page when switching, along with the seed, the focus, and the scroll position.
function graphicsControl() {
  return `<div class="graphics" role="group" aria-label="Graphics">
    <span>Graphics</span>
    <button data-a="graphics" data-v="classic" aria-pressed="${!astra}" title="Original graphics">Classic</button>
    <button data-a="graphics" data-v="astra" aria-pressed="${astra}" title="Higher detail">Astra</button>
  </div>`;
}
ACT.graphics = mode => {
  astra = mode === 'astra';
  document.body.classList.toggle('astra', astra);
  try { localStorage.setItem(GRAPHICS_KEY, mode); } catch (e) { }
  for (const b of $panel.querySelectorAll('[data-a="graphics"]')) b.setAttribute('aria-pressed', String(b.dataset.v === mode));
};
