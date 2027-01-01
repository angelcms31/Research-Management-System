// Maintenance (master data): one generic searchable table + add/edit modal for each reference list.
// In-use entries can't be archived (they can be deactivated); duplicates are rejected.
import React, { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ADMIN_BACK, ActionMenu, Async, Badge, Btn, ConfirmModal, EmptyState, FilterSelect, FormField, Input, Modal, Pager, SearchInput, Select, Sheet, useToast } from '../components/ui.jsx';
import ExportMenu from '../components/ExportMenu.jsx';
import { masters } from '../api/index.js';
import { useAction, useDebounced, useLookups, useQuery } from '../api/hooks.jsx';
import { MASTERS, MASTER_LIST } from '../../../shared/schema.js';
import { byId } from '../../../shared/data.js';
import NotFound from './NotFound.jsx';
import { ARCHIVE_NOTE } from '../../../shared/archive.js';

export default function Maintenance() {
  const { entity } = useParams();
  if (!entity) return <Navigate to="/maintenance/colleges" replace />;
  return MASTERS[entity] ? <Entity key={entity} entity={entity} /> : <NotFound />;
}

// Display text for one field value of one row
function show(db, f, row) {
  const v = row[f.key];
  if (f.source) return byId(db[f.source], v)?.[f.show || 'name'] || '—';
  if (f.color) return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 14, borderRadius: 3, background: v, border: '1px solid var(--line)' }} />{v}</span>;
  return v || '—';
}

function Entity({ entity }) {
  const nav = useNavigate();
  const cfg = MASTERS[entity];
  const db = useLookups();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [edit, setEdit] = useState(null); // item | {} for new
  const [del, setDel] = useState(null);
  const [blocked, setBlocked] = useState(null);
  const [busy, run] = useAction();

  const search = useDebounced(q.trim());
  const list = useQuery(() => masters.list(entity, { q: search, page, size }), [entity, search, page, size]);

  const setActive = async (item, active) => { await masters.update(entity, item.id, { active }); toast(`${cfg.singular} ${active ? 'activated' : 'deactivated'}.`, 'success'); };
  const toggleActive = (item) => run(async () => { try { await setActive(item, item.active === false); } catch (e) { toast(e.message, 'error'); } });
  const askArchive = (item) => (item.used ? setBlocked(item) : setDel(item));

  return (
    <div className="page">
      <Sheet back={ADMIN_BACK} title="Maintenance" sub="Choose a list, then edit its entries." actions={<><ExportMenu request={{ kind: 'masters', entity, q: search }} /><Btn icon="plus" onClick={() => setEdit({})}>Add {cfg.singular.toLowerCase()}</Btn></>}
        tools={<>
          <FilterSelect label="List" value={entity} onChange={(k) => nav(`/maintenance/${k}`)} options={MASTER_LIST.map((k) => ({ value: k, label: MASTERS[k].title }))} />
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder={`Search ${cfg.title.toLowerCase()}`} size={14} style={{ flex: '1 1 280px' }} aria-label={`Search ${cfg.title}`} />
        </>}>
        <Async q={list}>{({ rows }) => (rows.length === 0 ? <EmptyState icon={cfg.icon} title={q ? 'No matches' : `No ${cfg.title.toLowerCase()} yet`} desc={q ? 'Try a different search.' : `Add the first ${cfg.singular.toLowerCase()}.`} action={!q && <Btn icon="plus" onClick={() => setEdit({})}>Add {cfg.singular.toLowerCase()}</Btn>} />
          : <div className="tbl-wrap" tabIndex={0} role="region" aria-label={`${cfg.title} table`}><table className="tbl cards">
              <thead><tr>{cfg.fields.map((f) => <th key={f.key}>{f.label.replace(' (optional)', '')}</th>)}<th>In use</th><th>Status</th><th className="act">Actions</th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const { used } = r;
                  return (
                    <tr key={r.id} className={r.active === false ? 'off' : undefined}>
                      {cfg.fields.map((f, i) => <td key={f.key} data-label={i ? f.label.replace(' (optional)', '') : undefined} style={i === 0 ? { fontWeight: 700 } : undefined}>{show(db, f, r)}</td>)}
                      <td data-label="In use">{used ? `${used} link${used > 1 ? 's' : ''}` : '—'}</td>
                      <td data-label="Status"><Badge variant={r.active === false ? 'error' : 'success'}>{r.active === false ? 'Inactive' : 'Active'}</Badge></td>
                      <td><ActionMenu label={`Actions for ${r[cfg.fields[0].key]}`} items={[
                        { icon: 'edit', label: 'Edit', onClick: () => setEdit(r) },
                        { icon: r.active === false ? 'check' : 'lock', label: r.active === false ? 'Activate' : 'Deactivate', disabled: busy, onClick: () => toggleActive(r) },
                        { icon: 'archive', label: 'Archive', onClick: () => askArchive(r) },
                      ]} /></td>
                    </tr>
                  );
                })}
              </tbody></table></div>)}</Async>
      </Sheet>
      {list.data?.total > 0 && <Pager total={list.data.total} page={list.data.page} pageSize={size} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />}

      {edit && <EditModal key={edit.id || 'new'} entity={entity} item={edit} onClose={() => setEdit(null)} />}

      <ConfirmModal isOpen={!!del} onClose={() => setDel(null)} title={`Archive ${cfg.singular.toLowerCase()}`} confirmLabel="Archive" danger={false} message={`Archive “${del?.[cfg.fields[0].key]}”? It will leave every list. ${ARCHIVE_NOTE}`}
        onConfirm={async () => { await masters.archive(entity, del.id); toast(`${cfg.singular} archived.`, 'success'); }} />
      <Modal isOpen={!!blocked} onClose={() => setBlocked(null)} title="Cannot archive: in use" width={460}
        footer={<><Btn variant="ghost" onClick={() => setBlocked(null)}>Close</Btn>{blocked?.active !== false && <Btn onClick={() => { toggleActive(blocked); setBlocked(null); }}>Deactivate instead</Btn>}</>}>
        <p style={{ fontSize: 14.5, lineHeight: 1.6 }}>“{blocked?.[cfg.fields[0].key]}” is used by {blocked?.used} other record(s), including archived ones, so it can’t be archived. Deactivating hides it from new dropdowns while keeping existing records intact.</p>
      </Modal>
    </div>
  );
}

function EditModal({ entity, item, onClose }) {
  const cfg = MASTERS[entity];
  const db = useLookups();
  const toast = useToast();
  const [form, setForm] = useState(() => ({ color: '#1F3A93', ...item }));
  const [errors, setErrors] = useState({});
  const [busy, run] = useAction();
  const isNew = !item.id;
  // changing a field resets any field whose options depend on it (e.g. college → course)
  const set = (k, v) => setForm((f) => { const n = { ...f, [k]: v }; cfg.fields.forEach((x) => { if (x.filterBy === k) n[x.key] = ''; }); return n; });

  const save = (e) => {
    e?.preventDefault();
    const clean = { ...form };
    cfg.fields.forEach((f) => { if (typeof clean[f.key] === 'string') clean[f.key] = f.upper ? clean[f.key].trim().toUpperCase() : clean[f.key].trim(); });
    run(async () => {
      try {
        if (isNew) await masters.create(entity, clean); else await masters.update(entity, item.id, clean);
        toast(`${cfg.singular} ${isNew ? 'added' : 'updated'} successfully.`, 'success');
        onClose();
      } catch (err) { setErrors(err.errors || {}); toast(err.message, 'error'); }
    });
  };

  const field = (f) => {
    const err = errors[f.key];
    let control;
    if (f.source || f.options) {
      const opts = f.options ? f.options.map((o) => ({ value: o, label: o })) : db[f.source].filter((o) => (f.filterBy ? o[f.filterBy] === form[f.filterBy] : true) && (o.active !== false || o.id === form[f.key])).map((o) => ({ value: o.id, label: o[f.show || 'name'] }));
      control = <Select value={form[f.key] || ''} onChange={(v) => set(f.key, v)} placeholder={f.required ? 'Select…' : 'None'} options={opts} error={err} disabled={f.filterBy && !form[f.filterBy]} />;
    } else if (f.color) control = <input type="color" value={form[f.key]} onChange={(e) => set(f.key, e.target.value)} aria-label={f.label} style={{ width: 64, height: 36, border: '1.5px solid var(--control-line)', borderRadius: 6, padding: 2, background: 'var(--card)' }} />;
    else control = <Input value={form[f.key]} onChange={(v) => set(f.key, v)} placeholder={f.placeholder} error={err} maxLength={f.max} readOnly={entity === 'academicYears' && !isNew} />;
    return <FormField key={f.key} label={f.label} required={f.required} error={err} hint={entity === 'academicYears' && !isNew ? 'The academic-year key cannot be changed once created.' : undefined}>{control}</FormField>;
  };

  return (
    <Modal isOpen onClose={onClose} title={`${isNew ? 'Add' : 'Edit'} ${cfg.singular.toLowerCase()}`} width={480}
      footer={<><Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn busy={busy} onClick={save}>{isNew ? 'Add' : 'Save changes'}</Btn></>}>
      <form onSubmit={save} noValidate className="form-stack">
        {cfg.fields.map((f) => field(f))}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
