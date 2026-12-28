'use strict';
// GUI: saves kept in this browser, and starting a new game.
const SAVE_KEY = 'lightlag.save.v3'; // Historical storage namespace, not CAREER_SCHEMA.
const SAVE_MIGRATION_BACKUP = SAVE_KEY + '.pre-schema-3';
function saveError(e, fallback) { return e && (e.message === OLD_SAVE || e.message === FUTURE_SAVE) ? e.message : fallback; }
const NOT_SAVED = 'This career is not being saved in this browser. Use Export in the menu to keep it.';
const NEWER_HELD = 'This browser holds a career from a newer version of Lightlag, so this one is not being saved. Use Export in the menu to keep it.';
let saveToldFailed = false; // The captain has been told that this career is not being kept, since the last save that worked or since this career began.
// Says why a save was not kept: once for automatic saves, every time for the Save button.
function saveFailed(e, loud) {
  const newer = e && e.message === FUTURE_SAVE;
  if (loud) UI.toast(newer ? NEWER_HELD : "This browser won't keep saves here. Use Export in the menu instead.");
  else if (!saveToldFailed) UI.toast(newer ? NEWER_HELD : NOT_SAVED);
  saveToldFailed = true;
}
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
    saveToldFailed = false;
    if (loud) UI.toast('Game saved.');
    return true;
  } catch (e) {
    saveFailed(e, loud);
    return false;
  }
}
listen('save', () => autosave());
function persistLoadedCareer() { saveToldFailed = false; autosave(); }
function loadGame() {
  try {
    const t = localStorage.getItem(SAVE_KEY); if (!t) return false;
    applySave(JSON.parse(t)); persistLoadedCareer(); return true;
  } catch (e) { UI.toast(saveError(e, 'Could not load the save.')); return false; }
}
function startNew(cfgOrSeed) { UI.close(); saveToldFailed = false; beginCareer(cfgOrSeed); }
