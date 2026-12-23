// Saved keyword library (db.keywords): one shared list for the whole system. Plain JS so `npm run check` can use it.
// Usage counts are computed from the records, never stored, so they cannot drift after edits and deletes.
import { cleanKeyword, joinKeywords, splitKeywords, uniqueKeywords } from './text.js';

// [{ name, uses }], most used first.
export function keywordLibrary(db) {
  const uses = {};
  db.records.forEach((r) => splitKeywords(r.keywords).forEach((k) => { uses[k.toLowerCase()] = (uses[k.toLowerCase()] || 0) + 1; }));
  return db.keywords.map((name) => ({ name, uses: uses[name.toLowerCase()] || 0 })).sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name));
}

// Admin clean-up: merge/rename `from` into `to` on every paper and in the library. An empty `to` removes it.
export function replaceKeyword(db, from, to) {
  const f = from.toLowerCase();
  const typed = cleanKeyword(to);
  const target = typed && (db.keywords.find((k) => k.toLowerCase() === typed.toLowerCase() && k.toLowerCase() !== f) || typed);
  const swap = (list) => uniqueKeywords(list.flatMap((k) => (k.toLowerCase() !== f ? [k] : target ? [target] : [])));
  let changed = 0; let emptied = 0;
  const records = db.records.map((r) => {
    const list = splitKeywords(r.keywords);
    if (!list.some((k) => k.toLowerCase() === f)) return r;
    const next = swap(list);
    changed += 1;
    if (!next.length) emptied += 1;
    return { ...r, keywords: joinKeywords(next) };
  });
  if (emptied) return { error: `“${from}” is the only keyword on ${emptied} paper${emptied === 1 ? '' : 's'}. Merge it into another keyword instead.` };
  return { db: { ...db, records, keywords: swap(db.keywords) }, target, changed };
}
