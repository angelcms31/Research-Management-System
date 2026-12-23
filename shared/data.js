// Read-side helpers: lookups, labels, formatting, scoping, search.
import { TYPES, metaOf } from './schema.js';
import { canSee, recordCollege } from './perm.js';
import { agendaLabel, agendaOf } from './agenda.js';
import { TIME_ZONE, honorificText } from './text.js';

export const byId = (list, id) => list.find((x) => x.id === id);
export const nameOf = (db, coll, id, field = 'name') => byId(db[coll], id)?.[field] ?? '—';

// Names always carry an honorific (Rev 3): the per-record choice if there is one, else the person's default from Maintenance.
export const fullName = (p, title = p.honorific || '') => `${title ? `${title} ` : ''}${p.name}`;
export const titleFor = (r, p) => (r.honorifics && r.honorifics[p.id] !== undefined ? honorificText(r.honorifics[p.id]) : p.honorific || '');
// `r.people` holds the authors when the record comes from the API; on the server they are looked up.
export const authorList = (db, r) => r.people || r.authors.map((id) => byId(db[metaOf(r).people], id)).filter(Boolean);
export const authorLabel = (r, p) => fullName(p, titleFor(r, p));
export const authorNames = (db, r) => authorList(db, r).map((p) => authorLabel(r, p)).join(', ') || '—';
export const leadAuthor = (db, r) => authorList(db, r)[0];

// Short label for the record's classifying unit: college code, or office name for employee research.
export const unitLabel = (db, r) => (r.office ? nameOf(db, 'offices', r.office) : nameOf(db, 'colleges', r.college, 'abbr'));
export const collegeAbbr = (db, r) => { const c = recordCollege(db, r); return c ? nameOf(db, 'colleges', c, 'abbr') : null; };
export const agencyName = (db, r) => (r.funded ? nameOf(db, 'fundingAgencies', r.fundingAgency) : '—');
export const semesterName = (db, id) => nameOf(db, 'semesters', id);
export const indexOf = (db, id) => byId(db.indexing, id); // the Journal Type master (kept under its old key)
export const journalTypeText = (db, r) => { const i = indexOf(db, r.indexing); return !i ? '' : i.id === 'others' && r.journalTypeOther ? `Others: ${r.journalTypeOther}` : i.name; };
// "Moved from CIT — College of Industrial Technology on Dec 15, 2026" (Rev 7 history note on a moved paper)
export const moveNoteText = (db, n) => {
  const c = byId(db.colleges, n.from);
  const prog = n.fromProgram && n.toProgram && n.fromProgram !== n.toProgram ? ` (program ${nameOf(db, 'courses', n.fromProgram, 'code')} → ${nameOf(db, 'courses', n.toProgram, 'code')})` : '';
  return `Moved from ${c ? `${c.abbr} — ${c.name}` : 'a previous course'} to ${nameOf(db, 'colleges', n.to, 'abbr')} on ${fmtDate(n.at)}${prog}`;
};
export const isIncomplete = (r) => !!r.missing?.length;
export const titleText = (r) => (isIncomplete(r) ? `${r.title} (Incomplete)` : r.title); // reports and exports
export const userName = (db, id) => byId(db.users, id)?.name ?? 'Unknown user';

// Records visible to this user (role scope).
export const visibleRecords = (db, user) => db.records.filter((r) => canSee(db, user, r));

// Common filters: academic year, semester, college. Empty value = no filter.
export const applyFilters = (db, rows, { year, semester, college } = {}) => rows.filter((r) =>
  (!year || r.year === year) && (!semester || r.semester === semester) && (!college || recordCollege(db, r) === college));

// All words must appear somewhere in the searchable text (Documentation §11.1).
export function matchesQuery(db, r, q) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const hay = [r.title, authorNames(db, r), unitLabel(db, r), nameOf(db, 'colleges', recordCollege(db, r) || '', 'name'), r.journal, r.event, r.venue, r.doi, r.issn, TYPES[r.type].label, r.id, r.controlNo, r.keywords, agendaLabel(agendaOf(r).agenda)]
    .join(' ').toLowerCase();
  return terms.every((t) => hay.includes(t));
}

// Dropdown options from a master list; keeps the currently selected value even if since deactivated.
export const options = (list, labelKey = 'name', keep) => list.filter((x) => x.active !== false || x.id === keep).map((x) => ({ value: x.id, label: x[labelKey] }));

// ─── Formatting ────────────────────────────────────────────────────────────────
const D = new Intl.DateTimeFormat('en-PH', { year: 'numeric', month: 'short', day: 'numeric', timeZone: TIME_ZONE });
const DT = new Intl.DateTimeFormat('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: TIME_ZONE });
export const fmtDate = (v) => (v ? D.format(new Date(v.length === 10 ? `${v}T00:00:00+08:00` : v)) : '—');
export const fmtDateTime = (v) => (v ? DT.format(new Date(v)) : '—');

export function timeAgo(iso) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h > 1 ? 's' : ''} ago`;
  const d = Math.round(h / 24);
  return d < 31 ? `${d} day${d > 1 ? 's' : ''} ago` : fmtDate(iso);
}

export const pct = (n, total) => (total ? `${Math.round((n / total) * 100)}%` : '0%');

// Where "add" / "edit" live: Published Journals use a full page, the rest a side drawer over the list.
export const newPath = (type) => (TYPES[type].layout === 'page' ? `/records/${type}/new` : `/records/${type}?form=new`);
export const editPath = (r, fromDetail) => (TYPES[r.type].layout === 'page' ? `/records/${r.type}/${r.id}/edit` : `/records/${r.type}?form=edit&id=${r.id}${fromDetail ? '&from=detail' : ''}`);

