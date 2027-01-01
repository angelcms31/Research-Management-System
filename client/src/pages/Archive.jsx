// Archived papers, Maintenance entries and keywords. Each can be restored until its 30 days end; then it is deleted automatically.
import React, { useState } from 'react';
import { ADMIN_BACK, Async, BackLink, EmptyState, Pager, SearchInput, Tabs, useToast } from '../components/ui.jsx';
import { archive } from '../api/index.js';
import { useAction, useDebounced, useQuery, useUser } from '../api/hooks.jsx';
import { isAdmin } from '../../../shared/perm.js';
import { ARCHIVE_DAYS } from '../../../shared/archive.js';
import { fmtDate } from '../../../shared/data.js';

const SOON = 7; // days left when the count turns red

export default function Archive() {
  const user = useUser();
  const toast = useToast();
  const [group, setGroup] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [busy, run] = useAction();
  const search = useDebounced(q.trim());
  const list = useQuery(() => archive.list({ group, q: search, page }), [group, search, page]);
  const counts = list.data?.counts;
  const upd = (fn) => (v) => { fn(v); setPage(1); };
  const restore = (a) => run(async () => { try { await archive.restore(a.id); toast(`“${a.title}” restored.`, 'success'); } catch (e) { toast(e.message, 'error'); } });

  return (
    <div className="page">
      <div className="sheet">
        <div className="sheet-head"><div><BackLink {...ADMIN_BACK} /><h1>Archive</h1><p>Archived items are deleted automatically after {ARCHIVE_DAYS} days. Restore an item to keep it.</p></div></div>
        <div className="sheet-tools">
          {isAdmin(user) ? <Tabs label="Kind of item" active={group} onChange={upd(setGroup)} items={[{ id: '', label: 'All', count: counts?.all }, { id: 'papers', label: 'Papers', count: counts?.papers }, { id: 'lists', label: 'Other items', count: counts?.lists }]} /> : <span />}
          <div className="sheet-filters"><SearchInput value={q} onChange={upd(setQ)} placeholder="Search the archive" size={14} style={{ flex: '1 1 220px' }} aria-label="Search the archive" /></div>
        </div>
        <Async q={list}>{({ rows }) => (rows.length === 0 ? (
          <EmptyState icon="archive" title={q || group ? 'No archived items match' : 'The archive is empty'} desc={q || group ? 'Try another search or tab.' : 'Items you archive appear here.'} />
        ) : (
          <div className="tbl-wrap" tabIndex={0} role="region" aria-label="Archive table">
            <table className="tbl cards">
              <caption className="sr-only">Archived items</caption>
              <thead><tr><th>Item</th><th>Type</th><th>Archived</th><th>Deleted on</th><th className="act">Actions</th></tr></thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td className="beside-btn" style={{ minWidth: 240, maxWidth: 460 }}><strong>{a.title}</strong>{a.code && <div className="sub">{a.code}</div>}</td>
                    <td data-label="Type">{a.type}</td>
                    <td data-label="Archived"><div>{fmtDate(a.archivedAt)}<div className="sub">by {a.archivedByName}</div></div></td>
                    <td data-label="Deleted on"><div>{fmtDate(a.deleteAt)}<div className="sub" style={a.daysLeft <= SOON ? { color: 'var(--bad)', fontWeight: 700 } : undefined}>{a.daysLeft} day{a.daysLeft === 1 ? '' : 's'} left</div></div></td>
                    <td><div className="row-actions"><button type="button" className="act-btn good" disabled={busy} aria-label={`Restore ${a.title}`} onClick={() => restore(a)}>Restore</button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}</Async>
      </div>
      {list.data?.total > 0 && <Pager total={list.data.total} page={list.data.page} pageSize={10} onPage={setPage} />}
    </div>
  );
}
