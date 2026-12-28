'use strict';
// The Encyclopedia Galactica: what a record is about, and the names found in free text. A name is
// found only as whole words, the longest first, and only at its first mention; a good in any
// case, and every other name only with its own capitals. Free text is searched for 8 kinds of
// name: species, the civilisations and organisations she has met, the star systems and settlements
// she has visited, ships, shipbuilders, and goods. A record's own entries are found whether or not
// she has met or visited them, and win a namesake.
function encAboutJob(j) {
  const refs = [];
  if (j.to && encTry(() => locById(j.to))) refs.push('settlement:' + j.to, 'system:' + locById(j.to).sys);
  if (j.sys && !refs.includes('system:' + j.sys)) refs.push('system:' + j.sys);
  if (j.type === 'bounty' && j.target) refs.unshift(encOrgRef(j.target));
  return refs;
}
ENC.aboutJob = encAboutJob;
ENC.aboutNews = e => ['system:' + e.sys];
// What a line of gossip tells of: its system, its port, and its people, whether or not she has been or met them.
ENC.aboutGossip = r => [r.sys != null && 'system:' + r.sys, r.settle != null && 'settlement:' + r.settle, r.sp && 'species:' + r.sp].filter(ref => ref && encTitle(ref));
// The names of a species: its names, and each without a leading "The".
const encSpeciesNames = k => [...new Set([SP[k].name, SP[k].proper].filter(Boolean).flatMap(n => /^The /.test(n) ? [n, n.slice(4)] : [n]))];
// Every name she can have a reason to know, as { name, ref, ci }, for the captain as she stands.
function encNameTable() {
  const key = [G.sys, Object.keys(G.visited).length, Object.keys(G.codex).length].join('/'), c = ENC.names;
  if (c && c.g === G && c.u === U && c.key === key) return c.table;
  const cs = new Map(), ci = new Map(), put = (map, name, ref) => { if (name && !map.has(name)) map.set(name, ref); };
  for (const k of Object.keys(SP)) for (const n of encSpeciesNames(k)) put(cs, n, 'species:' + k);
  for (const id of Object.keys(G.codex)) if (!SP[id] && ORG(id).name !== 'Unknown') put(cs, ORG(id).name, encOrgRef(id));
  const visited = Object.keys(G.visited).sort((a, b) => encLy(a) - encLy(b));
  for (const id of visited) put(cs, encSysTitle(id), 'system:' + id);
  for (const id of visited) for (const l of settlements(id).sort((a, b) => a.idx - b.idx)) put(cs, l.sname, 'settlement:' + l.id);
  for (const ref of [...ENC_LISTS.ships(), ...ENC_LISTS.builders()]) put(cs, encTitle(ref), ref);
  for (const ref of ENC_LISTS.goods()) put(ci, encTitle(ref).toLowerCase(), ref);
  const table = { cs, ci }; ENC.names = { g: G, u: U, key, table };
  return table;
}
const encAlnum = ch => /[A-Za-z0-9]/.test(ch || '');
// Free text as parts: strings and { ref, text }, which read as the text again when joined.
ENC.link = function (text, own = []) {
  text = String(text);
  const { cs, ci } = encNameTable(), mine = new Map();
  for (const ref of own) { const t = encTitle(ref); if (t) mine.set(t, [...(mine.get(t) || []), ref]); }
  const cands = [];
  for (const [name, refs] of mine) cands.push({ name, refs, ci: false });
  for (const [name, ref] of cs) if (!mine.has(name) && text.includes(name)) cands.push({ name, refs: [ref], ci: false });
  const low = text.toLowerCase();
  for (const [name, ref] of ci) if (low.includes(name)) cands.push({ name, refs: [ref], ci: true });
  cands.sort((a, b) => b.name.length - a.name.length);
  // Every whole-word place of every name, the longest name claiming its places first; then, reading left to right,
  // an entry is linked at its first mention, whichever form of its name that is.
  const taken = [], spots = [];
  for (const c of cands) {
    const hay = c.ci ? low : text;
    for (let i = hay.indexOf(c.name); i >= 0; i = hay.indexOf(c.name, i + 1)) {
      const end = i + c.name.length;
      if (encAlnum(text[i - 1]) || encAlnum(text[end]) || taken.some(([x, y]) => i < y && end > x)) continue;
      taken.push([i, end]); spots.push({ pos: i, end, refs: c.refs });
    }
  }
  const used = new Set(), found = [];
  for (const sp of spots.sort((x, y) => x.pos - y.pos)) {
    const ref = sp.refs.find(r => !used.has(r)); if (!ref) continue;
    used.add(ref); found.push({ pos: sp.pos, part: { ref, text: text.slice(sp.pos, sp.end) } });
  }
  const parts = []; let at = 0;
  for (const f of found.sort((a, b) => a.pos - b.pos)) { if (f.pos > at) parts.push(text.slice(at, f.pos)); parts.push(f.part); at = f.pos + f.part.text.length; }
  if (at < text.length) parts.push(text.slice(at));
  return parts;
};
// A line and the small print under it, read as one text with the line first: [the line's parts, the small print's parts].
// A name is found at its first mention, so a system the line does not name is found in the small print.
ENC.linkPair = function (line, small, own = []) {
  const SEP = '\n', parts = ENC.link(line + SEP + (small || ''), own), a = [], b = [];
  let into = a;
  for (const p of parts) {
    if (typeof p !== 'string' || into === b || !p.includes(SEP)) { into.push(p); continue; }
    const i = p.indexOf(SEP); if (i) a.push(p.slice(0, i));
    into = b; if (i + 1 < p.length) b.push(p.slice(i + 1));
  }
  return [a, b];
};
// The ref of a thing a panel shows, from its id in the game's own tables, so no panel spells a ref.
ENC.ref = {
  good: id => `items.goods:${id}`, weapon: id => `items.weapons:${id}`, facility: id => `items.facilities:${id}`, hud: id => `items.huds:${id}`,
  upgrade: id => `items.upgrades:${id}`, ward: () => 'items.wards:ward', hull: id => encHullRef(id), builder: id => `ships.builders:${id}`,
  role: id => `crew.hired:${id}`, kind: stype => `celestial.settlements:${stype}`, species: id => `species:${id}`, econ: id => `econ:${id}`,
  org: id => encOrgRef(id), trait: id => `trait:${id}`, room: id => `items.rooms:${id}`, engine: id => `items.engines:${id}`, rider: () => 'items.policies:rider',
  gatekit: id => `items.gatekits:${id}`, system: id => `system:${id}`, settlement: id => `settlement:${id}`
};
