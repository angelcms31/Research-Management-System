// One definition of every exportable/selectable record column (list export, custom report builder).
import { KINDS, PROGRAM, TYPES, STATUS, UNIT, metaOf } from './schema.js';
import { agencyName, authorNames, fmtDate, journalTypeText, nameOf, semesterName, titleText, unitLabel, userName } from './data.js';
import { agendaLabel, agendaOf } from './agenda.js';
import { fieldLabel } from './validate.js';

export const COLUMNS = {
  id: { label: 'ID', get: (db, r) => r.id },
  type: { label: 'Type', get: (db, r) => TYPES[r.type].singular },
  title: { label: 'Title', get: (db, r) => titleText(r) },
  authors: { label: 'Authors', get: (db, r) => authorNames(db, r) },
  authorKind: { label: 'Author Type', get: (db, r) => KINDS[metaOf(r).people].kindLabel },
  numAuthors: { label: '# Authors', get: (db, r) => r.authors.length },
  unit: { label: `${UNIT.one} / Office`, get: (db, r) => unitLabel(db, r) },
  course: { label: PROGRAM, get: (db, r) => (r.course ? nameOf(db, 'courses', r.course, 'code') : '') },
  year: { label: 'Academic Year', get: (db, r) => r.year },
  semester: { label: 'Semester', get: (db, r) => semesterName(db, r.semester) },
  funded: { label: 'Funding', get: (db, r) => (TYPES[r.type].funding ? (r.funded ? 'Funded' : 'Unfunded') : '') },
  fundingAgency: { label: 'Funding Agency', get: (db, r) => (TYPES[r.type].funding && r.funded ? agencyName(db, r) : '') },
  event: { label: 'Event', get: (db, r) => r.event },
  venue: { label: 'Venue', get: (db, r) => r.venue },
  eventDate: { label: 'Event Date', get: (db, r) => (r.eventDate ? fmtDate(r.eventDate) : '') },
  journal: { label: 'Journal', get: (db, r) => r.journal },
  issn: { label: 'ISSN', get: (db, r) => r.issn },
  volume: { label: 'Volume', get: (db, r) => r.volume },
  yearPublished: { label: 'Year Published', get: (db, r) => r.yearPublished || '' },
  doi: { label: 'DOI', get: (db, r) => r.doi },
  indexing: { label: 'Journal Type', get: (db, r) => journalTypeText(db, r) },
  email: { label: 'Email Address', get: (db, r) => r.email },
  keywords: { label: 'Keywords', get: (db, r) => r.keywords },
  abstract: { label: 'Abstract', get: (db, r) => r.abstract },
  agenda: { label: 'Research Agenda', get: (db, r) => agendaLabel(agendaOf(r).agenda) },
  sustainability: { label: 'Sustainability Agenda', get: (db, r) => (agendaOf(r).sustainable ? 'Yes' : 'No') },
  controlNo: { label: 'Control No.', get: (db, r) => r.controlNo },
  completeness: { label: 'Completeness', get: (db, r) => (r.missing?.length ? `Incomplete: ${r.missing.map(fieldLabel).join(', ')}` : 'Complete') },
  status: { label: 'Status', get: (db, r) => STATUS[r.status].label },
  createdBy: { label: 'Created By', get: (db, r) => r.createdByName ?? userName(db, r.createdBy) },
  createdAt: { label: 'Created On', get: (db, r) => fmtDate(r.createdAt) },
};

// Columns that make sense for each record type (order = display order)
const common = ['id', 'title', 'authors', 'numAuthors', 'unit', 'year', 'semester'];
const tags = ['agenda', 'sustainability', 'controlNo', 'email'];
export const TYPE_COLUMNS = {
  'faculty-research': [...common, 'funded', 'fundingAgency', ...tags, 'completeness', 'status', 'createdBy', 'createdAt'],
  'employee-research': [...common, 'funded', 'fundingAgency', ...tags, 'completeness', 'status', 'createdBy', 'createdAt'],
  'presented-papers': [...common.slice(0, 3), 'authorKind', ...common.slice(3), 'event', 'venue', 'eventDate', 'funded', 'fundingAgency', ...tags, 'completeness', 'status', 'createdBy', 'createdAt'],
  'published-journals': [...common.slice(0, 3), 'authorKind', ...common.slice(3), 'journal', 'issn', 'volume', 'yearPublished', 'doi', 'indexing', ...tags, 'completeness', 'status', 'createdBy', 'createdAt'],
  'student-research': [...common, 'course', ...tags, 'completeness', 'status', 'createdBy', 'createdAt'],
  all: ['id', 'type', 'title', 'authors', 'authorKind', 'unit', 'year', 'semester', ...tags, 'completeness', 'status', 'createdBy', 'createdAt'],
};

// Build export-ready head + rows for a set of records
export const tableFor = (db, type, rows, keys = TYPE_COLUMNS[type]) => ({
  head: keys.map((k) => COLUMNS[k].label),
  rows: rows.map((r) => keys.map((k) => COLUMNS[k].get(db, r))),
});
