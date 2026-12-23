// Small text helpers shared by forms, validation and the seed (plain JS, no imports).
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const ABSTRACT_MIN_WORDS = 250;
export const ABSTRACT_MAX_WORDS = 300;
export const KEYWORDS_MAX = 10;
export const KEYWORD_MAX_LENGTH = 40;
export const wordCount = (s) => { const t = (s || '').trim(); return t ? t.split(/\s+/).length : 0; };

// Keywords are stored on a record as one "a, b, c" string: a keyword never contains a comma (comma adds it).
// Comparison is case-insensitive; the first spelling wins.
export const cleanKeyword = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
export const uniqueKeywords = (list) => {
  const seen = new Set();
  return list.map(cleanKeyword).filter((k) => k && !seen.has(k.toLowerCase()) && seen.add(k.toLowerCase()));
};
export const splitKeywords = (s) => uniqueKeywords(String(s || '').split(','));
export const joinKeywords = (list) => list.join(', ');

// Honorifics offered in the title editor; "Other" lets the user type their own.
export const HONORIFICS = ['Dr.', 'Atty.', 'Prof.', 'Engr.', 'Mr.', 'Ms.', 'Mrs.'];
// A person's default honorific (free text in Maintenance) → the editor's { sel, other } shape.
export const honorificEntry = (text) => {
  const t = (text || '').trim();
  return HONORIFICS.includes(t) || !t ? { sel: t, other: '' } : { sel: 'Other', other: t };
};
export const honorificText = (h) => (!h ? '' : h.sel === 'Other' ? (h.other || '').trim() : h.sel || '');

// Calendar date in the Philippines as YYYY-MM-DD, whatever time zone the computer uses.
export const TIME_ZONE = 'Asia/Manila';
export const ymd = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: TIME_ZONE });
