'use strict';
// GUI: the Encyclopedia Galactica: its index, a kind's list, and its entries, drawn from what ENC
// gives. In flight it is a page of the captain's console; docked, and on the gate map, it opens
// alone over what she was reading, and Close puts her back. Back follows ENC's trail.
const encKindName = id => (ENC_KINDS.find(k => k[0] === id) || [id, id])[1];
// A part of an entry: plain words, or a term that opens its entry. Drawing it asks only whether the
// ref names something; its gist is worked out when the pointer rests on it.
function encPartHTML(p) {
  if (typeof p === 'string') return esc(p);
  if (!encTitle(p.ref)) return esc(p.text);
  return `<span class="lnk" data-a="enc" data-v="${esc(p.ref)}">${esc(p.text)}</span>`;
}
// A term as a link, and free text with the names found in it as links (a record's own entries first).
const encLnk = (ref, text) => encPartHTML({ ref, text: text || encTitle(ref) || '' });
const encTxt = (text, own) => ENC.link(text, own).map(encPartHTML).join('');
// A line and the small print under it, read as one text: [the line, the small print], each as HTML.
const encTxtPair = (line, small, own) => ENC.linkPair(line, small, own).map(ps => ps.map(encPartHTML).join(''));
const encRowsHTML = refs => `<ul class="codex enc-rows">${refs.map(r => { const e = ENC.get(r); return `<li><button data-a="enc" data-v="${esc(r)}">${esc(e.title)}</button><small>${esc(e.gist)}</small></li>`; }).join('') || '<li class="muted">None yet.</li>'}</ul>`;
function encIndexHTML() {
  return `<h3>Index</h3><ul class="enc-index">${ENC.kinds().map(k => `<li><button data-a="enc" data-v="list:${k.id}">${esc(k.name)}</button><span class="n">${k.count}</span></li>`).join('')}</ul>`;
}
function encListHTML(kind) {
  const unmet = kind === 'species' ? ENC.unmet() : 0;
  return `<h3>${esc(encKindName(kind))}</h3>${encRowsHTML(ENC.list(kind))}${unmet ? `<p class="muted"><b>${unmet} known species not yet contacted</b><br>And more out in the dark.</p>` : ''}`;
}
function encEntryHTML(e) {
  const sys = ENC.mapOf(e.ref); // where "Show on gate map" leads, wherever the map may be opened
  return `<article class="enc-entry"><h3>${esc(e.title)}</h3><p class="enc-kind">${esc(encKindName(e.kind))}${e.mark ? ` · <b class="enc-mark">${esc(e.mark)}</b>` : ''}</p><p class="enc-gist">${esc(e.gist)}</p>
    <dl>${e.fields.map(f => `<dt>${esc(f.label)}</dt><dd>${f.parts.map(encPartHTML).join('')}</dd>`).join('')}</dl>
    ${sys ? `<p>${btn('encmap', sys, 'Show on gate map')}</p>` : ''}
    ${e.see.length ? `<h4>See also</h4><p class="enc-see">${e.see.map(r => `<button data-a="enc" data-v="${esc(r)}">${esc(encTitle(r))}</button>`).join('')}</p>` : ''}</article>`;
}
// The page now open, with the box above it and Back and Close.
function encBodyHTML(head) {
  const page = ENC.here() || 'index';
  const body = page === 'index' ? encIndexHTML() : page.startsWith('list:') ? encListHTML(page.slice(5)) : (ENC.get(page) ? encEntryHTML(ENC.get(page)) : '<p class="muted">There is no such entry.</p>');
  return `${head ? '<h3 class="enc-head">Encyclopedia Galactica</h3>' : ''}<div class="enc-bar">${btn('encback', '', 'Back')}${btn('encclose', '', 'Close')}</div>
    <input id="encbox" class="enc-box" data-in="encfind" placeholder="Type a name" autocomplete="off" aria-label="Find an entry"><ul id="encfound" class="codex enc-found"></ul>${body}`;
}
// Where she was when she left a screen for the encyclopedia, and how far down it she had read: Back and
// Close put her there again. A page of the console, or the captain's papers, comes back as that page.
function encLeave() {
  if (encShowing()) return;
  UI.encFrom = UI.open === 'papers' ? 'papers' : UI.open === 'ship' ? UI.sub : null;
  const b = $panel.querySelector('.body'); UI.encScroll = b ? b.scrollTop : 0;
}
function encReturn() {
  const b = $panel.querySelector('.body'); if (b && UI.encScroll) b.scrollTop = UI.encScroll;
  UI.encScroll = 0;
}
// Opens the encyclopedia at a page, from the dock, the gate map, or the console.
UI.encOpen = function (page = 'index') {
  encLeave(); ENC.close(); ENC.open(page);
  if (UI.open === 'ship') return UI.ship('enc');
  UI.encDraw();
};
// Draws the page now open: alone, over what she was reading, or as a page of the console.
UI.encDraw = function () {
  if (UI.open === 'ship') return UI.ship('enc');
  UI.show(`<div class="dock enc"><header class="dh"><div><h2 class="enc-head">Encyclopedia Galactica</h2><p>Day ${G.day.toFixed(1)}</p></div></header><section class="body">${encBodyHTML(false)}</section></div>`, 'enc');
};
ACT.enc = ref => { encLeave(); ENC.open(ref); UI.encDraw(); };
ACT.encback = () => { if (ENC.back() == null) ACT.encclose(); else UI.encDraw(); };
// Close goes straight home: the page of the console or the papers she left, the dock, the gate map, or her ship in flight.
ACT.encclose = () => {
  const from = UI.encFrom; ENC.close(); UI.encFrom = null;
  if (from === 'papers') UI.papers(UI.papersOf);
  else if (from && UI.open === 'ship') UI.ship(from);
  else if (UI.open === 'enc' && G.mode === 'dock' && PORT.loc && !mapOn()) UI.render();
  else UI.close();
  encReturn();
};
// "Show on gate map" opens the gate map with that system picked. In flight it ends the reading. At a berth it only
// puts the entry aside: the map brings her back to it, with its trail (js/gui/map/over.js).
ACT.encmap = id => UI.mapOpen(id);
// The box lists entries as she types, without redrawing the page (the box keeps its place).
// Leaving the box fires "change" with the words as they were: the names are not drawn afresh then, as the press
// on a name would lose its button before the release.
ACT.encfind = v => {
  const out = $panel.querySelector('#encfound'); if (!out || out.dataset.q === v) return;
  out.dataset.q = v;
  out.innerHTML = ENC.search(v).map(r => `<li><button data-a="enc" data-v="${esc(r.ref)}">${esc(r.label)}</button></li>`).join('');
};
$panel.addEventListener('keydown', e => { if (e.target.id === 'encbox' && e.code === 'Escape') e.target.blur(); });
// Whether the encyclopedia is the page showing, in the console or alone.
const encShowing = () => UI.open === 'enc' || (UI.open === 'ship' && UI.sub === 'enc');
// The gist of a term shows in one line above it while the pointer rests on it; nothing else moves.
// Where the gist stands: above the word, its lower edge 10 clear of the word's top (a large pointer hangs
// below it); with no room above, at the word's left, 12 clear and level with it; with none there either,
// at the top of the window. Never below the word, always inside the window (4 pixels from each edge).
const gistPlace = (r, w, h) => {
  const M = 4, x = Math.max(M, Math.min(r.left, innerWidth - w - M)), y = (v) => Math.max(M, Math.min(v, innerHeight - h - M));
  if (r.top - 10 - h >= M) return { left: x, top: r.top - 10 - h };
  if (r.left - 12 - w >= M) return { left: r.left - 12 - w, top: y(r.top) };
  return { left: x, top: M };
};
const gistOf = e => e.target.closest && e.target.closest('.lnk[data-a="enc"]');
document.addEventListener('mouseover', e => {
  const l = gistOf(e), en = l && ENC.get(l.dataset.v); if (!en) return;
  $gist.textContent = en.gist; $gist.classList.remove('hide');
  // It is measured from the window's corner: a fixed box with no width of its own narrows to the room right of where it last stood.
  $gist.style.left = '0px'; $gist.style.top = '0px';
  const p = gistPlace(l.getBoundingClientRect(), $gist.offsetWidth, $gist.offsetHeight);
  $gist.style.left = p.left + 'px'; $gist.style.top = p.top + 'px';
});
document.addEventListener('mouseout', e => { if (gistOf(e)) UI.hideGist(); });
document.addEventListener('click', UI.hideGist);
