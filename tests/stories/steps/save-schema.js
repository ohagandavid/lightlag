'use strict';
// Saved careers: migration at the browser and import boundaries.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

When('their browser save is replaced with a compatible schema 2 career', async function () {
  this.legacySave = await this.play(() => {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY)); raw.v = 2; delete raw.log;
    const text = JSON.stringify(raw); localStorage.setItem(SAVE_KEY, text); return text;
  });
});
Then('the browser has a current schema save and the exact original migration backup', async function () {
  const r = await this.play(() => ({
    version: G.v, current: JSON.parse(localStorage.getItem(SAVE_KEY)).v,
    expected: CAREER_SCHEMA, backup: localStorage.getItem(SAVE_MIGRATION_BACKUP)
  }));
  assert.equal(r.version, r.expected); assert.equal(r.current, r.expected);
  assert.equal(r.backup, this.legacySave);
});
When('they try to import a career from a newer save schema', async function () {
  this.before = await this.play(() => ({ seed: G.seed, sys: G.sys, day: G.day, credits: G.p.credits, hull: G.p.hull }));
  await this.play(() => {
    const g = JSON.parse(JSON.stringify(G)); g.v = CAREER_SCHEMA + 1; g.p.credits += 1;
    STORY.mem.saved = localStorage.getItem(SAVE_KEY);
    STORY.press('Escape'); STORY.click('import');
    STORY.type('textarea', btoa(unescape(encodeURIComponent(JSON.stringify(g)))));
    STORY.click('doimport');
    if (localStorage.getItem(SAVE_KEY) !== STORY.mem.saved) throw new Error('the browser save was replaced');
  });
});
