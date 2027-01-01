// Data checks for the revision rules (run: npm run check). Plain asserts over the sample data and the pure helpers; no test framework.
import assert from 'node:assert/strict';
import { SAMPLES, makeSeed } from '../client/src/api/sample/seed.js';
import { keywordLibrary, replaceKeyword } from '../shared/keywords.js';
import { AGENDAS, agendaOf, classify } from '../shared/agenda.js';
import { CONTROL_RE, letterParts, letterText, nextControlNo } from '../shared/letter.js';
import { authorNames, journalTypeText } from '../shared/data.js';
import { delegationStatus, validateDelegation } from '../shared/delegation.js';
import { ABSTRACT_MAX_WORDS, ABSTRACT_MIN_WORDS, EMAIL_RE, KEYWORDS_MAX, KEYWORD_MAX_LENGTH, splitKeywords, uniqueKeywords, wordCount } from '../shared/text.js';
import { handle, signInAs } from '../client/src/api/sample/server.js';
import { ARCHIVE_DAYS, daysLeft, isExpired } from '../shared/archive.js';
import { validateRecord, validateUser } from '../shared/validate.js';

const db = makeSeed();
const ok = (msg) => console.log(`ok  ${msg}`);

// Rev 6: one status, no approval flow anywhere in the data
assert.ok(db.records.every((r) => r.status === 'uploaded')); ok(`all ${db.records.length} records are "uploaded"`);
assert.ok(!JSON.stringify(db).match(/returnReason|"approved"|"pending"|"rejected"/)); ok('no approval statuses left in the sample data');

// Rev 4: control numbers and emails
assert.ok(db.records.every((r) => CONTROL_RE.test(r.controlNo))); assert.equal(new Set(db.records.map((r) => r.controlNo)).size, db.records.length); ok('control numbers are unique and formatted PLM-RMS-YYYY-NNNNNN');
assert.equal(db.emails.length, db.records.length); ok('one sent Acknowledgement Letter email per record');
assert.match(letterText(letterParts(db, db.records[0])), /uploaded and accredited/); ok('the letter states the paper is uploaded and accredited');
assert.match(nextControlNo(db.records, new Date('2031-05-01')), /^PLM-RMS-2031-000001$/); ok('the sequence restarts each calendar year');
const newest = [...db.emails].sort((a, b) => (a.controlNo < b.controlNo ? 1 : -1))[0].controlNo; // simulate deleting the newest record: its letter stays in the email log
const without = db.records.filter((r) => r.controlNo !== newest);
assert.notEqual(nextControlNo([...without, ...db.emails]), newest); assert.equal(nextControlNo(without) , newest); ok('a control number is not reused after its record is deleted (the email log is counted)');

// Rev 3: abstract, email, honorifics
assert.ok(db.records.every((r) => wordCount(r.abstract) > 0 && wordCount(r.abstract) <= ABSTRACT_MAX_WORDS)); ok('every abstract is 1–300 words');
assert.ok(db.records.every((r) => EMAIL_RE.test(r.email) && r.email.endsWith('@example.com'))); ok('every email is valid and uses the reserved example.com domain');
const HON = /^(Dr|Prof|Atty|Engr|Mr|Ms|Mrs|Ar)\.\s/;
assert.ok([...db.faculty, ...db.employees, ...db.students].every((p) => !HON.test(p.name))); ok('no master name starts with an honorific (it is its own field)');
const f7 = db.records.find((r) => r.id === 'FR-0007');
assert.match(authorNames(db, f7), /Engr\. Juan Mendoza/); assert.match(authorNames(db, f7), /Dr\. Maria Santos/); ok('per-paper title override shows with the name: Engr. Juan Mendoza, Dr. Maria Santos');
assert.match(authorNames(db, db.records.find((r) => r.id === 'PJ-0008')), /Hon\. Ana Garcia/); ok('"Other" honorific shows (Hon.)');
const bad = { ...db.records[0], abstract: Array(301).fill('word').join(' '), email: 'nope' };
const errs = validateRecord(bad, db);
assert.match(errs.abstract, /301 words/); assert.match(errs.email, /valid email/); ok('301-word abstract and a bad email are rejected with clear messages');
assert.equal(validateRecord({ ...db.records[0], abstract: Array(300).fill('word').join(' ') }, db).abstract, undefined); ok('exactly 300 words is accepted');

// Abstract 250–300 words, keywords 1–10, saved keyword library
const sampled = db.records.filter((r) => SAMPLES[r.title]);
assert.equal(sampled.length, Object.keys(SAMPLES).length); ok(`every sample text matches a record title (${sampled.length})`);
sampled.forEach((r) => {
  const words = wordCount(r.abstract); const kws = r.keywords.split(',').map((k) => k.trim());
  assert.ok(words >= ABSTRACT_MIN_WORDS && words <= ABSTRACT_MAX_WORDS, `${r.id}: ${words} words`);
  assert.ok(kws.length >= 5 && kws.length <= 10 && uniqueKeywords(kws).length === kws.length && kws.every((k) => k && k.length <= KEYWORD_MAX_LENGTH), `${r.id}: keywords`);
  assert.deepEqual(validateRecord(r, db), {}, r.id);
});
assert.equal(new Set(sampled.map((r) => r.abstract)).size, sampled.length); ok('sampled records: 250–300 words, 5–10 keywords, valid, no repeated abstract');
assert.ok(db.records.every((r) => wordCount(r.abstract) && splitKeywords(r.keywords).length)); ok('no record is missing an abstract or keywords');
const saved = new Set(db.keywords.map((k) => k.toLowerCase()));
assert.ok(saved.size >= 40 && db.records.every((r) => splitKeywords(r.keywords).every((k) => saved.has(k.toLowerCase())))); ok(`keyword library holds all ${saved.size} record keywords`);
const lib = keywordLibrary(db); assert.ok(lib.every((k, i) => !i || lib[i - 1].uses >= k.uses)); ok(`most used first: ${lib.slice(0, 3).map((k) => `${k.name} (${k.uses})`).join(', ')}`);

const [one] = sampled;
const err = (patch) => validateRecord({ ...one, ...patch }, db);
const text = (n) => Array(n).fill('word').join(' ');
assert.match(err({ abstract: text(249) }).abstract, /at least 250/); assert.equal(err({ abstract: text(250) }).abstract, undefined); ok('249 words rejected, 250 accepted');
assert.match(err({ keywords: '  ,  ' }).keywords, /at least one/); ok('empty keywords rejected');
const many = (n) => Array.from({ length: n }, (_, i) => `k${i}`).join(', ');
assert.equal(err({ keywords: many(KEYWORDS_MAX) }).keywords, undefined); assert.match(err({ keywords: many(KEYWORDS_MAX + 1) }).keywords, /at most 10/); ok('10 keywords accepted, 11 rejected');
assert.match(err({ keywords: 'x'.repeat(KEYWORD_MAX_LENGTH + 1) }).keywords, /40 characters/); ok('a 41-character keyword is rejected');
assert.deepEqual(splitKeywords(' AI ,ai,  data   mining '), ['AI', 'data mining']); ok('keywords are trimmed and de-duplicated ignoring case');

const tiny = { records: [{ keywords: 'Drones, drone' }, { keywords: 'drone' }, { keywords: 'maps' }], keywords: ['Drones', 'drone', 'maps'] };
const merged = replaceKeyword(tiny, 'drone', 'drones');
assert.deepEqual(merged.db.records.map((r) => r.keywords), ['Drones', 'Drones', 'maps']); assert.deepEqual(merged.db.keywords, ['Drones', 'maps']); ok('merging rewrites every paper without duplicates');
assert.match(replaceKeyword(tiny, 'maps', '').error, /only keyword/); ok('removing a paper\u2019s only keyword is refused');
assert.deepEqual(replaceKeyword(tiny, 'Drones', '').db.records[0].keywords, 'drone'); ok('removing a keyword strips it from papers');

// Rev 1: journal types
const types = new Set(db.indexing.map((i) => i.name));
assert.deepEqual([...types].sort(), ['CHED Accredited Journals', 'Others', 'Pantas', 'Scopus', 'Web of Science']); ok('journal types are exactly Scopus, Web of Science, CHED Accredited Journals, Pantas, Others');
const journals = db.records.filter((r) => r.type === 'published-journals');
assert.ok(journals.every((j) => db.indexing.some((i) => i.id === j.indexing))); ok(`all ${journals.length} journals have a type`);
assert.ok(journals.filter((j) => j.indexing === 'others').every((j) => j.journalTypeOther)); assert.ok(journals.every((j) => j.indexing === 'others' || !j.journalTypeOther));
assert.match(journalTypeText(db, journals.find((j) => j.indexing === 'others')), /^Others: /); ok('"Others" journals carry their specified type');
assert.ok(journals.some((j) => j.indexing === 'pantas')); ok('Pantas is used in the sample data');
assert.match(validateRecord({ ...journals[0], indexing: 'others', journalTypeOther: ' ' }, db).journalTypeOther, /specify/); ok('"Others" without text is rejected');

// Rev 5: every record has a tag, tags are varied, sustainability is Yes/No
const counts = {};
db.records.forEach((r) => { const t = agendaOf(r); assert.ok([...AGENDAS.map((a) => a.id), 'general'].includes(t.agenda)); assert.equal(typeof t.sustainable, 'boolean'); counts[t.agenda] = (counts[t.agenda] || 0) + 1; });
ok(`agenda tags: ${JSON.stringify(counts)}`);
assert.ok(Object.keys(counts).length >= 8); assert.ok(db.records.some((r) => agendaOf(r).sustainable) && db.records.some((r) => !agendaOf(r).sustainable)); ok('tags are varied; sustainability has both Yes and No');
assert.deepEqual(classify({ title: 'Banana', abstract: '', keywords: '' }), { agenda: 'general', sustainable: false }); ok('no keyword match → General / Unclassified');
assert.equal(agendaOf({ title: 'x', agendaOverride: { agenda: 'health', sustainable: true } }).manual, true); ok('a manual correction overrides the automatic tag');

// Rev 2: delegation dates
const d = db.delegations.map((x) => delegationStatus(x));
assert.deepEqual(d, ['active', 'expired', 'revoked']); ok('sample delegations: active, ended, revoked');
assert.equal(delegationStatus({ startDate: '2026-12-01', endDate: '2026-12-10' }, '2026-12-10'), 'active'); assert.equal(delegationStatus({ startDate: '2026-12-01', endDate: '2026-12-10' }, '2026-12-11'), 'expired'); ok('the end date is inclusive; access stops the next day');
const e = validateDelegation({ delegateId: 'u-faculty', startDate: '2099-02-01', endDate: '2099-01-01' }, db, '2098-12-31');
assert.match(e.endDate, /on or after/); ok('end before start is rejected');
assert.match(validateDelegation({ delegateId: 'u-admin', startDate: '2099-01-01', endDate: '2099-01-02' }, db, '2098-12-31').delegateId, /own delegate/); ok('self-delegation is rejected');
assert.match(validateDelegation({ delegateId: 'u-faculty', startDate: db.delegations[0].startDate, endDate: db.delegations[0].endDate }, db).startDate, /overlap/); ok('overlapping delegations are rejected');
assert.ok(db.users.every((u) => u.role !== 'admin' || !db.delegations.some((x) => x.delegateId === u.id))); ok('the administrator is never a delegate');
assert.ok(db.delegations.every((x) => db.users.find((u) => u.id === x.delegateId).role !== 'coordinator')); ok('no coordinator is a delegate (they must never see Employee Research)');
assert.match(validateDelegation({ delegateId: 'u-ce', startDate: '2099-01-01', endDate: '2099-01-02' }, db, '2098-12-31').delegateId, /Coordinator cannot/); ok('choosing a coordinator as delegate is rejected');

// Rev 7: a deactivated course that owns movable papers
const legacy = db.colleges.filter((c) => c.active === false);
assert.equal(legacy.length, 1); assert.ok(db.records.filter((r) => r.college === legacy[0].id).length >= 4); ok(`legacy course ${legacy[0].abbr} is deactivated and owns ${db.records.filter((r) => r.college === legacy[0].id).length} papers`);
assert.ok(db.records.filter((r) => r.college === legacy[0].id && r.type === 'student-research').every((r) => db.courses.find((c) => c.id === r.course)?.college === legacy[0].id)); ok('its student paper has a program of that course');
assert.ok(!db.users.some((u) => u.role === 'coordinator' && u.college === legacy[0].id)); ok('active courses keep their coordinator login; the legacy one has none');

// Archive: nothing is deleted directly, 30 days to restore, then automatic deletion
const day = 864e5; const t0 = Date.now(); const since = new Date(t0).toISOString();
assert.equal(ARCHIVE_DAYS, 30); assert.equal(daysLeft(since, t0), 30); assert.ok(!isExpired(since, t0 + 30 * day - 1)); assert.ok(isExpired(since, t0 + 30 * day)); ok('an archived item expires after exactly 30 days');
const call = (method, path, options) => handle(method, path, options);
const refused = (promise, status) => assert.rejects(promise, (e) => e.status === status);
const total = async () => (await call('GET', '/dashboard', { params: {} })).total;
signInAs('u-faculty'); await assert.rejects(call('POST', '/records/FR-0001/archive'), (e) => [403, 404].includes(e.status)); await refused(call('GET', '/archive'), 403); ok('contributors cannot archive or open the archive');
signInAs('u-admin');
const before = await total();
await call('POST', '/records/FR-0001/archive');
assert.equal(await total(), before - 1); await refused(call('GET', '/records/FR-0001'), 404); ok('an archived paper leaves the lists and totals');
const held = (await call('GET', '/archive', { params: { q: 'FR-0001' } })).rows[0]; assert.equal(held.daysLeft, 30);
await call('POST', `/archive/${held.id}/restore`); assert.equal(await total(), before); ok('restoring brings the paper back');
const word = (await call('GET', '/keywords')).find((k) => k.uses > 1 && k.uses < 5); await call('POST', '/keywords/archive', { body: { name: word.name } });
assert.ok(!(await call('GET', '/keywords')).some((k) => k.name === word.name));
await call('POST', `/archive/${(await call('GET', '/archive', { params: { q: word.name } })).rows[0].id}/restore`); assert.equal((await call('GET', '/keywords')).find((k) => k.name === word.name).uses, word.uses); ok('restoring a keyword puts it back on its papers');
signInAs('u-ca'); assert.equal((await call('GET', '/archive', { params: {} })).total, 0); signInAs('u-ce'); assert.ok((await call('GET', '/archive', { params: {} })).rows.every((a) => a.code)); ok('a coordinator sees only archived papers of their own course');
signInAs('u-admin'); await call('POST', '/records/FR-0001/archive'); const realNow = Date.now; Date.now = () => t0 + 31 * day;
try { assert.equal((await call('GET', '/archive', { params: {} })).total, 0); assert.equal((await call('GET', '/audit', { params: { action: 'delete' } })).rows[0].userName, 'System'); } finally { Date.now = realNow; }
await refused(call('POST', `/archive/${held.id}/restore`), 404); signInAs(null); ok('after 30 days archived items are deleted automatically and logged');

// Pictures live in a storage bucket; the data holds text and links only
assert.ok(!/data:[a-z]+\/[^"]*;base64,/i.test(JSON.stringify(db))); ok('no picture or file is stored inside the data');
const admin1 = db.users.find((u) => u.role === 'admin');
const photo = (photoUrl) => validateUser({ ...admin1, photoUrl }, db).photoUrl;
assert.equal(photo(null), undefined); assert.equal(photo('https://example.supabase.co/storage/v1/object/public/avatars/u1.webp'), undefined);
['data:image/png;base64,iVBORw0KGgo=', 'http://example.com/a.png', 'javascript:alert(1)', 'photo.png'].forEach((v) => assert.ok(photo(v), v)); ok('a photo is accepted only as an https link');

const todo = db.records.filter((r) => !SAMPLES[r.title]).map((r) => r.id);
if (todo.length) console.log(`\nTODO  ${todo.length} records still have the short placeholder abstract: ${todo.join(', ')}`);
console.log('\nAll checks passed.');
