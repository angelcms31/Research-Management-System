// Administration: Users & Roles, Leave Delegation, Import, Email Log, Keyword Library, Audit Log (read-only), System Settings.
import React, { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { Alert, Async, Badge, Btn, Card, CardTitle, ConfirmModal, EmptyState, FilterSelect, FormField, Icon, IconBtn, Input, Modal, PageHeader, Pager, SearchInput, Select, Tabs, useToast } from '../components/ui.jsx';
import ExportMenu from '../components/ExportMenu.jsx';
import LetterModal from '../components/Letter.jsx';
import * as api from '../api/index.js';
import { useAction, useDebounced, useLookups, useQuery, useUser } from '../api/hooks.jsx';
import Import from './Import.jsx';
import { EMAIL_STATUS, ROLES, UNIT } from '../../../shared/schema.js';
import { isAdmin, isRealAdmin } from '../../../shared/perm.js';
import { fmtDate, fmtDateTime, fullName } from '../../../shared/data.js';
import { STATUS_BADGE } from '../../../shared/delegation.js';
import { KEYWORD_MAX_LENGTH, ymd } from '../../../shared/text.js';
import NotFound from './NotFound.jsx';

const SECTIONS = { users: 'Users & Roles', delegation: 'Leave Delegation', imports: 'Import', emails: 'Email Log', keywords: 'Keyword Library', audit: 'Audit Log', settings: 'System Settings' };

export default function Admin() {
  const { section } = useParams();
  const user = useUser();
  if (!section) return <Navigate to={isAdmin(user) ? '/admin/users' : '/admin/audit'} replace />;
  if (!SECTIONS[section]) return <NotFound />;
  if (section === 'delegation' && !isRealAdmin(user)) return <Navigate to="/admin/users" replace />; // a delegate cannot hand the access on
  const tabs = Object.entries(SECTIONS).filter(([k]) => k === 'audit' || (k === 'delegation' ? isRealAdmin(user) : isAdmin(user))).map(([k, label]) => ({ id: k, label, to: `/admin/${k}` }));
  return (
    <div className="page">
      <PageHeader title="Administration" subtitle="User accounts, leave delegation, imports, the email log, saved keywords, the audit trail and system configuration." />
      <div style={{ marginBottom: 16 }}><Tabs items={tabs} active={section} /></div>
      {section === 'users' && <Users />}
      {section === 'delegation' && <Delegation />}
      {section === 'imports' && <Import />}
      {section === 'emails' && <EmailLog />}
      {section === 'keywords' && <Keywords />}
      {section === 'audit' && <AuditLog />}
      {section === 'settings' && <Settings />}
    </div>
  );
}

// ─── Users & roles ─────────────────────────────────────────────────────────────
function Users() {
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
      <div className="filter-bar">
        <SearchInput value={q} onChange={setQ} placeholder="Search name or email…" style={{ flex: '1 1 220px', maxWidth: 360 }} aria-label="Search users" />
        <FilterSelect value={role} onChange={setRole} placeholder="All roles" options={Object.entries(ROLES).map(([k, r]) => ({ value: k, label: r.label }))} />
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}><ExportMenu request={{ kind: 'users', q: search, role }} /><Btn icon="plus" onClick={() => setEdit({})}>Add user</Btn></span>
      </div>
      <Card pad={false} style={{ overflow: 'hidden' }}>
        <Async q={list}>{(rows) => (rows.length === 0 ? <EmptyState icon="users" title="No users match" desc="Adjust the search or role filter." /> : (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Scope</th><th>Status</th><th>Last sign-in</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
            <tbody>{rows.map((u) => (
              <tr key={u.id}>
                <td style={{ fontWeight: 600 }}>{u.name}{u.id === me.id && <span style={{ color: '#5C6B7A', fontWeight: 400 }}> (you)</span>}</td>
                <td style={{ color: '#5C6B7A' }}>{u.email}</td>
                <td><Badge>{ROLES[u.role].short}</Badge></td>
                <td style={{ fontSize: 13 }}>{u.scope}</td>
                <td><Badge variant={u.status === 'active' ? 'success' : 'muted'}>{u.status === 'active' ? 'Active' : 'Inactive'}</Badge>{u.mustChangePassword && <div style={{ fontSize: 11.5, color: '#5C6B7A', marginTop: 3 }}>temporary password</div>}</td>
                <td style={{ fontSize: 13, color: '#5C6B7A', whiteSpace: 'nowrap' }}>{u.lastLogin ? fmtDateTime(u.lastLogin) : 'Never'}</td>
                <td><div style={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                  <IconBtn icon="edit" label={`Edit ${u.name}`} color="#1F3A93" onClick={() => setEdit(u)} disabled={me.actingFor && u.role === 'admin'} />
                  <IconBtn icon="key" label={`Reset password for ${u.name}`} color="#B7791F" onClick={() => setReset(u)} disabled={me.actingFor && u.role === 'admin'} />
                  <IconBtn icon={u.status === 'active' ? 'lock' : 'check'} label={u.status === 'active' ? `Deactivate ${u.name}` : `Activate ${u.name}`} color="#9B1B1B" onClick={() => toggle(u)} disabled={me.actingFor && u.role === 'admin'} />
                </div></td>
              </tr>))}</tbody></table></div>
        ))}</Async>
      </Card>
      {edit && <UserModal key={edit.id || 'new'} user={edit} me={me} onClose={() => setEdit(null)} onCreated={(r) => setTemp({ user: r.user, password: r.temporaryPassword })} />}
      <ConfirmModal isOpen={!!toggling} onClose={() => setToggle(null)} danger={toggling?.status === 'active'} title={`${toggling?.status === 'active' ? 'Deactivate' : 'Activate'} account`} confirmLabel={toggling?.status === 'active' ? 'Deactivate' : 'Activate'}
        message={toggling?.status === 'active' ? `${toggling?.name} will no longer be able to sign in. Their papers stay in the system.` : `${toggling?.name} will be able to sign in again.`}
        onConfirm={async () => { const off = toggling.status === 'active'; await api.users.update(toggling.id, { status: off ? 'inactive' : 'active' }); toast(`${toggling.name} ${off ? 'deactivated' : 'activated'}.`, 'success'); }} />
      <ConfirmModal isOpen={!!reset} onClose={() => setReset(null)} title="Reset password" danger={false} confirmLabel="Reset password" message={`Generate a temporary password for ${reset?.name}? Their current password will stop working.`}
        onConfirm={async () => { const r = await api.users.resetPassword(reset.id); setTemp({ user: r.user, password: r.temporaryPassword }); }} />
      <Modal isOpen={!!temp} onClose={() => setTemp(null)} title="Temporary password" width={420} footer={<Btn onClick={() => setTemp(null)}>Done</Btn>}>
        <p style={{ fontSize: 14, marginBottom: 12 }}>Give this to <strong>{temp?.user.name}</strong>. It is shown only once. They must change it the first time they sign in.</p>
        <div style={{ fontFamily: 'monospace', fontSize: 20, background: '#F7F8FA', border: '1px dashed #D9DEE4', borderRadius: 6, padding: '12px 16px', textAlign: 'center', userSelect: 'all' }}>{temp?.password}</div>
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
const ACTION_BADGE = { create: 'success', update: 'default', move: 'gold', delete: 'error', login: 'muted', logout: 'muted', export: 'gold', 'delegate-assign': 'gold', 'delegate-revoke': 'warning', 'reset-request': 'warning' };

function AuditLog() {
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
      <div className="filter-bar">
        <SearchInput value={f.q} onChange={set('q')} placeholder="Search record or details…" style={{ flex: '1 1 200px' }} aria-label="Search audit log" />
        <FilterSelect value={f.user} onChange={set('user')} placeholder="All users" options={users} />
        <FilterSelect value={f.module} onChange={set('module')} placeholder="All modules" options={modules} />
        <FilterSelect value={f.action} onChange={set('action')} placeholder="All actions" options={Object.keys(ACTION_BADGE)} />
        {me.role === 'admin' && <FilterSelect value={f.acting} onChange={set('acting')} placeholder="All actors" options={[{ value: 'yes', label: 'Delegate actions only' }]} />}
        <label style={{ fontSize: 13, color: '#5C6B7A', display: 'flex', alignItems: 'center', gap: 6 }}>From <input className="field" type="date" value={f.from} onChange={(e) => set('from')(e.target.value)} aria-label="From date" style={{ padding: '6px 8px', border: '1.5px solid #D9DEE4', borderRadius: 6, fontSize: 13 }} /></label>
        <label style={{ fontSize: 13, color: '#5C6B7A', display: 'flex', alignItems: 'center', gap: 6 }}>To <input className="field" type="date" value={f.to} onChange={(e) => set('to')(e.target.value)} aria-label="To date" style={{ padding: '6px 8px', border: '1.5px solid #D9DEE4', borderRadius: 6, fontSize: 13 }} /></label>
        {dirty && <button type="button" onClick={() => { setF({ q: '', user: '', module: '', action: '', from: '', to: '', acting: '' }); setPage(1); }} style={{ fontSize: 13, color: '#9B1B1B', background: 'none', border: 'none', cursor: 'pointer' }}>Clear</button>}
        <span style={{ marginLeft: 'auto' }}><ExportMenu request={{ kind: 'audit', ...filters }} /></span>
      </div>
      <Card pad={false} style={{ overflow: 'hidden' }}>
        <Async q={list} rows={10}>{({ rows, total, page: shownPage }) => (rows.length === 0 ? <EmptyState icon="shield" title="No audit entries" desc="No entries match the current filters." /> : (
          <>
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Module</th><th>Record</th><th>Details</th></tr></thead>
              <tbody>{rows.map((a) => (
                <tr key={a.id}>
                  <td style={{ whiteSpace: 'nowrap', fontSize: 13, color: '#5C6B7A' }}>{fmtDateTime(a.ts)}</td>
                  <td><div style={{ fontWeight: 500 }}>{a.userName}</div><div style={{ fontSize: 12, color: '#5C6B7A' }}>{a.role ? ROLES[a.role].short : '—'}</div>{a.actingFor && <Badge variant="warning" style={{ marginTop: 3 }}>Acting for {a.actingFor}</Badge>}</td>
                  <td><Badge variant={ACTION_BADGE[a.action] || 'default'}>{a.action}</Badge></td>
                  <td style={{ fontSize: 13 }}>{a.module}</td>
                  <td style={{ maxWidth: 280 }}><div className="clip" style={{ maxWidth: 280 }} title={a.recordTitle}>{a.recordTitle || '—'}</div>{a.recordId && <div style={{ fontSize: 12, color: '#5C6B7A' }}>{a.recordId}</div>}</td>
                  <td style={{ fontSize: 13 }}>{a.summary}</td>
                </tr>))}</tbody></table></div>
            <Pager total={total} page={shownPage} pageSize={size} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />
          </>
        ))}</Async>
      </Card>
      <p style={{ fontSize: 12.5, color: '#5C6B7A', marginTop: 10 }}>The audit log is read-only: entries are appended automatically and can’t be edited or deleted.{me.role === 'coordinator' && ` You see entries for your ${UNIT.lower}.`}</p>
    </>
  );
}

// ─── Settings ──────────────────────────────────────────────────────────────────
function Settings() {
  const q = useQuery(api.settings.get);
  return <Card style={{ maxWidth: 560 }}><CardTitle title="General settings" />{q.data ? <SettingsForm key={JSON.stringify(q.data)} saved={q.data} /> : <Async q={q} />}</Card>;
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
function Delegation() {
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
      {active.map((d) => (
        <div key={d.id} role="status" style={{ background: '#FEF3E2', border: '1px solid #B7791F55', borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 14, color: '#7A5110', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <Icon name="key" size={16} color="#B7791F" /><span><strong>{d.delegateName}</strong> is acting as your delegate until the end of {fmtDate(d.endDate)}.</span>
          <Btn variant="ghost" size="sm" onClick={() => setRevoke(d)} style={{ marginLeft: 'auto' }}>Revoke now</Btn>
        </div>
      ))}
      <div className="grid-bottom" style={{ '--cols': 'minmax(0, 460px) minmax(0, 1fr)', alignItems: 'start' }}>
        <Card>
          <CardTitle title="Assign a delegate" sub="Cover your leave" />
          <form onSubmit={submit} noValidate className="form-stack">
            <FormField label="Delegate" required error={errors.delegateId} hint="Any active user except College Research Coordinators. While the delegation is active they have full administrator access, including Employee Research.">
              <Select value={form.delegateId} onChange={set('delegateId')} error={errors.delegateId} placeholder="Choose a user" options={candidates.map((u) => ({ value: u.id, label: `${u.name} — ${ROLES[u.role].short}` }))} />
            </FormField>
            <div className="form-grid">
              <FormField label="Start date" required error={errors.startDate}><Input type="date" value={form.startDate} onChange={set('startDate')} error={errors.startDate} /></FormField>
              <FormField label="End date" required error={errors.endDate} hint="Access ends automatically after this day."><Input type="date" value={form.endDate} onChange={set('endDate')} error={errors.endDate} min={form.startDate || today} /></FormField>
            </div>
            <FormField label="Note (optional)"><Input value={form.note} onChange={set('note')} placeholder="e.g. Annual leave" maxLength={120} /></FormField>
            <div><Btn type="submit" icon="key" busy={busy}>Assign delegate</Btn></div>
          </form>
        </Card>
        <Card pad={false} style={{ overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #F0F2F4' }}><CardTitle title="Delegations" sub="Assigned, active, ended and revoked" /></div>
          <Async q={list}>{() => (rows.length === 0 ? <EmptyState icon="key" title="No delegations yet" desc="Assign a delegate to cover your leave." /> : (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Delegate</th><th>Period</th><th>Status</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
              <tbody>{rows.map((d) => {
                const st = d.status;
                const [label, variant] = STATUS_BADGE[st];
                return (
                  <tr key={d.id}>
                    <td><div style={{ fontWeight: 600 }}>{d.delegateName}</div><div style={{ fontSize: 12, color: '#5C6B7A' }}>{d.note || '—'}</div></td>
                    <td style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{fmtDate(d.startDate)} – {fmtDate(d.endDate)}{d.revokedAt && <div style={{ fontSize: 12, color: '#B7791F' }}>Revoked {fmtDateTime(d.revokedAt)}</div>}</td>
                    <td><Badge variant={variant}>{label}</Badge></td>
                    <td><div style={{ display: 'flex', justifyContent: 'flex-end' }}>{(st === 'active' || st === 'scheduled') && <Btn variant="ghost" size="sm" onClick={() => setRevoke(d)} style={{ color: '#9B1B1B' }}>Revoke</Btn>}</div></td>
                  </tr>);
              })}</tbody></table></div>
          ))}</Async>
        </Card>
      </div>
      <p style={{ fontSize: 12.5, color: '#5C6B7A', marginTop: 12, lineHeight: 1.6 }}>Every assignment, revocation and action taken by a delegate is recorded in the Audit Log (look for “Acting for {me.name}”). A delegate cannot assign further delegates or change administrator accounts.</p>
      <ConfirmModal isOpen={!!revoke} onClose={() => setRevoke(null)} title="Revoke delegation" confirmLabel="Revoke access" message={`Remove ${revoke?.delegateName || ''}'s administrator access now? They go back to their normal role immediately.`}
        onConfirm={async () => { await api.delegations.revoke(revoke.id); toast('Delegation revoked.', 'success'); }} />
    </>
  );
}

// ─── Email log ─────────────────────────────────────────────────────────────────
function EmailLog() {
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
      <div className="filter-bar">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search recipient, subject or control number…" style={{ flex: '1 1 260px', maxWidth: 420 }} aria-label="Search email log" />
        <FilterSelect value={status} onChange={(v) => { setStatus(v); setPage(1); }} placeholder="All statuses" options={Object.entries(EMAIL_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 10, alignItems: 'center' }}><span style={{ fontSize: 13, color: '#5C6B7A' }}>{total === undefined ? '' : `${total} email${total === 1 ? '' : 's'}`}</span><ExportMenu request={{ kind: 'emails', q: text, status }} /></span>
      </div>
      {list.data?.failed > 0 && <Alert tone="error" style={{ marginBottom: 14 }}><strong>{list.data.failed} letter{list.data.failed === 1 ? ' was' : 's were'} not delivered.</strong> The papers are saved. Check the address, then use “Send again”. {status !== 'failed' && <button type="button" onClick={() => { setStatus('failed'); setQ(''); setPage(1); }} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 600, color: 'inherit', textDecoration: 'underline', cursor: 'pointer' }}>Show {list.data.failed === 1 ? 'it' : 'them'}</button>}</Alert>}
      <Card pad={false} style={{ overflow: 'hidden' }}>
        <Async q={list}>{({ rows, page: shownPage }) => (rows.length === 0 ? <EmptyState icon="file-text" title="No emails" desc="Acknowledgement Letters appear here when research is uploaded." /> : (
          <>
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Sent</th><th>To</th><th>Subject</th><th>Control No.</th><th>Status</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
              <tbody>{rows.map((m) => (
                  <tr key={m.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 13, color: '#5C6B7A' }}>{fmtDateTime(m.sentAt)}</td>
                    <td style={{ fontSize: 13 }}>{m.to}</td>
                    <td style={{ maxWidth: 340 }}><div className="clip" style={{ maxWidth: 340 }} title={m.subject}>{m.subject}</div>{!m.deleted ? <div style={{ fontSize: 12, color: '#5C6B7A' }}>{m.recordId}</div> : <div style={{ fontSize: 12, color: '#9B1B1B' }}>{m.recordId} (record deleted)</div>}</td>
                    <td style={{ fontSize: 12.5, fontWeight: 600, color: '#1F3A93', whiteSpace: 'nowrap' }}>{m.controlNo}</td>
                    <td><Badge variant={EMAIL_STATUS[m.status].variant} title={m.error}>{EMAIL_STATUS[m.status].label}</Badge></td>
                    <td><div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>{m.status === 'failed' && <Btn size="sm" variant="secondary" icon="undo" onClick={() => setAgain(m)}>Send again</Btn>}<IconBtn icon="eye" label={`Preview email ${m.controlNo}`} onClick={() => setView(m)} /></div></td>
                  </tr>))}</tbody></table></div>
            <Pager total={total} page={shownPage} pageSize={size} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />
          </>
        ))}</Async>
      </Card>
      <p style={{ fontSize: 12.5, color: '#5C6B7A', marginTop: 10, lineHeight: 1.6 }}>Each letter is kept exactly as it was sent, even if the paper is edited later.</p>
      <ConfirmModal isOpen={!!again} onClose={() => setAgain(null)} danger={false} title="Send letter again" confirmLabel="Send again" message={`Send Acknowledgement Letter ${again?.controlNo} to ${again?.to} again?`}
        onConfirm={async () => { await api.emails.resend(again.id); toast(`Letter sent to ${again.to}.`, 'success'); }} />
      {view && <LetterModal emailId={view.id} onClose={() => setView(null)} />}
    </>
  );
}

// ─── Keyword library: clean up duplicates and misspellings ─────────────────────
function Keywords() {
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
      <div className="filter-bar">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search keywords…" style={{ flex: '1 1 220px', maxWidth: 360 }} aria-label="Search keywords" />
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 10, alignItems: 'center' }}><span style={{ fontSize: 13, color: '#5C6B7A' }}>{list.data ? `${rows.length} keyword${rows.length === 1 ? '' : 's'}` : ''}</span><ExportMenu request={{ kind: 'keywords', q: q.trim() }} /></span>
      </div>
      <Card pad={false} style={{ overflow: 'hidden' }}>
        <Async q={list}>{() => (rows.length === 0 ? <EmptyState icon="search" title={q ? 'No keywords match' : 'No saved keywords yet'} desc={q ? 'Adjust the search.' : 'Keywords are saved here when papers are uploaded.'} /> : (
          <>
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Keyword</th><th className="num">Times used</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
              <tbody>{rows.slice((current - 1) * size, current * size).map((k) => (
                <tr key={k.name}>
                  <td style={{ fontWeight: 600 }}>{k.name}</td>
                  <td className="num">{k.uses}</td>
                  <td><div style={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                    <IconBtn icon="edit" label={`Merge or rename ${k.name}`} color="#1F3A93" onClick={() => setMerge({ name: k.name, to: '' })} />
                    <IconBtn icon="trash" label={`Remove ${k.name}`} color="#9B1B1B" onClick={() => setRemove(k)} />
                  </div></td>
                </tr>))}</tbody></table></div>
            <Pager total={rows.length} page={current} pageSize={size} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />
          </>
        ))}</Async>
      </Card>
      <Modal isOpen={!!merge} onClose={() => setMerge(null)} title="Merge or rename keyword" width={420}
        footer={<><Btn variant="ghost" onClick={() => setMerge(null)}>Cancel</Btn><Btn busy={busy} onClick={doMerge}>Apply</Btn></>}>
        {merge && <form onSubmit={doMerge}>
          <FormField label={`Replace “${merge.name}” with`} required hint="Pick an existing keyword to merge the two, or type the correct spelling. Every paper is updated.">
            <Input value={merge.to} onChange={(v) => setMerge({ ...merge, to: v })} list="keyword-targets" maxLength={KEYWORD_MAX_LENGTH} placeholder="Keyword" />
          </FormField>
          <datalist id="keyword-targets">{(list.data || []).filter((k) => k.name !== merge.name).map((k) => <option key={k.name} value={k.name} />)}</datalist>
        </form>}
      </Modal>
      <ConfirmModal isOpen={!!remove} onClose={() => setRemove(null)} title="Remove keyword" confirmLabel="Remove"
        message={`Remove “${remove?.name}” from the library${remove?.uses ? ` and from ${remove.uses} paper${remove.uses === 1 ? '' : 's'}` : ''}? This cannot be undone.`}
        onConfirm={() => apply(remove.name, '', () => `“${remove.name}” removed.`)} />
    </>
  );
}
