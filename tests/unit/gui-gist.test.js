'use strict';
// The gist, the line that shows above an encyclopedia link while the pointer rests on it (js/gui,
// so the whole page is loaded). It stands above the word so a large cursor does not hide it.
// jsdom has no layout, so the boxes are made up: a word's box is given to gistPlace, and the page
// is given a link with a getBoundingClientRect and a #gist with an offsetWidth and offsetHeight.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

const W = 800, H = 600;
const box = (left, top, width = 60, height = 18) => ({ left, top, right: left + width, bottom: top + height });

test('The gist of a link stands above it, clear of the pointer; with no room above it stands at its left; and it is always inside the window', () => {
  const g = load({ width: W, height: H });
  const place = (r, w, h) => g.run(`gistPlace(${JSON.stringify(r)}, ${w}, ${h})`);

  // a word in mid-screen: left edges level, the gist's lower edge 10 pixels above the word's top
  assert.deepEqual(place(box(400, 300), 200, 20), { left: 400, top: 270 }, 'one line above a word mid-screen');
  // a gist of two lines is taller, so it stands higher, its lower edge still 10 clear
  assert.deepEqual(place(box(400, 300), 200, 40), { left: 400, top: 250 }, 'two lines above a word mid-screen');
  // a word near the right edge: the gist moves left to stay in the window, 4 pixels from its edge
  assert.deepEqual(place(box(760, 300), 200, 20), { left: W - 200 - 4, top: 270 }, 'near the right edge');
  // just room above: the gist's top is exactly 4 pixels down
  assert.deepEqual(place(box(400, 34), 200, 20), { left: 400, top: 4 }, 'room above to the last pixel');
  // no room above (20 pixels from the top): at the word's left, 12 pixels clear and level with it
  assert.deepEqual(place(box(400, 20), 200, 20), { left: 400 - 12 - 200, top: 20 }, 'no room above, room at the left');
  // the same with a gist of two lines, still level with the word's top
  assert.deepEqual(place(box(400, 20), 200, 40), { left: 400 - 12 - 200, top: 20 }, 'two lines at the word\'s left');
  // at the left, a tall gist is kept inside the window from top to bottom
  assert.deepEqual(place(box(400, 1), 200, 40), { left: 400 - 12 - 200, top: 4 }, 'at the left, kept below the top');
  // no room at the left either (the word in the top left corner): the top of the window, 4 pixels down
  assert.deepEqual(place(box(0, 0), 200, 20), { left: 4, top: 4 }, 'in the top left corner');
  // a word in the top right corner: no room above, and the left of it is free
  assert.deepEqual(place(box(W - 60, 0), 200, 20), { left: W - 60 - 12 - 200, top: 4 }, 'in the top right corner');
  // never below the word, and always wholly inside the window, wherever the word is
  for (const [x, y] of [[0, 0], [0, 300], [W - 60, 0], [W - 60, H - 18], [400, 0], [400, 10], [400, H - 18], [3, 12]]) {
    for (const h of [20, 40]) {
      const p = place(box(x, y), 200, h), r = box(x, y);
      assert.ok(p.left >= 4 && p.left + 200 <= W - 4 && p.top >= 4 && p.top + h <= H - 4, `inside the window for a word at ${x},${y}, ${h} high: ${JSON.stringify(p)}`);
      assert.ok(p.top < r.bottom, `not below the word at ${x},${y}: ${JSON.stringify(p)}`);
    }
  }

  // through the page: the pointer rests on a drawn link and #gist takes its place
  g.run('startNew(21)');
  const done = g.play((W, box) => {
    const ref = ENC.list(ENC.kinds().find(k => k.count).id)[0];
    const l = document.createElement('span'); l.className = 'lnk'; l.dataset.a = 'enc'; l.dataset.v = ref; l.textContent = 'word';
    document.body.appendChild(l);
    l.getBoundingClientRect = () => box;
    const gist = document.getElementById('gist');
    Object.defineProperty(gist, 'offsetWidth', { value: 150, configurable: true });
    Object.defineProperty(gist, 'offsetHeight', { value: 20, configurable: true });
    l.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    return { left: gist.style.left, top: gist.style.top, hidden: gist.classList.contains('hide') };
  }, W, box(300, 200));
  assert.equal(done.hidden, false, 'the gist shows');
  assert.equal(done.left, '300px', 'its left edge at the word\'s left');
  assert.equal(done.top, '170px', 'its lower edge 10 pixels above the word');

  // a browser measures a #gist that is position:fixed and has no width of its own (style.css) in the room
  // right of its current left, so a long line is narrow and tall when it was last shown near the right edge:
  // the gist must be measured at the window's top left corner, or it is placed for a size it then outgrows
  const again = g.play((W, near, high, textFull, longFull) => {
    const mk = (box, v) => {
      const l = document.createElement('span'); l.className = 'lnk'; l.dataset.a = 'enc'; l.dataset.v = v; l.textContent = 'word';
      document.body.appendChild(l); l.getBoundingClientRect = () => box; return l;
    };
    const refs = ENC.list(ENC.kinds().find(k => k.count).id);
    const gist = document.getElementById('gist');
    let full = textFull;
    const room = () => Math.max(1, innerWidth - (parseFloat(gist.style.left) || 0));
    const wide = () => Math.min(full, room());
    Object.defineProperty(gist, 'offsetWidth', { get: wide, configurable: true });
    Object.defineProperty(gist, 'offsetHeight', { get: () => 20 * Math.ceil(full / wide()), configurable: true });
    mk(near, refs[0]).dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    const first = { left: gist.style.left, top: gist.style.top };
    full = longFull;
    mk(high, refs[0]).dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    return { first, left: parseFloat(gist.style.left), top: parseFloat(gist.style.top), w: wide(), h: 20 * Math.ceil(full / wide()) };
  }, W, box(W - 40, 300), box(100, 40), 100, 500);
  assert.equal(parseFloat(again.first.left), W - 100 - 4, 'the first, short gist stands at the right edge');
  assert.deepEqual({ left: again.left, top: again.top }, place(box(100, 40), 500, 20),
    'the long gist, measured at its full size, stands above the word at its left, not placed for the narrow size it had by the right edge');
  assert.ok(again.top + again.h <= 40 - 10, 'and its lower edge is at least 10 pixels above the word');
});
