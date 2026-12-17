'use strict';
// In port: notes for the captain while docked.
function note(t) { UI.notes.push(t); }
const spend = n => { if (G.p.credits < n) return false; G.p.credits -= n; sfx('cash'); return true; };
