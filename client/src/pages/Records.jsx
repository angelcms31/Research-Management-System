// Research record list (all five types share this screen) + the full-page add/edit form used by Published Journals.
import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Async, Badge, Btn, ConfirmModal, Drawer, EmptyState, ErrorState, FilterSelect, Icon, IconBtn, IndexBadge, Loading, PageHeader, Pager, SearchInput, Tabs, useToast } from '../components/ui.jsx';
import ExportMenu from '../components/ExportMenu.jsx';
import { ConflictModal, FormFooter, IncompleteNote, RecordFields, useRecordForm } from '../components/RecordForm.jsx';
import * as api from '../api/index.js';
import { useDebounced, useLookups, useQuery, useUser } from '../api/hooks.jsx';
import { useSessionState } from '../lib/hooks.js';
import { AUTHOR_TYPE_FILTER, KINDS, PROGRAM, STATUS, TYPES, UNIT, metaOf } from '../../../shared/schema.js';
import { canCreateType, canReports, isAdmin, isContributor } from '../../../shared/perm.js';
import { authorNames, editPath, indexOf, isIncomplete, journalTypeText, nameOf, newPath, semesterName, unitLabel } from '../../../shared/data.js';
import { AGENDA_OPTIONS, agendaLabel, agendaOf } from '../../../shared/agenda.js';
import { fieldLabel } from '../../../shared/validate.js';
import NotFound from './NotFound.jsx';

const NO_FILTERS = { unit: '', kind: '', indexing: '', funding: '', agenda: '', sustain: '', completeness: '' };

// How each order reads in the phone sort list: [ascending, descending]. Columns not listed are text.
const SORT_WORDS = { createdAt: ['oldest first', 'newest first'], year: ['oldest first', 'newest first'], n: ['fewest first', 'most first'], sustain: ['No first', 'Yes first'], funded: ['unfunded first', 'funded first'] };

export default function RecordsRoute() {
  const { type } = useParams();
  return TYPES[type] ? <RecordList key={type} type={type} /> : <NotFound />;
}

function RecordList({ type }) {
  const t = TYPES[type];
  const db = useLookups();
  const user = useUser();
  const toast = useToast();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [shared, setShared] = useSessionState('plm-list-filters', { year: '', semester: '' });
  const [q, setQ] = useState('');
  const [f, setF] = useState({ ...NO_FILTERS, completeness: params.get('completeness') || '' });
  const [sort, setSort] = useState({ key: 'createdAt', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [del, setDel] = useState(null);
  const [more, setMore] = useState(!!params.get('completeness'));
  const highlight = params.get('highlight') || '';
  const search = useDebounced(q.trim());

  const isOffice = t.unit === 'office';
  const canAdd = canCreateType(user, type);
  const filters = { type, q: search, ...shared, ...f, sort: sort.key, dir: sort.dir };
  const list = useQuery(() => api.records.list({ ...filters, page, size, focus: highlight }), [JSON.stringify(filters), page, size, highlight]);
  const total = list.data?.total;
  const all = list.data?.all;
  const hasFilters = !!(q || shared.year || shared.semester || Object.values(f).some(Boolean));
  const clear = () => { setQ(''); setShared({ year: '', semester: '' }); setF(NO_FILTERS); setPage(1); };
  const upd = (patch) => { setF((p) => ({ ...p, ...patch })); setPage(1); };
  const toggleSort = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'createdAt' ? 'desc' : 'asc' }));
  useEffect(() => { if (list.data && list.data.page !== page) setPage(list.data.page); }, [list.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Drawer state lives in the URL so Back / deep links work.
  const formMode = params.get('form');
  const editId = formMode === 'edit' ? params.get('id') : null;
  const drawerOpen = t.layout === 'drawer' && ((formMode === 'new' && canAdd) || !!editId);
  const closeDrawer = () => { const n = new URLSearchParams(params); ['form', 'id', 'from'].forEach((k) => n.delete(k)); setParams(n, { replace: true }); };
  useEffect(() => { // a form link the user may not use
    if (formMode === 'new' && !canAdd) { toast('You cannot add this type of record.', 'error'); closeDrawer(); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // new-row highlight: flash, scroll, then clear the param
    if (!highlight || !list.data || list.loading) return undefined;
    document.querySelector('tr.flash')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const id = setTimeout(() => { const n = new URLSearchParams(params); n.delete('highlight'); setParams(n, { replace: true }); }, 3200);
    return () => clearTimeout(id);
  }, [highlight, list.data, list.loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const afterSave = (saved) => {
    if (params.get('from') === 'detail') nav(`/records/${type}/${saved.id}`);
    else { const n = new URLSearchParams(); n.set('highlight', saved.id); setParams(n, { replace: true }); }
  };

  const Th = ({ k, label, cls }) => (
    <th className={cls} aria-sort={sort.key === k ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => toggleSort(k)}>{label}<span className="sort-arrows" aria-hidden="true"><i /><i /></span></button>
    </th>
  );
  const peopleLabel = t.kinds ? 'Authors' : t.people === 'students' ? 'Students' : t.people === 'employees' ? 'Employees' : 'Authors';
  const unitName = isOffice ? 'Office' : UNIT.one;
  // The sortable columns, in table order. Phones have no header row, so they get the same choices as a list.
  const sorts = [['title', 'Title'], ['authors', peopleLabel], ['unit', unitName], t.journal && ['indexing', 'Journal Type'], ['agenda', 'Research Agenda'], ['sustain', 'Sustainability'],
    t.funding && ['funded', 'Funding'], t.course && ['n', 'Students (count)'], ['year', 'Year'], ['createdAt', 'Date uploaded']].filter(Boolean);
  const moreCount = ['kind', 'indexing', 'funding', 'agenda', 'sustain', 'completeness'].filter((k) => f[k]).length;
  const count = all === undefined ? 'Loading…' : isContributor(user) ? `${all} of your own submission${all === 1 ? '' : 's'}` : `${all} record${all === 1 ? '' : 's'} you can access${user.role === 'auditor' ? ' · read-only access' : ''}`;

  return (
    <div className="page">
      <div className="sheet">
        <div className="sheet-head">
          <div><h1>{t.label}</h1><p>{count}</p></div>
          <div className="sheet-actions">{canReports(user) && <ExportMenu request={{ kind: 'records', ...filters }} />}{canAdd && <Btn icon="plus" to={newPath(type)}>Add {t.singular}</Btn>}</div>
        </div>

        <div className="sheet-tools" role="search" aria-label={`Filter ${t.label}`}>
          <Tabs label="Semester" active={shared.semester} onChange={(v) => { setShared({ semester: v }); setPage(1); }} items={[{ id: '', label: 'All semesters' }, ...db.semesters.map((s) => ({ id: s.id, label: s.name }))]} />
          <div className="sheet-filters">
            <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search this list" size={14} style={{ flex: '1 1 190px', minWidth: 170 }} aria-label={`Search ${t.label}`} />
            <FilterSelect label="Academic year" value={shared.year} onChange={(v) => { setShared({ year: v }); setPage(1); }} placeholder="All years" options={db.academicYears.map((y) => y.label)} />
            {user.role !== 'coordinator' && !isContributor(user) && (isOffice
              ? <FilterSelect label="Office" value={f.unit} onChange={(v) => upd({ unit: v })} placeholder="All offices" options={db.offices.map((o) => ({ value: o.id, label: o.name }))} style={{ width: 150 }} />
              : <FilterSelect label={UNIT.one} value={f.unit} onChange={(v) => upd({ unit: v })} placeholder={`All ${UNIT.lowerMany}`} options={db.colleges.map((c) => ({ value: c.id, label: `${c.abbr} — ${c.name}` }))} style={{ width: 150 }} />)}
            <button type="button" className={`pill${moreCount ? ' on' : ''}`} aria-expanded={more} aria-controls="more-filters" onClick={() => setMore(!more)}><Icon name="sliders" size={15} />{moreCount ? `Filters (${moreCount})` : 'Filters'}</button>
          </div>
        </div>

        {more && <div id="more-filters" className="more-filters">
          {t.kinds && !isContributor(user) && <FilterSelect label="Author type" value={f.kind} onChange={(v) => upd({ kind: v })} placeholder="All author types" options={AUTHOR_TYPE_FILTER.filter((o) => user.role !== 'coordinator' || o.value !== 'employees')} />}
          {t.journal && <FilterSelect label="Journal type" value={f.indexing} onChange={(v) => upd({ indexing: v })} placeholder="All journal types" options={db.indexing.map((i) => ({ value: i.id, label: i.name }))} />}
          {t.funding && <FilterSelect label="Funding" value={f.funding} onChange={(v) => upd({ funding: v })} placeholder="Any funding" options={[{ value: 'yes', label: 'Funded' }, { value: 'no', label: 'Unfunded' }]} />}
          <FilterSelect label="Research agenda" value={f.agenda} onChange={(v) => upd({ agenda: v })} placeholder="All research agendas" options={AGENDA_OPTIONS.map((a) => ({ value: a.id, label: a.label }))} />
          <FilterSelect label="Sustainability" value={f.sustain} onChange={(v) => upd({ sustain: v })} placeholder="Sustainability: any" options={[{ value: 'yes', label: 'Sustainability: Yes' }, { value: 'no', label: 'Sustainability: No' }]} />
          {isAdmin(user) && <FilterSelect label="Completeness" value={f.completeness} onChange={(v) => upd({ completeness: v })} placeholder="Complete and incomplete" options={[{ value: 'incomplete', label: 'Incomplete papers' }, { value: 'complete', label: 'Complete papers' }]} />}
        </div>}

        {(hasFilters || (total > 0)) && <div className="list-note">
          <span role="status">{hasFilters && total !== undefined ? `${total} result${total === 1 ? '' : 's'}` : ''}</span>
          {hasFilters && <button type="button" className="text-btn" onClick={clear}><Icon name="x" size={14} />Clear filters</button>}
          <FilterSelect label="Sort by" style={{ marginLeft: 'auto' }} value={`${sort.key}:${sort.dir}`} onChange={(v) => { const [key, dir] = v.split(':'); setSort({ key, dir }); }}
            options={[...sorts.flatMap(([k, l]) => { const [asc, desc] = SORT_WORDS[k] || ['A to Z', 'Z to A']; return [{ value: `${k}:desc`, label: `Sort: ${l}, ${desc}` }, { value: `${k}:asc`, label: `Sort: ${l}, ${asc}` }]; }), ...(sort.key === 'status' ? [{ value: `status:${sort.dir}`, label: 'Sort: Status' }] : [])]} />
        </div>}

        <Async q={list}>{({ rows }) => (rows.length === 0 ? (
          <EmptyState icon={t.icon} title={hasFilters ? `No ${t.label.toLowerCase()} match your filters` : `No ${t.label.toLowerCase()} yet`}
            desc={hasFilters ? 'Try adjusting or clearing the filters.' : canAdd ? 'Add the first record to get started.' : 'Nothing has been recorded here yet.'}
            action={hasFilters ? <Btn variant="secondary" onClick={clear}>Clear filters</Btn> : canAdd && <Btn icon="plus" to={newPath(type)}>Add {t.singular}</Btn>} />
        ) : (
          <div className="tbl-wrap" tabIndex={0} role="region" aria-label={`${t.label} table`}>
            <table className="tbl cards">
              <caption className="sr-only">{t.label} records</caption>
              <thead>
                <tr>
                  {sorts.filter(([k]) => k !== 'createdAt').map(([k, label]) => <Th key={k} k={k} label={k === 'n' ? '# Students' : label} cls={k === 'n' ? 'num' : undefined} />)}
                  <Th k="status" label="Status" />
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={r.id === highlight ? 'flash' : ''}>
                    <td style={{ minWidth: 185, maxWidth: 360 }}>
                      <Link to={`/records/${type}/${r.id}`} className="title-link">{r.title}</Link>
                      {(r.journal || r.event) && <div className="sub">{r.journal || r.event}</div>}
                      {r.doi && <div className="sub">DOI: <a href={`https://doi.org/${r.doi}`} target="_blank" rel="noopener noreferrer">{r.doi}</a></div>}
                      {isIncomplete(r) && <div className="sub" style={{ color: 'var(--warn)' }}><strong>Incomplete.</strong> Missing: {r.missing.map(fieldLabel).join(', ')}</div>}
                    </td>
                    <td data-label={peopleLabel} style={{ minWidth: 130 }}><div>{authorNames(db, r)}{t.kinds && !isContributor(user) && <div className="sub">{KINDS[metaOf(r).people].noun === 'author' ? 'Faculty' : KINDS[metaOf(r).people].kindLabel}</div>}</div></td>
                    <td data-label={unitName}><div>{unitLabel(db, r)}{t.course && <div className="sub">{PROGRAM}: {nameOf(db, 'courses', r.course, 'code')}</div>}</div></td>
                    {t.journal && <td data-label="Journal Type"><div>{indexOf(db, r.indexing)?.name || '—'}{r.indexing === 'others' && r.journalTypeOther && <div className="sub">{r.journalTypeOther}</div>}</div></td>}
                    <td data-label="Research Agenda" style={{ minWidth: 125 }}><div>{agendaLabel(agendaOf(r).agenda)}{agendaOf(r).manual && <div className="sub">Corrected by admin</div>}</div></td>
                    <td data-label="Sustainability">{agendaOf(r).sustainable ? 'Yes' : 'No'}</td>
                    {t.funding && <td data-label="Funding">{r.funded ? 'Funded' : 'Unfunded'}</td>}
                    {t.course && <td data-label="# Students" className="num">{r.authors.length}</td>}
                    <td data-label="Year" style={{ whiteSpace: 'nowrap' }}><div>{r.year}<div className="sub">{semesterName(db, r.semester)}</div></div></td>
                    <td data-label="Status" style={{ whiteSpace: 'nowrap' }}><div><Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge><div className="sub">{r.controlNo}</div>{r.hasDrive && <div className="sub"><Icon name="link" size={13} /> Drive linked</div>}</div></td>
                    <td>
                      <div className="row-actions">
                        <IconBtn icon="eye" label={`View ${r.id}`} color="var(--text)" to={`/records/${type}/${r.id}`} />
                        {r.can.edit && <IconBtn icon="edit" label={`Edit ${r.id}`} color="var(--link)" to={editPath(r)} />}
                        {r.can.delete && <IconBtn icon="trash" label={`Delete ${r.id}`} color="var(--bad)" onClick={() => setDel(r)} />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}</Async>
      </div>
      {total > 0 && <Pager total={total} page={list.data.page} pageSize={size} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />}

      <div data-theme="light"><Drawer isOpen={drawerOpen} onClose={closeDrawer} title={editId ? `Edit ${t.singular}` : `Add ${t.singular}`} width={520}>
        {drawerOpen && (editId ? <EditLoader key={editId} type={type} id={editId}>{(record, reload) => <DrawerForm key={record.version} type={type} record={record} onReload={reload} onClose={closeDrawer} onSaved={afterSave} />}</EditLoader>
          : <DrawerForm type={type} onClose={closeDrawer} onSaved={afterSave} />)}
      </Drawer></div>

      <ConfirmModal isOpen={!!del} onClose={() => setDel(null)} title="Delete record"
        message={`Delete “${del?.title}”? This cannot be undone, and the deletion will be recorded in the audit log.`}
        onConfirm={async () => { await api.records.remove(del.id); toast('Record deleted.', 'success'); }} />
    </div>
  );
}

// Loads the full, current paper before the form opens. `reload` fetches it again after an edit conflict.
function EditLoader({ type, id, children }) {
  const q = useQuery(() => api.records.get(id), [id]);
  if (q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data) return <Loading />;
  const { record } = q.data;
  if (record.type !== type || !record.can.edit) return <ErrorState error={{ status: 403, message: 'That record is not available for editing.' }} />;
  return children(record, q.reload);
}

// Drawer body: sticky footer with Cancel / Save (Enter in a single-line field also saves).
function DrawerForm({ type, record, onReload, onClose, onSaved }) {
  const ctl = useRecordForm(type, record, onSaved);
  return (
    <form onSubmit={(e) => { e.preventDefault(); ctl.submit(); }} noValidate style={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      {record && <IncompleteNote r={record} style={{ marginBottom: 18 }} />}
      <RecordFields type={type} ctl={ctl} />
      {record && <AuditHint rec={record} />}
      <div style={{ position: 'sticky', bottom: -24, margin: 'auto -24px -24px', padding: '14px 24px', borderTop: '1px solid #D9DEE4', display: 'flex', gap: 8, justifyContent: 'flex-end', background: '#fff' }}>
        <FormFooter onCancel={onClose} busy={ctl.busy} editing={!!record} />
      </div>
      <ConflictModal ctl={ctl} onReload={onReload} />
    </form>
  );
}

const AuditHint = ({ rec }) => (
  <div style={{ background: '#F7F8FA', border: '1px solid #D9DEE4', borderRadius: 6, padding: '10px 14px', fontSize: 12, color: '#5C6B7A', lineHeight: 1.7, margin: '18px 0 24px' }}>
    Created by <strong>{rec.createdByName}</strong> · Last edited by <strong>{rec.updatedByName}</strong>
  </div>
);

// ─── Full-page form (Published Journals): section nav on the left, sticky footer ───
export function RecordFormPage() {
  const { type, id } = useParams();
  const user = useUser();
  const nav = useNavigate();
  const t = TYPES[type];
  if (!t) return <NotFound />;
  if (t.layout !== 'page') return <Navigate to={id ? editPath({ type, id }) : newPath(type)} replace />;
  if (!id && !canCreateType(user, type)) return <Navigate to={`/records/${type}`} replace />;
  const props = { type, onCancel: () => nav(id ? `/records/${type}/${id}` : `/records/${type}`), onSaved: (s) => nav(id ? `/records/${type}/${s.id}` : `/records/${type}?highlight=${s.id}`) };
  if (!id) return <PageForm {...props} />;
  return <EditLoader key={id} type={type} id={id}>{(record, reload) => <PageForm key={record.version} record={record} onReload={reload} {...props} />}</EditLoader>;
}

function PageForm({ type, record, onReload, onCancel, onSaved }) {
  const t = TYPES[type];
  const ctl = useRecordForm(type, record, onSaved);
  const sections = ['1 · Article', '2 · Journal', '3 · Journal Type', '4 · Context', '5 · Document'];
  return (
    <div className="page" style={{ maxWidth: 1100 }}>
      <PageHeader title={record ? `Edit ${t.singular}` : `Add ${t.singular}`} subtitle={record ? record.id : 'Fill in the sections below. Fields marked * are required.'} back={{ to: record ? `/records/${type}/${record.id}` : `/records/${type}`, label: record ? 'Back to record' : `Back to ${t.label}` }} />
      <form onSubmit={(e) => { e.preventDefault(); ctl.submit(); }} noValidate>
        <div className="page-form">
          <nav className="hide-sm" aria-label="Form sections" style={{ position: 'sticky', top: 12, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {sections.map((s) => <a key={s} href={`#sec-${s.slice(0, 1)}`} onClick={(e) => { e.preventDefault(); document.getElementById(`sec-${s.slice(0, 1)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} style={{ padding: '8px 12px', borderRadius: 6, fontSize: 14, color: '#1F3A93', textDecoration: 'none', fontWeight: 500 }}>{s}</a>)}
          </nav>
          <div>
            {record && <IncompleteNote r={record} style={{ marginBottom: 18 }} />}
            <RecordFields type={type} ctl={ctl} sectioned />
            {record && <AuditHint rec={record} />}
          </div>
        </div>
        <div className="form-footer" style={{ position: 'sticky', bottom: 0, margin: '24px -28px -48px', padding: '14px 28px', borderTop: '1px solid #D9DEE4', background: '#fff', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <FormFooter onCancel={onCancel} busy={ctl.busy} editing={!!record} />
        </div>
        <ConflictModal ctl={ctl} onReload={onReload} />
      </form>
    </div>
  );
}
