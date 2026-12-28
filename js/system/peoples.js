'use strict';
// The in-system map generator: who lives in a system, and on each world.
function computePeoples(s, r) {
  if (!INHABITED.includes(s.status)) return;
  const kinds = new Set(s.locs.filter(l => l.type === 'planet').map(l => l.kind)), gov = ORG(s.owner), D = gov.sp, a = stub(s.id), H = homeOf(s.id);
  const nativeFit = k => SP[k].home.some(h => kinds.has(h)), mine = H && !H.lost ? H.sp : null;
  const native = mine || (kinds.size && r.chance(0.75) ? pickSpecies(a, r, nativeFit) : null), out = [];
  if (SP[D].nodock && (!mine || mine === D)) { s.peoples = [{ sp: D, share: 1, origin: mine ? 'natives' : 'settlers' }]; return; }
  if (mine) {
    // a homeworld: its own people are the natives, whoever rules it
    if (D !== mine) out.push({ sp: D, share: r.range(0.15, 0.4), origin: gov.kind === 'empire' ? 'settlers' : 'migrants' });
    out.push({ sp: mine, share: r.range(0.5, 0.85), origin: 'natives' });
  } else if (native && native !== D && nativeFit(native)) {
    const conquered = gov.kind === 'empire' && (gov.moral === 'E' || (gov.law === 'L' && r.chance(0.3)));
    out.push({ sp: D, share: r.range(0.3, 0.7), origin: conquered ? 'conquerors' : gov.kind === 'empire' ? 'settlers' : 'migrants' });
    out.push({ sp: native, share: r.range(0.2, 0.6), origin: conquered ? 'subjugated' : gov.kind === 'empire' ? 'citizens' : 'natives' });
  } else out.push({ sp: D, share: 1, origin: native === D || (nativeFit(D) && gov.kind === 'govt' && r.chance(0.7)) ? 'natives' : 'settlers' });
  for (const g of s.govs.slice(1)) { const sp = ORG(g).sp; if (!out.some(p => p.sp === sp)) out.push({ sp, share: r.range(0.2, 0.5), origin: r.pick(['migrants', 'settlers', 'conquerors']) }); }
  for (let i = r.int(0, 2) + (s.capital ? 1 : 0); i > 0; i--) { const sp = pickSpecies(a, r); if (!out.some(p => p.sp === sp) && !SP[sp].nodock) out.push({ sp, share: r.range(0.03, 0.15), origin: r.pick(['migrants', 'migrants', 'refugees']) }); }
  const t = out.reduce((x, p) => x + p.share, 0); out.forEach(p => p.share /= t);
  s.peoples = out.sort((p, q) => q.share - p.share);
}
// A world's own mix: can have two co-dominant species.
function planetPops(res, r) {
  const out = res.map(p => ({ sp: p.sp, origin: p.origin, share: p.share * r.range(0.5, 1.5) }));
  if (out.length >= 2 && r.chance(0.4)) { out[0].share = r.range(0.42, 0.5); out[1].share = r.range(0.36, 0.48); }
  const t = out.reduce((x, p) => x + p.share, 0); out.forEach(p => p.share /= t);
  return out.sort((p, q) => q.share - p.share);
}
function makeLocals(s, r) {
  const mk = (kind, size, name, law, moral, sp, beat) => { const id = `l:${s.id}:${s.orgs.length}`; regOrg({ id, kind, size, name, law, moral, sp, home: s.id, beat, color: kind === 'pirate' ? '#ff7a5c' : hslHex(r.int(0, 359), 35, 70), desc: `${ORGKIND[kind]}: ${ORGSIZE[size].toLowerCase()} (${s.name}).` }); s.orgs.push(id); return id; };
  const sp = () => s.peoples.length ? r.pick(s.peoples).sp : pickSpecies(stub(s.id), r);
  const beat = () => { const ps = s.locs.filter(l => l.type === 'planet' && !l.moon); return ps.length && r.chance(0.6) ? r.pick(ps).name : s.belts.length ? 'the belt' : 'the outer system'; };
  const inh = INHABITED.includes(s.status);
  if (inh && SP[s.peoples[0].sp].nodock) return;
  if (inh) {
    const n = r.int(0, 2); for (let i = 0; i < n; i++) { const k = r.pick(['Mining Co-op', 'Haulage', 'Salvage', 'Shipping', 'Couriers']); mk('company', 'local', `${genName(r)} ${k}`, r.pick(['L', 'N', 'N', 'C']), r.pick(['G', 'N', 'N', 'E']), sp()); }
    if (r.chance(0.6)) { const who = sp(), b = beat(); mk('lone', 'lone', `${SP[who].crewNames.length ? r.pick(SP[who].crewNames) : 'Captain ' + genName(r)}, trading around ${b}`, r.pick(['N', 'C']), r.pick(['G', 'N', 'N']), who, b); }
  } else if (r.chance(0.4)) { const b = beat(); mk('lone', 'lone', `Prospector ${genName(r)} of ${b}`, 'C', r.pick(['G', 'N']), 'free', b); }
  if (!s.clan && r.chance(0.3 * U.lawless)) { const b = beat(); mk('pirate', 'lone', `The ${r.pick(ADJ)} ${r.pick(['Kite', 'Jackal', 'Knife', 'Debt', 'Moth'])}`, 'C', r.pick(['E', 'E', 'N']), sp(), b); }
}
