'use strict';
// GUI: the panel every window opens in, its buttons, and toasts.
const $panel = document.getElementById('panel'), $toast = document.getElementById('toast');
const UI = { open: null, tab: 'overview', sub: null, encFrom: null };
// The gist of a term shows in one line above it while the pointer rests on it (js/gui/panels/encyclopedia.js).
// Whatever redraws or closes the panel hides it, as the pointer never leaves the term that is gone.
const $gist = document.createElement('div'); $gist.id = 'gist'; $gist.className = 'hide'; document.body.appendChild($gist);
UI.hideGist = () => $gist.classList.add('hide');
UI.show = function (html, kind) { UI.hideGist(); $panel.innerHTML = html; $panel.classList.remove('hide'); UI.open = kind; const f = $panel.querySelector('[autofocus]'); if (f) f.focus(); };
UI.close = function () { UI.hideGist(); UI.encFrom = null; ENC.close(); $panel.classList.add('hide'); $panel.innerHTML = ''; UI.open = null; };
UI.toast = function (text) { const d = document.createElement('div'); d.textContent = text; $toast.appendChild(d); setTimeout(() => d.remove(), 5200); return d; };
$panel.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const fn = ACT[b.dataset.a]; if (fn) { initAudio(); fn(b.dataset.v, b); } });
$panel.addEventListener('input', e => { const fn = ACT[e.target.dataset && e.target.dataset.in]; if (fn) fn(e.target.value, e.target); });
$panel.addEventListener('change', e => { const fn = ACT[e.target.dataset && e.target.dataset.in]; if (fn) fn(e.target.value, e.target); });
const ACT = {};
const btn = (a, v, label, dis = false, cls = '') => `<button data-a="${a}" data-v="${esc(v)}" ${dis ? 'disabled' : ''} class="${cls}">${label}</button>`;
const hz = n => `<span class="hz hz${Math.min(n, 5)}">${n >= 9 ? 'No access' : HAZ[n]} (${n >= 9 ? '?' : n})</span>`;
ACT.closeany = () => { UI.close(); };
