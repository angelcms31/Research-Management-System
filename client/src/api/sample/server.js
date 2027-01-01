// Sample API (development only). It answers the same requests, with the same shapes, as the real server will, and applies the
// same role rules, so the screens can be reviewed before the server and database exist. Everything resets on page reload.
import { ApiError } from '../errors.js';
import { makeEmail, makeSampleDb } from './db.js';
import { importPreview, importRows } from './imports.js';
import { MASTERS, ROLES, TYPES, TYPE_LIST, UNIT, metaOf } from '../../../../shared/schema.js';
import { canArchive, canAudit, canCreate, canEdit, canOpenArchive, canReports, canSee, canSeeDrive, isAdmin, isContributor, isRealAdmin, recordCollege, visibleTypes } from '../../../../shared/perm.js';
import { applyFilters, authorList, authorNames, byId, fmtDateTime, fullName, indexOf, matchesQuery, nameOf, semesterName, unitLabel, userName } from '../../../../shared/data.js';
import { AGENDA_OPTIONS, agendaLabel, agendaOf } from '../../../../shared/agenda.js';
import { activeDelegationFor, delegationStatus, validateDelegation } from '../../../../shared/delegation.js';
import { keywordLibrary, replaceKeyword } from '../../../../shared/keywords.js';
import { makeControlNo } from '../../../../shared/letter.js';
import { EMPLOYEE_REPORTS, REPORTS, buildCustom } from '../../../../shared/reports.js';
import { KEYWORDS_MAX, joinKeywords, splitKeywords, uniqueKeywords, ymd } from '../../../../shared/text.js';
import { validateMaster, validatePasswordChange, validateRecord, validateUser } from '../../../../shared/validate.js';
import { deleteAt, daysLeft, isExpired } from '../../../../shared/archive.js';
import { tableFor } from '../../../../shared/columns.js';

let db = makeSampleDb();
const SESSION = 'plm-sample-user';
const store = globalThis.sessionStorage;
let userId = store?.getItem(SESSION) || null;
const imports = new Map();

// Which screen state to show: normal | loading | error | empty. `conflict`: someone else edits a paper just before it is saved.
export const preview = { screen: 'normal', conflict: false };

// ─── Small helpers ─────────────────────────────────────────────────────────────
const newId = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const plural = (n, w = 'paper') => `${n} ${w}${n === 1 ? '' : 's'}`;
const deny = (msg = 'You do not have access to this.') => { throw new ApiError(403, msg); };
const missing = (msg = 'Not found. It may have been archived or deleted, or you may not have access to it.') => { throw new ApiError(404, msg); };
const invalid = (errors) => { throw new ApiError(422, 'Please fix the highlighted fields.', { errors }); };
const some = (list) => (preview.screen === 'empty' ? [] : list); // the "empty" preview
const pageOf = (rows, params, fallback = 10) => {
  const size = +params.size || fallback;
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const focus = params.focus ? rows.findIndex((r) => r.id === params.focus) : -1; // the page that holds a just-saved row
  const page = focus >= 0 ? Math.floor(focus / size) + 1 : Math.min(Math.max(1, +params.page || 1), pages);
  return { rows: rows.slice((page - 1) * size, page * size), total: rows.length, page };
};

const setUser = (id) => { userId = id; if (id) store?.setItem(SESSION, id); else store?.removeItem(SESSION); };
export const signInAs = setUser;
export const sampleUsers = () => db.users;

// While a delegation covers today, the delegate acts with administrator rights; every check goes through here.
function me() {
  const u = db.users.find((x) => x.id === userId && x.status === 'active');
  if (!u) return null;
  const d = u.role === 'admin' ? null : activeDelegationFor(db, u.id);
  return d ? { ...u, role: 'admin', baseRole: u.role, college: null, actingFor: { id: d.adminId, name: userName(db, d.adminId), until: d.endDate, delegationId: d.id } } : u;
}
const need = () => me() || (() => { throw new ApiError(401, 'Please sign in.'); })();
const admin = () => { const u = need(); return isAdmin(u) ? u : deny(); };

function log(u, e) {
  db.audit.unshift({ id: newId('a'), ts: new Date().toISOString(), userId: u?.id || null, userName: u?.name || 'Anonymous', role: u ? u.baseRole || u.role : null, actingFor: u?.actingFor?.name || null, college: null, recordId: null, recordTitle: '', ...e });
}
const logRecord = (u, r, action, summary, extra) => log(u, { action, module: TYPES[r.type].label, recordId: r.id, recordTitle: r.title, summary, kind: metaOf(r).people, college: recordCollege(db, r), ...extra });

const personDto = ({ id, name, honorific, college, office, course, active }) => ({ id, name, honorific, college, office, course, active });
const userDto = (u) => {
  const list = ROLES[u.role].people;
  const p = list && byId(db[list], u.personId);
  return { id: u.id, name: u.name, email: u.email, role: u.role, baseRole: u.baseRole, college: u.college, personId: u.personId, status: u.status, photoUrl: u.photoUrl || null, lastLogin: u.lastLogin, mustChangePassword: !!u.mustChangePassword, actingFor: u.actingFor,
    person: p ? personDto(p) : null, scope: u.role === 'coordinator' ? nameOf(db, 'colleges', u.college, 'abbr') : p ? fullName(p) : '—' };
};
const letterDto = (e) => e && { id: e.id, to: e.to, subject: e.subject, sentAt: e.sentAt, status: e.status, error: e.error, controlNo: e.controlNo, recordId: e.recordId };

function recordDto(u, r, full) {
  const { abstract, driveLink, agendaOverride, ...rest } = r;
  const drive = canSeeDrive(db, u, r);
  return { ...rest, people: authorList(db, r).map(personDto), agendaTag: agendaOf(r), hasDrive: drive && !!driveLink, createdByName: userName(db, r.createdBy), updatedByName: userName(db, r.updatedBy),
    can: { edit: canEdit(db, u, r), archive: canArchive(db, u, r) },
    ...(full ? { abstract, showDrive: drive, driveLink: drive ? driveLink : undefined, agendaCorrectedAt: agendaOverride?.at, moveNotes: (r.moveNotes || []).map((n) => ({ ...n, byName: userName(db, n.by) })) } : {}) };
}
const visible = (u) => some(db.records.filter((r) => canSee(db, u, r)));
const recordFor = (u, id) => { const r = db.records.find((x) => x.id === id); return r && canSee(db, u, r) ? r : missing(); };

// ─── Papers ────────────────────────────────────────────────────────────────────
const DIFF = { title: 'title', authors: 'authors', honorifics: 'author titles', email: 'email address', abstract: 'abstract', keywords: 'keywords', college: 'course', office: 'office',
  course: 'program', year: 'academic year', semester: 'semester', funded: 'funding', fundingAgency: 'funding agency', event: 'event', venue: 'venue', eventDate: 'event date', journal: 'journal',
  issn: 'ISSN', volume: 'volume', yearPublished: 'year published', doi: 'DOI', indexing: 'journal type', journalTypeOther: 'journal type (other)', authorKind: 'author type', driveLink: 'Google Drive link' };
const WRITABLE = ['type', ...Object.keys(DIFF)];
const SORTS = {
  title: (r) => r.title.toLowerCase(), authors: (r) => authorNames(db, r).toLowerCase(), unit: (r) => unitLabel(db, r), year: (r) => `${r.year}${r.semester}`, createdAt: (r) => r.createdAt, status: (r) => r.createdAt,
  indexing: (r) => indexOf(db, r.indexing)?.name || '', agenda: (r) => agendaLabel(agendaOf(r).agenda), sustain: (r) => (agendaOf(r).sustainable ? 1 : 0), funded: (r) => (r.funded ? 1 : 0), n: (r) => r.authors.length,
};

function filterRecords(u, p) {
  const isOffice = TYPES[p.type]?.unit === 'office';
  const rows = visible(u).filter((r) => (!p.type || r.type === p.type) && (!p.year || r.year === p.year) && (!p.semester || r.semester === p.semester)
    && (!p.unit || (isOffice ? r.office : r.college) === p.unit) && (!p.indexing || r.indexing === p.indexing) && (!p.funding || (p.funding === 'yes') === !!r.funded)
    && (!p.agenda || agendaOf(r).agenda === p.agenda) && (!p.sustain || (p.sustain === 'yes') === agendaOf(r).sustainable) && (!p.kind || metaOf(r).people === p.kind)
    && (!p.completeness || !isAdmin(u) || (p.completeness === 'incomplete') === !!r.missing.length) && (!p.q || matchesQuery(db, r, p.q)));
  const g = SORTS[p.sort] || SORTS.createdAt;
  const dir = p.dir === 'asc' ? 1 : -1;
  return rows.sort((a, b) => { const x = g(a); const y = g(b); return (x < y ? -1 : x > y ? 1 : 0) * dir; });
}

const nextNo = (key) => { db.counters[key] = (db.counters[key] || 0) + 1; return db.counters[key]; };
function insertRecord(u, data, { letter = true, imported = false, missingFields = [] } = {}) {
  const now = new Date().toISOString();
  const year = ymd().slice(0, 4);
  const r = { agendaOverride: null, moveNotes: [], ...data, id: `${TYPES[data.type].prefix}-${String(nextNo(TYPES[data.type].prefix)).padStart(4, '0')}`, status: 'uploaded', controlNo: makeControlNo(year, nextNo(year)),
    version: 1, missing: missingFields, imported, createdAt: now, createdBy: u.id, updatedAt: now, updatedBy: u.id };
  db.records.unshift(r);
  db.keywords = uniqueKeywords([...db.keywords, ...splitKeywords(r.keywords)]);
  if (letter && r.email) db.emails.unshift({ id: newId('m'), ...makeEmail(db, r) });
  return r;
}

function checkRecord(u, body, existing) {
  const data = Object.fromEntries(WRITABLE.map((k) => [k, body[k]]));
  const errors = validateRecord({ ...data, id: existing?.id }, db);
  const unit = metaOf(data).unit;
  const course = byId(db.colleges, data.college);
  if (unit === 'college' && course?.active === false && data.college !== existing?.college) errors.college = `${course.abbr} is deactivated. New papers cannot be added to it. Choose an active ${UNIT.lower}.`;
  if (Object.keys(errors).length) invalid(errors);
  return data;
}

function createRecord(u, body) {
  if (!TYPES[body.type] || !canCreate(db, u, { ...body, createdBy: null })) deny('You cannot add this type of paper.');
  const r = insertRecord(u, checkRecord(u, body));
  logRecord(u, r, 'create', `Uploaded and accredited. Acknowledgement Letter ${r.controlNo} emailed to ${r.email}`);
  return recordDto(u, r, true);
}

function updateRecord(u, id, body) {
  const r = recordFor(u, id);
  if (!canEdit(db, u, r)) deny('You cannot edit this paper.');
  if (preview.conflict) { // preview: someone else saves first
    preview.conflict = false;
    const other = db.users.find((x) => x.role === 'admin' && x.id !== u.id) || db.users.find((x) => x.id === 'u-staff');
    Object.assign(r, { version: r.version + 1, updatedAt: new Date().toISOString(), updatedBy: other.id, volume: r.volume, title: r.title.endsWith(' (Revised)') ? r.title : `${r.title} (Revised)` });
    logRecord(other, r, 'update', 'Updated: title');
  }
  if (body.version !== r.version) throw new ApiError(409, 'Someone else changed this paper while you were editing it.', { data: { by: userName(db, r.updatedBy), at: r.updatedAt } });
  const data = checkRecord(u, { ...body, type: r.type, authorKind: r.authorKind }, r);
  if (!canEdit(db, u, { ...r, ...data })) deny('You cannot move this paper out of your own scope.');
  const same = (k) => JSON.stringify(r[k] ?? null) === JSON.stringify(data[k] ?? null);
  const changed = Object.keys(DIFF).filter((k) => !same(k) && !(!r[k] && !data[k])).map((k) => DIFF[k]);
  Object.assign(r, data, { missing: [], version: r.version + 1, updatedAt: new Date().toISOString(), updatedBy: u.id });
  db.keywords = uniqueKeywords([...db.keywords, ...splitKeywords(r.keywords)]);
  logRecord(u, r, 'update', changed.length ? `Updated: ${changed.join(', ')}` : 'Saved with no changes');
  return recordDto(u, r, true);
}

function recordDetail(u, id) {
  const r = recordFor(u, id);
  const kind = metaOf(r).people;
  return {
    record: recordDto(u, r, true),
    letter: letterDto(db.emails.find((e) => e.recordId === r.id)) || null, // the address it was really sent to
    history: db.audit.filter((a) => a.recordId === r.id).slice(0, 12),
    related: visible(u).filter((x) => x.id !== r.id && metaOf(x).people === kind && x.authors.some((a) => r.authors.includes(a))).slice(0, 6).map(({ id: i, type, title, year }) => ({ id: i, type, title, year })),
  };
}
const letterOf = (e) => (e ? { ...letterDto(e), letter: e.letter } : missing('No Acknowledgement Letter was sent for this paper.'));

function setAgenda(u, id, value) {
  const r = recordFor(u, id);
  const fmt = (a) => `${agendaLabel(a.agenda)} · Sustainability ${a.sustainable ? 'Yes' : 'No'}`;
  const before = fmt(agendaOf(r));
  r.agendaOverride = value ? { agenda: value.agenda, sustainable: !!value.sustainable, by: u.id, at: new Date().toISOString() } : null;
  const after = fmt(agendaOf(r));
  logRecord(u, r, 'update', value ? `Research Agenda corrected: ${before} → ${after}` : `Research Agenda reset to automatic tagging (${after})`);
  return recordDto(u, r, true);
}

// ─── Dashboard, My Submissions, repository, reports ────────────────────────────
const ownAudit = (u) => some(db.audit).filter((a) => u.role !== 'coordinator' || (a.college === u.college && a.kind !== 'employees'));

function dashboard(u, p) {
  if (isContributor(u)) deny();
  const college = u.role === 'coordinator' ? u.college : p.college;
  const base = visible(u);
  const rows = applyFilters(db, base, { ...p, college });
  const per = {};
  rows.forEach((r) => { const c = recordCollege(db, r); const k = c ? nameOf(db, 'colleges', c, 'abbr') : 'Offices'; per[k] = (per[k] || 0) + 1; });
  const t = applyFilters(db, base, { semester: p.semester, college }); // the trend ignores the year filter: it is the year axis
  const years = db.academicYears.map((y) => y.label).sort();
  const last = years.reduce((m, y, i) => (t.some((r) => r.year === y) ? i : m), 0);
  const fundable = rows.filter((r) => TYPES[r.type].funding);
  return {
    total: rows.length,
    byType: Object.fromEntries(visibleTypes(u).map((x) => [x.id, rows.filter((r) => r.type === x.id).length])),
    perCollege: Object.entries(per).sort((a, b) => b[1] - a[1]),
    trend: years.slice(0, last + 1).map((y) => [y, t.filter((r) => r.year === y).length]),
    funded: fundable.filter((r) => r.funded).length, fundable: fundable.length,
    byIndex: db.indexing.map((i) => ({ id: i.id, name: i.name, color: i.color, n: rows.filter((r) => r.type === 'published-journals' && r.indexing === i.id).length })),
    activeColleges: new Set(rows.map((r) => recordCollege(db, r)).filter((id) => id && byId(db.colleges, id)?.active !== false)).size,
    incomplete: isAdmin(u) ? base.filter((r) => r.missing.length).length : 0,
    activity: ownAudit(u).filter((a) => ['create', 'update', 'move', 'archive', 'restore', 'delete'].includes(a.action) && /^[A-Z]{2}-\d+/.test(a.recordId || '')).slice(0, 5)
      .map((a) => { const r = db.records.find((x) => x.id === a.recordId); return { id: a.id, ts: a.ts, userName: a.userName, action: a.action, module: a.module, recordTitle: a.recordTitle, link: r ? `/records/${r.type}/${r.id}` : null }; }),
  };
}

function mySubmissions(u, p) {
  if (!isContributor(u)) deny();
  const mine = visible(u);
  const rows = mine.filter((r) => (!p.type || r.type === p.type) && (!p.q || matchesQuery(db, r, p.q))).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const res = pageOf(rows, p);
  return { ...res, rows: res.rows.map((r) => ({ ...recordDto(u, r), hasLetter: db.emails.some((e) => e.recordId === r.id) })), counts: { all: mine.length, ...Object.fromEntries(visibleTypes(u).map((t) => [t.id, mine.filter((r) => r.type === t.id).length])) } };
}

function searchRepository(u, p) {
  const q = p.q || '';
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const score = (r) => terms.reduce((s, t) => s + (r.title.toLowerCase().includes(t) ? 3 : 0) + (authorNames(db, r).toLowerCase().includes(t) ? 2 : 0) + 1, 0);
  const cmp = { title: (a, b) => a.title.localeCompare(b.title), oldest: (a, b) => a.createdAt.localeCompare(b.createdAt), newest: (a, b) => b.createdAt.localeCompare(a.createdAt) }[p.sort]
    || ((a, b) => score(b) - score(a) || b.createdAt.localeCompare(a.createdAt));
  return visible(u).filter((r) => matchesQuery(db, r, q) && (!p.type || r.type === p.type) && (!p.college || recordCollege(db, r) === p.college) && (!p.year || r.year === p.year) && (!p.semester || r.semester === p.semester)
    && (!p.author || r.authors.includes(p.author)) && (!p.index || r.indexing === p.index) && (!p.agenda || agendaOf(r).agenda === p.agenda) && (!p.sustain || (p.sustain === 'yes') === agendaOf(r).sustainable)).sort(cmp);
}
function repository(u, p) {
  if (isContributor(u)) deny();
  const all = visible(u);
  const ids = new Set(all.flatMap((r) => r.authors));
  const authors = [...db.faculty, ...db.students, ...db.employees].filter((x) => ids.has(x.id)).sort((a, b) => a.name.localeCompare(b.name)).map((x) => ({ value: x.id, label: fullName(x) }));
  const n = (fn) => all.filter(fn).length;
  const browse = [
    ['Type', visibleTypes(u).map((t) => ({ k: 'type', v: t.id, label: t.label, n: n((r) => r.type === t.id) }))],
    [UNIT.one, db.colleges.map((c) => ({ k: 'college', v: c.id, label: c.abbr, n: n((r) => recordCollege(db, r) === c.id) }))],
    ['Research Agenda', AGENDA_OPTIONS.map((a) => ({ k: 'agenda', v: a.id, label: a.label, n: n((r) => agendaOf(r).agenda === a.id) }))],
    ['Academic year', db.academicYears.map((y) => ({ k: 'year', v: y.label, label: y.label, n: n((r) => r.year === y.label) }))],
    ['Journal type', db.indexing.map((i) => ({ k: 'index', v: i.id, label: i.name, n: n((r) => r.indexing === i.id) }))],
  ].map(([title, items]) => ({ title, items: items.filter((i) => i.n) }));
  const active = !!p.q || ['type', 'college', 'year', 'semester', 'author', 'index', 'agenda', 'sustain'].some((k) => p[k]);
  const found = active ? searchRepository(u, p) : [];
  const open = (p.expand || '').split(',');
  return { authors, browse, total: found.length, groups: TYPE_LIST.map((t) => { const rows = found.filter((r) => r.type === t.id); return { type: t.id, total: rows.length, rows: (open.includes(t.id) ? rows : rows.slice(0, 5)).map((r) => recordDto(u, r)) }; }).filter((g) => g.total) };
}

function buildReport(u, id, p, custom) {
  if (!canReports(u) || (u.role === 'coordinator' && EMPLOYEE_REPORTS.includes(id))) deny();
  const report = REPORTS.find((r) => r.id === id);
  if (!report && id !== 'custom') missing();
  const college = u.role === 'coordinator' ? u.college : p.college;
  const rows = applyFilters(db, visible(u), { year: report?.ignoreYear ? '' : p.year, semester: p.semester, college })
    .filter((r) => (!p.agenda || agendaOf(r).agenda === p.agenda) && (!p.sustain || (p.sustain === 'yes') === agendaOf(r).sustainable));
  const built = report ? report.build({ db, rows, types: visibleTypes(u) }) : buildCustom(db, rows, custom);
  return {
    ...built, subs: [...(built.subs || [])], matched: rows.length, incomplete: rows.filter((r) => r.missing.length).length, title: report ? report.label : 'Custom Report',
    filters: [!report?.ignoreYear && p.year && `AY ${p.year}`, p.semester && semesterName(db, p.semester), college && nameOf(db, 'colleges', college, 'abbr'), p.agenda && agendaLabel(p.agenda), p.sustain && `Sustainability: ${p.sustain === 'yes' ? 'Yes' : 'No'}`, custom && custom.type !== 'all' && TYPES[custom.type].label].filter(Boolean),
  };
}

// ─── Maintenance ───────────────────────────────────────────────────────────────
// Archived items still count as users of an entry, so restoring one never points to something that is gone.
const withArchived = (coll) => [...db[coll], ...db.archive.filter((a) => a.entity === coll).map((a) => a.item)];
const usage = (entity, id) => MASTERS[entity].refs.reduce((n, [coll, field, isArray]) => n + withArchived(coll).filter((row) => (isArray ? (row[field] || []).includes(id) : row[field] === id)).length, 0);
const showField = (f, row) => (f.source ? byId(db[f.source], row[f.key])?.[f.show || 'name'] || '—' : row[f.key] || '—');
function masterRows(entity, q) {
  const cfg = MASTERS[entity] || missing();
  return some(db[entity]).filter((r) => !q || cfg.fields.some((f) => String(showField(f, r)).toLowerCase().includes(q.toLowerCase()))).sort((a, b) => String(a[cfg.fields[0].key]).localeCompare(String(b[cfg.fields[0].key])));
}
function saveMaster(u, entity, body, id) {
  const cfg = MASTERS[entity] || missing();
  const old = id && (byId(db[entity], id) || missing());
  const item = { active: true, ...old, ...Object.fromEntries([...cfg.fields.map((f) => f.key), 'active'].filter((k) => body[k] !== undefined).map((k) => [k, body[k]])) };
  const errors = validateMaster(entity, item, db, id);
  if (Object.keys(errors).length) invalid(errors);
  if (old) Object.assign(old, item);
  else db[entity].unshift({ ...item, id: entity === 'academicYears' ? item.label : newId(entity.slice(0, 3)) });
  const saved = old || db[entity][0];
  log(u, { action: old ? 'update' : 'create', module: `Maintenance · ${cfg.title}`, recordId: saved.id, recordTitle: saved[cfg.fields[0].key], summary: old && body.active !== undefined && Object.keys(body).length === 1 ? `${cfg.singular} ${body.active ? 'activated' : 'deactivated'}` : `${cfg.singular} ${old ? 'updated' : 'added'}` });
  return saved;
}

// ─── Archive ───────────────────────────────────────────────────────────────────
// db.archive: [{ id, entity, item, archivedAt, archivedBy }]. `entity` is 'records', 'keywords' or a Maintenance list.
const putAway = (u, entity, item) => { db.archive.unshift({ id: newId('ar'), entity, item, archivedAt: new Date().toISOString(), archivedBy: u.id }); return {}; };
const archiveTitle = (a) => (a.entity === 'records' ? a.item.title : a.entity === 'keywords' ? a.item.name : a.item[MASTERS[a.entity].fields[0].key]);
const archiveType = (a) => (a.entity === 'records' ? TYPES[a.item.type].singular : a.entity === 'keywords' ? 'Keyword' : MASTERS[a.entity].singular);
const archiveModule = (a) => (a.entity === 'records' ? TYPES[a.item.type].label : a.entity === 'keywords' ? 'Keyword Library' : `Maintenance · ${MASTERS[a.entity].title}`);
function logArchive(u, a, action, summary) {
  const extra = a.entity === 'records' ? { kind: metaOf(a.item).people, college: recordCollege(db, a.item) } : {};
  log(u, { action, module: archiveModule(a), recordId: a.entity === 'keywords' ? null : a.item.id, recordTitle: archiveTitle(a), summary, ...extra });
}

function archiveRecord(u, id) {
  const r = recordFor(u, id);
  if (!canArchive(db, u, r)) deny('You cannot archive this paper.');
  db.records = db.records.filter((x) => x !== r);
  putAway(u, 'records', r); logArchive(u, db.archive[0], 'archive', 'Record archived');
  return {};
}
function archiveMaster(u, entity, id) {
  const cfg = MASTERS[entity] || missing();
  const item = byId(db[entity], id) || missing();
  const used = usage(entity, id);
  if (used) throw new ApiError(409, `“${item[cfg.fields[0].key]}” is used by ${plural(used, 'other record')} and cannot be archived. Deactivate it instead.`);
  db[entity] = db[entity].filter((x) => x.id !== id);
  putAway(u, entity, item); logArchive(u, db.archive[0], 'archive', `${cfg.singular} archived`);
  return {};
}
// The papers that had the keyword are remembered, so restoring puts it back on them.
function archiveKeyword(u, name) {
  const papers = db.records.filter((r) => splitKeywords(r.keywords).some((k) => k.toLowerCase() === name.toLowerCase())).map((r) => r.id);
  const res = replaceKeyword(db, name, ''); if (res.error) throw new ApiError(422, res.error);
  db = res.db;
  putAway(u, 'keywords', { name, papers }); logArchive(u, db.archive[0], 'archive', `Keyword archived (${plural(papers.length)})`);
  return {};
}

const canSeeArchived = (u, a) => isAdmin(u) || (a.entity === 'records' && canArchive(db, u, a.item));
function archiveList(u, p) {
  if (!canOpenArchive(u)) deny();
  const mine = some(db.archive).filter((a) => canSeeArchived(u, a));
  const inGroup = (g) => mine.filter((a) => !g || (a.entity === 'records') === (g === 'papers'));
  const q = (p.q || '').toLowerCase();
  const rows = inGroup(p.group).filter((a) => !q || `${archiveTitle(a)} ${archiveType(a)} ${a.item.id || ''}`.toLowerCase().includes(q)).sort((a, b) => b.archivedAt.localeCompare(a.archivedAt));
  const res = pageOf(rows, p);
  return { ...res, counts: { all: mine.length, papers: inGroup('papers').length, lists: inGroup('lists').length },
    rows: res.rows.map((a) => ({ id: a.id, title: archiveTitle(a), type: archiveType(a), code: a.entity === 'records' ? a.item.id : '', archivedAt: a.archivedAt, archivedByName: userName(db, a.archivedBy), deleteAt: deleteAt(a.archivedAt), daysLeft: daysLeft(a.archivedAt) })) };
}
function restoreItem(u, id) {
  const a = canOpenArchive(u) ? byId(db.archive, id) : deny();
  if (!a || !canSeeArchived(u, a)) missing('This item is no longer in the archive.');
  if (a.entity === 'records') {
    db.records.unshift(a.item);
    db.keywords = uniqueKeywords([...db.keywords, ...splitKeywords(a.item.keywords)]);
  } else if (a.entity === 'keywords') {
    const ids = new Set(a.item.papers);
    db.records.filter((r) => ids.has(r.id)).forEach((r) => { const list = uniqueKeywords([...splitKeywords(r.keywords), a.item.name]); if (list.length <= KEYWORDS_MAX) { r.keywords = joinKeywords(list); r.version += 1; } });
    db.keywords = uniqueKeywords([...db.keywords, a.item.name]);
  } else {
    const errors = Object.values(validateMaster(a.entity, a.item, db, a.item.id)); // the same name may have been added again
    if (errors.length) throw new ApiError(409, `This cannot be restored. ${errors[0]}`);
    db[a.entity].unshift(a.item);
  }
  db.archive = db.archive.filter((x) => x !== a);
  logArchive(u, a, 'restore', 'Restored from the archive');
  return {};
}
// The real server runs this once a day. Here it runs before every request.
function purgeArchive() {
  const old = db.archive.filter((a) => isExpired(a.archivedAt));
  if (!old.length) return;
  db.archive = db.archive.filter((a) => !old.includes(a));
  old.forEach((a) => logArchive({ name: 'System' }, a, 'delete', 'Deleted automatically after 30 days in the archive'));
}

// ─── Closing a course ──────────────────────────────────────────────────────────
const linkedTo = (id) => ({
  papers: db.records.filter((r) => r.college === id), faculty: db.faculty.filter((x) => x.college === id), students: db.students.filter((x) => x.college === id),
  programs: db.courses.filter((x) => x.college === id), offices: db.offices.filter((x) => x.college === id), coordinators: db.users.filter((x) => x.role === 'coordinator' && x.college === id && x.status === 'active'),
});
const viaOffice = (id) => db.records.filter((r) => r.office && byId(db.offices, r.office)?.college === id).length;
const courseList = () => some([...db.colleges]).sort((a, b) => a.abbr.localeCompare(b.abbr)).map((c) => ({ ...c, counts: { ...Object.fromEntries(Object.entries(linkedTo(c.id)).map(([k, v]) => [k, v.length])), viaOffice: viaOffice(c.id) } }));
function linkedDto(id) {
  const course = byId(db.colleges, id) || missing();
  const l = linkedTo(id);
  const code = (cid) => (cid ? nameOf(db, 'courses', cid, 'code') : '');
  return { course,
    papers: l.papers.map((r) => ({ id: r.id, type: r.type, name: r.title, sub: `${r.id} · ${TYPES[r.type].singular}`, authors: authorNames(db, r), program: r.course, programCode: code(r.course), needsProgram: !!TYPES[r.type].course })),
    faculty: l.faculty.map((p) => ({ id: p.id, name: fullName(p), sub: p.rank || '' })),
    students: l.students.map((p) => ({ id: p.id, name: fullName(p), sub: p.studentNo, program: p.course, programCode: code(p.course), needsProgram: true })),
    programs: l.programs.map((p) => ({ id: p.id, name: `${p.code} — ${p.name}`, sub: p.active === false ? 'Inactive' : '' })),
    offices: l.offices.map((o) => ({ id: o.id, name: o.name, sub: `${o.category} · ${plural(db.records.filter((r) => r.office === o.id).length)}` })),
    coordinators: l.coordinators.map((c) => ({ id: c.id, name: c.name, sub: c.email })) };
}
// moves = { papers|faculty|students|programs|offices|coordinators: [{ id, college, program? }] }. A coordinator may also be { id, deactivate: true }, an office { id, detach: true }.
function planMoves(id, { mode, moves }) {
  const course = byId(db.colleges, id) || missing();
  if (course.active !== false) throw new ApiError(409, `Deactivate ${course.abbr} first.`);
  const linked = linkedDto(id);
  const programHome = Object.fromEntries((moves.programs || []).map((m) => [m.id, m.college]));
  const items = [];
  Object.entries(moves).forEach(([group, list]) => list.forEach((m) => {
    const item = linked[group].find((x) => x.id === m.id) || missing();
    if (m.deactivate || m.detach) { items.push({ group, ...m, name: item.name, sub: item.sub, to: null, note: m.deactivate ? 'Deactivate the account' : `Not attached to any ${UNIT.lower}` }); return; }
    const to = byId(db.colleges, m.college);
    if (!to || to.active === false || to.id === id) throw new ApiError(422, `Choose an active ${UNIT.lower} for every item.`);
    const program = item.needsProgram ? m.program || (programHome[item.program] === to.id ? item.program : null) : null;
    const home = program && (programHome[program] || byId(db.courses, program)?.college);
    if (item.needsProgram && home !== to.id) throw new ApiError(422, `Choose a program of ${to.abbr} for “${item.name}”.`);
    items.push({ group, id: m.id, name: item.name, sub: item.sub, college: to.id, program, to: `${to.abbr}${program ? ` · ${nameOf(db, 'courses', program, 'code')}` : ''}` });
  }));
  if (!items.length) throw new ApiError(422, `Choose a ${UNIT.lower} for at least one item. Items left blank stay here.`);
  const left = Object.fromEntries(Object.keys(linked).filter((k) => k !== 'course').map((k) => [k, linked[k].length - items.filter((i) => i.group === k).length]));
  const delta = {};
  items.filter((i) => i.group === 'papers').forEach((i) => { delta[id] = (delta[id] || 0) - 1; delta[i.college] = (delta[i.college] || 0) + 1; });
  const counts = Object.entries(delta).map(([c, d]) => { const before = db.records.filter((r) => recordCollege(db, r) === c).length; return { abbr: nameOf(db, 'colleges', c, 'abbr'), before, after: before + d }; });
  return { mode, course, items, counts, left };
}
function confirmMoves(u, id, body) {
  const { mode, course, items } = planMoves(id, body);
  const now = new Date().toISOString();
  const by = (g) => items.filter((i) => i.group === g);
  by('papers').forEach((i) => {
    const r = db.records.find((x) => x.id === i.id);
    const needs = TYPES[r.type].course;
    r.moveNotes = [...(r.moveNotes || []), { from: id, fromProgram: r.course || null, to: i.college, toProgram: needs ? i.program : null, at: now, by: u.id, mode }];
    Object.assign(r, { college: i.college, course: needs ? i.program : r.course, version: r.version + 1, updatedAt: now, updatedBy: u.id });
    logRecord(u, r, 'move', `Moved from ${course.abbr} to ${nameOf(db, 'colleges', i.college, 'abbr')} (${mode})`);
  });
  const move = (list, g, extra = () => ({})) => by(g).forEach((i) => Object.assign(byId(list, i.id), { college: i.detach ? null : i.college, ...extra(i) }));
  move(db.courses, 'programs'); move(db.faculty, 'faculty'); move(db.students, 'students', (i) => ({ course: i.program })); move(db.offices, 'offices');
  by('coordinators').forEach((i) => Object.assign(byId(db.users, i.id), i.deactivate ? { status: 'inactive' } : { college: i.college }));
  const names = { papers: 'paper', faculty: 'faculty member', students: 'student', programs: 'program', offices: 'office', coordinators: 'coordinator account' };
  const summary = Object.keys(names).filter((g) => by(g).length).map((g) => plural(by(g).length, names[g])).join(', ');
  log(u, { action: 'move', module: 'Courses', recordTitle: course.abbr, summary: `${mode === 'merge' ? 'Merged' : 'Split'}: ${summary} moved out of ${course.abbr}` });
  return { summary, course };
}

// ─── Administration ────────────────────────────────────────────────────────────
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz';
const DIGITS = '23456789';
const tempPassword = () => { const pick = (s) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length]; return Array.from({ length: 14 }, (_, i) => (i === 4 || i === 9 ? '-' : pick(i % 3 === 2 ? DIGITS : LETTERS))).join(''); };
const userRows = (p) => some(db.users).filter((u) => (!p.role || u.role === p.role) && (!p.q || `${u.name} ${u.email}`.toLowerCase().includes(p.q.toLowerCase())));
function saveUser(u, body, id) {
  const old = id && (byId(db.users, id) || missing());
  const next = { ...old, ...Object.fromEntries(['name', 'email', 'role', 'college', 'personId', 'status', 'photoUrl'].filter((k) => body[k] !== undefined).map((k) => [k, body[k]])) };
  if (u.actingFor && (next.role === 'admin' || old?.role === 'admin')) throw new ApiError(403, 'A delegate cannot create, edit or deactivate administrator accounts.', { errors: { role: 'A delegate cannot create, edit or deactivate administrator accounts.' } });
  if (old && old.id === u.id && (next.role !== old.role || next.status !== 'active')) invalid({ role: 'You cannot change your own role or deactivate yourself.' });
  const errors = validateUser({ ...next, id }, db);
  if (Object.keys(errors).length) invalid(errors);
  next.email = next.email.trim().toLowerCase();
  next.college = next.role === 'coordinator' ? next.college : null;
  next.personId = ROLES[next.role].people ? next.personId : null;
  let summary = old ? 'Account updated' : `Account created (${next.role})`;
  if (old && old.role !== next.role) summary = `Role changed: ${old.role} → ${next.role}`;
  if (old && old.status !== next.status) summary = next.status === 'active' ? 'Account activated' : 'Account deactivated';
  if (old) Object.assign(old, next); else db.users.push({ lastLogin: null, status: 'active', ...next, id: newId('u'), mustChangePassword: true });
  const saved = old || db.users[db.users.length - 1];
  log(u, { action: old ? 'update' : 'create', module: 'User Management', recordId: saved.id, recordTitle: saved.name, summary });
  return { user: userDto(saved), ...(old ? {} : { temporaryPassword: tempPassword() }) };
}
function resetPassword(u, id) {
  const t = byId(db.users, id) || missing();
  if (u.actingFor && t.role === 'admin') deny('A delegate cannot reset administrator passwords.');
  t.mustChangePassword = true;
  log(u, { action: 'update', module: 'User Management', recordId: id, recordTitle: t.name, summary: 'Password reset by administrator' });
  return { user: userDto(t), temporaryPassword: tempPassword() };
}

const delegationDto = (d) => ({ ...d, delegateName: userName(db, d.delegateId), status: delegationStatus(d) });
const emailRows = (p) => some(db.emails).filter((m) => (!p.status || m.status === p.status) && (!p.q || `${m.to} ${m.subject} ${m.controlNo} ${m.recordId}`.toLowerCase().includes(p.q.toLowerCase())));
function auditRows(u, p) {
  return ownAudit(u).filter((a) => (!p.acting || a.actingFor) && (!p.user || a.userId === p.user) && (!p.module || a.module.startsWith(p.module)) && (!p.action || a.action === p.action)
    && (!p.from || ymd(new Date(a.ts)) >= p.from) && (!p.to || ymd(new Date(a.ts)) <= p.to) && (!p.q || `${a.recordTitle} ${a.summary} ${a.recordId}`.toLowerCase().includes(p.q.toLowerCase())));
}
// A coordinator only gets suggestions from papers they may see, so employee keywords never reach them.
const keywordsFor = (u) => (u.role === 'coordinator' ? keywordLibrary({ records: visible(u), keywords: uniqueKeywords(visible(u).flatMap((r) => splitKeywords(r.keywords))) }) : keywordLibrary(db));

function exportSpec(u, { kind, ...p }) {
  const search = p.q ? [`Search: “${p.q}”`] : [];
  if (kind === 'report') { const { title, filters, head, rows, totals } = buildReport(u, p.id, p, p.custom); return { title, filters, head, rows, totals }; }
  if (kind === 'records') {
    if (!canReports(u) || !visibleTypes(u).some((t) => t.id === p.type)) deny();
    const isOffice = TYPES[p.type].unit === 'office';
    return { title: TYPES[p.type].label, ...tableFor(db, p.type, filterRecords(u, { ...p, kind: p.authorKind })), // `kind` already names the export
      filters: [p.year && `AY ${p.year}`, p.semester && semesterName(db, p.semester), p.unit && (isOffice ? nameOf(db, 'offices', p.unit) : nameOf(db, 'colleges', p.unit, 'abbr')), p.indexing && nameOf(db, 'indexing', p.indexing), p.agenda && agendaLabel(p.agenda), p.sustain && `Sustainability: ${p.sustain}`, p.completeness && `${p.completeness === 'incomplete' ? 'Incomplete' : 'Complete'} papers only`, ...search].filter(Boolean) };
  }
  if (kind === 'repository') {
    if (!canReports(u)) deny();
    return { title: `Repository search${p.q ? `: ${p.q}` : ''}`, ...tableFor(db, 'all', searchRepository(u, p)), filters: [p.q && `Keyword “${p.q}”`, p.type && TYPES[p.type].label, p.college && nameOf(db, 'colleges', p.college, 'abbr'), p.year && `AY ${p.year}`, p.agenda && agendaLabel(p.agenda)].filter(Boolean) };
  }
  if (kind === 'audit') {
    if (!canAudit(u)) deny();
    return { title: 'Audit log', filters: [p.from && `from ${p.from}`, p.to && `to ${p.to}`, p.action, p.module].filter(Boolean), head: ['Time', 'User', 'Role', 'Acting for', 'Action', 'Module', 'Record', 'Details'],
      rows: auditRows(u, p).map((a) => [fmtDateTime(a.ts), a.userName, a.role ? ROLES[a.role].short : '—', a.actingFor || '', a.action, a.module, a.recordTitle || a.recordId || '', a.summary]) };
  }
  admin();
  if (kind === 'users') return { title: 'User accounts', filters: search, head: ['Name', 'Email', 'Role', 'Scope', 'Status', 'Last sign-in'], rows: userRows(p).map(userDto).map((x) => [x.name, x.email, ROLES[x.role].label, x.scope, x.status, fmtDateTime(x.lastLogin)]) };
  if (kind === 'emails') return { title: 'Email log', filters: search, head: ['Sent', 'To', 'Subject', 'Control No.', 'Record', 'Status'], rows: emailRows(p).map((m) => [fmtDateTime(m.sentAt), m.to, m.subject, m.controlNo, m.recordId, m.status]) };
  if (kind === 'keywords') return { title: 'Keyword library', filters: search, head: ['Keyword', 'Times used'], rows: some(keywordLibrary(db)).filter((k) => k.name.toLowerCase().includes((p.q || '').toLowerCase())).map((k) => [k.name, k.uses]) };
  if (kind === 'masters') { const cfg = MASTERS[p.entity]; return { title: `Maintenance — ${cfg.title}`, filters: search, head: [...cfg.fields.map((f) => f.label), 'Status'], rows: masterRows(p.entity, p.q).map((r) => [...cfg.fields.map((f) => String(showField(f, r))), r.active === false ? 'Inactive' : 'Active']) }; }
  return missing();
}

// ─── Routes ────────────────────────────────────────────────────────────────────
const LOOKUPS = ['colleges', 'courses', 'offices', 'semesters', 'academicYears', 'indexing', 'fundingAgencies', 'settings'];
const routes = [
  ['GET /auth/me', () => ({ user: userDto(need()) })],
  ['POST /auth/login', ({ body }) => {
    const u = db.users.find((x) => x.email.toLowerCase() === body.email.trim().toLowerCase());
    if (!u || body.password === 'wrong') throw new ApiError(401, 'Incorrect email or password.');
    if (u.status !== 'active') throw new ApiError(403, 'This account has been deactivated. Please contact the Research Office.');
    setUser(u.id); u.lastLogin = new Date().toISOString();
    const d = activeDelegationFor(db, u.id);
    log(u, { action: 'login', module: 'Authentication', summary: d ? `Signed in as delegate for ${userName(db, d.adminId)} (until ${d.endDate})` : 'Signed in', college: u.college });
    return { user: userDto(me()) };
  }],
  ['POST /auth/logout', ({ body }) => { const u = me(); if (u) log(u, { action: 'logout', module: 'Authentication', summary: body?.reason === 'idle' ? 'Session expired after inactivity' : 'Signed out', college: u.college }); setUser(null); return {}; }],
  ['POST /auth/forgot', ({ body }) => { const u = db.users.find((x) => x.email.toLowerCase() === body.email.trim().toLowerCase()); if (u) log(null, { userName: u.name, action: 'reset-request', module: 'Authentication', summary: `Password reset requested for ${u.email}` }); return {}; }],
  ['POST /auth/change-password', ({ body }) => {
    const u = need(); const e = validatePasswordChange({ ...body, confirm: body.next });
    if (body.current === 'wrong') e.current = 'The current password is not correct.';
    if (Object.keys(e).length) invalid(e);
    byId(db.users, u.id).mustChangePassword = false;
    log(u, { action: 'update', module: 'Authentication', summary: 'Password changed', college: u.college });
    return {};
  }],
  ['GET /lookups', () => { need(); return Object.fromEntries(LOOKUPS.map((k) => [k, structuredClone(db[k])])); }],
  ['GET /people', ({ params }) => { const u = need(); if (!['faculty', 'students', 'employees'].includes(params.kind)) missing(); if (u.role === 'auditor' || (u.role === 'coordinator' && params.kind === 'employees')) deny(); return db[params.kind].map(personDto); }],
  ['GET /notifications', () => {
    const u = need(); const mine = visible(u);
    if (isContributor(u)) { const map = new Map(mine.map((r) => [r.id, r])); return some(db.emails).filter((e) => map.has(e.recordId)).slice(0, 10).map((e) => { const r = map.get(e.recordId); return { id: r.id, type: r.type, title: r.title, text: `Acknowledgement Letter ${e.controlNo} emailed`, ts: e.sentAt }; }); }
    return mine.filter((r) => r.createdBy !== u.id).sort((x, y) => y.createdAt.localeCompare(x.createdAt)).slice(0, 8).map((r) => ({ id: r.id, type: r.type, title: r.title, text: `Uploaded · ${r.controlNo}`, ts: r.createdAt }));
  }],

  ['GET /records', ({ params }) => { const u = need(); if (!visibleTypes(u).some((t) => t.id === params.type)) deny(); const res = pageOf(filterRecords(u, params), params); return { ...res, rows: res.rows.map((r) => recordDto(u, r)), all: visible(u).filter((r) => r.type === params.type).length }; }],
  ['POST /records', ({ body }) => createRecord(need(), body)],
  ['GET /records/:id', ({ id }) => recordDetail(need(), id)],
  ['PUT /records/:id', ({ id, body }) => updateRecord(need(), id, body)],
  ['POST /records/:id/archive', ({ id }) => archiveRecord(need(), id)],
  ['PUT /records/:id/agenda', ({ id, body }) => setAgenda(admin(), id, body.override)],
  ['GET /records/:id/letter', ({ id }) => { recordFor(need(), id); return letterOf(db.emails.find((e) => e.recordId === id)); }],

  ['GET /dashboard', ({ params }) => dashboard(need(), params)],
  ['GET /my-submissions', ({ params }) => mySubmissions(need(), params)],
  ['GET /repository', ({ params }) => repository(need(), params)],
  ['GET /reports/:id', ({ id, params }) => buildReport(need(), id, params)],
  ['POST /reports/custom', ({ body }) => buildReport(need(), 'custom', body, body.custom)],
  ['POST /exports', ({ body: { format, ...body } }) => { const u = need(); const spec = exportSpec(u, body); if (spec.rows.length) log(u, { action: 'export', module: 'Export', recordTitle: spec.title, summary: `Exported ${plural(spec.rows.length, 'row')} to ${format === 'xlsx' ? 'Excel' : 'PDF'}`, college: u.college }); return { ...spec, generatedBy: { name: u.name, email: u.email } }; }],

  ['GET /masters/:id', ({ id, params }) => { admin(); const res = pageOf(masterRows(id, params.q), params); return { ...res, rows: res.rows.map((r) => ({ ...r, used: usage(id, r.id) })), all: db[id].length }; }],
  ['POST /masters/:id', ({ id, body }) => saveMaster(admin(), id, body)],
  ['PUT /masters/:id/:sub', ({ id, sub, body }) => saveMaster(admin(), id, body, sub)],
  ['POST /masters/:id/:sub/archive', ({ id, sub }) => archiveMaster(admin(), id, sub)],

  ['GET /courses', () => { admin(); return courseList(); }],
  ['GET /courses/:id/linked', ({ id }) => { admin(); return linkedDto(id); }],
  ['POST /courses/:id/reassign/preview', ({ id, body }) => { admin(); return planMoves(id, body); }],
  ['POST /courses/:id/reassign/confirm', ({ id, body }) => confirmMoves(admin(), id, body)],

  ['GET /users', ({ params }) => { admin(); return userRows(params).map(userDto); }],
  ['POST /users', ({ body }) => saveUser(admin(), body)],
  ['PUT /users/:id', ({ id, body }) => saveUser(admin(), body, id)],
  ['POST /users/:id/reset-password', ({ id }) => resetPassword(admin(), id)],
  ['GET /delegations', () => { if (!isRealAdmin(need())) deny(); return { rows: some(db.delegations).map(delegationDto).sort((a, b) => b.startDate.localeCompare(a.startDate)), candidates: db.users.filter((x) => x.status === 'active' && x.role !== 'admin' && x.role !== 'coordinator').map(userDto) }; }],
  ['POST /delegations', ({ body }) => {
    const u = need(); if (!isRealAdmin(u)) deny('Only the administrator can assign a delegate.');
    const errors = validateDelegation(body, db); if (Object.keys(errors).length) invalid(errors);
    const d = { id: newId('d'), adminId: u.id, delegateId: body.delegateId, startDate: body.startDate, endDate: body.endDate, note: (body.note || '').trim(), createdAt: new Date().toISOString(), revokedAt: null };
    db.delegations.unshift(d); const name = userName(db, d.delegateId);
    log(u, { action: 'delegate-assign', module: 'Leave Delegation', recordTitle: name, summary: `Delegated administrator access to ${name} from ${d.startDate} to ${d.endDate}` });
    return delegationDto(d);
  }],
  ['POST /delegations/:id/revoke', ({ id }) => {
    const u = need(); if (!isRealAdmin(u)) deny('Only the administrator can revoke a delegation.');
    const d = byId(db.delegations, id) || missing(); if (!d.revokedAt) { d.revokedAt = new Date().toISOString(); const name = userName(db, d.delegateId); log(u, { action: 'delegate-revoke', module: 'Leave Delegation', recordTitle: name, summary: `Revoked ${name}'s administrator access (was ${d.startDate} to ${d.endDate})` }); }
    return delegationDto(d);
  }],
  ['GET /emails', ({ params }) => { admin(); const res = pageOf(emailRows(params), params); return { ...res, failed: db.emails.filter((e) => e.status === 'failed').length, rows: res.rows.map((e) => ({ ...letterDto(e), gone: db.records.some((r) => r.id === e.recordId) ? '' : withArchived('records').some((r) => r.id === e.recordId) ? 'archived' : 'deleted' })) }; }],
  ['GET /emails/:id', ({ id }) => { admin(); return letterOf(byId(db.emails, id)); }],
  ['POST /emails/:id/resend', ({ id }) => { const u = admin(); const e = byId(db.emails, id) || missing(); Object.assign(e, { status: 'sent', error: undefined, sentAt: new Date().toISOString() }); log(u, { action: 'update', module: 'Email Log', recordId: e.recordId, recordTitle: e.controlNo, summary: `Acknowledgement Letter ${e.controlNo} sent again to ${e.to}` }); return letterDto(e); }],
  ['GET /keywords', () => some(keywordsFor(need()))],
  ['POST /keywords/merge', ({ body }) => {
    const u = admin(); if (!body.to?.trim()) throw new ApiError(422, 'Choose the keyword to use instead.');
    const res = replaceKeyword(db, body.from, body.to); if (res.error) throw new ApiError(422, res.error);
    db = res.db; log(u, { action: 'update', module: 'Keyword Library', recordTitle: body.from, summary: `Keyword “${body.from}” merged into “${res.target}” (${plural(res.changed)})` });
    return { target: res.target, changed: res.changed };
  }],
  ['POST /keywords/archive', ({ body }) => archiveKeyword(admin(), body.name)],
  ['GET /archive', ({ params }) => archiveList(need(), params)],
  ['POST /archive/:id/restore', ({ id }) => restoreItem(need(), id)],
  ['GET /audit', ({ params }) => {
    const u = need(); if (!canAudit(u)) deny(); const mine = ownAudit(u);
    return { ...pageOf(auditRows(u, params), params, 20), modules: [...new Set(mine.map((a) => a.module.split(' · ')[0]))].sort(), users: [...new Map(mine.filter((a) => a.userId).map((a) => [a.userId, a.userName]))].map(([value, label]) => ({ value, label })) };
  }],
  ['GET /settings', () => { admin(); return { ...db.settings }; }],
  ['PUT /settings', ({ body }) => {
    const u = admin(); const e = {}; const mins = Number(body.idleMinutes);
    if (!Number.isInteger(mins) || mins < 5 || mins > 240) e.idleMinutes = 'Enter a whole number between 5 and 240.';
    if (!body.activeYear) e.activeYear = 'Select the active academic year.';
    if (Object.keys(e).length) invalid(e);
    db.settings = { activeYear: body.activeYear, defaultSemester: body.defaultSemester, idleMinutes: mins };
    log(u, { action: 'update', module: 'System Settings', summary: 'System settings updated' }); return db.settings;
  }],
  ['POST /imports/preview', ({ body }) => { admin(); const res = { id: newId('i'), ...importPreview(db, body.get('kind'), body.get('file')) }; imports.set(res.id, res); return res; }],
  ['POST /imports/:id/confirm', ({ id, body }) => {
    const u = admin(); const job = imports.get(id) || missing('This preview has expired. Choose the file again.'); imports.delete(id);
    const n = importRows(db, job, (data, missingFields) => { const r = insertRecord(u, data, { letter: !!body.sendLetters, imported: true, missingFields }); logRecord(u, r, 'create', `Imported from a file. ${body.sendLetters && r.email ? `Acknowledgement Letter ${r.controlNo} emailed to ${r.email}` : 'No Acknowledgement Letter was sent'}`); return r; });
    log(u, { action: 'create', module: 'Import', recordTitle: job.fileName, summary: `Imported ${plural(n.saved, 'row')} (${job.label})` });
    return { ...n, label: job.label, skipped: job.rows.filter((r) => r.status === 'error').length };
  }],
].map(([key, fn]) => { const [method, path] = key.split(' '); return { method, fn, rx: new RegExp(`^${path.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`) }; });

const ALWAYS = ['/auth/', '/lookups']; // the frame around the page stays usable in the "loading" and "error" previews
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

export async function handle(method, path, { params = {}, body } = {}) {
  await wait(globalThis.window ? 180 : 0);
  purgeArchive();
  const frame = ALWAYS.some((p) => path.startsWith(p));
  if (!frame && method === 'GET' && preview.screen === 'loading') await new Promise(() => {}); // until the preview state changes
  if (!frame && preview.screen === 'error') throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  for (const r of routes) {
    const m = r.method === method && r.rx.exec(path);
    if (m) {
      const ids = Object.fromEntries(Object.entries(m.groups || {}).map(([k, v]) => [k, decodeURIComponent(v)]));
      const res = r.fn({ ...ids, params, body });
      return structuredClone(res); // like a real response: changing it does not change the database
    }
  }
  return missing();
}
