'use strict';
// GUI: landed on a world with no settlement, holding station over a giant, or aboard a derelict.
// The ship has landed (port/expedition.js): the GUI shows the ground, or the cloud tops of a world
// with none, and what could be done there.
UI.land = function (l) {
  const st = pstats(), g = PORT.ground(l), prim = l.primitive, n = g.drones;
  const flown = `Your ${n} drone${n > 1 ? 's' : ''} can`, lost = 'A drone may be lost; the factory rebuilds it.', send = btn('droneexpo', l.id, 'Send the drones down', false, 'big');
  // what the crew may do (who may go is the game's rule: PORT.ground), then what drones may do instead
  let crew, drones = '';
  if (g.groundless) {
    crew = prim ? `<p class="bad">${cap(aan(esc(prim.era)))} civilisation of ${esc(SP[prim.sp].name)} lives in the clouds below. Every spacefaring power observes non-interference here; drones would be seen.</p>`
      : g.picked ? '<p class="muted">Your drones already picked these clouds over recently.</p>'
        : '<p>There is no surface to land on: the ship holds station above the cloud tops. No landing party can go down, in any suit or hull.</p>';
    if (n) drones = `<p class="drones">${flown} dive into the clouds, piloted from aboard: nobody leaves the ship. It takes half a day. ${lost}</p>${send}`;
    else if (!prim && !g.picked) drones = `<p class="bad">Only drones can dive into the clouds. ${droneCap() ? 'Your drone factory has none ready: it builds one a day.' : 'A Drone factory, fitted to a capital ship at an outfitter, builds and keeps them.'}</p>`;
  } else {
    crew = prim ? `<p class="bad">${cap(aan(esc(prim.era)))} civilisation of ${esc(SP[prim.sp].name)} lives below. Every spacefaring power observes non-interference here; a landing party would be seen.</p>`
      : g.party ? `<p>Send a landing party to prospect the surface. It takes half a day. ${st.medic ? 'Your medical staff will stand by.' : 'Without a medic or medbay, injuries are more likely.'}</p>${btn('expedition', l.id, 'Send landing party', false, 'big')}`
        : g.picked ? '<p class="muted">Your crew already picked this site over recently.</p>'
          : `<p class="bad">Surface conditions exceed your environment tolerance (${st.env} of ${l.hazard} needed). Env-suit lockers, hardsuit bays, and pressure-rated hulls raise it.</p>`;
    if (n) drones = `<p class="drones">${flown} go down instead, piloted from aboard: ${st.env >= l.hazard ? 'nobody leaves the ship' : 'the surface can\'t hurt the crew'}. ${lost}</p>${send}`;
  }
  UI.show(`<div class="dock small" style="--sp:#9fb3c8"><header class="dh"><div><h2>${esc(l.name)}</h2><p>${locType(l)} · ${esc(SYS(l.sys).name)} system · ${prim ? 'pre-spaceflight natives' : 'uninhabited'}</p></div></header>
    <section class="body"><p class="lead">${esc(PK[l.kind].ht)}${l.rogue ? '. No sun: only starlight and the heat of its own core' : ''}.</p><dl><dt>Hazard</dt><dd>${hz(l.hazard)}</dd><dt>Your tolerance</dt><dd>${st.env}</dd><dt>Surveyed</dt><dd>${G.surveyed[l.id] != null ? 'Yes' : 'No: scan from orbit with [C]'}</dd></dl>
    ${crew}
    ${drones}
    <div id="expo"></div></section><footer>${btn('leave', '', g.groundless ? 'Break orbit [Esc]' : 'Lift off [Esc]', false, 'big')}</footer></div>`, 'land');
};
function expedition(id, drones) {
  const out = PORT.expedition(id, drones);
  $panel.querySelector('#expo').innerHTML = `<h3>Expedition report</h3>${out.map(t => `<p>${esc(t)}</p>`).join('')}`;
  for (const b of $panel.querySelectorAll('[data-a=expedition], [data-a=droneexpo], .drones')) b.remove();
}
ACT.droneexpo = id => expedition(id, true);
ACT.expedition = id => expedition(id, false);
ACT.leave = () => { UI.close(); PORT.liftOff(); };

// The crew have been aboard a derelict (port/derelict.js): the GUI tells what they found.
UI.derelict = function (l, found) {
  const body = found.stripped ? '<p class="muted">Stripped to the frames. Someone (you) got here first.</p>'
    : `<p class="lead">${esc(found.story)}</p><h3>Salvage</h3><p>${found.salvage.map(esc).join(' · ')}</p>${found.trap ? `<p class="bad">${found.trap}</p>` : ''}`;
  UI.show(`<div class="dock small" style="--sp:#888"><header class="dh"><div><h2>${esc(l.name)}</h2><p>${esc(SYS(l.sys).name)} system</p></div></header><section class="body">${body}</section><footer>${btn('leave', '', 'Cast off [Esc]', false, 'big')}</footer></div>`, 'land');
};
