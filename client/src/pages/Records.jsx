// Research record list (all five types share this screen) + the full-page add/edit form used by Published Journals.
import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ActionMenu, Async, Badge, Btn, ConfirmModal, Drawer, EmptyState, ErrorState, FilterSelect, Icon, Loading, Pager, SearchInput, Sheet, useToast } from '../components/ui.jsx';
import PaperTabs from '../components/PaperTabs.jsx';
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
import { ARCHIVE_NOTE } from '../../../shared/archive.js';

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
  const moreCount = ['unit', 'kind', 'indexing', 'funding', 'agenda', 'sustain', 'completeness'].filter((k) => f[k]).length + (shared.semester ? 1 : 0) + (shared.year ? 1 : 0);
  const count = all === undefined ? 'Loading…' : isContributor(user) ? `${all} of your own submission${all === 1 ? '' : 's'}` : `${all} record${all === 1 ? '' : 's'} you can access${user.role === 'auditor' ? ' · read-only access' : ''}`;

  return (
    <div className="page">
      <div className="sheet">
        <div className="sheet-head">
          <div><h1>{isContributor(user) ? t.label : 'Research Papers'}</h1><p>{count}</p></div>
          <div className="sheet-actions">{canReports(user) && <ExportMenu request={{ ...filters, authorKind: filters.kind, kind: 'records' }} />}{canAdd && <Btn icon="plus" to={newPath(type)}>Add {t.singular}</Btn>}</div>
        </div>

        <div className="sheet-tools" role="search" aria-label={`Filter ${t.label}`}>
          {!isContributor(user) && <PaperTabs active={type} />}
          <div className="sheet-filters">
            <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search this list" size={14} style={{ flex: '5 1 140px', minWidth: 0 }} aria-label={`Search ${t.label}`} />
            <button type="button" className={`pill${moreCount ? ' on' : ''}`} aria-expanded={more} aria-controls="more-filters" onClick={() => setMore(!more)}><Icon name="sliders" size={15} />{moreCount ? `Filters (${moreCount})` : 'Filters'}</button>
          </div>
        </div>

        {more && <div id="more-filters" className="more-filters">
          <FilterSelect label="Academic year" value={shared.year} onChange={(v) => { setShared({ year: v }); setPage(1); }} placeholder="All years" options={db.academicYears.map((y) => y.label)} />
          {user.role !== 'coordinator' && !isContributor(user) && (isOffice
            ? <FilterSelect label="Office" value={f.unit} onChange={(v) => upd({ unit: v })} placeholder="All offices" options={db.offices.map((o) => ({ value: o.id, label: o.name }))} />
            : <FilterSelect label={UNIT.one} value={f.unit} onChange={(v) => upd({ unit: v })} placeholder={`All ${UNIT.lowerMany}`} options={db.colleges.map((c) => ({ value: c.id, label: `${c.abbr} — ${c.name}` }))} />)}
          <FilterSelect label="Semester" value={shared.semester} onChange={(v) => { setShared({ semester: v }); setPage(1); }} placeholder="All semesters" options={db.semesters.map((s) => ({ value: s.id, label: s.name }))} />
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
                  {sorts.filter(([k]) => k !== 'createdAt').map(([k, label]) => (
                    <React.Fragment key={k}><Th k={k} label={k === 'n' ? '# Students' : label} cls={k === 'n' ? 'num' : undefined} />{k === 'indexing' && <th>DOI</th>}</React.Fragment>
                  ))}
                  <Th k="status" label="Status" />
                  <th className="act">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={r.id === highlight ? 'flash' : isIncomplete(r) ? 'incomplete' : undefined} title={isIncomplete(r) ? `Missing: ${r.missing.map(fieldLabel).join(', ')}` : undefined}>
                    <td style={{ minWidth: t.journal ? 170 : 185, maxWidth: 360 }}>
                      <Link to={`/records/${type}/${r.id}`} className="title-link">{r.title}</Link>
                      {(r.journal || r.event) && <div className="sub">{r.journal || r.event}</div>}
                      {isIncomplete(r) && <div className="sub" style={{ color: 'var(--text)', fontWeight: 700 }}>Incomplete</div>}
                    </td>
                    <td data-label={peopleLabel} style={{ minWidth: t.journal ? 105 : 130 }}><div>{authorNames(db, r)}{t.kinds && !isContributor(user) && <div className="sub">{KINDS[metaOf(r).people].noun === 'author' ? 'Faculty' : KINDS[metaOf(r).people].kindLabel}</div>}</div></td>
                    <td data-label={unitName}><div>{unitLabel(db, r)}{t.course && <div className="sub">{PROGRAM}: {nameOf(db, 'courses', r.course, 'code')}</div>}</div></td>
                    {t.journal && <td data-label="Journal Type"><div>{indexOf(db, r.indexing)?.name || '—'}{r.indexing === 'others' && r.journalTypeOther && <div className="sub">{r.journalTypeOther}</div>}</div></td>}
                    {t.journal && <td data-label="DOI" style={{ minWidth: 105, overflowWrap: 'anywhere' }}>{r.doi ? <a href={`https://doi.org/${r.doi}`} target="_blank" rel="noopener noreferrer">{r.doi.split(/(?<=[/.])/).map((part, i) => <React.Fragment key={i}>{i > 0 && <wbr />}{part}</React.Fragment>)}</a> : '—'}</td>}
                    <td data-label="Research Agenda" style={{ minWidth: t.journal ? undefined : 125 }}><div>{agendaLabel(agendaOf(r).agenda)}{agendaOf(r).manual && <div className="sub">Corrected by admin</div>}</div></td>
                    <td data-label="Sustainability">{agendaOf(r).sustainable ? 'Yes' : 'No'}</td>
                    {t.funding && <td data-label="Funding">{r.funded ? 'Funded' : 'Unfunded'}</td>}
                    {t.course && <td data-label="# Students" className="num">{r.authors.length}</td>}
                    <td data-label="Year" style={{ whiteSpace: 'nowrap' }}><div>{r.year}<div className="sub">{semesterName(db, r.semester)}</div></div></td>
                    <td data-label="Status" style={t.journal ? { minWidth: 120 } : { whiteSpace: 'nowrap' }}><div><Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge><div className="sub">{r.controlNo}</div>{r.hasDrive && <div className="sub" style={{ whiteSpace: 'nowrap' }}><Icon name="link" size={13} /> Drive linked</div>}</div></td>
                    <td>
                      <ActionMenu label={`Actions for ${r.id}`} items={[
                        { icon: 'eye', label: 'View', to: `/records/${type}/${r.id}` },
                        r.can.edit && { icon: 'edit', label: 'Edit', to: editPath(r) },
                        r.can.archive && { icon: 'archive', label: 'Archive', onClick: () => setDel(r) },
                      ]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}</Async>
      </div>
      {total > 0 && <Pager total={total} page={list.data.page} pageSize={size} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />}

      <Drawer isOpen={drawerOpen} onClose={closeDrawer} title={editId ? `Edit ${t.singular}` : `Add ${t.singular}`} width={520}>
        {drawerOpen && (editId ? <EditLoader key={editId} type={type} id={editId}>{(record, reload) => <DrawerForm key={record.version} type={type} record={record} onReload={reload} onClose={closeDrawer} onSaved={afterSave} />}</EditLoader>
          : <DrawerForm type={type} onClose={closeDrawer} onSaved={afterSave} />)}
      </Drawer>

      <ConfirmModal isOpen={!!del} onClose={() => setDel(null)} title="Archive record" confirmLabel="Archive" danger={false}
        message={`Archive “${del?.title}”? It will leave every list and report. ${ARCHIVE_NOTE}`}
        onConfirm={async () => { await api.records.archive(del.id); toast('Record archived.', 'success'); }} />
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
      <div style={{ position: 'sticky', bottom: -24, margin: 'auto -24px -24px', padding: '14px 24px', borderTop: '1px solid var(--line)', display: 'flex', gap: 8, justifyContent: 'flex-end', background: 'var(--card)' }}>
        <FormFooter onCancel={onClose} busy={ctl.busy} editing={!!record} />
      </div>
      <ConflictModal ctl={ctl} onReload={onReload} />
    </form>
  );
}

const AuditHint = ({ rec }) => (
  <p className="edit-note" style={{ margin: '18px 0 24px' }}>Created by {rec.createdByName} · Last edited by {rec.updatedByName}</p>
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
    <div className="page">
      <Sheet style={{ maxWidth: 1000, margin: '0 auto' }} title={record ? `Edit ${t.singular}` : `Add ${t.singular}`} sub={record ? record.id : 'Fields marked * are required.'} back={{ to: record ? `/records/${type}/${record.id}` : `/records/${type}`, label: record ? 'Back to record' : `Back to ${t.label}` }}>
        <form onSubmit={(e) => { e.preventDefault(); ctl.submit(); }} noValidate>
          <div className="sheet-body page-form">
            <nav className="form-nav hide-sm" aria-label="Form sections">
              {sections.map((s) => <a key={s} href={`#sec-${s.slice(0, 1)}`} onClick={(e) => { e.preventDefault(); document.getElementById(`sec-${s.slice(0, 1)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>{s}</a>)}
            </nav>
            <div style={{ minWidth: 0 }}>
              {record && <IncompleteNote r={record} style={{ marginBottom: 18 }} />}
              <RecordFields type={type} ctl={ctl} sectioned />
              {record && <AuditHint rec={record} />}
            </div>
          </div>
          <div className="form-footer"><FormFooter onCancel={onCancel} busy={ctl.busy} editing={!!record} /></div>
          <ConflictModal ctl={ctl} onReload={onReload} />
        </form>
      </Sheet>
    </div>
  );
}
