// Reports R-01 to R-11 and the custom builder. Pure functions: they run where the data is and return a finished table.
import { PROGRAM, TYPES, UNIT } from './schema.js';
import { recordCollege } from './perm.js';
import { authorNames, fullName, journalTypeText, nameOf, pct, semesterName, titleText, unitLabel } from './data.js';
import { AGENDA_OPTIONS, agendaLabel, agendaOf } from './agenda.js';
import { COLUMNS, TYPE_COLUMNS, tableFor } from './columns.js';

const FAC_TYPES = ['faculty-research', 'presented-papers', 'published-journals'];
const count = (rows, fn) => rows.filter(fn).length;
const byType = (rows, type) => count(rows, (r) => r.type === type);
// College key: college id, or 'offices' for employee research with no attached college
const collegeKey = (db, r) => recordCollege(db, r) || 'offices';

// Each report: build({ db, rows (filtered), base (visible, unfiltered by year), f, user }) → { head, rows, subs?, totals?, chart?, note? }
export const REPORTS = [
  { id: 'per-college', code: 'R-05 · R-08', label: `Research per ${UNIT.one}`, desc: `Outputs per ${UNIT.lower} by type, with institution total.`,
    build({ db, rows, types }) {
      const keys = [...db.colleges.map((c) => c.id), 'offices'];
      const lines = keys.map((k) => { const rs = rows.filter((r) => collegeKey(db, r) === k); return { k, rs }; }).filter((x) => x.rs.length)
        .map((x) => ({ label: x.k === 'offices' ? 'Offices (non-teaching)' : nameOf(db, 'colleges', x.k, 'abbr'), full: x.k === 'offices' ? '' : nameOf(db, 'colleges', x.k), rs: x.rs }))
        .sort((a, b) => b.rs.length - a.rs.length);
      return {
        head: [UNIT.one, ...types.map((t) => t.label), 'Total'],
        rows: lines.map((l) => [l.full ? `${l.label} — ${l.full}` : l.label, ...types.map((t) => byType(l.rs, t.id)), l.rs.length]),
        totals: ['TOTAL', ...types.map((t) => byType(rows, t.id)), rows.length],
        chart: lines.length ? { type: 'bar', summary: `Stacked bar of outputs per ${UNIT.lower}: ${lines.map((l) => `${l.label} ${l.rs.length}`).join(', ')}`,
          data: { labels: lines.map((l) => l.label.replace(' (non-teaching)', '')), datasets: types.map((t) => ({ label: t.label, data: lines.map((l) => byType(l.rs, t.id)), backgroundColor: `var(--series-${Object.keys(TYPES).indexOf(t.id) + 1})`, borderColor: 'var(--card)', borderWidth: 1, borderRadius: 3 })) },
          options: { plugins: { legend: { display: true, position: 'bottom' } }, scales: { x: { stacked: true }, y: { stacked: true } } } } : null,
      };
    } },
  { id: 'college-detail', code: 'R-02 · R-04', label: `${UNIT.one} Research Listing`, desc: `Every output grouped by ${UNIT.lower}, then type.`,
    build({ db, rows, types }) {
      const out = []; const subs = new Set();
      const keys = [...db.colleges.map((c) => c.id), 'offices'];
      keys.forEach((k) => {
        const rs = rows.filter((r) => collegeKey(db, r) === k).sort((a, b) => a.type.localeCompare(b.type) || a.year.localeCompare(b.year));
        if (!rs.length) return;
        subs.add(out.length);
        out.push([`${k === 'offices' ? 'Offices (non-teaching)' : `${nameOf(db, 'colleges', k, 'abbr')} — ${nameOf(db, 'colleges', k)}`} · ${rs.length} output${rs.length > 1 ? 's' : ''}`, '', '', '', '', '']);
        rs.forEach((r) => out.push([unitLabel(db, r), TYPES[r.type].singular, titleText(r), authorNames(db, r), r.year, semesterName(db, r.semester)]));
      });
      return { head: ['Unit', 'Type', 'Title', 'Authors', 'Academic Year', 'Semester'], rows: out, subs, totals: ['TOTAL', '', `${rows.length} outputs`, '', '', ''] };
    } },
  { id: 'per-faculty', code: 'R-01 · R-06', label: 'Research per Faculty', desc: `Faculty outputs by member, with ${UNIT.lower} subtotals.`,
    build({ db, rows, types }) {
      const out = []; const subs = new Set();
      let tot = [0, 0, 0, 0];
      db.colleges.forEach((c) => {
        const lines = db.faculty.filter((p) => p.college === c.id).map((p) => {
          const mine = rows.filter((r) => FAC_TYPES.includes(r.type) && r.authors.includes(p.id));
          return { p, n: FAC_TYPES.map((t) => byType(mine, t)), total: mine.length };
        }).filter((l) => l.total).sort((a, b) => b.total - a.total);
        if (!lines.length) return;
        lines.forEach((l) => out.push([fullName(l.p), c.abbr, ...l.n, l.total]));
        const sub = [0, 1, 2, 3].map((i) => lines.reduce((s, l) => s + (i < 3 ? l.n[i] : l.total), 0));
        subs.add(out.length);
        out.push([`${c.abbr} subtotal`, '', ...sub]);
        tot = tot.map((v, i) => v + sub[i]);
      });
      return { head: ['Faculty Research Contributor', UNIT.one, 'Faculty Research', 'Presented Papers', 'Published Journals', 'Total'], rows: out, subs, totals: ['TOTAL', '', ...tot],
        note: 'A multi-author output counts once for each author.' };
    } },
  { id: 'per-student', code: 'R-03 · R-07', label: 'Research per Student', desc: `Student outputs by student, ${UNIT.lower} and ${PROGRAM.toLowerCase()}.`,
    build({ db, rows, types }) {
      const out = []; const subs = new Set(); let tot = [0, 0, 0, 0];
      db.colleges.forEach((c) => {
        const lines = db.students.filter((st) => st.college === c.id).map((st) => {
          const mine = rows.filter((r) => r.authors.includes(st.id));
          return { st, n: ['student-research', 'presented-papers', 'published-journals'].map((t) => byType(mine, t)), total: mine.length };
        }).filter((l) => l.total).sort((x, y) => y.total - x.total);
        if (!lines.length) return;
        lines.forEach((l) => out.push([fullName(l.st), l.st.studentNo, c.abbr, nameOf(db, 'courses', l.st.course, 'code'), ...l.n, l.total]));
        const sub = [0, 1, 2, 3].map((i) => lines.reduce((sum, l) => sum + (i < 3 ? l.n[i] : l.total), 0));
        subs.add(out.length); out.push([`${c.abbr} subtotal`, '', '', '', ...sub]); tot = tot.map((v, i) => v + sub[i]);
      });
      return { head: ['Student', 'Student no.', UNIT.one, PROGRAM, 'Student Research', 'Presented Papers', 'Published Journals', 'Total'], rows: out, subs, totals: ['TOTAL', '', '', '', ...tot],
        note: 'A multi-author output counts once for each author.' };
    } },
  { id: 'per-office', code: 'Employee', label: 'Research per Office', desc: 'Employee outputs by office and office category.',
    build({ db, rows, types }) {
      const er = rows.filter((r) => r.office);
      const lines = db.offices.map((o) => ({ o, rs: er.filter((r) => r.office === o.id) })).filter((l) => l.rs.length).sort((x, y) => y.rs.length - x.rs.length);
      return {
        head: ['Office', 'Category', 'Employee Research', 'Presented Papers', 'Published Journals', 'Total', 'Funded'],
        rows: lines.map((l) => [l.o.name, l.o.category, byType(l.rs, 'employee-research'), byType(l.rs, 'presented-papers'), byType(l.rs, 'published-journals'), l.rs.length, count(l.rs, (r) => r.funded)]),
        totals: ['TOTAL', '', byType(er, 'employee-research'), byType(er, 'presented-papers'), byType(er, 'published-journals'), er.length, count(er, (r) => r.funded)],
        chart: lines.length ? { type: 'bar', summary: `Bar chart of employee outputs per office: ${lines.map((l) => `${l.o.code} ${l.rs.length}`).join(', ')}`,
          data: { labels: lines.map((l) => l.o.code), datasets: [{ data: lines.map((l) => l.rs.length), backgroundColor: 'var(--chart)', borderRadius: 4 }] } } : null,
      };
    } },
  { id: 'per-employee', code: 'Employee', label: 'Research per Employee', desc: 'Employee outputs by person and office.',
    build({ db, rows, types }) {
      const lines = db.employees.map((e) => {
        const mine = rows.filter((r) => r.authors.includes(e.id));
        return { e, n: ['employee-research', 'presented-papers', 'published-journals'].map((t) => byType(mine, t)), total: mine.length };
      }).filter((l) => l.total).sort((x, y) => y.total - x.total);
      return { head: ['Employee', 'Employee ID', 'Office', 'Employee Research', 'Presented Papers', 'Published Journals', 'Total'],
        rows: lines.map((l) => [fullName(l.e), l.e.employeeNo, nameOf(db, 'offices', l.e.office), ...l.n, l.total]),
        totals: ['TOTAL', '', '', ...[0, 1, 2].map((i) => lines.reduce((sum, l) => sum + l.n[i], 0)), lines.reduce((sum, l) => sum + l.total, 0)] };
    } },
  { id: 'by-index', code: 'R-09', label: 'By Journal Type', desc: 'Published journals grouped by journal type, with share of total.',
    build({ db, rows, types }) {
      const js = rows.filter((r) => r.type === 'published-journals');
      const out = []; const subs = new Set();
      const shown = db.indexing.map((i) => ({ i, rs: js.filter((j) => j.indexing === i.id) }));
      shown.filter((x) => x.rs.length).forEach(({ i, rs }) => {
        subs.add(out.length);
        out.push([`${i.name} — ${rs.length} article${rs.length > 1 ? 's' : ''} (${pct(rs.length, js.length)})`, '', '', '', '', '']);
        rs.forEach((j) => out.push([titleText(j), authorNames(db, j), unitLabel(db, j), j.journal, journalTypeText(db, j), j.yearPublished]));
      });
      return { head: ['Article', 'Authors', UNIT.one, 'Journal', 'Journal Type', 'Year published'], rows: out, subs, totals: ['TOTAL', '', '', '', '', `${js.length} articles`],
        chart: js.length ? { type: 'doughnut', summary: `Donut chart of journals by type: ${shown.map(({ i, rs }) => `${i.name} ${rs.length}`).join(', ')}`,
          data: { labels: shown.map(({ i }) => i.name), datasets: [{ data: shown.map(({ rs }) => rs.length), backgroundColor: shown.map(({ i }) => i.color), borderWidth: 2, borderColor: 'var(--card)' }] },
          options: { cutout: '62%', plugins: { legend: { display: true, position: 'right' } } } } : null };
    } },
  { id: 'by-semester', code: 'R-10', label: 'Semester-Based Report', desc: 'Output volume per semester within each academic year.',
    build({ db, rows, types }) {
      const out = []; const lines = [];
      db.academicYears.map((y) => y.label).sort().forEach((y) => db.semesters.forEach((s) => {
        const rs = rows.filter((r) => r.year === y && r.semester === s.id);
        if (rs.length) { out.push([y, s.name, ...types.map((t) => byType(rs, t.id)), rs.length]); lines.push([`${y.slice(2)} ${s.name.slice(0, 3)}`, rs.length]); }
      }));
      return { head: ['Academic Year', 'Semester', ...types.map((t) => t.label), 'Total'], rows: out, totals: ['TOTAL', '', ...types.map((t) => byType(rows, t.id)), rows.length],
        chart: lines.length ? { type: 'bar', summary: `Bar chart of outputs per semester: ${lines.map(([l, n]) => `${l} ${n}`).join(', ')}`, data: { labels: lines.map(([l]) => l), datasets: [{ data: lines.map(([, n]) => n), backgroundColor: 'var(--chart)', borderRadius: 4 }] } } : null };
    } },
  { id: 'agenda', code: 'Research Agenda', label: 'Research Agenda & Sustainability', desc: 'Outputs per Research Agenda, with the Sustainability Yes / No flag.',
    build({ db, rows, types }) {
      const lines = AGENDA_OPTIONS.map((a) => ({ a, rs: rows.filter((r) => agendaOf(r).agenda === a.id) })).filter((l) => l.rs.length).sort((x, y) => y.rs.length - x.rs.length);
      const yes = (rs) => count(rs, (r) => agendaOf(r).sustainable);
      return {
        head: ['Research Agenda', ...types.map((t) => t.label), 'Total', 'Sustainability: Yes', 'Sustainability: No'],
        rows: lines.map((l) => [l.a.label, ...types.map((t) => byType(l.rs, t.id)), l.rs.length, yes(l.rs), l.rs.length - yes(l.rs)]),
        totals: ['TOTAL', ...types.map((t) => byType(rows, t.id)), rows.length, yes(rows), rows.length - yes(rows)],
        chart: lines.length ? { type: 'doughnut', summary: `Donut chart of outputs per Research Agenda: ${lines.map((l) => `${l.a.label} ${l.rs.length}`).join(', ')}`,
          data: { labels: lines.map((l) => l.a.label), datasets: [{ data: lines.map((l) => l.rs.length), backgroundColor: lines.map((l) => l.a.color), borderWidth: 2, borderColor: 'var(--card)' }] },
          options: { cutout: '55%', plugins: { legend: { display: true, position: 'right' } } } } : null,
        note: 'Agenda tags are assigned automatically from the title, abstract and keywords; the Research Office Administrator can correct a tag on the record page.',
      };
    } },
  { id: 'trend', code: 'R-11', label: 'Yearly Trend', desc: 'Output counts across academic years with year-over-year change.', ignoreYear: true,
    build({ db, rows, types }) {
      const years = db.academicYears.map((y) => y.label).sort();
      const last = years.reduce((m, y, i) => (rows.some((r) => r.year === y) ? i : m), 0);
      const lines = years.slice(0, last + 1).map((y) => ({ y, rs: rows.filter((r) => r.year === y) }));
      const out = lines.map((l, i) => {
        const prev = i ? lines[i - 1].rs.length : null;
        const chg = prev === null ? '—' : prev === 0 ? (l.rs.length ? 'new' : '0%') : `${l.rs.length >= prev ? '+' : ''}${Math.round(((l.rs.length - prev) / prev) * 100)}%`;
        return [l.y, ...types.map((t) => byType(l.rs, t.id)), l.rs.length, chg];
      });
      return { head: ['Academic Year', ...types.map((t) => t.label), 'Total', 'YoY change'], rows: out, totals: ['TOTAL', ...types.map((t) => byType(rows, t.id)), rows.length, ''],
        chart: lines.length ? { type: 'line', summary: `Line chart of outputs by year: ${lines.map((l) => `${l.y} ${l.rs.length}`).join(', ')}`,
          data: { labels: lines.map((l) => l.y), datasets: [{ data: lines.map((l) => l.rs.length), borderColor: 'var(--chart)', backgroundColor: 'var(--chart-fill)', fill: true, tension: 0.35, borderWidth: 2.5, pointRadius: 5 }] } } : null,
        note: 'Trend covers all academic years, so the academic-year filter is not applied.' };
    } },
];

export const EMPLOYEE_REPORTS = ['per-office', 'per-employee']; // not available to College Research Coordinators

// Custom Report Builder. b = { type, cols, groupBy, funded, indexing }
export function buildCustom(db, rows, b) {
  const rs = rows.filter((r) => (b.type === 'all' || r.type === b.type) && (!b.funded || (TYPES[r.type].funding && (b.funded === 'yes') === !!r.funded)) && (!b.indexing || r.indexing === b.indexing));
  const keys = (b.cols.length ? b.cols : ['title']).filter((k) => TYPE_COLUMNS[b.type].includes(k));
  const gKey = { unit: (r) => unitLabel(db, r), year: (r) => r.year, semester: (r) => semesterName(db, r.semester), type: (r) => TYPES[r.type].label, indexing: (r) => nameOf(db, 'indexing', r.indexing), agenda: (r) => agendaLabel(agendaOf(r).agenda), sustainability: (r) => `Sustainability: ${agendaOf(r).sustainable ? 'Yes' : 'No'}` }[b.groupBy];
  const out = []; const subs = new Set();
  if (gKey) {
    const groups = [...new Set(rs.map(gKey))].sort();
    groups.forEach((g) => { const gr = rs.filter((r) => gKey(r) === g); subs.add(out.length); out.push([`${g} — ${gr.length} record${gr.length > 1 ? 's' : ''}`, ...keys.slice(1).map(() => '')]); tableFor(db, b.type, gr, keys).rows.forEach((x) => out.push(x)); });
  } else tableFor(db, b.type, rs, keys).rows.forEach((x) => out.push(x));
  return { head: keys.map((k) => COLUMNS[k].label), rows: out, subs, totals: [`TOTAL: ${rs.length} record${rs.length === 1 ? '' : 's'}`, ...keys.slice(1).map(() => '')] };
}
