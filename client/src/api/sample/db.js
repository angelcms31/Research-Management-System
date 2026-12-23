// The sample database (development only): the seed plus a few cases the seed does not have, so every screen state can be seen.
import { makeSeed } from './seed.js';
import { makeEmail, letterParts } from '../../../../shared/letter.js';
import { validateRecord } from '../../../../shared/validate.js';

const hoursAgo = (h) => new Date(Date.now() - h * 3600e3).toISOString();

export function makeSampleDb() {
  const db = makeSeed();
  const rec = (id) => db.records.find((r) => r.id === id);

  // Older papers brought in from a spreadsheet: some fields are missing and no letter was sent.
  const imported = db.records.filter((r) => /^PP-00(0[1-9]|1[0-2])$/.test(r.id));
  imported.forEach((r, i) => {
    r.abstract = '';
    if (i % 4 === 1) r.email = '';
    if (i % 4 === 2) r.venue = '';
    r.imported = true;
    r.missing = Object.keys(validateRecord(r, db));
  });
  const ids = new Set(imported.map((r) => r.id));
  db.emails = db.emails.filter((e) => !ids.has(e.recordId));
  db.audit.forEach((a) => { if (ids.has(a.recordId) && a.action === 'create') a.summary = 'Imported from a file. No Acknowledgement Letter was sent'; });

  // One letter that could not be delivered, and one paper whose email address changed after its letter was sent.
  const failed = db.emails.find((e) => e.recordId === 'SR-0002');
  if (failed) { failed.status = 'failed'; failed.error = 'The mail server did not accept the message.'; }
  if (rec('FR-0012')) rec('FR-0012').email = 'maria.santos.new@example.com';

  // The closed course still has an office, an office paper and a coordinator account linked to it.
  db.offices.push({ id: 'cit-dean', code: 'CITDEAN', name: "CIT Dean's Office", category: 'Administrative', college: 'cit', active: true });
  db.users.push({ id: 'u-cit', name: 'CIT Research Coordinator', email: 'cit.research@plm.edu.ph', role: 'coordinator', college: 'cit', personId: null, status: 'active', lastLogin: hoursAgo(24 * 200) });

  // An account that still has its temporary password.
  db.users.push({ id: 'u-new', name: 'Dr. Liza Villanueva', email: 'lvillanueva@plm.edu.ph', role: 'faculty', college: null, personId: 'f10', status: 'active', lastLogin: null, mustChangePassword: true });

  db.records.forEach((r) => { r.version = 1; r.missing ??= []; });
  // Highest numbers given out so far. They only go up, so an ID or Control Number is never used twice.
  db.counters = {};
  db.records.forEach((r) => {
    const [prefix, n] = r.id.split('-');
    db.counters[prefix] = Math.max(db.counters[prefix] || 0, +n);
    const [, , year, seq] = r.controlNo.split('-');
    db.counters[year] = Math.max(db.counters[year] || 0, +seq);
  });
  return db;
}

export { makeEmail, letterParts };
