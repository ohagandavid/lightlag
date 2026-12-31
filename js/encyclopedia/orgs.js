'use strict';
// The Encyclopedia Galactica: the entries of civilisations, other organisations, and economies. One
// she has not met gives its name, its kind, and its founders, and nothing of its alignment, its
// capital, or her standing.
const encMetOrgs = empire => Object.keys(G.codex).filter(id => !SP[id] && ORG(id).name !== 'Unknown' && (ORG(id).kind === 'empire') === empire)
  .sort((a, b) => ORG(a).name.localeCompare(ORG(b).name)).map(id => (empire ? 'civ:' : 'org:') + id);
ENC_LISTS.civilisations = () => encMetOrgs(true);
ENC_LISTS.organisations = () => encMetOrgs(false);
ENC_LISTS.economies = () => Object.keys(ECON).map(k => 'econ:' + k);
// Up to 6 systems she has visited that it holds, nearest first.
const encHeldBy = id => Object.keys(G.visited).filter(s => { const y = SYS(s); return y.owner === id || y.govs.includes(id); }).sort((a, b) => encLy(a) - encLy(b)).slice(0, 6);
function encOrg(id, ref) {
  const o = ORG(id); if (!encOrgKnown(id)) return null;
  const empire = o.kind === 'empire', kind = 'civ:' + id === ref ? 'civilisations' : 'organisations';
  if ((empire ? 'civ:' : 'org:') + id !== ref) return null;
  const sp = SP[o.sp] ? encLink('species:' + o.sp) : null;
  if (!G.codex[id]) return encMake(ref, kind, o.name, `${ORGKIND[o.kind]}. Not yet contacted.`, [encField('Kind', ORGKIND[o.kind]), encField('Founded by', sp), encField('Contact', 'Not yet contacted.')]);
  const own = U.homeCiv && U.homeCiv.id === id;
  return encMake(ref, kind, o.name, `${ORGKIND[o.kind]}, ${alignName(o)}. ${empire && SP[o.sp] ? `Founded by ${SP[o.sp].name}; standing` : 'Standing'} ${repLabel(rep(id))}.`, [
    encField('Kind', ORGKIND[o.kind]),
    encField(empire ? 'Founded by' : 'Mostly made of', sp),
    encField('Alignment', alignName(o)),
    encField('Size', ORGSIZE[o.size]),
    empire ? encField('Capital', encLink('system:' + o.cap)) : null,
    o.ally ? encField('Alliance', encLink(encOrgRef(o.ally))) : null,
    own ? encField('Your own', 'Your own civilisation.') : null,
    encField('Standing', repLabel(rep(id))),
    empire ? encField('Systems you have visited', encLinkList(encHeldBy(id).map(s => 'system:' + s))) : null
  ]);
}
ENC_ENTRY.civ = ENC_ENTRY.org = (id, ref) => encOrg(id, ref);
const encGoodNames = ids => ids.map(g => GOOD[g].name).join(', ');
ENC_ENTRY.econ = function (k, ref) {
  const e = Object.hasOwn(ECON, k) ? ECON[k] : null; if (!e) return null;
  const goods = ids => encLinkList(ids.filter(g => GOOD[g]).map(g => 'items.goods:' + g));
  return encMake(ref, 'economies', e.name, `Economy. Makes ${encGoodNames(e.prod)}; wants ${encGoodNames(e.cons)}.`, [encField('Makes', goods(e.prod)), encField('Wants', goods(e.cons))]);
};
