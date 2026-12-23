// Static configuration: record types, master-data entities, roles.
// Everything screen-related (lists, forms, reports, search) is driven from here.

export const SEMESTER_IDS = ['sem1', 'sem2', 'sem3'];
export const OFFICE_CATEGORIES = ['Administrative', 'Academic Support', 'Maintenance', 'Security'];

// Rev 6: the user-facing name of what used to be called a "College" (filters, forms, tables, reports, dashboard).
// One place to flip it back. Data keys, ids, routes, the role name "College Research Coordinator" and the
// Maintenance master-data names are deliberately NOT renamed. The old per-student "Course" field is now "Program".
export const UNIT = { one: 'Course', many: 'Courses', lower: 'course', lowerMany: 'courses' };
export const PROGRAM = 'Program';

// ─── Research record types ─────────────────────────────────────────────────────
// people:  master list that supplies authors   unit: what classifies the record (college | office)
export const TYPES = {
  'faculty-research': {
    id: 'faculty-research', label: 'Faculty Research', singular: 'Faculty Research', short: 'Faculty',
    icon: 'file-text', prefix: 'FR', people: 'faculty', unit: 'college', funding: true, color: '#1F3A93',
    layout: 'drawer', peopleLabel: 'Faculty',
  },
  'student-research': {
    id: 'student-research', label: 'Student Research', singular: 'Student Research', short: 'Student',
    icon: 'graduation-cap', prefix: 'SR', people: 'students', unit: 'college', course: true, color: '#5C6B7A',
    layout: 'drawer', peopleLabel: 'Students',
  },
  'employee-research': {
    id: 'employee-research', label: 'Employee Research', singular: 'Employee Research', short: 'Employee',
    icon: 'briefcase', prefix: 'ER', people: 'employees', unit: 'office', funding: true, color: '#9B1B1B',
    layout: 'drawer', peopleLabel: 'Employees',
  },
  'presented-papers': {
    id: 'presented-papers', label: 'Presented Papers', singular: 'Presented Paper', short: 'Presented',
    icon: 'monitor', prefix: 'PP', people: 'faculty', kinds: true, unit: 'college', funding: true, event: true, color: '#C8A12A',
    layout: 'drawer', peopleLabel: 'Faculty',
  },
  'published-journals': {
    id: 'published-journals', label: 'Published Journals', singular: 'Published Journal', short: 'Journal',
    icon: 'book-open', prefix: 'PJ', people: 'faculty', kinds: true, unit: 'college', journal: true, color: '#2E7D4F',
    layout: 'page', peopleLabel: 'Faculty',
  },
};
export const TYPE_LIST = Object.values(TYPES); // also the sidebar order: Faculty, Student, Employee, Presented Papers, Published Journals

// Presented Papers and Published Journals are shared by faculty, students and employees (`kinds: true`):
// each record carries `authorKind`, which decides the authors' master list and whether it is classified by college or office.
export const KINDS = {
  faculty: { unit: 'college', noun: 'author', plural: 'Faculty', kindLabel: 'Faculty Research Contributor' },
  students: { unit: 'college', noun: 'student', plural: 'Students', kindLabel: 'Student' },
  employees: { unit: 'office', noun: 'employee', plural: 'Employees', kindLabel: 'Employee' },
};
export const ROLE_KIND = { faculty: 'faculty', student: 'students', employee: 'employees' };
// Options of the "Author type" list filter, in display order (short labels; KINDS.kindLabel is the long form used elsewhere).
export const AUTHOR_TYPE_FILTER = [{ value: 'faculty', label: 'Faculty' }, { value: 'employees', label: 'Employee' }, { value: 'students', label: 'Student' }];
// Type config resolved for one record (people list / unit depend on authorKind for the shared types).
export const metaOf = (rec) => {
  const t = TYPES[rec.type];
  const people = t.kinds ? (rec.authorKind || t.people) : t.people;
  return { ...t, people, unit: KINDS[people].unit, noun: KINDS[people].noun, plural: KINDS[people].plural, kindLabel: KINDS[people].kindLabel };
};

// ─── Master data (Maintenance) ─────────────────────────────────────────────────
// refs: [collection, field, isArray] — where an entry is used. `records` = db.records.
// field.source → lookup in another master; field.filterBy → options narrowed by another field of the form.
export const MASTERS = {
  colleges: {
    title: UNIT.many, singular: UNIT.one, icon: 'layers',
    fields: [
      { key: 'abbr', label: 'Code', required: true, unique: true, upper: true, max: 8, placeholder: 'e.g. CET' },
      { key: 'name', label: `${UNIT.one} name`, required: true, unique: true, wide: true },
    ],
    refs: [['courses', 'college'], ['faculty', 'college'], ['students', 'college'], ['offices', 'college'], ['users', 'college'], ['records', 'college']],
  },
  courses: {
    title: `${PROGRAM}s`, singular: PROGRAM, icon: 'graduation-cap',
    fields: [
      { key: 'code', label: `${PROGRAM} code`, required: true, unique: true, upper: true, max: 12, placeholder: 'e.g. BSCS' },
      { key: 'name', label: `${PROGRAM} name`, required: true, wide: true },
      { key: 'college', label: UNIT.one, source: 'colleges', show: 'abbr', required: true },
    ],
    refs: [['students', 'course'], ['records', 'course']],
  },
  faculty: {
    title: 'Faculty', singular: 'Faculty research contributor', icon: 'user',
    fields: [
      { key: 'name', label: 'Full name', required: true, unique: true, wide: true },
      { key: 'college', label: UNIT.one, source: 'colleges', show: 'abbr', required: true },
      { key: 'rank', label: 'Rank / position', placeholder: 'e.g. Associate Professor' },
      { key: 'honorific', label: 'Default honorific', placeholder: 'e.g. Dr.', max: 10 },
    ],
    refs: [['records', 'authors', true], ['users', 'personId']],
  },
  students: {
    title: 'Students', singular: 'Student', icon: 'graduation-cap',
    fields: [
      { key: 'studentNo', label: 'Student no.', required: true, unique: true, placeholder: '2021-00123' },
      { key: 'name', label: 'Full name', required: true, wide: true },
      { key: 'college', label: UNIT.one, source: 'colleges', show: 'abbr', required: true },
      { key: 'course', label: PROGRAM, source: 'courses', show: 'code', required: true, filterBy: 'college' },
      { key: 'honorific', label: 'Default honorific', placeholder: 'e.g. Mr.', max: 10 },
    ],
    refs: [['records', 'authors', true], ['users', 'personId']],
  },
  employees: {
    title: 'Employees', singular: 'Employee', icon: 'briefcase',
    fields: [
      { key: 'employeeNo', label: 'Employee ID', required: true, unique: true, placeholder: 'EMP-0001' },
      { key: 'name', label: 'Full name', required: true, wide: true },
      { key: 'office', label: 'Office', source: 'offices', show: 'name', required: true },
      { key: 'position', label: 'Position', placeholder: 'e.g. Security Guard' },
      { key: 'honorific', label: 'Default honorific', placeholder: 'e.g. Ms.', max: 10 },
    ],
    refs: [['records', 'authors', true], ['users', 'personId']],
  },
  offices: {
    title: 'Offices', singular: 'Office', icon: 'home',
    fields: [
      { key: 'code', label: 'Office code', required: true, unique: true, upper: true, max: 10, placeholder: 'e.g. ACCT' },
      { key: 'name', label: 'Office name', required: true, unique: true, wide: true },
      { key: 'category', label: 'Office category', options: OFFICE_CATEGORIES, required: true },
      { key: 'college', label: `Attached ${UNIT.lower} (optional)`, source: 'colleges', show: 'abbr' },
    ],
    refs: [['employees', 'office'], ['records', 'office'], ['users', 'office']],
  },
  semesters: {
    title: 'Semesters', singular: 'Semester', icon: 'calendar',
    fields: [
      { key: 'name', label: 'Semester / term', required: true, unique: true },
      { key: 'period', label: 'Typical period', placeholder: 'e.g. Aug – Dec' },
    ],
    refs: [['records', 'semester']],
  },
  academicYears: {
    title: 'Academic Years', singular: 'Academic year', icon: 'calendar',
    fields: [
      { key: 'label', label: 'Academic year', required: true, unique: true, pattern: /^(\d{4})-(\d{4})$/, patternMsg: 'Use the format YYYY-YYYY (e.g. 2026-2027) with consecutive years.', placeholder: '2026-2027' },
    ],
    refs: [['records', 'year']],
  },
  indexing: { // Rev 1: this master IS the Journal Type list (Scopus, Web of Science, CHED Accredited Journals, Pantas, Others)
    title: 'Journal Types', singular: 'Journal type', icon: 'book-open',
    fields: [
      { key: 'name', label: 'Journal type', required: true, unique: true },
      { key: 'color', label: 'Badge color', color: true },
    ],
    refs: [['records', 'indexing']],
  },
  fundingAgencies: {
    title: 'Funding Agencies', singular: 'Funding agency', icon: 'award',
    fields: [{ key: 'name', label: 'Agency name', required: true, unique: true, wide: true }],
    refs: [['records', 'fundingAgency']],
  },
};
export const MASTER_LIST = Object.keys(MASTERS);

// ─── Roles ─────────────────────────────────────────────────────────────────────
export const ROLES = {
  admin: { label: 'Research Office Administrator', short: 'Administrator' },
  coordinator: { label: 'College Research Coordinator', short: 'Coordinator', needs: 'college' },
  faculty: { label: 'Faculty Research Contributor', short: 'Faculty Research Contributor', needs: 'person', people: 'faculty' },
  student: { label: 'Student Research Contributor', short: 'Student', needs: 'person', people: 'students' },
  employee: { label: 'Employee Research Contributor', short: 'Employee', needs: 'person', people: 'employees' },
  auditor: { label: 'Viewer / Auditor', short: 'Auditor' },
};

// Rev 6: the approval workflow is gone. Submitting a paper uploads (and accredits) it at once, so there is one status.
export const STATUS = {
  uploaded: { label: 'Uploaded', variant: 'success', hint: 'Uploaded and accredited. An Acknowledgement Letter was emailed to the researcher.' },
};

// Delivery status of an email in the Email Log.
export const EMAIL_STATUS = {
  sent: { label: 'Sent', variant: 'success' },
  queued: { label: 'Sending', variant: 'default' },
  failed: { label: 'Failed', variant: 'error' },
};
