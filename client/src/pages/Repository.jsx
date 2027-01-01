// The All tab of Research Papers: one search box and filters, results grouped by record type.
// All state is in the URL (?q=…&type=…) so the Back button and shared links just work.
import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Async, Btn, EmptyState, FilterSelect, Icon, Loading, SearchInput } from '../components/ui.jsx';
import PaperTabs from '../components/PaperTabs.jsx';
import ExportMenu from '../components/ExportMenu.jsx';
import * as api from '../api/index.js';
import { useLookups, useQuery, useUser } from '../api/hooks.jsx';
import { TYPES, UNIT } from '../../../shared/schema.js';
import { AGENDA_OPTIONS, agendaLabel, agendaOf } from '../../../shared/agenda.js';
import { canReports, visibleTypes } from '../../../shared/perm.js';
import { authorNames, indexOf, isIncomplete, semesterName, unitLabel } from '../../../shared/data.js';

const SORTS = { relevance: 'Most relevant', newest: 'Newest first', oldest: 'Oldest first', title: 'Title A–Z' };
const FACETS = ['type', 'college', 'year', 'semester', 'author', 'index', 'agenda', 'sustain'];
const MORE = ['semester', 'author', 'index', 'agenda', 'sustain']; // behind the Filters button

export default function Repository() {
  const db = useLookups();
  const user = useUser();
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState(params.get('q') || '');
  const [open, setOpen] = useState({});
  const [more, setMore] = useState(() => MORE.some((k) => params.get(k)) || !!params.get('sort'));
  const q = params.get('q') || '';
  const f = Object.fromEntries(FACETS.map((k) => [k, params.get(k) || '']));
  const sort = params.get('sort') || 'relevance';
  const active = !!q || FACETS.some((k) => f[k]);

  // keep the input in sync when Back changes ?q
  React.useEffect(() => { setDraft(q); }, [q]);
  const setP = (patch) => { const n = new URLSearchParams(params); Object.entries(patch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k))); setParams(n); setOpen({}); };

  const expand = Object.keys(open).filter((k) => open[k]).join(',');
  const search = useQuery(() => api.repository({ q, ...f, sort, expand }), [q, JSON.stringify(f), sort, expand]);
  const total = search.data?.total || 0;
  const submit = (e) => { e.preventDefault(); setP({ q: draft.trim() }); };
  const clear = () => { setDraft(''); setParams({}); setOpen({}); };

  const waiting = active && (!search.data || (search.loading && !total)); // the first results are still on their way
  const moreCount = MORE.filter((k) => f[k]).length;

  return (
    <div className="page">
      <div className="sheet">
        <div className="sheet-head">
          <div><h1>Research Papers</h1><p>Search every paper you can access.</p></div>
          {canReports(user) && active && total > 0 && <div className="sheet-actions"><ExportMenu request={{ kind: 'repository', q, ...f, sort }} /></div>}
        </div>

        <div className="sheet-tools">
          <PaperTabs active="all" />
          <div className="sheet-filters">
            <FilterSelect label="Record type" value={f.type} onChange={(v) => setP({ type: v })} placeholder="All types" options={visibleTypes(user).map((t) => ({ value: t.id, label: t.label }))} />
            {user.role !== 'coordinator' && <FilterSelect label={UNIT.one} value={f.college} onChange={(v) => setP({ college: v })} placeholder={`All ${UNIT.lowerMany}`} options={db.colleges.map((c) => ({ value: c.id, label: c.abbr }))} />}
            <FilterSelect label="Academic year" value={f.year} onChange={(v) => setP({ year: v })} placeholder="All years" options={db.academicYears.map((y) => y.label)} />
            <button type="button" className={`pill${moreCount ? ' on' : ''}`} aria-expanded={more} aria-controls="more-filters" onClick={() => setMore(!more)}><Icon name="sliders" size={15} />{moreCount ? `Filters (${moreCount})` : 'Filters'}</button>
          </div>
        </div>

        <form onSubmit={submit} role="search" className="paper-search">
          <SearchInput value={draft} onChange={setDraft} size={15} aria-label="Search the repository" placeholder={`Title, author, ${UNIT.lower}, journal, event or keyword`} />
          <Btn type="submit">Search</Btn>
        </form>

        {more && <div id="more-filters" className="more-filters">
          <FilterSelect label="Semester" value={f.semester} onChange={(v) => setP({ semester: v })} placeholder="All semesters" options={db.semesters.map((s) => ({ value: s.id, label: s.name }))} />
          <FilterSelect label="Author" value={f.author} onChange={(v) => setP({ author: v })} placeholder="Any author" options={search.data?.authors || []} />
          <FilterSelect label="Journal type" value={f.index} onChange={(v) => setP({ index: v })} placeholder="Any journal type" options={db.indexing.map((i) => ({ value: i.id, label: i.name }))} />
          <FilterSelect label="Research Agenda" value={f.agenda} onChange={(v) => setP({ agenda: v })} placeholder="All research agendas" options={AGENDA_OPTIONS.map((a) => ({ value: a.id, label: a.label }))} />
          <FilterSelect label="Sustainability" value={f.sustain} onChange={(v) => setP({ sustain: v })} placeholder="Sustainability: any" options={[{ value: 'yes', label: 'Sustainability: Yes' }, { value: 'no', label: 'Sustainability: No' }]} />
          <FilterSelect label="Sort by" value={sort} onChange={(v) => setP({ sort: v === 'relevance' ? '' : v })} options={Object.entries(SORTS).map(([value, label]) => ({ value, label: `Sort: ${label}` }))} />
        </div>}

        {!active && <Async q={search}>{({ browse }) => (browse.every((b) => !b.items.length) ? <EmptyState icon="search" title="The repository is empty" desc="Papers appear here as soon as they are uploaded." /> : (
          <div className="browse">{browse.filter((b) => b.items.length).map(({ title, items }) => (
            <section key={title}><h2>{title}</h2>{items.map((i) => <button type="button" key={i.v} onClick={() => setP({ [i.k]: i.v })}><span>{i.label}</span><span>{i.n}</span></button>)}</section>
          ))}</div>
        ))}</Async>}

        {waiting && (search.error ? <Async q={search} /> : <Loading />)}
        {active && !waiting && (
          <div aria-busy={search.loading} style={{ opacity: search.loading ? 0.6 : 1 }}>
            <div className="list-note" style={{ marginTop: 0 }}>
              <span role="status">{total} result{total === 1 ? '' : 's'}{q && ` for “${q}”`}</span>
              <button type="button" className="text-btn" onClick={clear}><Icon name="x" size={14} />Clear all</button>
            </div>
            {total === 0 && <EmptyState icon="search" title="No results found" desc="Try a different keyword, fewer words, or remove some filters." action={<Btn variant="secondary" onClick={clear}>Clear search</Btn>} />}
            {search.data.groups.map(({ type, total: n, rows: shown }) => {
              const t = TYPES[type];
              return (
                <section key={t.id} className="result-group" aria-label={t.label}>
                  <h2>{t.label} <span>{n}</span></h2>
                  {shown.map((r) => (
                    <div key={r.id} className="result">
                      <Link to={`/records/${r.type}/${r.id}`}>{r.title}</Link>
                      <div>{[authorNames(db, r), unitLabel(db, r), `${r.year}, ${semesterName(db, r.semester)}`].join(' · ')}</div>
                      <div>{[r.journal || r.event, r.indexing && indexOf(db, r.indexing)?.name, agendaLabel(agendaOf(r).agenda), agendaOf(r).sustainable && 'Sustainability', r.hasDrive && 'Drive linked'].filter(Boolean).join(' · ')}{isIncomplete(r) && <strong style={{ color: 'var(--warn)' }}> · Incomplete</strong>}</div>
                    </div>
                  ))}
                  {n > 5 && <button type="button" className="text-btn" onClick={() => setOpen({ ...open, [t.id]: !open[t.id] })}>{open[t.id] ? 'Show fewer' : `Show all ${n}`}</button>}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
