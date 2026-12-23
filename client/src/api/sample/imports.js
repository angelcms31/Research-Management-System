// Sample import previews (development only). The chosen file is NOT read yet; the server will do that. The rows below show every
// case the screen must handle: ready, incomplete (saved and marked), and wrong (not saved).
import { TYPES, metaOf } from '../../../../shared/schema.js';
import { IMPORT_KINDS } from '../../../../shared/imports.js';
import { fieldLabel, validateMaster, validateRecord } from '../../../../shared/validate.js';
import { ABSTRACT_MIN_WORDS } from '../../../../shared/text.js';

const NOTICE = 'Sample preview: your file is not read yet. These rows only show how the check will look.';
const PEOPLE = {
  faculty: [
    { name: 'Ramon Dimaculangan', college: 'ce', rank: 'Associate Professor', honorific: 'Engr.' }, { name: 'Cecilia Abad', college: 'cn', rank: 'Professor', honorific: 'Dr.' },
    { name: 'Maria Santos', college: 'ce', rank: 'Professor', honorific: 'Dr.' }, { name: 'Noel Fabian', college: '', rank: 'Instructor', honorific: '' },
  ],
  students: [
    { studentNo: '2024-01001', name: 'Bianca Lorenzo', college: 'cistm', course: 'bsit', honorific: '' }, { studentNo: '2024-01002', name: 'Joshua Tolentino', college: 'ce', course: 'bsce', honorific: '' },
    { studentNo: '2021-00101', name: 'Aira Valdez', college: 'cistm', course: 'bscs', honorific: '' }, { studentNo: '2024-01004', name: 'Ella Marquez', college: 'ced', course: '', honorific: '' },
  ],
  employees: [
    { employeeNo: 'EMP-0101', name: 'Teresa Magno', office: 'lib', position: 'Librarian I', honorific: 'Ms.' }, { employeeNo: 'EMP-0102', name: 'Victor Lazaro', office: 'maint', position: 'Electrician', honorific: 'Mr.' },
    { employeeNo: 'EMP-0001', name: 'Marites Dela Cruz', office: 'acct', position: 'Accountant III', honorific: 'Ms.' }, { employeeNo: '', name: 'Alma Reyes', office: 'hr', position: '', honorific: '' },
  ],
};

function papers(db, type) {
  const base = db.records.find((r) => r.type === type && !r.missing.length && r.abstract.split(/\s+/).length >= ABSTRACT_MIN_WORDS);
  const row = (title, patch) => ({ ...base, id: undefined, title, driveLink: '', agendaOverride: null, moveNotes: [], ...patch });
  return [
    row('Archived Study on Community Extension Services in Manila', {}),
    row('Archived Study on Student Support Programs in Local Universities', { abstract: '', keywords: '' }),
    row('Archived Study on Public Library Use in the City of Manila', { email: '', abstract: '' }),
    row(base.title, {}),
    row('Archived Study with a Wrong Email Address and Abstract', { email: 'not-an-email', abstract: '' }),
  ];
}

const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);

export function importPreview(db, kind, file) {
  const cfg = IMPORT_KINDS[kind];
  const label = cfg.label;
  const rows = (cfg.paper ? papers(db, kind) : PEOPLE[kind]).map((data, i) => {
    const errors = cfg.paper ? validateRecord(data, db) : validateMaster(kind, data, db);
    const missing = cfg.paper ? Object.keys(errors).filter((k) => k !== 'title' && isEmpty(data[k])) : [];
    const wrong = Object.entries(errors).filter(([k]) => !missing.includes(k)).map(([, msg]) => msg);
    const m = cfg.paper ? metaOf(data) : null;
    return { row: i + 2, name: cfg.paper ? data.title : data.name, sub: cfg.paper ? `${TYPES[kind].singular} · ${data.authors.length} ${m.noun}${data.authors.length === 1 ? '' : 's'} · ${data.year}` : data.studentNo || data.employeeNo || data.rank || '',
      status: wrong.length ? 'error' : missing.length ? 'incomplete' : 'ok', errors: wrong, missing: missing.map(fieldLabel), missingKeys: missing, data };
  });
  return { kind, label, paper: !!cfg.paper, fileName: file?.name || 'file.xlsx', notice: NOTICE, rows, counts: { ok: 0, incomplete: 0, error: 0, ...rows.reduce((c, r) => ({ ...c, [r.status]: (c[r.status] || 0) + 1 }), {}) } };
}

export function importRows(db, job, insertPaper) {
  const good = job.rows.filter((r) => r.status !== 'error');
  const controlNos = [];
  good.forEach((r) => {
    if (job.paper) controlNos.push(insertPaper({ ...r.data }, r.missingKeys).controlNo);
    else db[job.kind].unshift({ ...r.data, id: `${job.kind.slice(0, 1)}${Date.now().toString(36)}${r.row}`, active: true });
  });
  return { saved: good.length, incomplete: good.filter((r) => r.status === 'incomplete').length, first: controlNos[0], last: controlNos[controlNos.length - 1] };
}
