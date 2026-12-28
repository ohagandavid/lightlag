'use strict';
// GUI: settings remembered by this browser, independent of a saved career.
// Settings: pause on gate exit (default on) shows what happened in the gate before the world moves on.
const GATEPAUSE = { on: true };
try { GATEPAUSE.on = localStorage.getItem('lightlag.gatepause') !== '0'; } catch (e) { }

const DIFF_KEY = 'lightlag.difficulty';
try { const d = localStorage.getItem(DIFF_KEY); if (validDiff(d)) difficulty = d; } catch (e) { }
function setDifficulty(d) {
  difficulty = validDiff(d) ? d : 'medium';
  try { localStorage.setItem(DIFF_KEY, difficulty); } catch (e) { }
}

const GRAPHICS_KEY = 'lightlag.graphics';
function readGraphics() {
  astra = true;
  try { astra = localStorage.getItem(GRAPHICS_KEY) !== 'classic'; } catch (e) { }
  document.body.classList.toggle('astra', astra);
}
readGraphics();
