'use strict';
// The Encyclopedia Galactica: the entries of peoples and their traits. A people she has not met
// is its name and the fact that it has not been contacted; once she meets them the entry is whole.
const kg = n => `${fmt(n)} kg`;
// The peoples she has met, in the order of the roster, and then the rest in the order of the catalogue.
ENC_LISTS.species = () => Object.keys(SP).filter(encMet).sort((a, b) => (MAJOR.indexOf(a) + 1 || 99) - (MAJOR.indexOf(b) + 1 || 99)).map(k => 'species:' + k);
// How many of the major peoples she has not yet contacted.
ENC.unmet = () => MAJOR.filter(k => !G.codex[k]).length;
ENC_LISTS.traits = () => Object.keys(TRAITS).map(k => 'trait:' + k);
// Up to 6 systems she has visited where a people lives, nearest first.
const encFoundIn = k => Object.keys(G.visited).filter(id => SYS(id).peoples.some(p => p.sp === k)).sort((a, b) => encLy(a) - encLy(b)).slice(0, 6);
// What a meeting was, and when: "Hosted aboard in a chilled hold on day 12.4".
const encMeeting = (id, d) => `${locById(id).stype === 'elderhold' ? 'Heard their histories in the dim white light' : 'Hosted aboard in a chilled hold'} on day ${d.toFixed(1)}`;
const encMeetings = k => Object.entries(G.met).filter(([id]) => encTry(() => locById(id).sp === k)).map(([id, d]) => [encMeeting(id, d), ' at ', encLink('settlement:' + id), '.']);
// Her civilisations (met) that this people founded.
const encFounded = k => Object.keys(G.codex).filter(id => !SP[id] && ORG(id).kind === 'empire' && ORG(id).sp === k).map(id => 'civ:' + id);
function encHomeworld(k) {
  const h = U.homeworld[k]; if (!h) return null;
  return encField('Homeworld', h.lost ? ['Lost. ', encLink('system:' + h.id), ' lies abandoned, among ruins.'] : [encLink('system:' + h.id), '.']);
}
// Whether a cryobed will hold them.
const encCryo = s => s.cryoBlock ? `None will hold them: they are ${s.cryoBlock}.` : s.hibernates ? 'They need none: they hibernate through a jump.' : s.cold ? 'They sleep in one gladly, between jumps too.' : 'They can sleep through a jump in one.';
ENC_ENTRY.species = function (k, ref) {
  const s = Object.hasOwn(SP, k) ? SP[k] : null; if (!s) return null;
  if (!encMet(k)) return encMake(ref, 'species', s.name, 'Not yet contacted.', [encField('Contact', 'Not yet contacted.')]);
  if (!s.proper) {
    return encMake(ref, 'species', s.name, s.desc, [encField('About', s.desc), k === 'raider' || k === 'fauna' ? null : encField('Habitat', `${s.hazText}.`),
      ...encMeetings(k).map((m, i) => encField(i ? 'Another meeting' : 'Meeting', m)), encField('Where you have found them', encList(encFoundIn(k).map(id => encLink('system:' + id))))]);
  }
  const meet = encMeetings(k), found = encFoundIn(k);
  return encMake(ref, 'species', s.name, `${s.proper} (${s.common}). ${s.body}.`, [
    encField('Names', `${s.proper} (${s.common})`),
    encField('About', s.desc),
    s.port ? encField('At their ports', s.port) : null,
    encField('Body', `${s.body}.`),
    encField('Mass', kg(s.mass)),
    encField('Size', speciesSize(s)),
    encField('Home', encLinkList(s.home.map(h => 'celestial.planets:' + h)), `. ${s.hazText.replace(/\.$/, '')}.`),
    encField('Cryobeds', encCryo(s)),
    s.galactic ? encField('Range', 'Galactic: spread over half the galaxy.') : null,
    encField('Traits', encLinkList(s.traits.map(t => 'trait:' + t))),
    encHomeworld(k),
    encField('Civilisations founded', encLinkList(encFounded(k))),
    s.etiq ? encField('Etiquette', G.etiqKnown[k] ? customText(k) : 'Unknown. Ask around in cantinas, fly with a Tactician, or learn the hard way.') : null,
    ...meet.map((m, i) => encField(i ? 'Another meeting' : 'Meeting', m)),
    encField('Where you have found them', encList(found.map(id => encLink('system:' + id))))
  ]);
};
ENC_ENTRY.trait = function (t, ref) {
  const tr = Object.hasOwn(TRAITS, t) ? TRAITS[t] : null; if (!tr) return null;
  const has = Object.keys(SP).filter(k => (SP[k].traits || []).includes(t)), met = has.filter(encMet), rest = has.length - met.length;
  const items = met.map(k => encLink('species:' + k));
  if (rest) items.push(`${rest} ${rest === 1 ? 'people' : 'peoples'} not yet contacted`);
  return encMake(ref, 'traits', tr.name, `Trait. ${tr.desc}`, [encField('What it does', tr.desc), encField('Peoples', encList(items))]);
};
