'use strict';
// GUI: the panel every window opens in, its buttons, and toasts.
const $panel = document.getElementById('panel'), $toast = document.getElementById('toast');
const UI = { open: null, tab: 'overview', sub: null, encFrom: null };
// The gist of a term shows in one line above it while the pointer rests on it (js/gui/panels/encyclopedia.js).
// Whatever redraws or closes the panel hides it, as the pointer never leaves the term that is gone.
const $gist = document.createElement('div'); $gist.id = 'gist'; $gist.className = 'hide'; document.body.appendChild($gist);
UI.hideGist = () => $gist.classList.add('hide');
// A page that is drawn again (after a purchase, a sale, a hire, a choice, or a press of the tab that is open) stays scrolled where it was,
// and the browser clamps it to the new end when it has grown shorter. A page is told by what a caller passes as `page`; another tab,
// another page, or a panel opened anew (UI.close forgets it) starts at its top. The open tab is brought into sight in a row too wide.
UI.show = function (html, kind, page) {
  const at = page == null ? null : `${kind}:${page}`, old = $panel.querySelector('.body'), down = at && UI.at === at && old ? old.scrollTop : 0;
  UI.at = at; UI.hideGist(); $panel.innerHTML = html; $panel.classList.remove('hide'); UI.open = kind;
  const body = $panel.querySelector('.body'); if (down && body) body.scrollTop = down;
  const on = $panel.querySelector('.tabs .on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const f = $panel.querySelector('[autofocus]'); if (f) f.focus();
};
UI.close = function () { UI.hideGist(); UI.encFrom = null; UI.at = null; ENC.close(); $panel.classList.add('hide'); $panel.innerHTML = ''; UI.open = null; };
UI.toast = function (text) { const d = document.createElement('div'); d.textContent = text; $toast.appendChild(d); setTimeout(() => d.remove(), 5200); return d; };
$panel.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const fn = ACT[b.dataset.a]; if (fn) { initAudio(); fn(b.dataset.v, b); } });
$panel.addEventListener('input', e => { const fn = ACT[e.target.dataset && e.target.dataset.in]; if (fn) fn(e.target.value, e.target); });
$panel.addEventListener('change', e => { const fn = ACT[e.target.dataset && e.target.dataset.in]; if (fn) fn(e.target.value, e.target); });
const ACT = {};
const btn = (a, v, label, dis = false, cls = '') => `<button data-a="${a}" data-v="${esc(v)}" ${dis ? 'disabled' : ''} class="${cls}">${label}</button>`;
const hz = n => `<span class="hz hz${Math.min(n, 5)}">${n >= 9 ? 'No access' : HAZ[n]} (${n >= 9 ? '?' : n})</span>`;
ACT.closeany = () => { UI.close(); };
