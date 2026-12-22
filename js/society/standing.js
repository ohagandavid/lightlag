'use strict';
// The living galaxy: what each organisation thinks of the captain.
function repDefault(id) {
  const o = ORG(id);
  // her own civilisation thinks well of her; a people with Closed ports thinks little of outsiders; every other civilisation is neutral
  if (U.homeCiv && id === U.homeCiv.id) return 10;
  if (o.kind === 'empire') return SP[o.sp].nodock && o.sp !== U.species ? -10 : 0;
  if (o.kind === 'clan' || o.kind === 'pirate') return -100;
  return o.moral === 'G' ? 5 : o.moral === 'E' ? -12 : 0;
}
const rep = id => G.rep[id] != null ? G.rep[id] : repDefault(id);
function addRep(id, d) { if (!id || id === 'fauna') return; G.rep[id] = clamp(rep(id) + d, -100, 100); }
// Standing in words: Hostile, Wary, Neutral, Friendly, or Honoured.
function repLabel(r) { r = Math.round(r); const t = r < -30 ? 'Hostile' : r < -5 ? 'Wary' : r < 15 ? 'Neutral' : r < 50 ? 'Friendly' : 'Honoured'; return `${t} (${r})`; }
