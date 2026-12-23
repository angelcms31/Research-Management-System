// Columns of the import files (Excel or CSV), by kind. Used for the downloadable template and to read the uploaded file.
import { PROGRAM, TYPES, UNIT } from './schema.js';

const paper = (type) => {
  const t = TYPES[type];
  return [
    'Title', ...(t.kinds ? ['Author type'] : []), 'Authors', ...(t.unit === 'office' ? ['Office code'] : t.kinds ? [`${UNIT.one} code`, 'Office code'] : [`${UNIT.one} code`]), ...(t.course ? [`${PROGRAM} code`] : []),
    'Academic year', 'Semester', 'Email', 'Abstract', 'Keywords',
    ...(t.funding ? ['Funding agency'] : []),
    ...(t.event ? ['Event', 'Venue', 'Event date'] : []),
    ...(t.journal ? ['Journal', 'ISSN', 'Volume', 'Year published', 'DOI', 'Journal type'] : []),
    'Google Drive link',
  ];
};

export const IMPORT_KINDS = {
  faculty: { label: 'Faculty', group: 'People', columns: ['Full name', `${UNIT.one} code`, 'Rank / position', 'Default honorific'] },
  students: { label: 'Students', group: 'People', columns: ['Student no.', 'Full name', `${UNIT.one} code`, `${PROGRAM} code`, 'Default honorific'] },
  employees: { label: 'Employees', group: 'People', columns: ['Employee ID', 'Full name', 'Office code', 'Position', 'Default honorific'] },
  ...Object.fromEntries(Object.values(TYPES).map((t) => [t.id, { label: t.label, group: 'Papers', paper: true, columns: paper(t.id) }])),
};
