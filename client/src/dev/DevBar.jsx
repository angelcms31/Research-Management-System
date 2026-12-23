// Development only (never in a build): switch role and preview the loading, error, empty and edit-conflict states.
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../api/hooks.jsx';
import { preview, sampleUsers, signInAs } from '../api/sample/server.js';
import { ROLES } from '../../../shared/schema.js';

const STATES = { normal: 'Normal', loading: 'Loading', error: 'Error', empty: 'Empty' };
const control = { background: '#fff', color: '#1F2933', border: '1px solid #8A94A6', borderRadius: 4, padding: '4px 6px', fontSize: 12.5, maxWidth: '100%' };

export default function DevBar({ onRedraw }) {
  const { user, reload } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(window.innerWidth > 640);
  const [screen, setScreen] = useState(preview.screen);
  const [conflict, setConflict] = useState(preview.conflict);
  useEffect(() => { const t = setInterval(() => setConflict(preview.conflict), 400); return () => clearInterval(t); }, []); // it switches itself off after one save

  const list = sampleUsers().filter((u) => u.status === 'active');
  const groups = Object.keys(ROLES).map((role) => [ROLES[role].label, list.filter((u) => u.role === role)]);
  const signIn = (id) => { signInAs(id || null); reload(); nav(id ? '/dashboard' : '/login'); onRedraw(); };
  const show = (v) => { preview.screen = v; setScreen(v); onRedraw(); };

  return (
    <div data-devbar style={{ flexShrink: 0, background: '#3B2F12', color: '#F6E7B8', fontSize: 12.5, padding: '6px 12px', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} style={{ background: 'none', border: 'none', color: '#F6E7B8', fontWeight: 700, cursor: 'pointer', fontSize: 12.5, padding: 0 }}>{open ? '▾' : '▸'} Development only · sample data</button>
      {open && <>
        <label>Role <select style={control} value={user?.id || ''} onChange={(e) => signIn(e.target.value)}>
          <option value="">Signed out</option>
          {groups.map(([label, users]) => users.length > 0 && <optgroup key={label} label={label}>{users.map((u) => <option key={u.id} value={u.id}>{u.name}{u.mustChangePassword ? ' (new account)' : ''}</option>)}</optgroup>)}
        </select></label>
        <label>Screen <select style={control} value={screen} onChange={(e) => show(e.target.value)}>{Object.entries(STATES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={conflict} onChange={(e) => { preview.conflict = e.target.checked; setConflict(e.target.checked); }} /> Someone else edits the paper before my next save</label>
      </>}
    </div>
  );
}
