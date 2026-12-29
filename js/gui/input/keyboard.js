'use strict';
// GUI: the keyboard.
let graphicsToast;
addEventListener('keydown', e => {
  initAudio();
  if (!e.fromPad && PAD.last) padUsed(false);
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.code === 'Tab' && (UI.open === 'intro' || UI.open === 'menu')) return;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!G) return;
  // the captain's papers: Enter, Space, or Esc closes them, unless still held from before they
  // opened (which must not click their button either); the docked screen's keys wait
  if (UI.open === 'papers') {
    if (['Enter', 'NumpadEnter', 'Space', 'Escape'].includes(e.code)) { e.preventDefault(); if (!e.repeat) UI.closePapers(); }
    return;
  }
  if (F.transit || F.spool) { INPUT.k = {}; return; } // nothing to steer inside a gate or while the hyperdrive spools; no menu either
  if (UI.open === 'transit' && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space')) { if (!e.repeat) UI.close(); return; }
  if (e.code === 'Escape') {
    if (e.repeat) return; // a held Esc does one thing, however long it stays down
    if (UI.open === 'enc' || (UI.open === 'ship' && UI.sub === 'enc' && UI.encFrom)) return ACT.encclose(); // alone over the dock, the gate map, or the papers, or on the way from a page of the console: Close, and nothing else
    if (UI.open === 'dock') return ACT.undock();
    if (UI.open === 'land') return ACT.leave();
    if (UI.open === 'death' || UI.open === 'intro') return;
    if (mapOn()) return UI.mapClose();
    if (UI.open) return UI.close();
    return UI.menu();
  }
  if (e.code === 'KeyI' && UI.encFrom === 'papers') return; // none of the docked screen's keys work while the papers are open
  if (e.code === 'Backspace' && encShowing()) { e.preventDefault(); return ACT.encback(); }
  if (e.code === 'KeyI' && UI.open === 'dock') return UI.encOpen('index');
  if (UI.open === 'dock' && /^Digit[1-7]$/.test(e.code)) { const b = $panel.querySelectorAll('.tabs button')[+e.code.slice(5) - 1]; if (b) b.click(); return; }
  // M opens the map in flight and at a berth, from any tab of the docked screen and from an entry read over it (not over the
  // papers), and closes it again
  const mayM = !UI.open || (G.mode === 'dock' && !mapOn() && (UI.open === 'dock' || (UI.open === 'enc' && UI.encFrom !== 'papers')));
  if (e.code === 'KeyM' && mayM) { mapOn() ? UI.mapClose() : PORT.mayMap() && (G.mode === 'fly' || G.mode === 'dock') && UI.mapOpen(); return; }
  if (mapOn() && !UI.open) {
    if (e.code === 'Tab') { mapToggle(); UI.mapSide(); }
    // [screen axis, radians]: arrows and WASD swing your viewpoint round your system (so the map
    // turns the other way, as before), Q and E roll the map; Home levels the map again
    const rot = { ArrowLeft: [1, 0.03], KeyA: [1, 0.03], ArrowRight: [1, -0.03], KeyD: [1, -0.03], ArrowUp: [0, 0.02], KeyW: [0, 0.02], ArrowDown: [0, -0.02], KeyS: [0, -0.02], KeyQ: [2, 0.03], KeyE: [2, -0.03] }[e.code];
    if (rot) { // holding a key speeds up: each repeat adds to the gain, up to 4x
      if (!e.repeat) MAP.holdN = 0;
      const g = 1 + Math.min(3, 0.15 * (MAP.holdN = (MAP.holdN || 0) + 1));
      mapTurn(rot[0], rot[1] * g);
    }
    if (e.code === 'Home') mapHome();
    if (e.code === 'KeyI') UI.encOpen('system:' + (MAP.sel != null ? MAP.sel : G.sys));
    if (e.code === 'KeyJ' && MAP.sel && MAP.sel !== G.sys) { UI.mapHyper(MAP.sel); UI.mapSide(); }
    if (e.code === 'Equal' || e.code === 'NumpadAdd') mapZoomStep(+1, 0.08);
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') mapZoomStep(-1, 0.08);
    return;
  }
  if (e.code === 'KeyI' && (G.mode === 'fly' || UI.open === 'ship' || UI.open === 'enc')) { UI.open === 'enc' ? ACT.encclose() : UI.open === 'ship' ? UI.close() : UI.ship('ship'); return; }
  if (UI.open || G.mode !== 'fly' || F.dead) { INPUT.k = {}; return; }
  if (e.code === 'KeyL' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (!e.repeat) {
      ACT.graphics(astra ? 'classic' : 'astra');
      graphicsToast?.remove();
      graphicsToast = UI.toast(astra ? 'Graphics · Astra' : 'Graphics · Classic');
    }
    return;
  }
  INPUT.k[e.code] = true;
  if (e.repeat) return;
  switch (e.code) {
    case 'KeyF': interact(); break;
    case 'KeyJ': { const l = nearestInteract(); if (l && l.type === 'gate') jump(l); else if (G.hyper) startHyper(); else msg(capOf() ? `Move closer to a gate to jump, or set a hyperdrive target on the gate map ${keyHint('M')}.` : 'Move closer to a gate to jump.', '#889'); break; }
    case 'KeyH': hail(); break;
    case 'KeyK': toggleShields(); break;
    case 'KeyG': G.grav = !G.grav; msg(G.grav ? 'Gravitic assist enabled. Gate markers restored.' : `Gravitic assist disabled. Press ${keyHint('G')} to restore gate markers.`, '#9cf'); break;
    case 'KeyC': scanStart(); break;
    case 'KeyT': toggleHud('tactical'); break;
    case 'KeyO': toggleHud('mining'); break;
    case 'KeyP': setTransponder(!xpdrOn()); break;
    case 'Tab': cycleTarget(false); break;
    case 'KeyR': cycleTarget(true); break;
    case 'KeyX': fireSalvo(); break;
    case 'KeyB': cycleMissile(); break;
    case 'KeyN': cycleNav(); break;
    case 'KeyZ': toggleAutopilot(); break;
    case 'KeyV': INPUT.mouseAim = !INPUT.mouseAim; msg(INPUT.mouseAim ? 'Mouse aim on: the ship turns toward the cursor.' : 'Mouse aim off.', '#9cf'); break;
    case 'Equal': case 'NumpadAdd': CAM.z = clamp(CAM.z * 1.15, 0.2, 1.6); break;
    case 'Minus': case 'NumpadSubtract': CAM.z = clamp(CAM.z / 1.15, 0.2, 1.6); break;
  }
});
addEventListener('keyup', e => { INPUT.k[e.code] = false; });
addEventListener('blur', () => { INPUT.k = {}; INPUT.mdown = false; });
