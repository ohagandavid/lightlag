'use strict';
// Flight: versioned, side-effect-free career data migrations and structural validation.
// The browser storage key is independent of this schema number.
const CAREER_SCHEMA = 3;
const OLD_SAVE = 'This career is from a galaxy as it was before its peoples were redrawn. It cannot be loaded.';
const FUTURE_SAVE = 'This career was saved by a newer version of Lightlag. Update the game before loading it.';
const BAD_SAVE = 'bad save';
const saveRecord = o => !!o && typeof o === 'object' && !Array.isArray(o);
const saveHas = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const saveNumber = n => typeof n === 'number' && Number.isFinite(n);
const saveId = s => typeof s === 'string' && /^(?:deep\.\d+|-?\d+\.-?\d+\.-?\d+\.\d+)$/.test(s);
const SAVE_MAPS = ['told', 'hints', 'taken', 'expo', 'scanned', 'looted', 'seen', 'markets', 'etiqKnown', 'wear', 'rep', 'met'];
const SAVE_LISTS = ['log', 'route', 'gates'];
// Historical defaults were formerly scattered through applySave. Keep them here so every
// import and autosave uses the same transition, and so v3 has explicit containers.
function migrateCareer2(g) {
  for (const k of SAVE_MAPS) if (g[k] == null) g[k] = {};
  for (const k of SAVE_LISTS) if (g[k] == null) g[k] = [];
  const p = g.p, h = HULL[p.hull];
  if (g.grav == null) g.grav = true;
  if (p.credits == null) p.credits = 0;
  if (p.wards == null) p.wards = 0;
  if (p.craft == null) p.craft = h.hangar ? h.hangar[1] : 0;
  if (p.gatekits == null) p.gatekits = [];
  if (p.mag == null) { p.mag = {}; p.magSize = launcher(h).size; }
  if (p.magSize == null) p.magSize = launcher(h).size;
  g.v = 3;
  return g;
}
const CAREER_MIGRATIONS = { 2: migrateCareer2 };
// Three fields joined version 3 before any version 3 save was released, so a save of either
// version may lack them. This runs for every version, just before the check. A missing list of
// stops is the route's last system, not [] as SAVE_LISTS would give it, since a route she had
// plotted ends at one.
function fillJoinedFields(g) {
  if (g.stops === undefined) g.stops = Array.isArray(g.route) && g.route.length ? [g.route[g.route.length - 1]] : [];
  if (g.p.cryo === undefined) g.p.cryo = 0;
  if (g.p.handSpecies === undefined) g.p.handSpecies = [];
  return g;
}
function checkCareerBasics(g) {
  if (!saveRecord(g.gen) || !saveRecord(g.p) || !saveNumber(g.gen.seed) ||
      !saveId(g.sys) || !saveNumber(g.day) || g.day < 0 ||
      !saveHas(HULL, g.p.hull) || !MAJOR.includes(g.p.sp) ||
      !(g.gen.species === 'random' || MAJOR.includes(g.gen.species))) throw new Error(BAD_SAVE);
}
function checkCareerSchema(g) {
  checkCareerBasics(g);
  if (g.v !== CAREER_SCHEMA) throw new Error(BAD_SAVE);
  const p = g.p;
  for (const k of SAVE_MAPS.concat(['known', 'visited', 'surveyed', 'codex', 'stats']))
    if (!saveRecord(g[k])) throw new Error(BAD_SAVE);
  for (const k of SAVE_LISTS.concat(['events', 'jobs', 'stops']))
    if (!Array.isArray(g[k])) throw new Error(BAD_SAVE);
  if (!Number.isInteger(p.cryo) || p.cryo < 0 || !Array.isArray(p.handSpecies)) throw new Error(BAD_SAVE);
  if (!saveNumber(g.evSeq) || !saveNumber(g.nextEvt) || typeof g.grav !== 'boolean') throw new Error(BAD_SAVE);
  for (const k of ['credits', 'x', 'y', 'a', 'morale', 'hands', 'pods', 'quarters', 'wards', 'craft'])
    if (!saveNumber(p[k])) throw new Error(BAD_SAVE);
  for (const k of ['lv', 'cargo', 'mag']) if (!saveRecord(p[k])) throw new Error(BAD_SAVE);
  for (const k of ['armor', 'shield', 'reactor', 'engine', 'sensor'])
    if (!saveNumber(p.lv[k])) throw new Error(BAD_SAVE);
  for (const k of ['weapons', 'mods', 'crew', 'gatekits']) if (!Array.isArray(p[k])) throw new Error(BAD_SAVE);
  if (!p.weapons.every(k => saveHas(WEAPONS, k)) ||
      !p.crew.every(c => saveRecord(c) && saveHas(ROLES, c.role)) ||
      !p.gatekits.every(k => saveRecord(k) && saveHas(GATEKIT, k.kit) && saveId(k.from)) ||
      !g.route.every(saveId) || !g.stops.every(saveId) ||
      !g.gates.every(k => saveRecord(k) && saveId(k.a) && saveId(k.b) && (k.ring === 1 || k.ring === 2)) ||
      !g.events.every(e => saveRecord(e) && typeof e.id === 'string' && saveId(e.sys) && saveNumber(e.t)) ||
      !g.jobs.every(saveRecord) || !g.log.every(e => saveRecord(e) && typeof e.text === 'string')) throw new Error(BAD_SAVE);
}
// Reject prototype-changing keys in imported JSON before any game code reads its maps.
function checkSaveKeys(g) {
  const pending = [g];
  while (pending.length) {
    const o = pending.pop();
    if (!o || typeof o !== 'object') continue;
    for (const k of Object.keys(o)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') throw new Error(BAD_SAVE);
      if (o[k] && typeof o[k] === 'object') pending.push(o[k]);
    }
  }
}
function migrateCareerSave(raw) {
  if (!saveRecord(raw) || !Number.isSafeInteger(raw.v) || raw.v < 2) throw new Error(BAD_SAVE);
  if (raw.v > CAREER_SCHEMA) throw new Error(FUTURE_SAVE);
  if (raw.v === 2 && saveRecord(raw.gen) && !raw.gen.species) throw new Error(OLD_SAVE);
  // Only JSON values are part of the save contract; clone before changing anything.
  const g = JSON.parse(JSON.stringify(raw));
  checkSaveKeys(g);
  checkCareerBasics(g);
  let next = g;
  while (next.v < CAREER_SCHEMA) {
    const version = next.v, migrate = CAREER_MIGRATIONS[version];
    if (!migrate) throw new Error(BAD_SAVE);
    next = migrate(next);
    if (next.v !== version + 1) throw new Error(BAD_SAVE);
  }
  checkCareerSchema(fillJoinedFields(next));
  return next;
}
