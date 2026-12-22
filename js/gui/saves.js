'use strict';
// GUI: saves kept in this browser, and starting a new game.
const SAVE_KEY = 'lightlag.save.v3'; // v2 saves were made before the peoples were redrawn (see OLD_SAVE); v1 came from the old fixed 56-star generator
function autosave(loud) {
  if (!G || F.dead) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); if (loud) UI.toast('Game saved.'); }
  catch (e) { if (loud) UI.toast('This browser won\'t keep saves here. Use Export in the menu instead.'); }
}
listen('save', () => autosave());
function loadGame() {
  try { const t = localStorage.getItem(SAVE_KEY); if (!t) return false; applySave(JSON.parse(t)); return true; }
  catch (e) { UI.toast('Could not load the save.'); return false; }
}
function startNew(cfgOrSeed) { UI.close(); beginCareer(cfgOrSeed); }
