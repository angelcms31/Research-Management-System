// Reports & Analytics: picker on the left, live preview + export on the right.
// The report definitions are in shared/reports.js; the API runs them and returns a finished table.
import React, { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Alert, Async, Btn, Card, CardTitle, ChartCanvas, EmptyState, FilterSelect, FormField, Icon, PageHeader, Select } from '../components/ui.jsx';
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
  const [sf, setSf] = useSessionState('plm-report-filters', { year: db.settings.activeYear, semester: '', college: '', agenda: '', sustain: '' });
  const [b, setB] = useState({ type: 'all', cols: ['id', 'title', 'authors', 'unit', 'year', 'semester'], groupBy: '', funded: '', indexing: '' });
  const scoped = user.role === 'coordinator';
  const types = visibleTypes(user);
  const report = REPORTS.find((r) => r.id === id);
  const college = scoped ? user.college : sf.college;
  const custom = id === 'custom' ? b : undefined;
  const q = useQuery(() => (custom ? api.reports.custom({ ...sf, college, custom }) : api.reports.get(id, { ...sf, college })), [id, JSON.stringify(sf), college, JSON.stringify(custom)]);
  const title = report ? report.label : 'Custom Report';

  return (
    <div className="page">
      <PageHeader title="Reports & Analytics" subtitle="Preview live results, then export to Excel or PDF." actions={<ExportMenu request={{ kind: 'report', id, ...sf, college, custom }} variant="primary" label="Export report" />} />
      <div className="report-layout">
        <Card pad={false} style={{ overflow: 'hidden' }}>
          <nav aria-label="Reports">
            {[...REPORTS, { id: 'custom', code: 'Builder', label: 'Custom Report Builder' }].filter((r) => !(scoped && EMPLOYEE_REPORTS.includes(r.id))).map((r) => {
              const on = r.id === id;
              return (
                <Link key={r.id} to={`/reports/${r.id}`} aria-current={on ? 'page' : undefined} style={{ display: 'block', padding: '11px 16px', textDecoration: 'none', borderLeft: `3px solid ${on ? '#C8A12A' : 'transparent'}`, background: on ? '#E9EDF7' : '#fff', borderBottom: '1px solid #F0F2F4', color: '#1F2933' }}>
                  <div style={{ fontSize: 14, fontWeight: on ? 600 : 500, color: on ? '#1F3A93' : '#1F2933', display: 'flex', alignItems: 'center', gap: 6 }}>{r.id === 'custom' && <Icon name="sliders" size={14} />}{r.label}</div>
                  <div style={{ fontSize: 11.5, color: '#6B7280' }}>{r.code}</div>
                </Link>
              );
            })}
          </nav>
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <div className="filter-bar" style={{ marginBottom: 0 }}>
            <Icon name="filter" size={14} color="#5C6B7A" /><span style={{ fontSize: 13, fontWeight: 500, color: '#5C6B7A' }}>Filters:</span>
            <FilterSelect label="Academic year" value={report?.ignoreYear ? '' : sf.year} onChange={(v) => setSf({ year: v })} placeholder="All years" options={db.academicYears.map((y) => y.label)} style={report?.ignoreYear ? { opacity: 0.5 } : {}} />
            <FilterSelect label="Semester" value={sf.semester} onChange={(v) => setSf({ semester: v })} placeholder="All semesters" options={db.semesters.map((s) => ({ value: s.id, label: s.name }))} />
            {scoped ? <FilterSelect label={UNIT.one} value={college} onChange={() => {}} placeholder="" options={[{ value: college, label: nameOf(db, 'colleges', college, 'abbr') }]} style={{ background: '#F7F8FA' }} />
              : <FilterSelect label={UNIT.one} value={sf.college} onChange={(v) => setSf({ college: v })} placeholder={`All ${UNIT.lowerMany}`} options={db.colleges.map((c) => ({ value: c.id, label: c.abbr }))} />}
            <FilterSelect label="Research Agenda" value={sf.agenda} onChange={(v) => setSf({ agenda: v })} placeholder="All research agendas" options={AGENDA_OPTIONS.map((a) => ({ value: a.id, label: a.label }))} />
            <FilterSelect label="Sustainability" value={sf.sustain} onChange={(v) => setSf({ sustain: v })} placeholder="Sustainability: any" options={[{ value: 'yes', label: 'Sustainability: Yes' }, { value: 'no', label: 'Sustainability: No' }]} />
            <span style={{ marginLeft: 'auto', fontSize: 13, color: '#5C6B7A' }}>{q.data && <><strong style={{ color: '#1F2933' }}>{q.data.matched}</strong> record{q.data.matched === 1 ? '' : 's'} match</>}</span>
          </div>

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
  return (
        <div aria-busy={loading} style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0, opacity: loading ? 0.6 : 1 }}>
          {incomplete > 0 && !empty && <Alert tone="warning">{incomplete} of these records {incomplete === 1 ? 'is' : 'are'} <strong>incomplete</strong> (imported with missing details). Listings mark them “(Incomplete)”.</Alert>}
          {built.chart && !empty && <Card><CardTitle title={title} sub={filters.join(' · ') || 'All records'} /><ChartCanvas height={260} {...built.chart} /></Card>}

          <Card pad={false} style={{ overflow: 'hidden' }}>
            <div style={{ padding: '14px 20px', borderBottom: '1px solid #D9DEE4', display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 15, fontWeight: 600 }}>{title}</span>
              <span style={{ fontSize: 13, color: '#5C6B7A' }}>{filters.join(' · ') || 'All academic years'}</span>
            </div>
            {empty ? <EmptyState icon="bar-chart" title="No data for these filters" desc="Change the filters above to see results." action={<Btn variant="secondary" onClick={onClear}>Clear filters</Btn>} />
              : <div className="tbl-wrap"><table className="tbl">
                <thead><tr>{built.head.map((h, i) => <th key={i} className={i > 0 && typeof built.rows[0]?.[i] === 'number' ? 'num' : ''}>{h}</th>)}</tr></thead>
                <tbody>
                  {built.rows.map((r, i) => <tr key={i} className={subs.has(i) ? 'group' : ''}>{r.map((v, j) => <td key={j} className={typeof v === 'number' ? 'num' : ''} style={typeof v === 'number' && !subs.has(i) && j === r.length - 1 && r.length > 2 ? { fontWeight: 700, color: '#1F3A93' } : undefined}>{v === '' || v === null ? '—' : v}</td>)}</tr>)}
                  {built.totals && <tr className="total">{built.totals.map((v, j) => <td key={j} className={typeof v === 'number' ? 'num' : ''}>{v}</td>)}</tr>}
                </tbody></table></div>}
            {built.note && !empty && <div style={{ padding: '10px 20px', fontSize: 12, color: '#5C6B7A', borderTop: '1px solid #F0F2F4' }}>{built.note}</div>}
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
      <CardTitle title="Build your report" sub="Pick the record type, choose columns, optionally group, and filter. The preview below updates instantly." />
      <div className="form-grid" style={{ marginBottom: 16 }}>
        <FormField label="Record type"><Select value={b.type} onChange={changeType} options={[{ value: 'all', label: 'All record types' }, ...types.map((x) => ({ value: x.id, label: x.label }))]} /></FormField>
        <FormField label="Group by"><Select value={b.groupBy} onChange={(v) => setB({ ...b, groupBy: v })} placeholder="No grouping" options={[{ value: 'unit', label: `${UNIT.one} / Office` }, { value: 'year', label: 'Academic year' }, { value: 'semester', label: 'Semester' }, ...(b.type === 'all' ? [{ value: 'type', label: 'Record type' }] : []), ...(b.type === 'published-journals' ? [{ value: 'indexing', label: 'Journal Type' }] : []), { value: 'agenda', label: 'Research Agenda' }, { value: 'sustainability', label: 'Sustainability (Yes / No)' }]} /></FormField>
        {t?.funding && <FormField label="Funding"><Select value={b.funded} onChange={(v) => setB({ ...b, funded: v })} placeholder="Any" options={[{ value: 'yes', label: 'Funded only' }, { value: 'no', label: 'Unfunded only' }]} /></FormField>}
        {t?.journal && <FormField label="Journal Type"><Select value={b.indexing} onChange={(v) => setB({ ...b, indexing: v })} placeholder="Any journal type" options={db.indexing.map((i) => ({ value: i.id, label: i.name }))} /></FormField>}
      </div>
      <fieldset style={{ border: 'none' }}>
        <legend style={{ fontSize: 13, fontWeight: 500, marginBottom: 8 }}>Columns</legend>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px' }}>
          {avail.map((k) => <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer' }}><input type="checkbox" checked={b.cols.includes(k)} onChange={() => toggle(k)} style={{ accentColor: '#1F3A93' }} />{COLUMNS[k].label}</label>)}
        </div>
      </fieldset>
    </Card>
  );
}
