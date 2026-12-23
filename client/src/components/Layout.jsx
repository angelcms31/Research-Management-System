// App shell: teal sidebar (profile, menu, log out) and top bar (PLM seal, search, light/dark switch, notifications).
import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ErrorState, Icon, Loading, useToast } from './ui.jsx';
import ThemeSwitch from './ThemeSwitch.jsx';
import * as api from '../api/index.js';
import { LookupProvider, useAuth, useQuery } from '../api/hooks.jsx';
import { useMenu } from '../lib/hooks.js';
import { ROLES, TYPES, UNIT } from '../../../shared/schema.js';
import { canAudit, canReports, canRoute, isAdmin, isContributor, visibleTypes } from '../../../shared/perm.js';
import { fmtDate, timeAgo } from '../../../shared/data.js';

const signOut = (reason) => api.auth.logout(reason);

// Screens already in the new design. The others keep their old look (always light) until the design is approved.
const NEW_DESIGN = /^\/(dashboard|records\/[^/]+)\/?$/;

// Faculty / Student / Employee only submit their own research and follow its status: no reports, repository or admin.
const NAV = (u) => {
  const types = visibleTypes(u).map((t) => ({ to: `/records/${t.id}`, label: t.label, icon: t.icon }));
  if (isContributor(u)) return [{ to: '/dashboard', label: 'My Submissions', icon: 'grid' }, ...types];
  return [
    { to: '/dashboard', label: 'Dashboard', icon: 'grid' },
    ...types,
    canReports(u) && { to: '/reports', label: 'Reports & Analytics', icon: 'bar-chart' },
    { to: '/repository', label: 'Repository Search', icon: 'search' },
    isAdmin(u) && { to: '/maintenance', label: 'Maintenance', icon: 'settings' },
    isAdmin(u) && { to: '/courses', label: UNIT.many, icon: 'layers' },
    (canAudit(u) || isAdmin(u)) && { to: isAdmin(u) ? '/admin' : '/admin/audit', match: '/admin', label: 'Administration', icon: 'shield' },
  ].filter(Boolean);
};

const initials = (name) => name.replace(/^(Dr|Prof|Atty|Engr|Mr|Ms|Mrs|Ar)\.\s*/, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

function Sidebar({ user, open, onClose }) {
  const { pathname } = useLocation();
  return (
    <aside className={`sidebar${open ? ' open' : ''}`} aria-label="Main menu">
      <button type="button" className="icon-btn side-close" aria-label="Close menu" onClick={onClose}><Icon name="x" size={20} /></button>
      <div className="profile">
        <div className="avatar" aria-hidden="true">{user.photo ? <img src={user.photo} alt="" /> : initials(user.name)}</div>
        <div className="profile-name">{user.name}</div>
        <div className="profile-line">{user.email}</div>
        <div className="profile-line">{ROLES[user.role].label}</div>
        {user.actingFor && <div className="profile-delegate">Acting as delegate</div>}
      </div>
      <nav className="nav" aria-label="Screens">
        {NAV(user).map((it) => {
          const base = it.match || it.to;
          const active = pathname === base || pathname.startsWith(`${base}/`);
          return <Link key={it.to} to={it.to} onClick={onClose} className={active ? 'active' : undefined} aria-current={active ? 'page' : undefined}><Icon name={it.icon} size={19} strokeWidth={active ? 2.2 : 1.9} /><span>{it.label}</span></Link>;
        })}
      </nav>
      <div className="side-foot">
        <div className="side-links"><Link to="/change-password">Change password</Link><Link to="/privacy">Privacy</Link></div>
        <button type="button" className="logout" onClick={() => signOut()}><Icon name="logout" size={19} strokeWidth={2} />Log out</button>
      </div>
    </aside>
  );
}

function Bell({ user }) {
  const [open, setOpen, ref] = useMenu();
  // Contributors: the Acknowledgement Letters emailed to them. Everyone else: the latest uploads by other people in their scope.
  const q = useQuery(api.notifications, [user.id, user.role]);
  const items = q.data || [];
  const key = `plm-bell-seen-${user.id}`;
  const [seen, setSeen] = useState(() => { try { return localStorage.getItem(key) || ''; } catch { return ''; } });
  const [before, setBefore] = useState(seen); // what was new when the list was opened stays marked while it is open
  const fresh = items.filter((n) => n.ts > seen).length;
  const toggle = () => {
    if (!open && items.length) {
      const latest = items.reduce((m, n) => (n.ts > m ? n.ts : m), seen);
      setBefore(seen); setSeen(latest);
      try { localStorage.setItem(key, latest); } catch { /* ignore */ }
    }
    setOpen(!open);
  };
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="icon-btn" onClick={toggle} aria-label={fresh ? `Notifications, ${fresh} new` : 'Notifications'} aria-expanded={open}>
        <Icon name="bell" size={22} />{fresh > 0 && <span className="bell-dot" />}
      </button>
      {open && (
        <div className="popover" style={{ width: 'min(350px, calc(100vw - 28px))' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--line)', fontWeight: 800, fontSize: 16 }}>Notifications</div>
          <div style={{ maxHeight: 340, overflowY: 'auto' }}>
            {!q.data && !q.error && <Loading rows={3} />}
            {q.error && <div style={{ padding: 20, fontSize: 14, color: 'var(--bad)', textAlign: 'center' }}>Notifications could not be loaded.</div>}
            {q.data && items.length === 0 && <div style={{ padding: 20, fontSize: 14, color: 'var(--muted)', textAlign: 'center' }}>{isContributor(user) ? 'No Acknowledgement Letters yet.' : 'No recent uploads.'}</div>}
            {items.map(({ text, ts, ...r }) => (
              <Link key={r.id} to={`/records/${r.type}/${r.id}`} onClick={() => setOpen(false)} style={{ display: 'block', padding: '11px 18px', borderBottom: '1px solid var(--line)', textDecoration: 'none', color: 'inherit' }}>
                <div style={{ display: 'flex', gap: 8, fontSize: 14, fontWeight: 700 }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{r.title}</span>{ts > before && <span style={{ color: 'var(--bad)' }}>New</span>}</div>
                <div style={{ fontSize: 13, color: 'var(--muted)' }}>{TYPES[r.type].label} · {text}</div>
                <div style={{ fontSize: 13, color: 'var(--muted)' }}>{timeAgo(ts)}</div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// People with repository access search every paper they may see. Contributors search only their own papers (My Submissions).
function TopSearch({ user }) {
  const own = isContributor(user);
  const navigate = useNavigate();
  const toast = useToast();
  const [q, setQ] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (!q.trim()) { toast('Type a title, author or keyword to search.', 'info'); return; }
    navigate(`${own ? '/dashboard' : '/repository'}?q=${encodeURIComponent(q.trim())}`);
    setQ('');
  };
  return (
    <form onSubmit={submit} className="top-search" role="search" aria-label={own ? 'My papers' : 'Repository'}>
      <input className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder={own ? 'Search my papers' : 'Search all papers'} aria-label={own ? 'Search my papers' : 'Search all papers'} />
      <button type="submit" aria-label="Search"><Icon name="search" size={19} strokeWidth={2.2} /></button>
    </form>
  );
}

function Forbidden() {
  const toast = useToast();
  useEffect(() => { toast('You do not have access to that page.', 'error'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Navigate to="/dashboard" replace />;
}

const Whole = ({ children }) => <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div className="sheet" style={{ width: 'min(420px, 92vw)' }}>{children}</div></div>;

export default function Shell() {
  const { user, loading, error, reload } = useAuth();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const mainRef = useRef(null);
  const menuBtn = useRef(null);
  const lookups = useQuery(() => (user ? api.lookups() : Promise.resolve(null)), [user?.id, user?.role]);
  const idleMinutes = lookups.data?.settings.idleMinutes;

  useEffect(() => { setMenuOpen(false); mainRef.current?.scrollTo(0, 0); }, [pathname]);
  useEffect(() => { // phone menu: focus moves in, Esc closes it, focus returns to the menu button
    if (!menuOpen) return undefined;
    document.querySelector('.side-close')?.focus();
    const k = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('keydown', k); menuBtn.current?.focus(); };
  }, [menuOpen]);

  // Sign out after the idle limit. The server enforces the same limit; this only makes the screen follow it.
  useEffect(() => {
    if (!user || !idleMinutes) return undefined;
    let last = Date.now();
    const bump = () => { last = Date.now(); };
    const evs = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'];
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const t = setInterval(() => { if (Date.now() - last > idleMinutes * 60000) { sessionStorage.setItem('plm-idle', '1'); signOut('idle'); } }, 15000);
    return () => { evs.forEach((e) => window.removeEventListener(e, bump)); clearInterval(t); };
  }, [user?.id, idleMinutes]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Whole><Loading rows={4} /></Whole>;
  if (error) return <Whole><ErrorState error={error} onRetry={reload} /></Whole>;
  if (!user) return <Navigate to="/login" replace state={{ from: pathname }} />;
  if (user.mustChangePassword) return <Navigate to="/change-password" replace />;
  if (!canRoute(user, pathname)) return <Forbidden />;
  if (lookups.error) return <Whole><ErrorState error={lookups.error} onRetry={lookups.reload} /></Whole>;
  if (!lookups.data) return <Whole><Loading rows={4} /></Whole>;

  const legacy = !NEW_DESIGN.test(pathname);
  return (
    <div className="shell">
      <Sidebar user={user} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className={`sidebar-overlay${menuOpen ? ' open' : ''}`} onClick={() => setMenuOpen(false)} />
      <div className="main-col">
        <header className="topbar">
          <button ref={menuBtn} type="button" className="icon-btn hamburger" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen}><Icon name="menu" size={23} /></button>
          <Link to="/dashboard" className="brand" aria-label="PLM Research Management System, home"><img src="./plm-seal.png" alt="" /><span className="brand-text">Research Management System<small>Pamantasan ng Lungsod ng Maynila</small></span></Link>
          <TopSearch key={user.id} user={user} />
          <ThemeSwitch />
          <Bell key={`bell-${user.id}`} user={user} />
        </header>
        {user.actingFor && (
          <div role="status" style={{ background: 'var(--soft)', padding: '10px 28px', fontSize: 14, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', flexShrink: 0 }}>
            <Icon name="key" size={16} color="var(--warn)" /><span><strong>Acting as delegate</strong> for {user.actingFor.name}: administrator access until the end of {fmtDate(user.actingFor.until)}. Your actions are recorded in the audit log.</span>
          </div>
        )}
        <main ref={mainRef} className={`main${legacy ? ' legacy' : ''}`} data-theme={legacy ? 'light' : undefined}><LookupProvider value={lookups.data}><Outlet key={`${user.id}-${user.role}`} /></LookupProvider></main>
      </div>
    </div>
  );
}
