import { strict as assert } from 'node:assert';
import test from 'node:test';

import { findFolded, foldSearchText } from '../src/popup/search-text.js';
import FuzzySearch from '../src/popup/fuse.js';

const NFD = (text) => text.normalize('NFD');

test('foldSearchText drops case and accents', () => {
  assert.equal(foldSearchText('Nákup'), 'nakup');
  assert.equal(foldSearchText(NFD('Nákup')), 'nakup');
  assert.equal(foldSearchText('Łódź Straße'), 'lodz strasse');
});

test('findFolded returns the matched range of the original text', () => {
  const composed = '/foo/bar/baz/Nákup';
  const [start, end] = findFolded(composed, 'nakup');
  assert.equal(composed.slice(start, end), 'Nákup');

  // Decomposed: the range covers the combining accent, not half a letter.
  const decomposed = NFD('Velký Nákup');
  const [s, e] = findFolded(decomposed, 'NAKUP');
  assert.equal(decomposed.slice(s, e), NFD('Nákup'));

  assert.equal(findFolded('Nákup', 'nakupy'), null);
  assert.equal(findFolded('Nákup', ''), null);
});

test('FuzzySearch matches without accents and highlights the original value', () => {
  const fuse = new FuzzySearch([
    { title: 'Velký Nákup', url: 'https://example.com/a' },
    { title: 'Something else', url: 'https://example.com/b' }
  ], { keys: ['title', 'url'], includeMatches: true });

  const results = fuse.search('nakup');
  assert.equal(results.length, 1);
  const [match] = results[0].matches;
  assert.equal(match.value, 'Velký Nákup');
  const [[start, end]] = match.indices;
  assert.equal(match.value.slice(start, end + 1), 'Nákup');

  assert.equal(fuse.search('VELKY').length, 1);
});
