'use strict';
// Flight: shields, the afterburner, and the flip and burn.
// Flip and burn, for a ship with no forward engine: hold S for FLIP_HOLD seconds and the ship
// swings 180 degrees at its own turn rate, then its main drive fires, on through a standstill
// up to top speed the other way. Let go during the swing and it stays where it had got to.
const FLIP_HOLD = 1;
const AFTERBURN_DRAIN = 78; // power a second while the afterburner fires
// Shields charge from the same power store: SHIELD_POWER power per point of shield, a quarter of
// that on a capital ship (its emitters run off the power plant). They take only what the guns and
// the afterburner leave, nothing at all while the afterburner burns, and with the store empty no
// more than the reactor makes.
const SHIELD_POWER = 2;
const shieldPower = (p = G.p) => SHIELD_POWER * (HULL[p.hull].cap ? 0.25 : 1);
const SHIELD_START = 30; // shield points' worth of power to start the emitters after switching them off
const shieldStart = (p = G.p) => SHIELD_START * shieldPower(p);
// K: switched off, the shields drop to nothing and draw no power; switching them on costs a
// lump of power to start the emitters, and they won't start without it.
function toggleShields() {
  if (F.spool || F.dead) return;
  if (!P.shOff) { P.shOff = true; P.shield = 0; P.charging = false; msg('Shields off: the reactor\'s power is all for the guns and the drive.', '#9cf'); return; }
  const cost = shieldStart();
  if (P.energy < cost) { msg(`The shields need ${cost} power to start; you have ${Math.floor(P.energy)}.`, '#ff9a7a'); return; }
  P.energy -= cost; P.shOff = false; msg(`Shields on: starting the emitters took ${cost} power.`, '#9cf');
}
function chargeShields(dt, st) {
  P.charging = false;
  if (P.shOff) { P.shield = 0; return; }
  if (P.burnHeld) return; // the afterburner comes first, even while it sputters for want of power
  // the save keeps the last hit by the old session's clock, which restarts at nought on loading:
  // a hit seemingly still to come was long ago
  const since = F.t - (P.lastHit || -9);
  if (P.burn || F.spool || (since >= 0 && since <= 1.5) || P.shield >= st.maxShield) return;
  const cost = shieldPower(), got = Math.min(st.maxShield - P.shield, st.shieldRegen * dt, Math.max(0, P.energy) / cost);
  if (got <= 0) return;
  P.shield += got; P.energy -= got * cost; F.shieldDraw = (F.shieldDraw || 0) + got * cost; P.charging = true;
}
function flipTick(dt, st) {
  const f = F.flip || (F.flip = { t: 0, want: P.a + Math.PI, burn: false });
  f.t += dt;
  if (f.t < FLIP_HOLD || f.burn) return;
  if (turnTo(P, f.want, dt, st.turn) < 1e-3) { P.a = f.want; f.burn = true; }
}
