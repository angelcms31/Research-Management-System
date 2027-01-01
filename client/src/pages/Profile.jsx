// My profile: the signed-in person's own account details (read-only), change password and the privacy notice.
import React from 'react';
import { Link } from 'react-router-dom';
import { Photo } from '../components/Layout.jsx';
import { PasswordForm } from './Login.jsx';
import { useUser } from '../api/hooks.jsx';
import { ROLES, UNIT } from '../../../shared/schema.js';
import { isRealAdmin } from '../../../shared/perm.js';
import { fmtDateTime } from '../../../shared/data.js';

export default function Profile() {
  const user = useUser();
  const rows = [['Email', user.email], user.role === 'coordinator' && [UNIT.one, user.scope], user.lastLogin && ['Last sign-in', fmtDateTime(user.lastLogin)]].filter(Boolean);
  return (
    <div className="page profile-page">
      <div className="sheet">
        <header className="profile-top"><div className="avatar" aria-hidden="true"><Photo key={user.photoUrl} user={user} /></div><div><h1>{user.name}</h1><p>{ROLES[user.role].label}</p></div></header>
        <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <section><h2>Change password</h2><PasswordForm /></section>
        <footer>{isRealAdmin(user) ? <span>Edit your details in <Link to="/admin/users">Users &amp; Roles</Link></span> : <span>To correct your details, contact the Research Office.</span>}<Link to="/privacy">Privacy Notice</Link></footer>
      </div>
    </div>
  );
}
