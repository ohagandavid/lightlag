'use strict';
// The Encyclopedia Galactica: the pieces every entry is made from. A ref names an entry:
// species:<id>, trait:<id>, civ:<id> (an empire) or org:<id> (any other organisation), econ:<id>,
// system:<id>, settlement:<id>, and <family>.<shelf>:<id> for every row of the catalogue. An entry
// is { ref, kind, title, gist, fields, see, mark?, where? }; a field is { label, parts }, and its
// parts are plain strings and links, { ref, text }. The scripts beside this one add the entries
// of each kind to ENC_ENTRY (by the kind of ref) and the index's lists to ENC_LISTS.
const ENC_ENTRY = {}, ENC_LISTS = {};
// Six rows of the catalogue have names that do not stand alone.
const ENC_RENAMED = {
  'items.missiles:light': 'Light missile', 'items.missiles:medium': 'Medium missile', 'items.missiles:heavy': 'Heavy missile',
  'items.warheads:conv': 'Conventional warhead', 'items.warheads:nuke': 'Nuclear warhead', 'items.warheads:anti': 'Antimatter warhead'
};
const encTry = fn => { try { return fn(); } catch (e) { return null; } };
// A row of the catalogue by its ref: { family, shelf, id, row }, or null.
function encRow(ref) {
  const m = /^([a-z]+)\.([a-z]+):(.+)$/.exec(ref); if (!m) return null;
  const rows = CATALOG[m[1]] && CATALOG[m[1]][m[2]];
  return rows && Object.hasOwn(rows, m[3]) ? { family: m[1], shelf: m[2], id: m[3], row: rows[m[3]] } : null;
}
// Which kind of the index a row of the catalogue is under.
const encRowKind = ({ family, shelf }) => family === 'ships' ? (shelf === 'builders' ? 'builders' : 'ships')
  : family === 'items' ? (shelf === 'goods' ? 'goods' : 'fittings') : family === 'celestial' ? 'stars' : 'crew';
const encHas = ref => !!encRow(ref);
// Whether she has met a people: the Raiders and the Void Fauna every captain knows.
const encMet = k => !!G.codex[k] || k === 'raider' || k === 'fauna';
const encOrgRef = id => (ORG(id).kind === 'empire' ? 'civ:' : 'org:') + id;
// An organisation that exists: its own entry in the galaxy's list, not a name the list's prototype has.
const encOrgKnown = id => { ORG(id); return Object.hasOwn(U.orgs, id); };
const encSysOk = id => !!encTry(() => stub(id));
// The title of what a ref names, or null when it names nothing: all that a link needs.
function encTitle(ref) {
  const i = ref.indexOf(':'); if (i < 0) return null;
  const t = ref.slice(0, i), id = ref.slice(i + 1);
  switch (t) {
    case 'species': return Object.hasOwn(SP, id) ? SP[id].name : null;
    case 'trait': return Object.hasOwn(TRAITS, id) ? TRAITS[id].name : null;
    case 'econ': return Object.hasOwn(ECON, id) ? ECON[id].name : null;
    case 'civ': case 'org': { const o = ORG(id); return encOrgKnown(id) ? o.name : null; }
    case 'system': return encTry(() => sysName(stub(id)));
    case 'settlement': return encTry(() => { const l = locById(id); return l && l.settle ? l.sname : null; });
    default: { const r = encRow(ref); return r ? ENC_RENAMED[ref] || r.row.name : null; }
  }
}
const encLink = (ref, text) => ({ ref, text: text || encTitle(ref) });
// Parts of a field: strings and links, with lists of them flattened.
const encFlat = xs => xs.flatMap(x => Array.isArray(x) ? encFlat(x) : x == null || x === '' ? [] : [x]);
// "A", "A and B", "A, B, and C": each item a string or a link.
function encList(items) {
  const n = items.length, out = [];
  items.forEach((x, i) => { if (i) out.push(n === 2 ? ' and ' : i === n - 1 ? ', and ' : ', '); out.push(x); });
  return out;
}
const encLinkList = refs => encList(refs.map(r => encLink(r)));
// A field, or null when it has nothing to say.
function encField(label, ...parts) { const p = encFlat(parts); return p.length ? { label, parts: p } : null; }
// One line, at most 100 characters.
const encClip = (s, n = 100) => { s = String(s).replace(/\s+/g, ' ').trim(); return s.length <= n ? s : s.slice(0, n - 1).replace(/[\s,;:.]+$/, '') + '…'; };
// An entry from its fields: See also lists each entry the fields link to, once, and an entry
// never links to itself.
function encMake(ref, kind, title, gist, fields, extra) {
  const fs = fields.filter(Boolean).map(f => ({ label: f.label, parts: f.parts.map(p => typeof p !== 'string' && p.ref === ref ? p.text : p) }));
  const see = [];
  for (const f of fs) for (const p of f.parts) if (typeof p !== 'string' && !see.includes(p.ref)) see.push(p.ref);
  return Object.assign({ ref, kind, title, gist: encClip(gist), fields: fs, see }, extra);
}
const encText = parts => parts.map(p => typeof p === 'string' ? p : p.text).join('');
// A distance from the ship's place, in light-years.
const encLy = id => dist3(stub(G.sys), stub(id));
const encPlural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
// The index: the refs listed under a kind, for this captain.
ENC.kinds = () => ENC_KINDS.map(([id, name]) => ({ id, name, count: ENC.list(id).length }));
ENC.list = kind => ENC_LISTS[kind] ? ENC_LISTS[kind]() : [];
// An entry, or null.
ENC.get = function (ref) {
  if (typeof ref !== 'string') return null;
  const i = ref.indexOf(':'); if (i < 0) return null;
  const t = ref.slice(0, i), make = t !== 'row' && Object.hasOwn(ENC_ENTRY, t) ? ENC_ENTRY[t] : encHas(ref) ? ENC_ENTRY.row : null;
  return make ? make(ref.slice(i + 1), ref) : null;
};
