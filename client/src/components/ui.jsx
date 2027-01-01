// Shared UI kit. Colors come from theme.css; nothing here names a color directly.
import React, { Suspense, createContext, lazy, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { cleanKeyword, uniqueKeywords } from '../../../shared/text.js';
import { useAction } from '../api/hooks.jsx';

// ─── Icons (one consistent 24px line set) ──────────────────────────────────────
const P = {
  more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
  'book-open': '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  'graduation-cap': '<path d="M22 10v6"/><path d="M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 0 3 3 6 3s6-3 6-3v-5"/>',
  'bar-chart': '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  edit: '<path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  archive: '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v12a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V8"/><line x1="10" y1="12" x2="14" y2="12"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  'chevron-right': '<polyline points="9 18 15 12 9 6"/>', 'chevron-down': '<polyline points="6 9 12 15 18 9"/>', 'chevron-left': '<polyline points="15 18 9 12 15 6"/>',
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 1.5v2.5M12 20v2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M1.5 12H4M20 12h2.5M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="8"/><line x1="12" y1="12" x2="12" y2="16"/>',
  'arrow-up': '<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>',
  'arrow-down': '<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>',
  'arrow-left': '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  export: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><polyline points="9 15 12 18 15 15"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  award: '<circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>',
  menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
  undo: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
};
export const Icon = ({ name, size = 16, color = 'currentColor', strokeWidth = 1.75, style }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
    aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0, ...style }} dangerouslySetInnerHTML={{ __html: P[name] || '' }} />
);

// ─── Status and labels ─────────────────────────────────────────────────────────
// Status is bold colored text, never a filled badge, and always includes the word.
const TONES = { default: 'var(--link)', success: 'var(--good)', funded: 'var(--good)', warning: 'var(--warn)', gold: 'var(--warn)', error: 'var(--bad)', unfunded: 'var(--muted)', muted: 'var(--muted)' };
// `color` is a data color (agenda, journal type): it only tints a small swatch, so the word stays readable on any background.
export const Badge = ({ children, variant = 'default', color, style, title }) => (
  <span title={title} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 700, color: color ? 'var(--text)' : TONES[variant] || TONES.default, ...style }}>
    {color && <span className="swatch" style={{ background: color }} />}{children}
  </span>
);

// ─── Button ────────────────────────────────────────────────────────────────────
const SIZES = { sm: { fontSize: 13, padding: '5px 14px' }, md: { fontSize: 14, padding: '8px 18px' }, lg: { fontSize: 15, padding: '11px 22px' } };
const VARIANTS = {
  primary: { background: 'var(--primary)', color: 'var(--on-primary)', borderColor: 'var(--primary)' },
  secondary: { background: 'transparent', color: 'var(--link)', borderColor: 'var(--link)' },
  ghost: { background: 'transparent', color: 'var(--text)', borderColor: 'var(--control-line)' },
  danger: { background: 'var(--bad)', color: 'var(--card)', borderColor: 'var(--bad)' },
  success: { background: 'var(--good)', color: 'var(--card)', borderColor: 'var(--good)' },
  link: { background: 'transparent', color: 'var(--link)', borderColor: 'transparent', padding: '4px 6px' },
};
export const Btn = ({ children, variant = 'primary', size = 'md', icon, onClick, disabled: off, busy, type = 'button', style, title, to, ...rest }) => {
  const disabled = off || busy;
  const st = { display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'inherit', fontWeight: 700, cursor: disabled ? 'not-allowed' : 'pointer', borderRadius: 999, borderWidth: 1.5, borderStyle: 'solid',
    whiteSpace: 'nowrap', textDecoration: 'none', ...SIZES[size], ...VARIANTS[variant], opacity: disabled ? 0.55 : 1, ...style };
  const inner = <>{busy ? <span className="spinner" aria-hidden="true" /> : icon && <Icon name={icon} size={14} />}{children}</>;
  if (to) return <Link to={to} className="btn" style={st} title={title} {...rest}>{inner}</Link>;
  return <button type={type} className="btn" onClick={onClick} disabled={disabled} aria-busy={busy || undefined} style={st} title={title} {...rest}>{inner}</button>;
};
export const IconBtn = ({ icon, label, onClick, color, to, disabled }) => {
  const props = { className: 'icon-act', title: label, 'aria-label': label, style: color && { color } };
  return to ? <Link to={to} {...props}><Icon name={icon} size={17} strokeWidth={2} /></Link>
    : <button type="button" onClick={onClick} disabled={disabled} {...props}><Icon name={icon} size={17} strokeWidth={2} /></button>;
};

// Menu colors by what the action does: blue opens or edits, amber needs care, green turns on, red turns off or removes.
const ACTION_COLOR = { edit: '--link', eye: '--link', 'file-text': '--link', key: '--warn', layers: '--warn', sliders: '--warn', undo: '--warn', archive: '--warn', check: '--good', lock: '--bad', x: '--bad' };
// The three-dot button of a table row. `items`: { icon, label, onClick or to, disabled }; false items are skipped.
// The menu is drawn outside the table, so a scrolling table never cuts it off.
export const ActionMenu = ({ label, items }) => {
  const [at, setAt] = useState(null);
  const btn = useRef(null);
  const menu = useRef(null);
  const list = items.filter(Boolean);
  const close = (refocus) => { setAt(null); if (refocus) btn.current?.focus(); };
  const toggle = () => {
    if (at) { close(); return; }
    const r = btn.current.getBoundingClientRect();
    const height = list.length * 42 + 14;
    const up = r.bottom + height + 8 > window.innerHeight && r.top > height;
    setAt({ right: Math.max(8, document.documentElement.clientWidth - r.right), top: up ? r.top - height - 4 : r.bottom + 4 });
  };
  useEffect(() => {
    if (!at) return undefined;
    menu.current?.querySelector('[role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true });
    const away = (e) => { if (!menu.current?.contains(e.target) && !btn.current?.contains(e.target)) setAt(null); };
    const gone = () => setAt(null);
    document.addEventListener('mousedown', away);
    window.addEventListener('scroll', gone, true);
    window.addEventListener('resize', gone);
    return () => { document.removeEventListener('mousedown', away); window.removeEventListener('scroll', gone, true); window.removeEventListener('resize', gone); };
  }, [at]);
  const onKeyDown = (e) => {
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close(true); return; }
    const move = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const all = [...menu.current.querySelectorAll('[role="menuitem"]:not(:disabled)')];
    all[(all.indexOf(document.activeElement) + move + all.length) % all.length]?.focus();
  };
  if (!list.length) return null;
  const theme = btn.current?.closest('[data-theme]');
  return (
    <div className="row-actions">
      <button ref={btn} type="button" className="icon-act" aria-label={label} title="Actions" aria-haspopup="menu" aria-expanded={!!at} onClick={toggle}><Icon name="more" size={20} strokeWidth={2.4} /></button>
      {at && createPortal(
        <div ref={menu} role="menu" aria-label={label} className="act-menu" style={at} onKeyDown={onKeyDown}>
          {list.map((i) => {
            const props = { role: 'menuitem', style: { color: `var(${ACTION_COLOR[i.icon] || '--text'})` } };
            const inner = <><Icon name={i.icon} size={17} strokeWidth={2} />{i.label}</>;
            return i.to ? <Link key={i.label} {...props} to={i.to} onClick={() => close()}>{inner}</Link>
              : <button key={i.label} {...props} type="button" disabled={i.disabled} onClick={() => { close(true); i.onClick(); }}>{inner}</button>;
          })}
        </div>, theme && theme !== document.documentElement ? theme : document.body)}
    </div>
  );
};

// ─── Inputs ────────────────────────────────────────────────────────────────────
const inputStyle = { width: '100%', fontFamily: 'inherit', fontSize: 14, color: 'var(--text)', background: 'var(--card)', border: '1.5px solid var(--control-line)', borderRadius: 'var(--radius-field)', padding: '8px 12px', boxSizing: 'border-box' };
const ring = (error) => ({ borderColor: error ? 'var(--bad)' : 'var(--control-line)' });

export const FormField = ({ label, required, error, hint, note, children, style }) => {
  const id = useId();
  const child = React.isValidElement(children) ? React.cloneElement(children, { id, 'aria-invalid': !!error || undefined, 'aria-describedby': error ? `${id}-e` : undefined }) : children;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, ...style }}>
      {label && <label htmlFor={id} style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{label}{required && <span style={{ color: 'var(--bad)', marginLeft: 2 }} aria-hidden="true">*</span>}</label>}
      {child}
      {note}
      {hint && !error && <span style={{ fontSize: 13, color: 'var(--muted)' }}>{hint}</span>}
      {error && <span id={`${id}-e`} role="alert" style={{ fontSize: 13, fontWeight: 600, color: 'var(--bad)' }}>{error}</span>}
    </div>
  );
};

export const Input = ({ value, onChange, placeholder, type = 'text', error, readOnly, disabled, prefix, ...rest }) => (
  <div style={{ position: 'relative' }}>
    {prefix && <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)', fontSize: 13 }}>{prefix}</span>}
    <input className="field" type={type} value={value ?? ''} onChange={(e) => onChange && onChange(e.target.value)} placeholder={placeholder} readOnly={readOnly} disabled={disabled}
      style={{ ...inputStyle, paddingLeft: prefix ? 44 : 12, ...ring(error), background: readOnly || disabled ? 'var(--soft)' : 'var(--card)' }} {...rest} />
  </div>
);

export const Select = ({ value, onChange, options, placeholder, error, disabled, ...rest }) => (
  <div style={{ position: 'relative' }}>
    <select className="field" value={value ?? ''} onChange={(e) => onChange(e.target.value)} disabled={disabled}
      style={{ ...inputStyle, appearance: 'none', paddingRight: 32, cursor: disabled ? 'not-allowed' : 'pointer', ...ring(error), background: disabled ? 'var(--soft)' : 'var(--card)' }} {...rest}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
    </select>
    <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: 'var(--muted)' }}><Icon name="chevron-down" size={14} /></span>
  </div>
);

export const Textarea = ({ value, onChange, placeholder, rows = 3, error, ...rest }) => (
  <textarea className="field" value={value ?? ''} onChange={(e) => onChange(e.target.value)} rows={rows} placeholder={placeholder}
    style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.5, ...ring(error) }} {...rest} />
);

// Rounded filter pill. It turns solid when a choice is made, and the choice itself is always shown as text.
export const FilterSelect = ({ value, onChange, options, placeholder, label, style, disabled }) => (
  <select className={`field filter-select${value ? ' on' : ''}`} aria-label={label || placeholder} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} style={style}>
    {placeholder && <option value="">{placeholder}</option>}
    {options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
  </select>
);

// The Filters button and its menu. With `inline`, wide screens show the filters beside the search box instead of the button.
export const FilterMenu = ({ count, inline, children }) => {
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const menu = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const floating = () => getComputedStyle(menu.current).position === 'absolute'; // on phones it is part of the page, so it stays open
    const away = (e) => { if (!menu.current.contains(e.target) && !button.current.contains(e.target) && floating()) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') { setOpen(false); button.current.focus(); } };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <>
      <button ref={button} type="button" className={`pill filter-btn${count ? ' on' : ''}${inline ? ' inline' : ''}`} aria-expanded={open} aria-controls="more-filters" onClick={() => setOpen(!open)}><Icon name="sliders" size={15} />{count ? `Filters (${count})` : 'Filters'}</button>
      <div ref={menu} id="more-filters" role="group" aria-label="Filters" className={`more-filters${open ? ' open' : ''}${inline ? ' inline' : ''}`}>{children}</div>
    </>
  );
};

export const SearchInput = ({ value, onChange, placeholder, style, size = 13, ...rest }) => (
  <div style={{ position: 'relative', ...style }}>
    <Icon name="search" size={size + 1} color="var(--muted)" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
    <input className="field" type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
      style={{ width: '100%', padding: '7px 14px 7px 36px', border: '1.5px solid var(--control-line)', borderRadius: 999, fontSize: size, color: 'var(--text)', boxSizing: 'border-box', background: 'var(--card)' }} {...rest} />
  </div>
);

// Multi-select checkbox dropdown with a filter box and removable chips.
export const MultiSelect = ({ value = [], onChange, options, placeholder, error, disabled, id }) => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef(null);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const label = (v) => options.find((o) => o.value === v)?.label || v;
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));
  return (
    <div ref={ref} style={{ position: 'relative' }} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button id={id} type="button" disabled={disabled} onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="listbox" className="field"
        style={{ ...inputStyle, textAlign: 'left', cursor: disabled ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, ...ring(error), background: disabled ? 'var(--soft)' : 'var(--card)' }}>
        <span style={{ color: value.length ? 'var(--text)' : 'var(--muted)', fontSize: 14 }}>{value.length ? `${value.length} selected` : placeholder}</span>
        <Icon name="chevron-down" size={14} color="var(--muted)" />
      </button>
      {value.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
          {value.map((v) => (
            <span key={v} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'var(--soft)', color: 'var(--link)', borderRadius: 4, padding: '2px 4px 2px 8px', fontSize: 13, fontWeight: 500 }}>
              {label(v)}
              {!disabled && <button type="button" aria-label={`Remove ${label(v)}`} onClick={() => toggle(v)} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', padding: 2, color: 'var(--link)' }}><Icon name="x" size={12} /></button>}
            </span>
          ))}
        </div>
      )}
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, background: 'var(--card)', border: '1.5px solid var(--control-line)', borderRadius: 'var(--radius-field)', boxShadow: 'var(--shadow)', zIndex: 200 }}>
          <div style={{ padding: 8, borderBottom: '1px solid var(--line)' }}><SearchInput value={q} onChange={setQ} placeholder="Filter list…" autoFocus /></div>
          <div role="listbox" aria-multiselectable="true" style={{ maxHeight: 200, overflowY: 'auto' }}>
            {shown.length === 0 && <div style={{ padding: '10px 12px', fontSize: 13, color: 'var(--muted)' }}>No matches</div>}
            {shown.map((o) => (
              <label key={o.value} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', cursor: 'pointer', fontSize: 14 }}>
                <input type="checkbox" checked={value.includes(o.value)} onChange={() => toggle(o.value)} style={{ accentColor: 'var(--primary)' }} />
                {o.label}
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// Tag input: each tag is a removable chip; typing lists matching saved tags (`suggestions`, already most-used first).
// Enter or comma adds the typed text; half-typed text is added when the field loses focus, so it is never silently lost.
export const TagInput = ({ value = [], onChange, suggestions, max, maxLength, placeholder, id, ...rest }) => {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(-1); // highlighted suggestion (arrow keys)
  const full = value.length >= max;
  const term = cleanKeyword(q).toLowerCase();
  const have = new Set(value.map((v) => v.toLowerCase()));
  const matches = term && !full ? suggestions.filter((s) => s.name.toLowerCase().includes(term) && !have.has(s.name.toLowerCase())).slice(0, 8) : [];
  const shown = open && matches.length > 0;
  const add = (names) => {
    const saved = (n) => suggestions.find((s) => s.name.toLowerCase() === cleanKeyword(n).toLowerCase())?.name; // keep the saved spelling
    const next = uniqueKeywords([...value, ...names.map((n) => saved(n) || cleanKeyword(n).slice(0, maxLength))]);
    if (next.length !== value.length) onChange(next.slice(0, max));
    setQ(''); setHi(-1);
  };
  const keyDown = (e) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add([shown && matches[hi] ? matches[hi].name : q]); } // never submits the form
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (shown) { e.preventDefault(); setHi((i) => (e.key === 'ArrowDown' ? (i + 1) % matches.length : (i <= 0 ? matches.length : i) - 1)); } }
    else if (e.key === 'Escape') { if (shown) { e.stopPropagation(); setOpen(false); } } // do not also close the drawer
    else if (e.key === 'Backspace' && !q && value.length) onChange(value.slice(0, -1));
  };
  const typed = (v) => {
    setOpen(true); setHi(-1);
    if (v.includes(',')) add(v.split(',')); // some phone keyboards send no keydown for the comma
    else setQ(v.slice(0, maxLength));
  };
  return (
    <div>
      <div style={{ position: 'relative' }}>
        <input id={id} className="field" value={q} readOnly={full} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={shown} aria-controls={`${id}-list`}
          aria-activedescendant={shown && hi >= 0 ? `${id}-o${hi}` : undefined} placeholder={full ? `Maximum of ${max} keywords reached` : placeholder}
          onChange={(e) => typed(e.target.value)} onKeyDown={keyDown} onFocus={() => setOpen(true)} onBlur={() => { setOpen(false); if (term) add([q]); }}
          onPaste={(e) => { const text = e.clipboardData.getData('text'); if (/[,\n]/.test(text)) { e.preventDefault(); add((q + text).split(/[,\n]/)); } }}
          style={{ ...inputStyle, ...ring(rest['aria-invalid']), background: full ? 'var(--soft)' : 'var(--card)' }} {...rest} />
        {shown && (
          <div id={`${id}-list`} role="listbox" style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, background: 'var(--card)', border: '1.5px solid var(--control-line)', borderRadius: 'var(--radius-field)', boxShadow: 'var(--shadow)', zIndex: 200, maxHeight: 220, overflowY: 'auto' }}>
            {matches.map((s, i) => (
              <div key={s.name} id={`${id}-o${i}`} role="option" aria-selected={i === hi} onMouseEnter={() => setHi(i)} onMouseDown={(e) => { e.preventDefault(); add([s.name]); }}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 12px', cursor: 'pointer', fontSize: 14, background: i === hi ? 'var(--soft)' : 'var(--card)' }}>
                <span>{s.name}</span><span style={{ fontSize: 13, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{s.uses} use{s.uses === 1 ? '' : 's'}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      {value.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
          {value.map((v) => (
            <span key={v} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'var(--soft)', color: 'var(--link)', borderRadius: 4, padding: '2px 4px 2px 8px', fontSize: 13, fontWeight: 500 }}>
              {v}
              <button type="button" aria-label={`Remove ${v}`} onMouseDown={(e) => e.preventDefault()} onClick={() => onChange(value.filter((x) => x !== v))} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', padding: 2, color: 'var(--link)' }}><Icon name="x" size={12} /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

// ─── Modal & Drawer (Esc closes; focus moves in) ───────────────────────────────
function useOverlay(isOpen, onClose) {
  const ref = useRef(null);
  useEffect(() => {
    if (!isOpen) return undefined;
    const prev = document.activeElement;
    document.body.style.overflow = 'hidden';
    const first = ref.current?.querySelector('input:not([type=hidden]):not([disabled]), select, textarea, button.field');
    (first || ref.current)?.focus();
    const k = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    return () => { document.body.style.overflow = ''; document.removeEventListener('keydown', k); prev?.focus?.(); };
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  return ref;
}

export const Modal = ({ isOpen, onClose, title, children, footer, width = 480 }) => {
  const ref = useOverlay(isOpen, onClose);
  if (!isOpen) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
      <div style={{ position: 'absolute', inset: 0, background: 'var(--backdrop)' }} onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} style={{ position: 'relative', background: 'var(--card)', borderRadius: 'var(--radius-card)', width, maxWidth: '100%', boxShadow: 'var(--shadow)', display: 'flex', flexDirection: 'column', maxHeight: '90vh', outline: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 24px', borderBottom: '1px solid var(--line)' }}>
          <h3 style={{ fontSize: 17, fontWeight: 600 }}>{title}</h3>
          <IconBtn icon="x" label="Close" onClick={onClose} />
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>{children}</div>
        {footer && <div style={{ padding: '14px 24px', borderTop: '1px solid var(--line)', display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>{footer}</div>}
      </div>
    </div>
  );
};

export const Drawer = ({ isOpen, onClose, title, children, footer, width = 520 }) => {
  const ref = useOverlay(isOpen, onClose);
  return (
    <>
      <div style={{ position: 'fixed', inset: 0, background: 'var(--backdrop)', zIndex: 1000, opacity: isOpen ? 1 : 0, pointerEvents: isOpen ? 'auto' : 'none', transition: 'opacity 0.2s' }} onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} aria-hidden={!isOpen} tabIndex={-1}
        style={{ position: 'fixed', top: 0, right: 0, bottom: 0, width: `min(${width}px, 100vw)`, background: 'var(--card)', zIndex: 1001, display: 'flex', flexDirection: 'column', boxShadow: 'var(--shadow)',
          transform: isOpen ? 'translateX(0)' : 'translateX(100%)', visibility: isOpen ? 'visible' : 'hidden', transition: 'transform 0.25s cubic-bezier(0.4,0,0.2,1), visibility 0.25s', outline: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 24px', borderBottom: '1px solid var(--line)', flexShrink: 0 }}>
          <h3 style={{ fontSize: 17, fontWeight: 600 }}>{title}</h3>
          <IconBtn icon="x" label="Close" onClick={onClose} />
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>{isOpen && children}</div>
        {footer && <div style={{ padding: '14px 24px', borderTop: '1px solid var(--line)', display: 'flex', gap: 8, justifyContent: 'flex-end', flexShrink: 0, background: 'var(--card)' }}>{footer}</div>}
      </div>
    </>
  );
};

// ─── Toasts ────────────────────────────────────────────────────────────────────
const ToastCtx = createContext(() => {});
// Messages are plain text: no box and no icon. The first words are bold and say what it is, so nothing depends on color.
const TONE = { success: ['var(--good)', 'Done.'], error: ['var(--bad)', 'Error.'], warning: ['var(--warn)', 'Please check.'], info: ['var(--text)', 'Note.'] };
export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const remove = (id) => setToasts((p) => p.filter((t) => t.id !== id));
  const toast = useCallback((message, type = 'info', ms = 4000) => {
    const id = Date.now() + Math.random();
    setToasts((p) => [...p, { id, message, type }]);
    setTimeout(() => remove(id), ms);
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div aria-live="polite" style={{ position: 'fixed', bottom: 84, right: 20, left: 20, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, zIndex: 9999, pointerEvents: 'none' }}>
        {toasts.map((t) => {
          const lead = ['error', 'warning'].includes(t.type) && TONE[t.type][1];
          return (
            <div key={t.id} role="status" style={{ pointerEvents: 'auto', display: 'flex', alignItems: 'flex-start', gap: 10, background: 'var(--text)', color: 'var(--card)', borderRadius: 'var(--radius-field)', padding: '12px 16px', boxShadow: 'var(--shadow)', minWidth: 260, maxWidth: 400 }}>
              <div style={{ flex: 1, fontSize: 14, fontWeight: 600, lineHeight: 1.4 }}>{lead && <strong style={{ fontWeight: 800 }}>{lead} </strong>}{t.message}</div>
              <button type="button" aria-label="Dismiss" onClick={() => remove(t.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', display: 'flex', padding: 3 }}><Icon name="x" size={14} /></button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
};
export const useToast = () => useContext(ToastCtx);

// ─── Cards, headers, states ────────────────────────────────────────────────────
export const Card = ({ children, style, pad = true, ...rest }) => <div style={{ background: 'var(--card)', borderRadius: 'var(--radius-card)', padding: pad ? '20px 22px' : 0, minWidth: 0, ...style }} {...rest}>{children}</div>;
export const CardTitle = ({ title, sub, right }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 14 }}>
    <div><h2 style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.35 }}>{title}</h2>{sub && <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 1 }}>{sub}</div>}</div>{right}
  </div>
);

export const EmptyState = ({ icon = 'layers', title, desc, action }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '56px 24px', gap: 12, color: 'var(--muted)', textAlign: 'center' }}>
    {icon && <Icon name={icon} size={30} color="var(--muted)" />}
    <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text)' }}>{title}</div>
    {desc && <div style={{ fontSize: 14, maxWidth: 360, lineHeight: 1.5 }}>{desc}</div>}
    {action}
  </div>
);

// ─── Loading and error states ──────────────────────────────────────────────────
export const Loading = ({ label = 'Loading…' }) => <div role="status" className="loading"><span className="spinner" aria-hidden="true" />{label}</div>;
// The whole window while the app starts. index.html shows the same thing before this file has loaded.
export const Splash = () => <div className="splash" role="status"><img src="./plm-seal.webp" alt="" /><span className="loading"><span className="spinner" aria-hidden="true" />Loading…</span></div>;
export const ErrorState = ({ error, onRetry, action }) => {
  const title = { 403: 'No access', 404: 'Not found' }[error.status] || 'This could not be loaded';
  return <div role="alert"><EmptyState icon={null} title={title} desc={error.message || 'Something went wrong. Please try again.'} action={action || (onRetry && ![403, 404].includes(error.status) && <Btn variant="secondary" icon="undo" onClick={onRetry}>Try again</Btn>)} /></div>;
};
// Shows the right state for a useQuery result. While newer data loads, the current rows stay visible but dimmed.
export const Async = ({ q, children }) => {
  if (q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data) return <Loading />;
  return <div aria-busy={q.loading} style={{ opacity: q.loading ? 0.6 : 1, transition: 'opacity .15s' }}>{children(q.data)}</div>;
};
export const Alert = ({ children, tone = 'error', title = TONE[tone][1], style }) => (
  <p role={tone === 'error' ? 'alert' : 'status'} style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--text)', ...style }}><strong style={{ fontWeight: 800, color: TONE[tone][0] }}>{title}</strong> {children}</p>
);

export const BackLink = ({ to, label }) => <Link to={to} className="back-link"><Icon name="arrow-left" size={14} />{label}</Link>;
export const ADMIN_BACK = { to: '/admin', label: 'Administration' };

// A page card: title and buttons on top, then an optional row of filters, then the content.
export const Sheet = ({ title, sub, back, actions, tools, children, style }) => (
  <div className="sheet" style={style}>
    <div className="sheet-head">
      <div style={{ minWidth: 0 }}>{back && <BackLink {...back} />}<h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {actions && <div className="sheet-actions">{actions}</div>}
    </div>
    {tools ? <div className="sheet-tools"><div className="sheet-filters">{tools}</div></div> : <div style={{ height: 16 }} />}
    {children}
  </div>
);

// Stays open with a busy button until the action finishes; a failure is shown and the dialog stays open.
export const ConfirmModal = ({ isOpen, onClose, onConfirm, title, message, confirmLabel = 'Confirm', danger = true }) => {
  const [busy, run] = useAction();
  const toast = useToast();
  const go = () => run(async () => { try { await onConfirm(); onClose(); } catch (e) { toast(e.message, 'error'); } });
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} width={420}
      footer={<><Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn variant={danger ? 'danger' : 'primary'} busy={busy} onClick={go}>{confirmLabel}</Btn></>}>
      <p style={{ fontSize: 15, lineHeight: 1.6 }}>{message}</p>
    </Modal>
  );
};

// Text tabs with an orange underline on the active one. Items: { id, label, to?, count? }. Tabs either open a page (`to`) or narrow the list below them.
export const Tabs = ({ items, active, onChange, label }) => {
  const inner = (t) => <>{t.label}{t.count !== undefined && <span className="tab-count">{t.count}</span>}</>;
  return (
    <nav className="tabs" aria-label={label}>
      {items.map((t) => {
        const on = t.id === active;
        return t.to ? <Link key={t.id} to={t.to} className="tab" aria-current={on ? 'page' : undefined}>{inner(t)}</Link>
          : <button key={t.id} type="button" className="tab" aria-pressed={on} onClick={() => onChange(t.id)}>{inner(t)}</button>;
      })}
    </nav>
  );
};

// Round page numbers, centered below the card.
export const Pager = ({ total, page, pageSize, onPage, onSize }) => {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  return (
    <div className="pager">
      <span>Showing {from}–{Math.min(page * pageSize, total)} of {total}</span>
      <nav className="pager-nums" aria-label="Pages">
        <button type="button" className="page-no" aria-label="Previous page" disabled={page === 1} onClick={() => onPage(page - 1)}><Icon name="chevron-left" size={18} /></button>
        {nums.map((n, i) => (
          <React.Fragment key={n}>
            {i > 0 && n - nums[i - 1] > 1 && <span aria-hidden="true">…</span>}
            <button type="button" className="page-no" aria-label={`Page ${n}`} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n}</button>
          </React.Fragment>
        ))}
        <button type="button" className="page-no" aria-label="Next page" disabled={page === pages} onClick={() => onPage(page + 1)}><Icon name="chevron-right" size={18} /></button>
      </nav>
      <span className="pager-size">{onSize && <FilterSelect label="Rows per page" value={pageSize} onChange={(v) => onSize(+v)} options={[10, 20, 50].map((n) => ({ value: n, label: `${n} per page` }))} />}</span>
    </div>
  );
};

// Charts load on first use (components/Chart.jsx), so screens without one do not download the chart library.
const LazyChart = lazy(() => import('./Chart.jsx'));
export const ChartCanvas = ({ height = 220, ...props }) => <Suspense fallback={<div style={{ height }} />}><LazyChart height={height} {...props} /></Suspense>;
