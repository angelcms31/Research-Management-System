// Landing page for Faculty / Student / Employee: their own uploaded research, each with its Control Number and Acknowledgement Letter.
import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Async, Badge, Btn, EmptyState, Icon, IconBtn, Pager, SearchInput, Tabs } from '../components/ui.jsx';
import LetterModal from '../components/Letter.jsx';
import * as api from '../api/index.js';
import { useDebounced, useLookups, useQuery, useUser } from '../api/hooks.jsx';
import { STATUS, TYPES } from '../../../shared/schema.js';
import { visibleTypes } from '../../../shared/perm.js';
import { editPath, isIncomplete, newPath, semesterName, timeAgo } from '../../../shared/data.js';

export default function MySubmissions() {
  const db = useLookups();
  const user = useUser();
  const [type, setType] = useState('');
  const [params, setParams] = useSearchParams();
  const asked = params.get('q') || ''; // typed in the top search box, which searches only this person's own papers
  const [q, setQ] = useState(asked);
  const [page, setPage] = useState(1);
  const [letter, setLetter] = useState(null);
  const types = visibleTypes(user);
  useEffect(() => { if (asked) { setQ(asked); setType(''); setPage(1); setParams({}, { replace: true }); } }, [asked]); // eslint-disable-line react-hooks/exhaustive-deps

  const search = useDebounced(q.trim());
  const list = useQuery(() => api.mySubmissions({ type, q: search, page }), [type, search, page]);
  const counts = list.data?.counts;
  const upd = (fn) => (v) => { fn(v); setPage(1); };
  const filtered = type || q;
  const clear = () => { setType(''); setQ(''); setPage(1); };

  return (
    <div className="page">
      <div className="sheet">
        <div className="sheet-head">
          <div><h1>My Submissions</h1><p>Your uploaded research and Acknowledgement Letters</p></div>
          <div className="sheet-actions">{types.map((t, i) => <Btn key={t.id} to={newPath(t.id)} icon="plus" variant={i === 0 ? 'primary' : 'ghost'}>Submit {t.singular.toLowerCase()}</Btn>)}</div>
        </div>
        <div className="sheet-tools">
          <Tabs label="Type of research" active={type} onChange={upd(setType)} items={[{ id: '', label: 'All', count: counts?.all }, ...types.map((t) => ({ id: t.id, label: t.label, count: counts?.[t.id] }))]} />
          <div className="sheet-filters"><SearchInput value={q} onChange={upd(setQ)} placeholder="Search my papers" size={14} style={{ flex: '1 1 220px' }} aria-label="Search this list" /></div>
        </div>
        {filtered && <div className="list-note"><span role="status">{list.data ? `${list.data.total} submission${list.data.total === 1 ? '' : 's'}${q ? ` for “${q}”` : ''}` : ''}</span><button type="button" className="text-btn" onClick={clear}><Icon name="x" size={14} />Clear filters</button></div>}

        <Async q={list}>{({ rows }) => (rows.length === 0 ? (
          <EmptyState icon="file-text" title={filtered ? 'No submissions match your filters' : 'You have not submitted anything yet'}
            desc={filtered ? 'Try clearing the filters.' : 'Submit your first research entry. It is uploaded at once and an Acknowledgement Letter is emailed to you.'}
            action={filtered ? <Btn variant="secondary" onClick={clear}>Clear filters</Btn> : <Btn to={newPath(types[0].id)} icon="plus">Submit {types[0].singular.toLowerCase()}</Btn>} />
        ) : (
          <div className="tbl-wrap" tabIndex={0} role="region" aria-label="My submissions table">
            <table className="tbl cards">
              <caption className="sr-only">My submissions</caption>
              <thead><tr><th>Title</th><th>Type</th><th>Control No.</th><th>Year</th><th>Status</th><th>Last update</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td style={{ minWidth: 240, maxWidth: 400 }}><Link to={`/records/${r.type}/${r.id}`} className="title-link">{r.title}</Link><div className="sub">{r.id}</div></td>
                    <td data-label="Type">{TYPES[r.type].singular}</td>
                    <td data-label="Control No." style={{ whiteSpace: 'nowrap' }}>{r.controlNo}</td>
                    <td data-label="Year" style={{ whiteSpace: 'nowrap' }}><div>{r.year}<div className="sub">{semesterName(db, r.semester)}</div></div></td>
                    <td data-label="Status"><div><Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge>{isIncomplete(r) && <div><Badge variant="warning">Incomplete</Badge></div>}{r.hasDrive && <div className="sub" style={{ whiteSpace: 'nowrap' }}><Icon name="link" size={13} /> Drive linked</div>}</div></td>
                    <td data-label="Last update" style={{ whiteSpace: 'nowrap' }}><div>{timeAgo(r.updatedAt)}<div className="sub">{r.updatedBy === user.id ? 'by you' : `by ${r.updatedByName}`}</div></div></td>
                    <td><div className="row-actions">
                      {r.hasLetter && <IconBtn icon="file-text" label={`Acknowledgement Letter for ${r.id}`} color="var(--good)" onClick={() => setLetter(r)} />}
                      <IconBtn icon="eye" label={`View ${r.id}`} color="var(--text)" to={`/records/${r.type}/${r.id}`} />
                      {r.can.edit && <IconBtn icon="edit" label={`Edit ${r.id}`} color="var(--link)" to={editPath(r)} />}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}</Async>
      </div>
      {list.data?.total > 0 && <Pager total={list.data.total} page={list.data.page} pageSize={10} onPage={setPage} />}
      {letter && <div data-theme="light"><LetterModal recordId={letter.id} onClose={() => setLetter(null)} /></div>}
    </div>
  );
}
