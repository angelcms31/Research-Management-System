// Form validation (Documentation §8.3). Returns { field: message }; empty object = valid.
import { MASTERS, PROGRAM, UNIT, metaOf } from './schema.js';
import { IMAGE_LINK_ERROR, isImageLink } from './image.js';
import { parseDriveLink } from './drive.js';
import { ABSTRACT_MAX_WORDS, ABSTRACT_MIN_WORDS, EMAIL_RE, KEYWORDS_MAX, KEYWORD_MAX_LENGTH, splitKeywords, wordCount } from './text.js';

const ISSN = /^\d{4}-\d{3}[\dXx]$/;
const DOI = /^10\.\d{4,9}\/\S+$/;

// "DOI: …" or "https://doi.org/…" → bare DOI
export const normalizeDoi = (v) => v.trim().replace(/^(doi:\s*|https?:\/\/(dx\.)?doi\.org\/)/i, '');

export function validateRecord(rec, db) {
  const t = metaOf(rec);
  const e = {};
  const title = rec.title.trim();
  if (!title) e.title = 'Title is required.';
  else if (title.length < 10) e.title = 'Title must be at least 10 characters.';
  else if (db.records.some((r) => r.type === rec.type && r.id !== rec.id && r.title.trim().toLowerCase() === title.toLowerCase())) e.title = 'A record with this title already exists.';

  if (t.unit === 'office' ? !rec.office : !rec.college) e[t.unit] = `${t.unit === 'office' ? 'Office' : UNIT.one} is required.`;
  if (!rec.authors.length) e.authors = `Select the lead ${t.noun}.`;
  rec.authors.forEach((id) => { const h = rec.honorifics?.[id]; if (h?.sel === 'Other' && !h.other?.trim()) e.honorifics = 'Type the title for each author who uses “Other”, or pick one from the list.'; else if (h?.sel === 'Other' && h.other.trim().length > 12) e.honorifics = 'A custom title can be at most 12 characters.'; });

  // Rev 3: contact email (the Acknowledgement Letter goes here) the abstract (250–300 words) and 1–10 keywords.
  const email = (rec.email || '').trim();
  if (!email) e.email = 'Email address is required: the Acknowledgement Letter is sent here.';
  else if (!EMAIL_RE.test(email)) e.email = 'Enter a valid email address, e.g. name@example.com.';
  const words = wordCount(rec.abstract);
  if (!words) e.abstract = 'Abstract is required.';
  else if (words < ABSTRACT_MIN_WORDS) e.abstract = `The abstract has ${words} words. It must be at least ${ABSTRACT_MIN_WORDS} words. Please add ${ABSTRACT_MIN_WORDS - words} more.`;
  else if (words > ABSTRACT_MAX_WORDS) e.abstract = `The abstract has ${words} words. It must not be longer than ${ABSTRACT_MAX_WORDS} words. Please shorten it by ${words - ABSTRACT_MAX_WORDS}.`;
  const keywords = splitKeywords(rec.keywords);
  if (!keywords.length) e.keywords = 'Add at least one keyword.';
  else if (keywords.length > KEYWORDS_MAX) e.keywords = `A paper can have at most ${KEYWORDS_MAX} keywords. Please remove ${keywords.length - KEYWORDS_MAX}.`;
  else if (keywords.some((k) => k.length > KEYWORD_MAX_LENGTH)) e.keywords = `Each keyword can be at most ${KEYWORD_MAX_LENGTH} characters.`;
  if (!rec.year) e.year = 'Academic year is required.';
  if (!rec.semester) e.semester = 'Semester is required.';

  if (rec.driveLink) { const d = parseDriveLink(rec.driveLink); if (!d.ok) e.driveLink = d.error; }
  if (t.funding && rec.funded && !rec.fundingAgency) e.fundingAgency = 'Funding agency is required when the research is funded.';
  if (t.course) {
    if (!rec.course) e.course = `${PROGRAM} is required.`;
    else if (db.courses.find((c) => c.id === rec.course)?.college !== rec.college) e.course = `The ${PROGRAM.toLowerCase()} must belong to the selected ${UNIT.lower}.`;
  }
  if (t.event) {
    if (!rec.event.trim()) e.event = 'Event title is required.';
    if (!rec.venue.trim()) e.venue = 'Venue is required.';
    if (!rec.eventDate) e.eventDate = 'Event date is required.';
    else if (Number.isNaN(Date.parse(rec.eventDate))) e.eventDate = 'Enter a valid date.';
  }
  if (t.journal) {
    if (!rec.journal.trim()) e.journal = 'Journal name is required.';
    const y = Number(rec.yearPublished);
    if (!rec.yearPublished) e.yearPublished = 'Year published is required.';
    else if (!Number.isInteger(y) || y < 2000 || y > new Date().getFullYear()) e.yearPublished = `Enter a four-digit year between 2000 and ${new Date().getFullYear()}.`;
    if (rec.issn && !ISSN.test(rec.issn.trim())) e.issn = 'ISSN must look like 1234-567X.';
    if (rec.doi && !DOI.test(normalizeDoi(rec.doi))) e.doi = 'Enter a valid DOI, e.g. 10.1234/abcd.5678.';
    if (!rec.indexing) e.indexing = 'Journal type is required.';
    else if (rec.indexing === 'others' && !(rec.journalTypeOther || '').trim()) e.journalTypeOther = 'Please specify the journal type.';
  }
  return e;
}

// Master-data form validation incl. duplicate prevention (FR-13). `self` = id being edited.
export function validateMaster(entity, form, db, self) {
  const e = {};
  for (const f of MASTERS[entity].fields) {
    const v = String(form[f.key] ?? '').trim();
    if (f.required && !v) { e[f.key] = `${f.label} is required.`; continue; }
    if (f.pattern && v) {
      const m = f.pattern.exec(v);
      if (!m || (entity === 'academicYears' && +m[2] !== +m[1] + 1)) e[f.key] = f.patternMsg;
    }
    if (f.unique && v && db[entity].some((x) => x.id !== self && String(x[f.key]).trim().toLowerCase() === v.toLowerCase())) e[f.key] = `${f.label} “${v}” already exists.`;
  }
  return e;
}

export const validateUser = (form, db) => {
  const e = {};
  if (!form.name?.trim()) e.name = 'Full name is required.';
  if (!form.email?.trim()) e.email = 'Email is required.';
  else if (!EMAIL_RE.test(form.email.trim())) e.email = 'Enter a valid email address.';
  else if (db?.users?.some((x) => x.id !== form.id && x.email.toLowerCase() === form.email.trim().toLowerCase())) e.email = 'This email is already used by another account.';
  if (form.role === 'coordinator' && !form.college) e.college = 'A coordinator must be assigned to a college.';
  if (['faculty', 'student', 'employee'].includes(form.role) && !form.personId) e.personId = 'Link this account to a person from the master list.';
  if (form.photoUrl && !isImageLink(form.photoUrl)) e.photoUrl = IMAGE_LINK_ERROR;
  return e;
};

export const PASSWORD_HINT = 'At least 8 characters, letters and numbers.';
export function validatePasswordChange({ current, next, confirm }) {
  const e = {};
  if (!current) e.current = 'Enter your current password.';
  if (!next) e.next = 'Enter a new password.';
  else if (next.length < 8 || !/[A-Za-z]/.test(next) || !/\d/.test(next)) e.next = 'Use at least 8 characters with letters and numbers.';
  else if (next === current) e.next = 'The new password must be different from the current one.';
  if (!e.next && confirm !== next) e.confirm = 'The two passwords do not match.';
  return e;
}

// Imported older papers may lack fields that new papers require. They are saved, marked "Incomplete", and must be
// completed the next time they are edited. A wrong value (not a missing one) is still an error.
const FIELD_LABELS = { title: 'Title', college: UNIT.one, office: 'Office', authors: 'Author', honorifics: 'Author title', email: 'Email address', abstract: 'Abstract', keywords: 'Keywords', year: 'Academic year', semester: 'Semester',
  driveLink: 'Google Drive link', fundingAgency: 'Funding agency', course: PROGRAM, event: 'Event title', venue: 'Venue', eventDate: 'Event date', journal: 'Journal name', yearPublished: 'Year published', issn: 'ISSN', doi: 'DOI', indexing: 'Journal type', journalTypeOther: 'Journal type (specify)' };
export const fieldLabel = (k) => FIELD_LABELS[k] || k;
