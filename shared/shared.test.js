import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHook, wrapLines, fitHook } from './headline.js';
import { coverCrop } from './crop.js';

const measure = (text, size = 10) => text.length * size * 0.5;

test('starred words are highlighted', () => {
  assert.deepEqual(parseHook('a *big day* out'), [[
    { text: 'a', bold: false }, { text: 'big', bold: true }, { text: 'day', bold: true }, { text: 'out', bold: false },
  ]]);
});

test('manual line breaks are kept and long lines wrap', () => {
  const lines = wrapLines(parseHook('one\ntwo three four'), measure, 45, 5);
  assert.deepEqual(lines.map((l) => l.words.map((w) => w.text).join(' ')), ['one', 'two three', 'four']);
});

test('a long hook gets a smaller font that fits', () => {
  const limits = { maxWidth: 300, maxHeight: 400, maxLines: 3, base: 60, min: 10, lineHeight: 1.2 };
  const short = fitHook(parseHook('hi there'), measure, limits);
  const long = fitHook(parseHook('this hook has far too many words to fit at the full size'), measure, limits);
  assert.equal(short.size, 60);
  assert.ok(long.size < 60 && long.lines.length <= 3);
});

test('the crop always covers the box and can pan when zoomed', () => {
  const box = { w: 720, h: 1280 };
  for (const [w, h] of [[1920, 1080], [1080, 1920], [1000, 1000], [333, 777]]) {
    const c = coverCrop(w, h, box);
    assert.ok(c.width >= box.w && c.height >= box.h);
  }
  // Same shape as the box: nothing to pan at 100%, room to pan once zoomed in.
  assert.equal(coverCrop(1080, 1920, box, { x: 100 }).left, 0);
  assert.equal(coverCrop(1080, 1920, box, { zoom: 2, x: 100 }).left, 720);
});
