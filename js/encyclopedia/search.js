'use strict';
// The Encyclopedia Galactica: the box. From 2 letters on it lists the entries of the index whose
// names hold those letters, at most 20: those that begin with the letters first, and within each
// group in alphabetical order. It finds nothing the index does not list.
const ENC_BOX = 20;
ENC.search = function (query) {
  const q = String(query || '').trim().toLowerCase(); if (q.length < 2) return [];
  const pool = ENC_KINDS.flatMap(([kind]) => ENC.list(kind)).map(ref => ({ ref, title: encTitle(ref) })).filter(p => p.title);
  const hit = pool.filter(p => p.title.toLowerCase().includes(q));
  const byTitle = (a, b) => a.title.localeCompare(b.title); // a stable sort: namesakes stay in the order of the list (nearest, then first world)
  const first = hit.filter(p => p.title.toLowerCase().startsWith(q)).sort(byTitle), rest = hit.filter(p => !p.title.toLowerCase().startsWith(q)).sort(byTitle);
  const shared = new Map(); for (const p of pool) if (/^(system|settlement):/.test(p.ref)) shared.set(p.title, (shared.get(p.title) || 0) + 1);
  return [...first, ...rest].slice(0, ENC_BOX).map(p => ({ ref: p.ref, title: p.title, label: encLabel(p, shared.get(p.title) > 1) }));
};
// What a row of the box reads: its title, and for namesakes where it lies ("Baqu, 3 jumps, 41 ly",
// "Orzan Undercloud, on Orzan III").
function encLabel(p, namesake) {
  if (!namesake) return p.title;
  const id = p.ref.slice(p.ref.indexOf(':') + 1);
  if (p.ref.startsWith('system:')) return `${p.title}, ${encPlural(hops(G.sys, id), 'jump')}, ${Math.round(encLy(id))} ly`;
  return `${p.title}, on ${locById(id).name}`;
}
