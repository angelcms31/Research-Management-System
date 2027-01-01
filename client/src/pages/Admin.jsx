// Administration: Users & Roles, Leave Delegation, Import, Email Log, Keyword Library, Audit Log (read-only), System Settings.
import React, { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ADMIN_BACK, ActionMenu, Alert, Async, Badge, Btn, CardTitle, ConfirmModal, EmptyState, FilterSelect, FormField, Icon, Input, Modal, Pager, SearchInput, Select, Sheet, useToast } from '../components/ui.jsx';
import ExportMenu from '../components/ExportMenu.jsx';
import LetterModal from '../components/Letter.jsx';
import * as api from '../api/index.js';
import { useAction, useDebounced, useLookups, useQuery, useUser } from '../api/hooks.jsx';
import Import from './Import.jsx';
import { EMAIL_STATUS, ROLES, UNIT } from '../../../shared/schema.js';
import { canRoute, isAdmin, isRealAdmin } from '../../../shared/perm.js';
import { fmtDate, fmtDateTime, fullName } from '../../../shared/data.js';
import { STATUS_BADGE } from '../../../shared/delegation.js';
import { KEYWORD_MAX_LENGTH, ymd } from '../../../shared/text.js';
import NotFound from './NotFound.jsx';
import { ARCHIVE_NOTE } from '../../../shared/archive.js';

// The Administration page: every screen in one list, each with one line about what it is for. Only screens the person may open are listed.
const MENU = [
  ['People and papers', [['/admin/users', 'Users & Roles', 'Add accounts and set roles'], ['/admin/delegation', 'Leave Delegation', 'Give access while you are away'], ['/admin/imports', 'Import', 'Add many papers from Excel'], ['/admin/keywords', 'Keyword Library', 'Merge or archive keywords'], ['/archive', 'Archive', 'Restore archived items']]],
  ['Lists and system', [['/courses', UNIT.many, `Merge or split a closed ${UNIT.lower}`], ['/maintenance', 'Maintenance', 'Edit the choices in the forms'], ['/admin/audit', 'Audit Log', 'See who changed what'], ['/admin/emails', 'Email Log', 'Check the letters sent'], ['/admin/settings', 'System Settings', 'Sign-in and email options']]],
];

function Menu({ user }) {
  const groups = MENU.map(([name, links]) => [name, links.filter(([to]) => canRoute(user, to))]).filter(([, links]) => links.length);
  return (
    <div className={`page admin-page${groups.some(([, links]) => links.length > 3) ? ' full' : ''}`}>
      <div className="sheet">
        <div className="sheet-head"><h1>Administration</h1></div>
        <div className="admin-menu">
          {groups.map(([name, links]) => <section key={name}><h2>{name}</h2>{links.map(([to, label, note]) => <Link key={to} to={to}><div>{label}<span>{note}</span></div><Icon name="chevron-right" size={18} strokeWidth={2.25} /></Link>)}</section>)}
        </div>
      </div>
    </div>
  );
}

const SECTIONS = { users: 'Users & Roles', delegation: 'Leave Delegation', imports: 'Import', emails: 'Email Log', keywords: 'Keyword Library', audit: 'Audit Log', settings: 'System Settings' };

export default function Admin() {
  const { section } = useParams();
  const user = useUser();
  const hasMenu = canRoute(user, '/archive'); // viewers only have the audit log
  if (!section) return hasMenu ? <Menu user={user} /> : <Navigate to="/admin/audit" replace />;
  if (!SECTIONS[section]) return <NotFound />;
  if (section === 'delegation' && !isRealAdmin(user)) return <Navigate to="/admin/users" replace />; // a delegate cannot hand the access on
  const head = { title: SECTIONS[section], back: hasMenu && ADMIN_BACK };
  return (
    <div className="page">
      {section === 'users' && <Users {...head} />}
      {section === 'delegation' && <Delegation {...head} />}
      {section === 'imports' && <Import {...head} />}
      {section === 'emails' && <EmailLog {...head} />}
      {section === 'keywords' && <Keywords {...head} />}
      {section === 'audit' && <AuditLog {...head} />}
      {section === 'settings' && <Settings {...head} />}
    </div>
  );
}

// ─── Users & roles ─────────────────────────────────────────────────────────────
function Users(head) {
  const me = useUser();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [edit, setEdit] = useState(null);
  const [reset, setReset] = useState(null); // user to reset
  const [temp, setTemp] = useState(null); // { user, password }
  const [toggling, setToggle] = useState(null);
  const search = useDebounced(q.trim());
  const list = useQuery(() => api.users.list({ q: search, role }), [search, role]);

  const toggle = (u) => {
    if (u.id === me.id) { toast('You cannot deactivate your own account.', 'error'); return; }
    setToggle(u);
  };

  return (
    <>
      <Sheet {...head} sub={list.data && `${list.data.length} account${list.data.length === 1 ? '' : 's'}`} actions={<><ExportMenu request={{ kind: 'users', q: search, role }} /><Btn icon="plus" onClick={() => setEdit({})}>Add user</Btn></>}
        tools={<>
          <SearchInput value={q} onChange={setQ} placeholder="Search name or email" size={14} style={{ flex: '1 1 260px' }} aria-label="Search users" />
          <FilterSelect value={role} onChange={setRole} placeholder="All roles" options={Object.entries(ROLES).map(([k, r]) => ({ value: k, label: r.label }))} />
        </>}>
        <Async q={list}>{(rows) => (rows.length === 0 ? <EmptyState icon="users" title="No users match" desc="Adjust the search or role filter." /> : (
          <div className="tbl-wrap" tabIndex={0} role="region" aria-label="Users table"><table className="tbl cards">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Scope</th><th>Status</th><th>Last sign-in</th><th className="act">Actions</th></tr></thead>
            <tbody>{rows.map((u) => (
              <tr key={u.id}>
                <td style={{ fontWeight: 600 }}>{u.name}{u.id === me.id && <span style={{ color: 'var(--muted)', fontWeight: 400 }}> (you)</span>}</td>
                <td data-label="Email" style={{ overflowWrap: 'break-word' }}>{u.email}</td>
                <td data-label="Role">{ROLES[u.role].short}</td>
                <td data-label="Scope">{u.scope}</td>
                <td data-label="Status"><div><Badge variant={u.status === 'active' ? 'success' : 'error'}>{u.status === 'active' ? 'Active' : 'Inactive'}</Badge>{u.mustChangePassword && <div className="sub">temporary password</div>}</div></td>
                <td data-label="Last sign-in" style={{ whiteSpace: 'nowrap' }}>{u.lastLogin ? fmtDateTime(u.lastLogin) : 'Never'}</td>
                <td><ActionMenu label={`Actions for ${u.name}`} items={[
                    { icon: 'edit', label: 'Edit', onClick: () => setEdit(u), disabled: me.actingFor && u.role === 'admin' },
                    { icon: 'key', label: 'Reset password', onClick: () => setReset(u), disabled: me.actingFor && u.role === 'admin' },
                    { icon: u.status === 'active' ? 'lock' : 'check', label: u.status === 'active' ? 'Deactivate' : 'Activate', onClick: () => toggle(u), disabled: me.actingFor && u.role === 'admin' },
                  ]} /></td>
              </tr>))}</tbody></table></div>
        ))}</Async>
      </Sheet>
      {edit && <UserModal key={edit.id || 'new'} user={edit} me={me} onClose={() => setEdit(null)} onCreated={(r) => setTemp({ user: r.user, password: r.temporaryPassword })} />}
      <ConfirmModal isOpen={!!toggling} onClose={() => setToggle(null)} danger={toggling?.status === 'active'} title={`${toggling?.status === 'active' ? 'Deactivate' : 'Activate'} account`} confirmLabel={toggling?.status === 'active' ? 'Deactivate' : 'Activate'}
        message={toggling?.status === 'active' ? `${toggling?.name} will no longer be able to sign in. Their papers stay in the system.` : `${toggling?.name} will be able to sign in again.`}
        onConfirm={async () => { const off = toggling.status === 'active'; await api.users.update(toggling.id, { status: off ? 'inactive' : 'active' }); toast(`${toggling.name} ${off ? 'deactivated' : 'activated'}.`, 'success'); }} />
      <ConfirmModal isOpen={!!reset} onClose={() => setReset(null)} title="Reset password" danger={false} confirmLabel="Reset password" message={`Generate a temporary password for ${reset?.name}? Their current password will stop working.`}
        onConfirm={async () => { const r = await api.users.resetPassword(reset.id); setTemp({ user: r.user, password: r.temporaryPassword }); }} />
      <Modal isOpen={!!temp} onClose={() => setTemp(null)} title="Temporary password" width={420} footer={<Btn onClick={() => setTemp(null)}>Done</Btn>}>
        <p style={{ fontSize: 14, marginBottom: 12 }}>Give this to <strong>{temp?.user.name}</strong>. It is shown only once. They must change it the first time they sign in.</p>
        <div style={{ fontFamily: 'monospace', fontSize: 22, fontWeight: 700, userSelect: 'all' }}>{temp?.password}</div>
      </Modal>
    </>
  );
}

function UserModal({ user, me, onClose, onCreated }) {
  const db = useLookups();
  const toast = useToast();
  const isNew = !user.id;
  const [form, setForm] = useState({ name: '', email: '', role: 'faculty', college: null, personId: null, status: 'active', ...user });
  const [busy, run] = useAction();
  const [errors, setErrors] = useState({});
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const peopleKey = ROLES[form.role].people;
  const people = useQuery(() => (peopleKey ? api.people(peopleKey) : Promise.resolve([])), [peopleKey]);
  const save = (e) => {
    e?.preventDefault();
    if (user.id === me.id && (form.role !== me.role || form.status !== 'active')) { setErrors({ role: 'You cannot change your own role or deactivate yourself.' }); return; }
    const { name, email, role, college, personId, status } = form;
    run(async () => {
      try {
        const body = { name, email, role, college, personId, status };
        const res = isNew ? await api.users.create(body) : await api.users.update(user.id, body);
        toast(`User ${isNew ? 'created' : 'updated'} successfully.`, 'success');
        onClose();
        if (isNew) onCreated(res);
      } catch (err) { setErrors(err.errors || {}); toast(err.message, 'error'); }
    });
  };
  return (
    <Modal isOpen onClose={onClose} title={isNew ? 'Add user' : 'Edit user'} width={500} footer={<><Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn busy={busy} onClick={save}>{isNew ? 'Create user' : 'Save changes'}</Btn></>}>
      <form onSubmit={save} noValidate className="form-stack">
        <FormField label="Full name" required error={errors.name}><Input value={form.name} onChange={(v) => set('name', v)} error={errors.name} /></FormField>
        <FormField label="Email (login)" required error={errors.email}><Input type="email" value={form.email} onChange={(v) => set('email', v)} error={errors.email} placeholder="name@plm.edu.ph" /></FormField>
        <FormField label="Role" required error={errors.role}><Select value={form.role} onChange={(v) => setForm((f) => ({ ...f, role: v, college: null, personId: null }))} error={errors.role} options={Object.entries(ROLES).map(([k, r]) => ({ value: k, label: r.label }))} /></FormField>
        {form.role === 'coordinator' && <FormField label="Assigned college" required error={errors.college}><Select value={form.college || ''} onChange={(v) => set('college', v)} error={errors.college} placeholder="Select college" options={db.colleges.map((c) => ({ value: c.id, label: `${c.abbr} — ${c.name}` }))} /></FormField>}
        {peopleKey && <FormField label={`Linked ${peopleKey === 'faculty' ? 'faculty research contributor' : peopleKey === 'students' ? 'student' : 'employee'}`} required error={errors.personId} hint="Defines which records this user owns.">
          <Select value={form.personId || ''} onChange={(v) => set('personId', v)} error={errors.personId} placeholder="Select person" options={(people.data || []).map((p) => ({ value: p.id, label: fullName(p) }))} /></FormField>}
        {isNew && <Alert tone="info">The system creates a temporary password and shows it once after you save. The user must change it at first sign-in.</Alert>}
        <FormField label="Status"><Select value={form.status} onChange={(v) => set('status', v)} options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive (cannot sign in)' }]} /></FormField>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

// ─── Audit log ─────────────────────────────────────────────────────────────────
const ACTION_BADGE = { create: 'success', update: 'default', move: 'gold', archive: 'gold', restore: 'success', delete: 'error', login: 'muted', logout: 'muted', export: 'gold', 'delegate-assign': 'gold', 'delegate-revoke': 'warning', 'reset-request': 'warning' };

function AuditLog(head) {
  const me = useUser();
  const [f, setF] = useState({ q: '', user: '', module: '', action: '', from: '', to: '', acting: '' });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const set = (k) => (v) => { setF((p) => ({ ...p, [k]: v })); setPage(1); };

  const text = useDebounced(f.q.trim());
  const filters = { ...f, q: text };
  const list = useQuery(() => api.audit({ ...filters, page, size }), [JSON.stringify(filters), page, size]);
  const { modules = [], users = [] } = list.data || {};
  const dirty = Object.values(f).some(Boolean);

  return (
    <>
      <Sheet {...head} sub={`Read-only. Entries are added automatically and can’t be edited or deleted.${me.role === 'coordinator' ? ` You see entries for your ${UNIT.lower}.` : ''}`} actions={<ExportMenu request={{ kind: 'audit', ...filters }} />}
        tools={<>
          <SearchInput value={f.q} onChange={set('q')} placeholder="Search record or details" size={14} style={{ flex: '1 1 220px' }} aria-label="Search audit log" />
          <FilterSelect value={f.user} onChange={set('user')} placeholder="All users" options={users} />
          <FilterSelect value={f.module} onChange={set('module')} placeholder="All modules" options={modules} />
          <FilterSelect value={f.action} onChange={set('action')} placeholder="All actions" options={Object.keys(ACTION_BADGE)} />
          {me.role === 'admin' && <FilterSelect value={f.acting} onChange={set('acting')} placeholder="All actors" options={[{ value: 'yes', label: 'Delegate actions only' }]} />}
          <label className="date-filter">From <input className="field" type="date" value={f.from} onChange={(e) => set('from')(e.target.value)} aria-label="From date" /></label>
          <label className="date-filter">To <input className="field" type="date" value={f.to} onChange={(e) => set('to')(e.target.value)} aria-label="To date" /></label>
          {dirty && <button type="button" className="text-btn" onClick={() => { setF({ q: '', user: '', module: '', action: '', from: '', to: '', acting: '' }); setPage(1); }}><Icon name="x" size={14} />Clear filters</button>}
        </>}>
        <Async q={list} rows={10}>{({ rows }) => (rows.length === 0 ? <EmptyState icon="shield" title="No audit entries" desc="No entries match the current filters." /> : (
          <div className="tbl-wrap" tabIndex={0} role="region" aria-label="Audit log table"><table className="tbl cards">
            <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Module</th><th>Record</th><th>Details</th></tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={a.id}>
                <td data-label="Time" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(a.ts)}</td>
                <td data-label="User"><div>{a.userName}{a.role && <div className="sub">{ROLES[a.role].short}</div>}{a.actingFor && <div className="sub" style={{ color: 'var(--warn)' }}>Acting for {a.actingFor}</div>}</div></td>
                <td data-label="Action"><Badge variant={ACTION_BADGE[a.action] || 'default'}>{a.action}</Badge></td>
                <td data-label="Module">{a.module}</td>
                <td data-label="Record" style={{ maxWidth: 280 }}><div style={{ minWidth: 0 }}><div className="clip" style={{ maxWidth: 280 }} title={a.recordTitle}>{a.recordTitle || '—'}</div>{a.recordId && <div className="sub">{a.recordId}</div>}</div></td>
                <td data-label="Details">{a.summary}</td>
              </tr>))}</tbody></table></div>
        ))}</Async>
      </Sheet>
      {list.data?.total > 0 && <Pager total={list.data.total} page={list.data.page} pageSize={size} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />}
    </>
  );
}

// ─── Settings ──────────────────────────────────────────────────────────────────
function Settings(head) {
  const q = useQuery(api.settings.get);
  return <Sheet {...head} style={{ maxWidth: 640, margin: '0 auto' }}><div className="sheet-body">{q.data ? <SettingsForm key={JSON.stringify(q.data)} saved={q.data} /> : <Async q={q} />}</div></Sheet>;
}
function SettingsForm({ saved }) {
  const db = useLookups();
  const toast = useToast();
  const [s, setS] = useState(saved);
  const [errors, setErrors] = useState({});
  const [busy, run] = useAction();
  const save = (e) => {
    e.preventDefault();
    run(async () => {
      try { await api.settings.save(s); setErrors({}); toast('System settings saved.', 'success'); } catch (err) { setErrors(err.errors || {}); toast(err.message, 'error'); }
    });
  };
  return (
    <form onSubmit={save} noValidate className="form-stack">
      <FormField label="Active academic year" required error={errors.activeYear} hint="Default year for new records, the dashboard and reports."><Select value={s.activeYear} onChange={(v) => setS({ ...s, activeYear: v })} error={errors.activeYear} options={db.academicYears.filter((y) => y.active !== false).map((y) => y.label)} /></FormField>
      <FormField label="Default semester" hint="Pre-selected in record forms."><Select value={s.defaultSemester} onChange={(v) => setS({ ...s, defaultSemester: v })} options={db.semesters.filter((x) => x.active !== false).map((x) => ({ value: x.id, label: x.name }))} /></FormField>
      <FormField label="Idle session timeout (minutes)" required error={errors.idleMinutes} hint="Users are signed out after this much inactivity. Allowed: 5 to 240."><Input type="number" value={s.idleMinutes} onChange={(v) => setS({ ...s, idleMinutes: v })} error={errors.idleMinutes} min="5" max="240" /></FormField>
      <div><Btn type="submit" busy={busy}>Save settings</Btn></div>
    </form>
  );
}

// ─── Leave delegation ───────────────────────────────────────────────────
function Delegation(head) {
  const me = useUser();
  const list = useQuery(api.delegations.list);
  const [busy, run] = useAction();
  const toast = useToast();
  const today = ymd();
  const [form, setForm] = useState({ delegateId: '', startDate: today, endDate: '', note: '' });
  const [errors, setErrors] = useState({});
  const [revoke, setRevoke] = useState(null);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const rows = list.data?.rows || [];
  const candidates = list.data?.candidates || []; // coordinators are excluded: they must never see Employee Research
  const active = rows.filter((d) => d.status === 'active');

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      try {
        const d = await api.delegations.create(form);
        setErrors({});
        toast(`${d.delegateName} will act as delegate from ${fmtDate(d.startDate)} to ${fmtDate(d.endDate)}.`, 'success');
        setForm({ delegateId: '', startDate: today, endDate: '', note: '' });
      } catch (err) { setErrors(err.errors || {}); toast(err.message, 'error'); }
    });
  };

  return (
    <>
      <Sheet {...head} sub="Give another user full administrator access while you are on leave.">
        <div className="sheet-body grid-bottom" style={{ '--cols': 'minmax(0, 400px) minmax(0, 1fr)', columnGap: 36 }}>
          <section>
            {active.map((d) => (
              <p key={d.id} role="status" style={{ fontSize: 14, lineHeight: 1.55, marginBottom: 14 }}>
                <strong>{d.delegateName}</strong> is acting as your delegate until the end of {fmtDate(d.endDate)}. <button type="button" className="text-btn" style={{ color: 'var(--bad)', padding: 0 }} onClick={() => setRevoke(d)}>Revoke now</button>
              </p>
            ))}
            <CardTitle title="Assign a delegate" />
          <form onSubmit={submit} noValidate className="form-stack">
            <FormField label="Delegate" required error={errors.delegateId} hint="Any active user except College Research Coordinators. They will also see Employee Research.">
              <Select value={form.delegateId} onChange={set('delegateId')} error={errors.delegateId} placeholder="Choose a user" options={candidates.map((u) => ({ value: u.id, label: `${u.name} — ${ROLES[u.role].short}` }))} />
            </FormField>
            <div className="form-grid">
              <FormField label="Start date" required error={errors.startDate}><Input type="date" value={form.startDate} onChange={set('startDate')} error={errors.startDate} /></FormField>
              <FormField label="End date" required error={errors.endDate} hint="Access ends automatically after this day."><Input type="date" value={form.endDate} onChange={set('endDate')} error={errors.endDate} min={form.startDate || today} /></FormField>
            </div>
            <FormField label="Note (optional)"><Input value={form.note} onChange={set('note')} placeholder="e.g. Annual leave" maxLength={120} /></FormField>
            <div><Btn type="submit" icon="key" busy={busy}>Assign delegate</Btn></div>
          </form>
          </section>
          <section>
            <CardTitle title="Delegations" />
          <Async q={list}>{() => (rows.length === 0 ? <EmptyState icon="key" title="No delegations yet" desc="Assign a delegate to cover your leave." /> : (
            <div className="tbl-wrap" tabIndex={0} role="region" aria-label="Delegations table"><table className="tbl cards">
              <thead><tr><th>Delegate</th><th>Period</th><th>Status</th><th className="act">Actions</th></tr></thead>
              <tbody>{rows.map((d) => {
                const st = d.status;
                const [label, variant] = STATUS_BADGE[st];
                return (
                  <tr key={d.id}>
                    <td><strong>{d.delegateName}</strong>{d.note && <div className="sub">{d.note}</div>}</td>
                    <td data-label="Period"><div>{fmtDate(d.startDate)} – {fmtDate(d.endDate)}{d.revokedAt && <div className="sub">Revoked {fmtDateTime(d.revokedAt)}</div>}</div></td>
                    <td data-label="Status"><Badge variant={variant}>{label}</Badge></td>
                    <td><ActionMenu label={`Actions for ${d.delegateName}`} items={[(st === 'active' || st === 'scheduled') && { icon: 'x', label: 'Revoke', onClick: () => setRevoke(d) }]} /></td>
                  </tr>);
              })}</tbody></table></div>
          ))}</Async>
          </section>
        </div>
        <p className="sheet-note" style={{ paddingTop: 0 }}>Everything a delegate does is recorded in the Audit Log as “Acting for {me.name}”. A delegate cannot assign other delegates or change administrator accounts.</p>
      </Sheet>
      <ConfirmModal isOpen={!!revoke} onClose={() => setRevoke(null)} title="Revoke delegation" confirmLabel="Revoke access" message={`Remove ${revoke?.delegateName || ''}'s administrator access now? They go back to their normal role immediately.`}
        onConfirm={async () => { await api.delegations.revoke(revoke.id); toast('Delegation revoked.', 'success'); }} />
    </>
  );
}

// ─── Email log ─────────────────────────────────────────────────────────────────
function EmailLog(head) {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [again, setAgain] = useState(null);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [view, setView] = useState(null);
  const text = useDebounced(q.trim());
  const list = useQuery(() => api.emails.list({ q: text, status, page, size }), [text, status, page, size]);
  const total = list.data?.total;
  return (
    <>
      <Sheet {...head} sub={total === undefined ? 'Loading…' : `${total} email${total === 1 ? '' : 's'}. Each letter is kept exactly as it was sent.`} actions={<ExportMenu request={{ kind: 'emails', q: text, status }} />}
        tools={<>
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search recipient, subject or control number" size={14} style={{ flex: '1 1 340px' }} aria-label="Search email log" />
          <FilterSelect value={status} onChange={(v) => { setStatus(v); setPage(1); }} placeholder="All statuses" options={Object.entries(EMAIL_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
        </>}>
        {list.data?.failed > 0 && <Alert tone="error" style={{ margin: '0 26px 16px' }} title={`${list.data.failed} letter${list.data.failed === 1 ? ' was' : 's were'} not delivered.`}>The papers are saved. Check the address, then use “Send again”. {status !== 'failed' && <button type="button" className="text-btn" style={{ padding: 0 }} onClick={() => { setStatus('failed'); setQ(''); setPage(1); }}>Show {list.data.failed === 1 ? 'it' : 'them'}</button>}</Alert>}
        <Async q={list}>{({ rows }) => (rows.length === 0 ? <EmptyState icon="file-text" title="No emails" desc="Acknowledgement Letters appear here when research is uploaded." /> : (
          <div className="tbl-wrap" tabIndex={0} role="region" aria-label="Email log table"><table className="tbl cards">
            <thead><tr><th>Subject</th><th>To</th><th>Sent</th><th>Control No.</th><th>Status</th><th className="act">Actions</th></tr></thead>
            <tbody>{rows.map((m) => (
              <tr key={m.id}>
                <td style={{ maxWidth: 360 }}><strong>{m.subject}</strong><div className="sub" style={m.gone ? { color: 'var(--bad)' } : undefined}>{m.recordId}{m.gone && ` (record ${m.gone})`}</div></td>
                <td data-label="To" style={{ overflowWrap: 'break-word' }}>{m.to}</td>
                <td data-label="Sent" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(m.sentAt)}</td>
                <td data-label="Control No." style={{ whiteSpace: 'nowrap' }}>{m.controlNo}</td>
                <td data-label="Status"><Badge variant={EMAIL_STATUS[m.status].variant} title={m.error}>{EMAIL_STATUS[m.status].label}</Badge></td>
                <td><ActionMenu label={`Actions for email ${m.controlNo}`} items={[{ icon: 'eye', label: 'Preview', onClick: () => setView(m) }, m.status === 'failed' && { icon: 'undo', label: 'Send again', onClick: () => setAgain(m) }]} /></td>
              </tr>))}</tbody></table></div>
        ))}</Async>
      </Sheet>
      {total > 0 && <Pager total={total} page={list.data.page} pageSize={size} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />}
      <ConfirmModal isOpen={!!again} onClose={() => setAgain(null)} danger={false} title="Send letter again" confirmLabel="Send again" message={`Send Acknowledgement Letter ${again?.controlNo} to ${again?.to} again?`}
        onConfirm={async () => { await api.emails.resend(again.id); toast(`Letter sent to ${again.to}.`, 'success'); }} />
      {view && <LetterModal emailId={view.id} onClose={() => setView(null)} />}
    </>
  );
}

// ─── Keyword library: clean up duplicates and misspellings ─────────────────────
function Keywords(head) {
  const list = useQuery(api.keywords.list);
  const [busy, run] = useAction();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [merge, setMerge] = useState(null); // { name, to }
  const [remove, setRemove] = useState(null);
  const rows = (list.data || []).filter((k) => k.name.toLowerCase().includes(q.trim().toLowerCase()));
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / size)));
  const apply = async (from, to, message) => { const res = await api.keywords.merge(from, to); toast(message(res), 'success'); };
  const doMerge = (e) => {
    e?.preventDefault();
    const to = merge.to.trim();
    if (!to || to === merge.name || /,/.test(to) || to.length > KEYWORD_MAX_LENGTH) { toast(`Type one different keyword, up to ${KEYWORD_MAX_LENGTH} characters and without commas.`, 'error'); return; }
    run(async () => { try { await apply(merge.name, to, (res) => `“${merge.name}” is now “${res.target}”.`); setMerge(null); } catch (err) { toast(err.message, 'error'); } });
  };
  return (
    <>
      <Sheet {...head} sub={list.data && `${rows.length} keyword${rows.length === 1 ? '' : 's'}`} actions={<ExportMenu request={{ kind: 'keywords', q: q.trim() }} />}
        tools={<SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search keywords" size={14} style={{ flex: '1 1 300px' }} aria-label="Search keywords" />}>
        <Async q={list}>{() => (rows.length === 0 ? <EmptyState icon="search" title={q ? 'No keywords match' : 'No saved keywords yet'} desc={q ? 'Adjust the search.' : 'Keywords are saved here when papers are uploaded.'} /> : (
          <div className="tbl-wrap" tabIndex={0} role="region" aria-label="Keywords table"><table className="tbl cards">
              <thead><tr><th>Keyword</th><th className="num">Times used</th><th className="act">Actions</th></tr></thead>
              <tbody>{rows.slice((current - 1) * size, current * size).map((k) => (
                <tr key={k.name}>
                  <td style={{ fontWeight: 600 }}>{k.name}</td>
                  <td data-label="Times used" className="num">{k.uses}</td>
                  <td><ActionMenu label={`Actions for ${k.name}`} items={[
                    { icon: 'edit', label: 'Merge or rename', onClick: () => setMerge({ name: k.name, to: '' }) },
                    { icon: 'archive', label: 'Archive', onClick: () => setRemove(k) },
                  ]} /></td>
                </tr>))}</tbody></table></div>
        ))}</Async>
      </Sheet>
      {rows.length > 0 && <Pager total={rows.length} page={current} pageSize={size} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />}
      <Modal isOpen={!!merge} onClose={() => setMerge(null)} title="Merge or rename keyword" width={420}
        footer={<><Btn variant="ghost" onClick={() => setMerge(null)}>Cancel</Btn><Btn busy={busy} onClick={doMerge}>Apply</Btn></>}>
        {merge && <form onSubmit={doMerge}>
          <FormField label={`Replace “${merge.name}” with`} required hint="Pick an existing keyword to merge the two, or type the correct spelling. Every paper is updated.">
            <Input value={merge.to} onChange={(v) => setMerge({ ...merge, to: v })} list="keyword-targets" maxLength={KEYWORD_MAX_LENGTH} placeholder="Keyword" />
          </FormField>
          <datalist id="keyword-targets">{(list.data || []).filter((k) => k.name !== merge.name).map((k) => <option key={k.name} value={k.name} />)}</datalist>
        </form>}
      </Modal>
      <ConfirmModal isOpen={!!remove} onClose={() => setRemove(null)} title="Archive keyword" confirmLabel="Archive" danger={false}
        message={`Archive “${remove?.name}”? It will leave the library${remove?.uses ? ` and ${remove.uses} paper${remove.uses === 1 ? '' : 's'}` : ''}. ${ARCHIVE_NOTE}`}
        onConfirm={async () => { await api.keywords.archive(remove.name); toast(`“${remove.name}” archived.`, 'success'); }} />
    </>
  );
}
