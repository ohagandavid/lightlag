'use strict';
// GUI: saves kept in this browser, and starting a new game.
const SAVE_KEY = 'lightlag.save.v3'; // Historical storage namespace, not CAREER_SCHEMA.
const SAVE_MIGRATION_BACKUP = SAVE_KEY + '.pre-schema-3';
function saveError(e, fallback) { return e && (e.message === OLD_SAVE || e.message === FUTURE_SAVE) ? e.message : fallback; }
function autosave(loud) {
  if (!G || F.dead) return false;
  try {
    const previous = localStorage.getItem(SAVE_KEY);
    let old = null;
    if (previous) { try { old = JSON.parse(previous); } catch (e) { } }
    if (old && Number.isSafeInteger(old.v) && old.v > CAREER_SCHEMA) throw new Error(FUTURE_SAVE);
    // Backup the exact legacy bytes before replacing them; a failed backup aborts the write.
    if (old && old.v === 2 && old.gen && old.gen.species)
      localStorage.setItem(SAVE_MIGRATION_BACKUP, previous);
    localStorage.setItem(SAVE_KEY, JSON.stringify(G));
    if (loud) UI.toast('Game saved.');
    return true;
  } catch (e) {
    if (loud) UI.toast(saveError(e, "This browser won't keep saves here. Use Export in the menu instead."));
    return false;
  }
}
listen('save', () => autosave());
function persistLoadedCareer() {
  if (!autosave()) UI.toast('Career loaded, but the browser save was not replaced. Use Export in the menu to keep this career.');
}
function loadGame() {
  try {
    const t = localStorage.getItem(SAVE_KEY); if (!t) return false;
    applySave(JSON.parse(t)); persistLoadedCareer(); return true;
  } catch (e) { UI.toast(saveError(e, 'Could not load the save.')); return false; }
}
function startNew(cfgOrSeed) { UI.close(); beginCareer(cfgOrSeed); }
