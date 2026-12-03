// Case and accent folding for the popup's local filters, the same folding the
// server applies to full-text search (canvas-synapsd src/utils/search-text.js):
// "nakup" finds "Nákup", whether the name is stored composed or decomposed (NFD,
// as macOS writes file names).

// Latin letters with no Unicode decomposition, so stripping marks leaves them as is.
const UNDECOMPOSED_LETTERS = { 'ł': 'l', 'ø': 'o', 'đ': 'd', 'ð': 'd', 'ħ': 'h', 'ŧ': 't', 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'þ': 'th', 'ı': 'i' };

export function foldSearchText(text) {
  return String(text).toLowerCase().normalize('NFKD').replace(/\p{M}+/gu, '')
    .replace(/[łøđðħŧßæœþı]/g, (c) => UNDECOMPOSED_LETTERS[c]);
}

/**
 * Fold text and remember where each folded character came from, so a match
 * found in the folded text can be highlighted in the original.
 * @returns {{ folded: string, starts: number[], ends: number[] }} folded[k]
 *   comes from text.slice(starts[k], ends[k])
 */
export function foldWithOffsets(text) {
  const source = String(text);
  let folded = '';
  const starts = [];
  const ends = [];
  let i = 0;
  for (const ch of source) {
    const part = foldSearchText(ch);
    if (part === '' && ends.length) {
      // A combining mark (decomposed input) belongs to the letter before it.
      ends[ends.length - 1] = i + ch.length;
    }
    for (let k = 0; k < part.length; k++) {
      starts.push(i);
      ends.push(i + ch.length);
    }
    folded += part;
    i += ch.length;
  }
  return { folded, starts, ends };
}

/**
 * Find a query in text, ignoring case and accents.
 * @returns {[number, number] | null} [start, end) in the original text
 */
export function findFolded(text, query) {
  const needle = foldSearchText(query);
  if (!needle) return null;
  const { folded, starts, ends } = foldWithOffsets(text);
  const at = folded.indexOf(needle);
  if (at === -1) return null;
  return [starts[at], ends[at + needle.length - 1]];
}
