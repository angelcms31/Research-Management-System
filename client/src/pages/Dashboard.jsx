// Dashboard: totals, charts, recent activity. The API returns figures already limited to the user's role.
import React from 'react';
import { Link } from 'react-router-dom';
import { Async, ChartCanvas, FilterSelect, Icon } from '../components/ui.jsx';
import * as api from '../api/index.js';
import { useLookups, useQuery, useUser } from '../api/hooks.jsx';
import { useSessionState } from '../lib/hooks.js';
import { UNIT } from '../../../shared/schema.js';
import { canAudit, visibleTypes } from '../../../shared/perm.js';
import { pct, timeAgo } from '../../../shared/data.js';

export default function Dashboard() {
  const db = useLookups();
  const user = useUser();
  const scopedCollege = user.role === 'coordinator' ? user.college : '';
  const types = visibleTypes(user); // coordinators never see employee research
  const [f, setF] = useSessionState('plm-dash-filters', { year: db.settings.activeYear, semester: '', college: '' });
  const set = (k) => (v) => setF({ [k]: v });
  const college = scopedCollege || f.college;
  const q = useQuery(() => api.dashboard({ ...f, college }), [f.year, f.semester, college]);

  const filters = (
    <div className="sheet-filters">
      <FilterSelect label="Academic year" value={f.year} onChange={set('year')} placeholder="All years" options={db.academicYears.map((y) => y.label)} />
      <FilterSelect label="Semester" value={f.semester} onChange={set('semester')} placeholder="All semesters" options={db.semesters.map((s) => ({ value: s.id, label: s.name }))} />
      {!scopedCollege && <FilterSelect label={UNIT.one} value={f.college} onChange={set('college')} placeholder={`All ${UNIT.lowerMany}`} options={db.colleges.map((c) => ({ value: c.id, label: c.abbr }))} />}
    </div>
  );

  return (
    <div className="page">
      <h1 className="sr-only">Dashboard</h1>
      {q.data ? <Figures d={q.data} loading={q.loading} {...{ user, types, filters }} />
        : <section className="sheet dash-card"><div className="sec-head"><h2 className="sec-title">Overview</h2>{filters}</div><Async q={q} rows={10} /></section>}
    </div>
  );
}

function Figures({ d, loading, user, types, filters }) {
  const { perCollege, trend, funded, fundable, byIndex, activeColleges, activity } = d;
  const intl = byIndex.filter((i) => ['scopus', 'wos'].includes(i.id)).reduce((s, i) => s + i.n, 0);
  const byType = types.map((t) => ({ id: t.id, name: t.label, icon: t.icon, n: d.byType[t.id] || 0 }));
  const top = Math.max(0, ...trend.map(([, n]) => n));
  const best = trend.findLastIndex(([, n]) => n === top); // a tie marks the latest year
  const count = 1 + types.length + (d.incomplete > 0 ? 1 : 0);
  const shortYear = (y) => y.replace(/^(\d{4})-\d{2}(\d{2})$/, '$1–$2');
  return (
    <div className="dash" aria-busy={loading} style={{ opacity: loading ? 0.6 : 1, transition: 'opacity .15s' }}>
      <section className="sheet dash-card">
        <div className="sec-head"><h2 className="sec-title">Overview</h2>{filters}</div>
        <div className={`tiles${count % 2 ? ' odd' : ''}`} data-count={count}>
          <Tile icon="layers" n={d.total} label="Total outputs" />
          {byType.map((t) => <Tile key={t.id} icon={t.icon} n={t.n} label={t.name} />)}
          {d.incomplete > 0 && <Tile attention icon="clock" n={d.incomplete} label="Incomplete (all years)" />}
        </div>
      </section>

      <div className="dash-row">
        <section className="sheet dash-card">
          <h2 className="sec-title">Research output trend</h2>
          <p className="sec-sub">All academic years</p>
          <ChartCanvas type="line" height={330} dotted mark={top > 0 ? { index: best, text: `Highest: ${shortYear(trend[best][0])} (${top})` } : undefined}
            summary={`Line chart of outputs by academic year: ${trend.map(([y, n]) => `${y} ${n}`).join(', ')}.${top > 0 ? ` Highest: ${trend[best][0]} with ${top}.` : ''}`}
            data={{ labels: trend.map(([y]) => shortYear(y)), datasets: [{ data: trend.map(([, n]) => n), borderColor: 'var(--chart)', backgroundColor: 'var(--chart-fill)', pointBackgroundColor: 'var(--chart)', pointBorderColor: 'var(--card)', pointBorderWidth: 2, pointRadius: 5, pointHoverRadius: 7, cubicInterpolationMode: 'monotone', fill: true, borderWidth: 2 }] }}
            options={{ plugins: { tooltip: { callbacks: { label: (c) => `${c.raw} total output${c.raw !== 1 ? 's' : ''}` } } } }} />
        </section>
        <section className="sheet dash-card">
          <h2 className="sec-title">Outputs per {UNIT.lower}</h2>
          <p className="sec-sub">Most active first</p>
          {perCollege.length ? <BarList short items={perCollege.map(([k, n]) => ({ id: k, name: k, n }))} /> : <NoData />}
        </section>
      </div>

      <div className="dash-row">
        <div className="dash-side">
          <div className="dash-pair">
            <section className="sheet dash-card">
              <h2 className="sec-title" style={{ marginBottom: 14 }}>Outputs by type</h2>
              {d.total ? <BarList items={byType} /> : <NoData />}
            </section>
            <section className="sheet dash-card">
              <h2 className="sec-title" style={{ marginBottom: 14 }}>Journals by journal type</h2>
              <BarList items={byIndex} />
            </section>
          </div>
          <section className="sheet dash-card">
            <h2 className="sec-title" style={{ marginBottom: 6 }}>Key indicators</h2>
            <Fact label="Externally funded outputs" value={`${funded} of ${fundable} (${pct(funded, fundable)})`} />
            <Fact label="Scopus and Web of Science articles" value={intl} />
            <Fact label={`${UNIT.many} with outputs`} value={activeColleges} />
          </section>
        </div>

        <section className="sheet dash-card">
          <div className="sec-head"><h2 className="sec-title">Recent activity</h2>{canAudit(user) && <Link to="/admin/audit">View all</Link>}</div>
          {activity.length === 0 ? <p style={{ fontSize: 14, color: 'var(--muted)' }}>No recent activity yet.</p> : (
            <ul className="activity">
              {activity.map((a) => (
                <li key={a.id}>
                  {a.link ? <Link to={a.link} title={a.recordTitle}>{a.recordTitle}</Link> : <b title={a.recordTitle}>{a.recordTitle}</b>}
                  <span><strong style={{ color: ACTION[a.action][1] }}>{ACTION[a.action][0]}</strong> by {a.userName}, {timeAgo(a.ts)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

const ACTION = { create: ['Uploaded', 'var(--good)'], update: ['Edited', 'var(--text)'], move: ['Moved', 'var(--text)'], archive: ['Archived', 'var(--warn)'], restore: ['Restored', 'var(--good)'], delete: ['Deleted', 'var(--bad)'] };

// One total: the number, its name and a plain icon. Only for reading, not a link. Incomplete papers have an orange number; the label says what it is.
const Tile = ({ icon, n, label, attention }) => <div className={`tile${attention ? ' attention' : ''}`}><strong>{n}</strong><Icon name={icon} size={24} strokeWidth={1.7} /><span>{label}</span></div>;
// Every bar carries its name and number, so nothing depends on color.
const BarList = ({ items, short }) => {
  const max = Math.max(1, ...items.map((i) => i.n));
  return <ul className={`bar-list${short ? ' short' : ''}`}>{items.map((i) => <li key={i.id}><span>{i.name}</span><div><i style={{ width: `calc((100% - 40px) * ${i.n / max})` }} /><strong>{i.n}</strong></div></li>)}</ul>;
};
const Fact = ({ label, value }) => <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '9px 0', borderBottom: '1px solid var(--line)', fontSize: 14 }}><span style={{ color: 'var(--muted)', fontWeight: 600 }}>{label}</span><strong style={{ whiteSpace: 'nowrap' }}>{value}</strong></div>;
const NoData = () => <div style={{ minHeight: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: 14 }}>No records match the current filters.</div>;
