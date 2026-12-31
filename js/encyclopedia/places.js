'use strict';
// The Encyclopedia Galactica: the entries of star systems and settlements. A system she has not
// visited is "uncharted": it says where it lies, and no more than the gate map says of it (its
// holder, its status, and its gate links, when it is one gate from a system she has visited).
const encSysTitle = id => sysName(stub(id));
const byTitleThen = (title, then) => (a, b) => title(a).localeCompare(title(b)) || then(a, b);
ENC_LISTS.systems = () => Object.keys(G.visited).sort(byTitleThen(encSysTitle, (a, b) => encLy(a) - encLy(b))).map(id => 'system:' + id);
ENC_LISTS.settlements = () => Object.keys(G.visited).flatMap(id => settlements(id)).sort(byTitleThen(l => l.sname, (a, b) => a.sys === b.sys ? a.idx - b.idx : encLy(a.sys) - encLy(b.sys))).map(l => 'settlement:' + l.id);
// Where a system lies from the ship she is in, in the five figures the story asks for.
function encWhere(id) {
  const o = stub(G.sys), s = stub(id);
  return { jumps: hops(G.sys, id), ly: dist3(o, s), dz: s.z - o.z, days: Math.round(lag(G.sys, id)), lag: Math.round(newsLag(G.sys, id)) };
}
function encWhereText(id, w) {
  if (id === G.sys) return 'You are here.';
  const side = Math.abs(w.dz) < 0.5 ? 'level with you' : `${Math.abs(w.dz).toFixed(1)} ly ${w.dz > 0 ? 'above' : 'below'} your plane`;
  return `${encPlural(w.jumps, 'jump')} from here. ${w.ly.toFixed(1)} ly away, ${side}. ${encPlural(w.days, 'day')} in gates by the fastest route. ${encPlural(w.lag, 'day')} of lightlag for news from ${encSysTitle(G.sys)}.`;
}
function encStarField(s) {
  if (!s.star) return encField('Star', s.deep ? 'Deep space, no star.' : 'Rogue planet, no star.');
  const ids = [...new Set(s.suns.map(u => u.st.id))], parts = encList(ids.map(c => encHas('celestial.stars:' + c) ? encLink('celestial.stars:' + c) : STARCLASS[c].name));
  return encField('Star', ids.length > 1 || s.suns.length > 1 ? [`${s.suns.length === 2 ? 'Binary' : 'Ternary'}: `, parts] : parts);
}
// Every people, each with its share as the overview gives it (js/system/residents.js).
const encPeoples = pops => encList(peoplesShown(pops).map(p => [`${p.shown} `, encLink('species:' + p.sp)]));
function encHolder(s, vis) {
  if (!s.owner) return encField('Held by', vis ? STATUSN[s.status] : 'Unknown');
  return encField('Held by', encLink(encOrgRef(s.owner)), s.capital ? ' (capital)' : '');
}
// The system an entry's "Show on gate map" would pick: a system's own, a settlement's system. Null for any
// other entry, and wherever the map may not be opened.
ENC.mapOf = function (ref) {
  const i = typeof ref === 'string' ? ref.indexOf(':') : -1; if (i < 0 || !PORT.mayMap()) return null;
  const t = ref.slice(0, i), id = ref.slice(i + 1);
  if (t === 'system') return encSysOk(id) ? id : null;
  if (t === 'settlement') { const l = encTry(() => locById(id)); return l && l.settle ? l.sys : null; }
  return null;
};
ENC_ENTRY.system = function (id, ref) {
  if (!encSysOk(id)) return null;
  const s = SYS(id), vis = G.visited[id] != null, near = isNear(id), w = encWhere(id), home = homeOf(id);
  const base = [encField('Where it lies', encWhereText(id, w))];
  const homeField = home && encMet(home.sp) ? encField('Homeworld of', 'The homeworld of the ', encLink('species:' + home.sp), home.lost ? ' (lost; it lies abandoned).' : '.') : null;
  const gates = encField('Gate links', encList(links(id).map(e => encLink('system:' + e.to))));
  const status = encField('Status', STATUSN[s.status], s.govs.length > 1 ? `, ${s.govs.length} governments` : '');
  const ally = s.ally ? encField('Alliance', encLink(encOrgRef(s.ally))) : null;
  if (!vis) {
    const more = near ? [encHolder(s, false), status, ally, gates] : [];
    return encMake(ref, 'systems', encSysTitle(id), `Uncharted system, ${encPlural(w.jumps, 'jump')} and ${w.ly.toFixed(1)} ly from here.`, [...base, ...more, homeField], { mark: 'uncharted', where: w });
  }
  const setl = s.locs.filter(l => l.settle);
  return encMake(ref, 'systems', encSysTitle(id), `${starLabel(s)} system, ${encPlural(w.jumps, 'jump')} and ${w.ly.toFixed(1)} ly from here.`, [
    ...base, encStarField(s), encHolder(s, true), status, ally, encField('Peoples', encPeoples(s.peoples)),
    encField('Settlements', encList(setl.map(l => encLink('settlement:' + l.id)))),
    !setl.length ? encField('Settlements', s.status === 'abandoned' ? 'Abandoned. Only ruins remain.' : s.primitive ? `No spacefarers. A pre-spaceflight ${peopleAdj(s.primitive)} world.` : 'None. More stars than minds to visit them.') : null,
    gates, homeField, s.lore ? encField('Lore', s.lore) : null, s.nebName ? encField('Nebula', `In the ${s.nebName}.`) : null,
    s.den ? encField('Danger', 'A raider den.') : null, encField('Visited', `Day ${Math.floor(G.visited[id])}.`)
  ], { where: w });
};
ENC_ENTRY.settlement = function (id, ref) {
  const l = encTry(() => locById(id)); if (!l || !l.settle) return null;
  const kind = encHas('celestial.settlements:' + l.stype) ? encLink('celestial.settlements:' + l.stype, locType(l)) : locType(l);
  const vis = G.visited[l.sys] != null || G.met[l.id] != null, s = SYS(l.sys), pops = l.pops || s.peoples;
  return encMake(ref, 'settlements', l.sname, `${locType(l)} in the ${encSysTitle(l.sys)} system.`, [
    encField('Kind', kind), encField('System', encLink('system:' + l.sys)),
    ...(!vis ? [] : [encField('Run by', encLink(encOrgRef(l.owner))), encField('Peoples', encPeoples(pops)), ECON[l.econ] ? encField('Economy', encLink('econ:' + l.econ)) : null]),
    G.met[l.id] != null ? encField('Meeting', encMeeting(l.id, G.met[l.id]), ' with the ', encLink('species:' + l.sp), '.') : null
  ]);
};
