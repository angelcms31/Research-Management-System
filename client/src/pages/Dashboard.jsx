// Dashboard: totals, charts, recent activity. The API returns figures already limited to the user's role.
import React from 'react';
import { Link } from 'react-router-dom';
import { Alert, Async, Btn, ChartCanvas, FilterSelect, Tabs } from '../components/ui.jsx';
import * as api from '../api/index.js';
import { useLookups, useQuery, useUser } from '../api/hooks.jsx';
import { useSessionState } from '../lib/hooks.js';
import { TYPE_LIST, UNIT } from '../../../shared/schema.js';
import { canAudit, canCreateType, canReports, visibleTypes } from '../../../shared/perm.js';
import { nameOf, pct, timeAgo } from '../../../shared/data.js';

export default function Dashboard() {
  const db = useLookups();
  const user = useUser();
  const scopedCollege = user.role === 'coordinator' ? user.college : '';
  const types = visibleTypes(user); // coordinators never see employee research
  const [f, setF] = useSessionState('plm-dash-filters', { year: db.settings.activeYear, semester: '', college: '' });
  const set = (k) => (v) => setF({ [k]: v });
  const college = scopedCollege || f.college;
  const q = useQuery(() => api.dashboard({ ...f, college }), [f.year, f.semester, college]);

  const addType = TYPE_LIST.find((t) => canCreateType(user, t.id));
  const scope = scopedCollege ? ` · ${nameOf(db, 'colleges', scopedCollege, 'abbr')} records only` : '';

  return (
    <div className="page">
      <div className="sheet">
        <div className="sheet-head">
          <div>
            <h1>Dashboard</h1>
            <p>Research output for {f.year ? `AY ${f.year}` : 'all academic years'}{scope}</p>
          </div>
          <div className="sheet-actions">
            {canReports(user) && <Btn variant="ghost" icon="bar-chart" to="/reports">Generate reports</Btn>}
            {addType && <Btn icon="plus" to={`/records/${addType.id}?form=new`}>Add {addType.singular}</Btn>}
          </div>
        </div>
        <div className="sheet-tools">
          <Tabs label="Semester" active={f.semester} onChange={set('semester')} items={[{ id: '', label: 'All semesters' }, ...db.semesters.map((s) => ({ id: s.id, label: s.name }))]} />
          <div className="sheet-filters">
            <FilterSelect label="Academic year" value={f.year} onChange={set('year')} placeholder="All years" options={db.academicYears.map((y) => y.label)} />
            {!scopedCollege && <FilterSelect label={UNIT.one} value={f.college} onChange={set('college')} placeholder={`All ${UNIT.lowerMany}`} options={db.colleges.map((c) => ({ value: c.id, label: c.abbr }))} />}
          </div>
        </div>
        <div className="sheet-body">
          {q.data ? <Figures d={q.data} loading={q.loading} {...{ user, types }} /> : <Async q={q} rows={10} />}
        </div>
      </div>
    </div>
  );
}

function Figures({ d, loading, user, types }) {
  const { perCollege, trend, funded, fundable, byIndex, activeColleges, activity } = d;
  const intl = byIndex.filter((i) => ['scopus', 'wos'].includes(i.id)).reduce((s, i) => s + i.n, 0);
  const byType = types.map((t) => ({ id: t.id, name: t.label, n: d.byType[t.id] || 0 }));
  const shortYear = (y) => y.replace(/^(\d{4})-\d{2}(\d{2})$/, '$1–$2');
  return (
    <div aria-busy={loading} style={{ opacity: loading ? 0.6 : 1, transition: 'opacity .15s' }}>
      {d.incomplete > 0 && <Alert tone="warning" style={{ marginBottom: 18 }}><strong>{d.incomplete} imported paper{d.incomplete === 1 ? ' is' : 's are'} incomplete.</strong> <Link to="/records/presented-papers?completeness=incomplete">See what is missing</Link></Alert>}
      <div className="stats" style={{ '--n': types.length + 1 }}>
        <div className="stat"><strong>{d.total}</strong><span>Total outputs</span></div>
        {byType.map((t) => <Link key={t.id} className="stat" to={`/records/${t.id}`}><strong>{t.n}</strong><span>{t.name}</span></Link>)}
      </div>

      <div className="dash-row">
        <section>
          <h2 className="sec-title">Outputs per {UNIT.lower}</h2>
          <p className="sec-sub">Most active first</p>
          {perCollege.length ? <ChartCanvas type="bar" height={250} summary={`Bar chart of outputs per ${UNIT.lower}: ${perCollege.map(([k, n]) => `${k} ${n}`).join(', ')}`}
            data={{ labels: perCollege.map(([k]) => k), datasets: [{ data: perCollege.map(([, n]) => n), backgroundColor: 'var(--chart)', borderRadius: 4, maxBarThickness: 26 }] }}
            options={{ plugins: { tooltip: { callbacks: { label: (c) => `${c.raw} output${c.raw !== 1 ? 's' : ''}` } } } }} /> : <NoData />}
        </section>
        <section>
          <h2 className="sec-title">Research output trend</h2>
          <p className="sec-sub">All academic years</p>
          <ChartCanvas type="line" height={250} summary={`Line chart of outputs by academic year: ${trend.map(([y, n]) => `${y} ${n}`).join(', ')}`}
            data={{ labels: trend.map(([y]) => shortYear(y)), datasets: [{ data: trend.map(([, n]) => n), borderColor: 'var(--chart)', backgroundColor: 'var(--chart-fill)', pointBackgroundColor: 'var(--chart)', pointBorderColor: 'var(--card)', pointBorderWidth: 2, pointRadius: 5, pointHoverRadius: 7, cubicInterpolationMode: 'monotone', fill: true, borderWidth: 2 }] }}
            options={{ plugins: { tooltip: { callbacks: { label: (c) => `${c.raw} total output${c.raw !== 1 ? 's' : ''}` } } } }} />
        </section>
      </div>

      <div className="dash-row">
        <section className="bare">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginBottom: 12 }}>
            <h2 className="sec-title">Recent activity</h2>
            {canAudit(user) && <Link to="/admin/audit" style={{ fontSize: 14, fontWeight: 700 }}>View audit log</Link>}
          </div>
          {activity.length === 0 ? <p style={{ fontSize: 14, color: 'var(--muted)' }}>No recent activity yet.</p> : (
            <div className="tbl-wrap">
              <table className="tbl cards">
                <thead><tr><th>Paper</th><th>Action</th><th>By</th><th>When</th></tr></thead>
                <tbody>
                  {activity.map((a) => (
                    <tr key={a.id}>
                      <td>{a.link ? <Link to={a.link} className="title-link">{a.recordTitle}</Link> : <span className="title-link">{a.recordTitle}</span>}<div className="sub">{a.module}</div></td>
                      <td data-label="Action"><strong style={{ color: a.action === 'delete' ? 'var(--bad)' : a.action === 'create' ? 'var(--good)' : 'var(--text)' }}>{{ create: 'Uploaded', update: 'Edited', move: 'Moved', delete: 'Deleted' }[a.action]}</strong></td>
                      <td data-label="By">{a.userName}</td>
                      <td data-label="When" style={{ whiteSpace: 'nowrap' }}>{timeAgo(a.ts)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="dash-side">
          <section>
            <h2 className="sec-title" style={{ marginBottom: 14 }}>Outputs by type</h2>
            {d.total ? <BarList items={byType} /> : <NoData />}
          </section>
          <section>
            <h2 className="sec-title" style={{ marginBottom: 14 }}>Journals by journal type</h2>
            <BarList items={byIndex} />
          </section>
          <section>
            <h2 className="sec-title" style={{ marginBottom: 6 }}>Key indicators</h2>
            <Fact label="Externally funded outputs" value={`${funded} of ${fundable} (${pct(funded, fundable)})`} />
            <Fact label="Scopus and Web of Science articles" value={intl} />
            <Fact label={`${UNIT.many} with outputs`} value={activeColleges} />
          </section>
        </div>
      </div>
    </div>
  );
}

// Every bar carries its name and number, so nothing depends on color.
const BarList = ({ items }) => {
  const max = Math.max(1, ...items.map((i) => i.n));
  return <div className="bar-list">{items.map((i) => <div key={i.id}><span>{i.name}</span><i style={{ width: `${(i.n / max) * 100}%` }} /><strong>{i.n}</strong></div>)}</div>;
};
const Fact = ({ label, value }) => <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '9px 0', borderBottom: '1px solid var(--line)', fontSize: 14 }}><span style={{ color: 'var(--muted)', fontWeight: 600 }}>{label}</span><strong style={{ whiteSpace: 'nowrap' }}>{value}</strong></div>;
const NoData = () => <div style={{ minHeight: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: 14 }}>No records match the current filters.</div>;
