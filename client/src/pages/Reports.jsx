// Reports & Analytics: picker on the left, live preview + export on the right.
// The report definitions are in shared/reports.js; the API runs them and returns a finished table.
import React, { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Alert, Async, Btn, Card, CardTitle, ChartCanvas, EmptyState, FilterSelect, FormField, Select, Sheet } from '../components/ui.jsx';
import ExportMenu from '../components/ExportMenu.jsx';
import * as api from '../api/index.js';
import { useLookups, useQuery, useUser } from '../api/hooks.jsx';
import { useSessionState } from '../lib/hooks.js';
import { TYPES, UNIT } from '../../../shared/schema.js';
import { visibleTypes } from '../../../shared/perm.js';
import { nameOf } from '../../../shared/data.js';
import { AGENDA_OPTIONS } from '../../../shared/agenda.js';
import { COLUMNS, TYPE_COLUMNS } from '../../../shared/columns.js';
import { EMPLOYEE_REPORTS, REPORTS } from '../../../shared/reports.js';
import NotFound from './NotFound.jsx';

export default function Reports() {
  const { id } = useParams();
  const user = useUser();
  if (!id || (user.role === 'coordinator' && EMPLOYEE_REPORTS.includes(id))) return <Navigate to="/reports/per-college" replace />;
  if (id !== 'custom' && !REPORTS.find((r) => r.id === id)) return <NotFound />;
  return <ReportScreen id={id} />;
}

function ReportScreen({ id }) {
  const db = useLookups();
  const user = useUser();
  const nav = useNavigate();
  const [sf, setSf] = useSessionState('plm-report-filters', { year: db.settings.activeYear, semester: '', college: '', agenda: '', sustain: '' });
  const [b, setB] = useState({ type: 'all', cols: ['id', 'title', 'authors', 'unit', 'year', 'semester'], groupBy: '', funded: '', indexing: '' });
  const scoped = user.role === 'coordinator';
  const types = visibleTypes(user);
  const choices = [...REPORTS, { id: 'custom', code: 'Choose your own columns', label: 'Custom Report Builder' }].filter((r) => !(scoped && EMPLOYEE_REPORTS.includes(r.id)));
  const report = REPORTS.find((r) => r.id === id);
  const college = scoped ? user.college : sf.college;
  const custom = id === 'custom' ? b : undefined;
  const q = useQuery(() => (custom ? api.reports.custom({ ...sf, college, custom }) : api.reports.get(id, { ...sf, college })), [id, JSON.stringify(sf), college, JSON.stringify(custom)]);
  const title = report ? report.label : 'Custom Report';

  return (
    <div className="page">
      <Sheet title="Reports" sub="Preview live results, then export to Excel or PDF." style={{ marginBottom: 16 }} actions={<ExportMenu request={{ kind: 'report', id, ...sf, college, custom }} variant="primary" label="Export report" />}
        tools={<>
          <FilterSelect label="Report" style={{ flexBasis: '100%' }} value={id} onChange={(v) => nav(`/reports/${v}`)} options={choices.map((r) => ({ value: r.id, label: r.label }))} />
          <FilterSelect label="Academic year" value={report?.ignoreYear ? '' : sf.year} disabled={report?.ignoreYear} onChange={(v) => setSf({ year: v })} placeholder="All years" options={db.academicYears.map((y) => y.label)} />
          <FilterSelect label="Semester" value={sf.semester} onChange={(v) => setSf({ semester: v })} placeholder="All semesters" options={db.semesters.map((s) => ({ value: s.id, label: s.name }))} />
          {scoped ? <FilterSelect label={UNIT.one} value={college} disabled onChange={() => {}} placeholder="" options={[{ value: college, label: nameOf(db, 'colleges', college, 'abbr') }]} />
            : <FilterSelect label={UNIT.one} value={sf.college} onChange={(v) => setSf({ college: v })} placeholder={`All ${UNIT.lowerMany}`} options={db.colleges.map((c) => ({ value: c.id, label: c.abbr }))} />}
          <FilterSelect label="Research Agenda" value={sf.agenda} onChange={(v) => setSf({ agenda: v })} placeholder="All research agendas" options={AGENDA_OPTIONS.map((a) => ({ value: a.id, label: a.label }))} />
          <FilterSelect label="Sustainability" value={sf.sustain} onChange={(v) => setSf({ sustain: v })} placeholder="Sustainability: any" options={[{ value: 'yes', label: 'Sustainability: Yes' }, { value: 'no', label: 'Sustainability: No' }]} />
        </>} />
      <div className="report-layout">
        <nav className="report-list" aria-label="Reports">
          {choices.map((r) => (
            <Link key={r.id} to={`/reports/${r.id}`} aria-current={r.id === id ? 'page' : undefined}>{r.label}<span>{r.code}</span></Link>
          ))}
        </nav>

        <div className="stack">
          {id === 'custom' && <Builder b={b} setB={setB} db={db} types={types} />}

          {!q.data && <Card pad={false}><Async q={q} rows={8} /></Card>}
          {q.data && <Result built={q.data} loading={q.loading} title={title} onClear={() => setSf({ year: '', semester: '', college: '', agenda: '', sustain: '' })} />}
        </div>
      </div>
    </div>
  );
}

function Result({ built, loading, title, onClear }) {
  const { filters, incomplete } = built;
  const subs = new Set(built.subs);
  const empty = built.rows.length === 0;
  const summary = `${built.matched} record${built.matched === 1 ? ' matches' : 's match'} · ${filters.join(' · ') || 'All academic years'}`;
  return (
    <div aria-busy={loading} className="stack" style={{ opacity: loading ? 0.6 : 1 }}>
      {built.chart && !empty && <Card><CardTitle title={title} sub={summary} /><ChartCanvas height={300} {...built.chart} /></Card>}

      <Card pad={false} style={{ overflow: 'hidden' }}>
        <div style={{ padding: '18px 22px 0' }}>
          <CardTitle title={built.chart && !empty ? 'Table' : title} sub={built.chart && !empty ? undefined : summary} />
          {incomplete > 0 && !empty && <Alert tone="warning" title={`${incomplete} of these records ${incomplete === 1 ? 'is' : 'are'} incomplete.`} style={{ marginBottom: 14 }}>Imported with missing details. Listings mark them “(Incomplete)”.</Alert>}
        </div>
        {empty ? <EmptyState icon="bar-chart" title="No data for these filters" desc="Change the filters above to see results." action={<Btn variant="secondary" onClick={onClear}>Clear filters</Btn>} />
          : <div className="tbl-wrap" tabIndex={0} role="region" aria-label={`${title} table`}><table className="tbl">
            <thead><tr>{built.head.map((h, i) => <th key={i} className={i > 0 && typeof built.rows[0]?.[i] === 'number' ? 'num' : ''}>{h}</th>)}</tr></thead>
            <tbody>
              {built.rows.map((r, i) => <tr key={i} className={subs.has(i) ? 'group' : ''}>{r.map((v, j) => <td key={j} className={typeof v === 'number' ? 'num' : ''} style={typeof v === 'number' && !subs.has(i) && j === r.length - 1 && r.length > 2 ? { fontWeight: 700 } : undefined}>{v === '' || v === null ? '—' : v}</td>)}</tr>)}
              {built.totals && <tr className="total">{built.totals.map((v, j) => <td key={j} className={typeof v === 'number' ? 'num' : ''}>{v}</td>)}</tr>}
            </tbody></table></div>}
        {built.note && !empty && <p className="sheet-note" style={{ borderTop: '1px solid var(--line)' }}>{built.note}</p>}
      </Card>
    </div>
  );
}

function Builder({ b, setB, db, types }) {
  const t = TYPES[b.type];
  const avail = TYPE_COLUMNS[b.type];
  const toggle = (k) => setB({ ...b, cols: b.cols.includes(k) ? b.cols.filter((c) => c !== k) : [...b.cols, k].sort((x, y) => avail.indexOf(x) - avail.indexOf(y)) });
  const changeType = (type) => setB({ ...b, type, cols: ['id', 'title', 'authors', 'unit', 'year', 'semester'], groupBy: b.groupBy === 'indexing' && type !== 'published-journals' && type !== 'all' ? '' : b.groupBy, funded: '', indexing: '' });
  return (
    <Card>
      <CardTitle title="Build your report" sub="The preview below updates as you choose." />
      <div className="form-grid" style={{ marginBottom: 16 }}>
        <FormField label="Record type"><Select value={b.type} onChange={changeType} options={[{ value: 'all', label: 'All record types' }, ...types.map((x) => ({ value: x.id, label: x.label }))]} /></FormField>
        <FormField label="Group by"><Select value={b.groupBy} onChange={(v) => setB({ ...b, groupBy: v })} placeholder="No grouping" options={[{ value: 'unit', label: `${UNIT.one} / Office` }, { value: 'year', label: 'Academic year' }, { value: 'semester', label: 'Semester' }, ...(b.type === 'all' ? [{ value: 'type', label: 'Record type' }] : []), ...(b.type === 'published-journals' ? [{ value: 'indexing', label: 'Journal Type' }] : []), { value: 'agenda', label: 'Research Agenda' }, { value: 'sustainability', label: 'Sustainability (Yes / No)' }]} /></FormField>
        {t?.funding && <FormField label="Funding"><Select value={b.funded} onChange={(v) => setB({ ...b, funded: v })} placeholder="Any" options={[{ value: 'yes', label: 'Funded only' }, { value: 'no', label: 'Unfunded only' }]} /></FormField>}
        {t?.journal && <FormField label="Journal Type"><Select value={b.indexing} onChange={(v) => setB({ ...b, indexing: v })} placeholder="Any journal type" options={db.indexing.map((i) => ({ value: i.id, label: i.name }))} /></FormField>}
      </div>
      <fieldset style={{ border: 'none' }}>
        <legend style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>Columns</legend>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px' }}>
          {avail.map((k) => <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer' }}><input type="checkbox" checked={b.cols.includes(k)} onChange={() => toggle(k)} style={{ accentColor: 'var(--link)' }} />{COLUMNS[k].label}</label>)}
        </div>
      </fieldset>
    </Card>
  );
}
