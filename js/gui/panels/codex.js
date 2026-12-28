'use strict';
// GUI: the codex page of the captain's console: the species she has met, each by its proper name
// and its common one, with its body, size, home, traits, and homeworld; and the civilisations
// listed apart, each with its founders and her standing. A standing is held with a civilisation,
// never with a species.
const kg = n => `${fmt(n)} kg`, metres = (h, note) => `${h} m${note ? ` (${note})` : ''}`;
// Where a species' homeworld is, or that it has been lost.
function homeworldLine(k) {
  const h = U.homeworld[k]; if (!h) return '';
  const name = sysName(stub(h.id));
  return h.lost ? `Homeworld: lost. ${esc(name)} lies abandoned, among ruins.` : `Homeworld: ${esc(name)}.`;
}
function speciesEntry(k) {
  const s = SP[k];
  if (!s.proper) return `<li style="--sp:${s.color}"><h3>${esc(s.name)}</h3><p>${esc(s.desc)}</p>${s.hazText && k !== 'raider' && k !== 'fauna' ? `<small>Habitat: ${esc(s.hazText)}</small>` : ''}</li>`;
  const traits = s.traits.map(t => `${esc(TRAITS[t].name)}: ${esc(TRAITS[t].desc)}`).join(' ');
  return `<li style="--sp:${s.color}"><h3>${esc(s.proper)} (${esc(s.common)})${s.galactic ? ' · galactic' : ''}</h3><p>${esc(s.desc)}</p>
    <small>Body: ${esc(s.body)}. Mass ${kg(s.mass)}, height ${metres(s.height, s.sizeNote)}.</small>
    <small>Home: ${s.home.map(h => esc(PK[h].name.toLowerCase())).join(', ')}; ${esc(s.hazText)}.${s.galactic ? ' Spread over half the galaxy.' : ''} ${homeworldLine(k)}</small>
    <small>Traits: ${traits}</small>
    <small>Cryobeds: ${s.cryoBlock || (s.hibernates ? 'hibernates without a bed' : s.cold ? 'preferred even between jumps' : 'compatible')}.</small>
    ${s.etiq ? `<p class="${G.etiqKnown[k] ? 'tip' : 'muted'}">${G.etiqKnown[k] ? esc(s.etiqText) : 'Etiquette: unknown. Ask around in cantinas, or learn the hard way.'}</p>` : ''}</li>`;
}
function codexHTML() {
  const met = Object.keys(SP).filter(k => G.codex[k] || k === 'raider' || k === 'fauna').sort((a, b) => (MAJOR.indexOf(a) + 1 || 99) - (MAJOR.indexOf(b) + 1 || 99));
  const unmet = MAJOR.filter(k => !G.codex[k]).length;
  const orgs = Object.keys(G.codex).filter(k => !SP[k]).map(ORG).filter(o => o.name !== 'Unknown').sort((a, b) => a.name.localeCompare(b.name));
  const civs = orgs.filter(o => o.kind === 'empire'), rest = orgs.filter(o => o.kind !== 'empire');
  const org = o => `<li style="--sp:${o.color}"><h3>${esc(cap(o.name))}</h3><p>${ORGKIND[o.kind] || ''} · ${alignName(o)} · ${esc(ORGSIZE[o.size] || '')}${o.sp && SP[o.sp] ? ` · mostly ${esc(SP[o.sp].name)}` : ''}</p><small>Standing: ${repLabel(rep(o.id))}</small></li>`;
  const civ = o => `<li style="--sp:${o.color}"><h3>${esc(cap(o.name))}</h3><p>${alignName(o)} · founded by ${esc(SP[o.sp].name)} (${esc(SP[o.sp].common || SP[o.sp].name)})${U.homeCiv && o.id === U.homeCiv.id ? ' · your own' : ''}</p><small>Standing: ${repLabel(rep(o.id))}</small></li>`;
  return `<h3>Species</h3><ul class="codex">${met.map(speciesEntry).join('')}${unmet ? `<li class="muted"><h3>${unmet} known species not yet contacted</h3><p>And more out in the dark.</p></li>` : ''}</ul>
    <h3>Civilisations</h3><ul class="codex">${civs.map(civ).join('') || '<li class="muted">None met yet.</li>'}</ul>
    ${Object.keys(G.met).length ? `<h3>Meetings</h3><ul class="codex">${Object.entries(G.met).map(([id, d]) => { const l = locById(id); return `<li style="--sp:${SP[l.sp].color}"><h3>${esc(SP[l.sp].name)} of ${esc(l.sname)}</h3><p>${l.stype === 'elderhold' ? `Heard their histories in the dim white light, day ${d.toFixed(1)}.` : `Hosted aboard in a chilled hold on day ${d.toFixed(1)}.`}</p></li>`; }).join('')}</ul>` : ''}
    <h3>Organisations</h3><ul class="codex">${rest.map(org).join('') || '<li class="muted">None met yet.</li>'}</ul>`;
}
