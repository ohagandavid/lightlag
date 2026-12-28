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
  const taken = [], used = new Set(), found = [];
  for (const c of cands) {
    const hay = c.ci ? low : text, needle = c.ci ? c.name : c.name;
    for (let i = hay.indexOf(needle); i >= 0 && c.refs.some(r => !used.has(r)); i = hay.indexOf(needle, i + 1)) {
      const end = i + needle.length;
      if (encAlnum(text[i - 1]) || encAlnum(text[end]) || taken.some(([a, b]) => i < b && end > a)) continue;
      const ref = c.refs.find(r => !used.has(r)); used.add(ref); taken.push([i, end]); found.push({ pos: i, part: { ref, text: text.slice(i, end) } });
    }
  }
  const parts = []; let at = 0;
  for (const f of found.sort((a, b) => a.pos - b.pos)) { if (f.pos > at) parts.push(text.slice(at, f.pos)); parts.push(f.part); at = f.pos + f.part.text.length; }
  if (at < text.length) parts.push(text.slice(at));
  return parts;
};
// The ref of a thing a panel shows, from its id in the game's own tables, so no panel spells a ref.
ENC.ref = {
  good: id => `items.goods:${id}`, weapon: id => `items.weapons:${id}`, facility: id => `items.facilities:${id}`, hud: id => `items.huds:${id}`,
  upgrade: id => `items.upgrades:${id}`, ward: () => 'items.wards:ward', hull: id => encHullRef(id), builder: id => `ships.builders:${id}`,
  role: id => `crew.hired:${id}`, kind: stype => `celestial.settlements:${stype}`, species: id => `species:${id}`, econ: id => `econ:${id}`,
  org: id => encOrgRef(id), system: id => `system:${id}`, settlement: id => `settlement:${id}`
};
