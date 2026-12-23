// Courses (administrator only): deactivate a course, then merge or split everything that is still linked to it:
// papers, faculty, students, programs, offices and coordinator accounts.
// Merge = everything goes to one active course. Split = each item can go somewhere different. Both end in a preview + confirm step.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Async, Badge, Btn, Card, CardTitle, ConfirmModal, EmptyState, FilterSelect, FormField, Modal, PageHeader, Select, useToast } from '../components/ui.jsx';
import { courses, masters } from '../api/index.js';
import { useAction, useLookups, useQuery } from '../api/hooks.jsx';
import { PROGRAM, TYPES, UNIT } from '../../../shared/schema.js';

const GROUPS = [
  ['programs', 'Programs', 'program'], ['papers', 'Papers', 'paper'], ['faculty', 'Faculty', 'faculty member'],
  ['students', 'Students', 'student'], ['offices', 'Offices', 'office'], ['coordinators', 'Coordinator accounts', 'coordinator account'],
];
const LABEL = Object.fromEntries(GROUPS.map(([k, label]) => [k, label]));
const linkedCount = (c) => GROUPS.reduce((n, [k]) => n + c.counts[k], 0);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const box = { border: '1px solid #D9DEE4', borderRadius: 8 };

export default function Courses() {
  const toast = useToast();
  const [show, setShow] = useState('');
  const [dlg, setDlg] = useState(null); // { course, mode }
  const [toggle, setToggle] = useState(null); // course whose status is about to change
  const q = useQuery(courses.list);
  const all = q.data || [];
  const deactivated = all.filter((c) => c.active === false);
  const list = all.filter((c) => !show || (show === 'off') === (c.active === false));
  const open = (course, mode) => setDlg({ course, mode });
  const apply = async () => {
    const active = toggle.active === false;
    await masters.update('colleges', toggle.id, { active });
    toast(`${toggle.abbr} ${active ? 'reactivated' : 'deactivated'}.`, 'success');
  };

  return (
    <div className="page">
      <PageHeader title={UNIT.many} subtitle={`Deactivate a ${UNIT.lower}, then merge or split its papers, people, programs and offices into active ${UNIT.lowerMany}. Every change is previewed first.`} />

      <div className="filter-bar">
        <FilterSelect value={show} onChange={setShow} placeholder={`All ${UNIT.lowerMany}`} options={[{ value: 'on', label: 'Active only' }, { value: 'off', label: 'Deactivated only' }]} />
        {q.data && <span style={{ marginLeft: 'auto', fontSize: 13, color: '#5C6B7A' }}>{all.length - deactivated.length} active · {deactivated.length} deactivated</span>}
      </div>

      <Card pad={false} style={{ overflow: 'hidden', marginBottom: 20 }}>
        <Async q={q}>{() => (list.length === 0 ? <EmptyState icon="layers" title={`No ${UNIT.lowerMany} to show`} desc={show ? 'Choose another filter.' : `Add a ${UNIT.lower} in Maintenance.`} /> : <>
          <div className="tbl-wrap"><table className="tbl">
            <caption style={{ position: 'absolute', left: -9999 }}>{UNIT.many}</caption>
            <thead><tr><th>Code</th><th>{UNIT.one}</th><th>Status</th><th className="num">Papers</th><th className="num">Via office</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
            <tbody>{list.map((c) => {
              const off = c.active === false;
              return (
                <tr key={c.id} style={off ? { opacity: 0.85 } : undefined}>
                  <td style={{ fontWeight: 600 }}>{c.abbr}</td>
                  <td style={{ minWidth: 200 }}>{c.name}</td>
                  <td><Badge variant={off ? 'muted' : 'success'}>{off ? 'Deactivated' : 'Active'}</Badge></td>
                  <td className="num">{c.counts.papers}</td>
                  <td className="num" style={{ color: '#5C6B7A' }}>{c.counts.viaOffice || '—'}</td>
                  <td><div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                    {off && linkedCount(c) > 0 && <><Btn size="sm" icon="layers" onClick={() => open(c, 'merge')}>Merge</Btn><Btn size="sm" variant="secondary" icon="sliders" onClick={() => open(c, 'split')}>Split</Btn></>}
                    <Btn size="sm" variant="ghost" icon={off ? 'check' : 'lock'} onClick={() => setToggle(c)}>{off ? 'Reactivate' : 'Deactivate'}</Btn>
                  </div></td>
                </tr>);
            })}</tbody></table></div>
          <div style={{ padding: '10px 18px', fontSize: 12.5, color: '#5C6B7A', borderTop: '1px solid #F0F2F4' }}>“Papers” are classified by {UNIT.lower}. “Via office” counts Employee Research of an attached office; it follows its office.</div>
        </>)}</Async>
      </Card>

      {q.data && deactivated.length === 0 && <Card pad={false}><EmptyState icon="layers" title={`No deactivated ${UNIT.lowerMany}`} desc={`Deactivate a ${UNIT.lower} above to move what is linked to it.`} /></Card>}
      {deactivated.map((c) => <Deactivated key={c.id} course={c} onOpen={open} />)}

      {dlg && <ReassignModal key={`${dlg.course.id}-${dlg.mode}`} course={dlg.course} mode={dlg.mode} onClose={() => setDlg(null)} />}
      <ConfirmModal isOpen={!!toggle} onClose={() => setToggle(null)} danger={toggle?.active !== false} confirmLabel={toggle?.active === false ? 'Reactivate' : 'Deactivate'} title={`${toggle?.active === false ? 'Reactivate' : 'Deactivate'} ${toggle?.abbr || ''}`}
        message={toggle?.active === false ? `Reactivate ${toggle?.abbr}? It will appear in new-record dropdowns again.` : `Deactivate ${toggle?.abbr}? It disappears from new-record dropdowns and no new paper can be added to it. What is linked to it stays where it is until you merge or split it here.`}
        onConfirm={apply} />
    </div>
  );
}

function Deactivated({ course: c, onOpen }) {
  const q = useQuery(() => courses.linked(c.id), [c.id]);
  const total = linkedCount(c);
  return (
    <Card style={{ marginBottom: 16 }}>
      <CardTitle title={`${c.abbr} — ${c.name}`} sub={`Deactivated · ${total ? 'still has linked items' : 'nothing is linked to it'}`}
        right={total > 0 && <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Btn size="sm" icon="layers" onClick={() => onOpen(c, 'merge')}>Merge all…</Btn><Btn size="sm" variant="secondary" icon="sliders" onClick={() => onOpen(c, 'split')}>Split…</Btn></span>} />
      {total === 0 ? <p style={{ fontSize: 14, color: '#5C6B7A' }}>Everything has been moved out of this {UNIT.lower}.</p> : <>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          {GROUPS.map(([k, label]) => <span key={k} style={{ ...box, background: '#F7F8FA', padding: '5px 12px', fontSize: 13 }}>{label}: <strong>{c.counts[k]}</strong></span>)}
        </div>
        {c.counts.papers > 0 && <Async q={q} rows={4}>{({ papers }) => (
          <div className="tbl-wrap" style={{ maxHeight: 300, overflowY: 'auto' }}><table className="tbl">
            <thead><tr><th>ID</th><th>Title</th><th>Type</th><th>Authors</th><th>{PROGRAM}</th></tr></thead>
            <tbody>{papers.map((r) => (
              <tr key={r.id}>
                <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{r.id}</td>
                <td style={{ maxWidth: 360 }}><Link to={`/records/${r.type}/${r.id}`} className="clip" style={{ display: 'block', color: '#1F2933', textDecoration: 'none', fontWeight: 500 }}>{r.name}</Link></td>
                <td><Badge color={TYPES[r.type].color}>{TYPES[r.type].singular}</Badge></td>
                <td style={{ fontSize: 13, color: '#5C6B7A', maxWidth: 220 }}><span className="clip" style={{ display: 'block', maxWidth: 220 }}>{r.authors}</span></td>
                <td style={{ fontSize: 13 }}>{r.programCode || '—'}</td>
              </tr>))}</tbody></table></div>)}</Async>}
      </>}
    </Card>
  );
}

function ReassignModal({ course, mode, onClose }) {
  const q = useQuery(() => courses.linked(course.id), [course.id]);
  if (!q.data) return <Modal isOpen onClose={onClose} width={940} title={`${mode === 'merge' ? 'Merge' : 'Split'} ${course.abbr}`}><Async q={q} /></Modal>;
  return <Reassign linked={q.data} course={course} mode={mode} onClose={onClose} />;
}

// Special destinations beside a course
const DEACTIVATE = '#deactivate';
const DETACH = '#detach';

// Two steps: choose where everything goes, then review the result and confirm.
function Reassign({ linked, course, mode, onClose }) {
  const db = useLookups();
  const toast = useToast();
  const [busy, run] = useAction();
  const groups = GROUPS.filter(([k]) => linked[k].length);
  const targets = db.colleges.filter((c) => c.active !== false && c.id !== course.id).sort((a, b) => a.abbr.localeCompare(b.abbr));
  const [plan, setPlan] = useState(null); // the server's preview; null = still choosing
  const [err, setErr] = useState('');
  const [merge, setMerge] = useState({ college: '', programs: 'move', program: '', coordinators: '' });
  const [assign, setAssign] = useState({}); // split: { group: { id: { to, program } } }
  const [tab, setTab] = useState(groups[0][0]);

  const programTarget = (id) => (mode === 'merge' ? merge.programs === 'move' && merge.college : assign.programs?.[id]?.to);
  // Programs a paper or student may have in course `cid`: its active programs, plus any that move there now.
  const programsOf = (cid) => [
    ...db.courses.filter((p) => p.college === cid && p.active !== false).map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` })),
    ...linked.programs.filter((p) => programTarget(p.id) === cid).map((p) => ({ value: p.id, label: `${p.name} (moving too)` })),
  ];
  const keeps = (item, cid) => !!item.program && programTarget(item.program) === cid;

  const buildMoves = () => Object.fromEntries(groups.map(([g]) => [g, linked[g].flatMap((item) => {
    const id = item.id;
    let to; let program;
    if (mode === 'merge') {
      to = g === 'coordinators' && merge.coordinators === DEACTIVATE ? DEACTIVATE : g === 'programs' && merge.programs === 'stay' ? '' : merge.college;
      program = merge.program;
    } else ({ to, program } = assign[g]?.[id] || {});
    if (!to) return [];
    if (to === DEACTIVATE) return [{ id, deactivate: true }];
    if (to === DETACH) return [{ id, detach: true }];
    if (!item.needsProgram) return [{ id, college: to }];
    return [{ id, college: to, program: program || (keeps(item, to) ? item.program : '') }];
  })]));

  const toPreview = () => run(async () => {
    const moves = buildMoves();
    if (mode === 'merge' && !merge.college) { setErr(`Choose the ${UNIT.lower} that will receive everything.`); return; }
    if (mode === 'merge' && linked.coordinators.length && !merge.coordinators) { setErr('Choose what happens to the coordinator account.'); return; }
    const bad = [...(moves.papers || []).map((m) => ['papers', m]), ...(moves.students || []).map((m) => ['students', m])].find(([g, m]) => linked[g].find((x) => x.id === m.id).needsProgram && !m.program);
    if (bad) {
      setErr(`“${linked[bad[0]].find((x) => x.id === bad[1].id).name}” needs a ${PROGRAM.toLowerCase()} in its new ${UNIT.lower}. Choose one, or move its current program too.`);
      if (mode === 'split') setTab(bad[0]);
      return;
    }
    try { const body = { mode, moves }; setPlan({ body, ...(await courses.preview(course.id, body)) }); setErr(''); } catch (e) { setErr(e.message); }
  });
  const confirm = () => run(async () => {
    try { const res = await courses.confirm(course.id, plan.body); toast(`Moved out of ${course.abbr}: ${res.summary}.`, 'success'); onClose(); } catch (e) { setErr(e.message); }
  });

  const extra = (g) => (g === 'coordinators' ? [{ value: DEACTIVATE, label: 'Deactivate the account' }] : g === 'offices' ? [{ value: DETACH, label: `No ${UNIT.lower} (keep the office only)` }] : []);
  const courseSelect = (value, onChange, label, more = []) => <Select aria-label={label} value={value} onChange={onChange} placeholder={`Choose ${UNIT.lower}`} options={[...targets.map((c) => ({ value: c.id, label: `${c.abbr} — ${c.name}` })), ...more]} />;
  const left = plan ? GROUPS.filter(([k]) => plan.left[k] > 0) : [];

  return (
    <Modal isOpen onClose={onClose} width={940} title={`${mode === 'merge' ? 'Merge' : 'Split'} ${course.abbr} (${plan ? 'step 2 of 2: review' : 'step 1 of 2'})`}
      footer={!plan
        ? <><Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn busy={busy} onClick={toPreview}>Preview changes</Btn></>
        : <><Btn variant="ghost" onClick={() => { setPlan(null); setErr(''); }}>Back</Btn><Btn variant="danger" icon="check" busy={busy} onClick={confirm}>Confirm and move {plural(plan.items.length, 'item')}</Btn></>}>
      {err && <Alert style={{ marginBottom: 14 }}>{err}</Alert>}

      {!plan && mode === 'merge' && <>
        <p style={{ fontSize: 14, color: '#5C6B7A', lineHeight: 1.55, marginBottom: 14 }}>Merge moves <strong>everything</strong> linked to {course.abbr} into one active {UNIT.lower}: {groups.map(([k, , one]) => plural(linked[k].length, one).replace('facultys', 'faculty')).join(', ')}. Each paper keeps a note of where it came from.</p>
        <div className="form-grid">
          <FormField label={`Receiving ${UNIT.lower}`} required>{courseSelect(merge.college, (v) => setMerge({ ...merge, college: v, program: '' }), `Receiving ${UNIT.lower}`)}</FormField>
          {linked.coordinators.length > 0 && <FormField label={`Coordinator account${linked.coordinators.length === 1 ? '' : 's'}`} required hint={linked.coordinators.map((c) => c.sub).join(', ')}><Select value={merge.coordinators} onChange={(v) => setMerge({ ...merge, coordinators: v })} placeholder="Choose what happens" options={[{ value: DEACTIVATE, label: 'Deactivate the account' }, { value: 'move', label: `Move to the receiving ${UNIT.lower}` }]} /></FormField>}
          {linked.programs.length > 0 && <FormField label="Programs" required hint={linked.programs.map((p) => p.name).join('; ')}><Select value={merge.programs} onChange={(v) => setMerge({ ...merge, programs: v || 'move', program: '' })} options={[{ value: 'move', label: 'Move them too: students and papers keep their program' }, { value: 'stay', label: 'Leave them: choose another program' }]} /></FormField>}
          {(merge.programs === 'stay' || !linked.programs.length) && (linked.students.length > 0 || linked.papers.some((r) => r.needsProgram)) && <FormField label="Program for students and Student Research" required><Select value={merge.program} disabled={!merge.college} onChange={(v) => setMerge({ ...merge, program: v })} placeholder={merge.college ? 'Choose program' : '—'} options={programsOf(merge.college)} /></FormField>}
        </div>
      </>}

      {!plan && mode === 'split' && <>
        <p style={{ fontSize: 14, color: '#5C6B7A', lineHeight: 1.55, marginBottom: 12 }}>Choose where each item goes, one list at a time. Items left blank stay in {course.abbr}. If a program moves, its students and papers can keep it.</p>
        <div role="group" aria-label="What to move" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {groups.map(([k, label]) => {
            const done = Object.values(assign[k] || {}).filter((a) => a.to).length;
            return <button key={k} type="button" className="btn" aria-pressed={tab === k} onClick={() => setTab(k)} style={{ padding: '6px 12px', borderRadius: 6, fontSize: 13, cursor: 'pointer', border: `1.5px solid ${tab === k ? '#1F3A93' : '#D9DEE4'}`, background: tab === k ? '#E9EDF7' : '#fff', color: tab === k ? '#1F3A93' : '#1F2933', fontWeight: tab === k ? 600 : 400 }}>{label} ({done}/{linked[k].length})</button>;
          })}
        </div>
        <SplitList key={tab} group={tab} items={linked[tab]} value={assign[tab] || {}} onChange={(v) => setAssign((a) => ({ ...a, [tab]: v }))} {...{ courseSelect, programsOf, keeps }} more={extra(tab)} />
      </>}

      {plan && <>
        <p style={{ fontSize: 14, lineHeight: 1.55, marginBottom: 12 }}>You are about to {mode} <strong>{plural(plan.items.length, 'item')}</strong> out of <strong>{course.abbr}</strong>. Nothing changes until you confirm.</p>
        <div className="tbl-wrap" style={{ ...box, maxHeight: 300, overflowY: 'auto', marginBottom: 14 }}><table className="tbl">
          <thead><tr><th>Item</th><th>Goes to</th></tr></thead>
          {GROUPS.map(([k, label]) => { const items = plan.items.filter((i) => i.group === k); return items.length > 0 && (
            <tbody key={k}>
              <tr><th colSpan={2} scope="rowgroup" style={{ background: '#F7F8FA', textAlign: 'left' }}>{label} ({items.length})</th></tr>
              {items.map((i) => <tr key={i.id}><td style={{ maxWidth: 380 }}><div className="clip" style={{ maxWidth: 380, fontWeight: 500 }} title={i.name}>{i.name}</div><div style={{ fontSize: 12, color: '#5C6B7A' }}>{i.sub}</div></td><td style={{ fontSize: 13, fontWeight: 600, color: i.to ? '#1F3A93' : '#7A5110' }}>{i.to || i.note}</td></tr>)}
            </tbody>); })}
        </table></div>
        {plan.counts.length > 0 && <>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#1F3A93', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>Papers after the change</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            {plan.counts.map((c) => <div key={c.abbr} style={{ ...box, background: '#F7F8FA', padding: '8px 14px', fontSize: 13.5 }}><strong>{c.abbr}</strong>: {c.before} → <strong style={{ color: c.after < c.before ? '#9B1B1B' : '#2E7D4F' }}>{c.after}</strong></div>)}
          </div>
        </>}
        {left.length > 0 && <Alert tone="warning" style={{ marginBottom: 12 }}>Still linked to {course.abbr} afterwards: {left.map(([k]) => `${LABEL[k].toLowerCase()} (${plan.left[k]})`).join(', ')}.</Alert>}
        <p style={{ fontSize: 13, color: '#5C6B7A', lineHeight: 1.55 }}>Each moved paper gets a history note (“Moved from {course.abbr}” with today’s date) and an audit-log entry. The dashboard and reports update straight away.</p>
      </>}
    </Modal>
  );
}

function SplitList({ group, items, value, onChange, courseSelect, programsOf, keeps, more }) {
  const [picked, setPicked] = useState([]);
  const [bulk, setBulk] = useState({ to: '', program: '' });
  const withProgram = items.some((i) => i.needsProgram);
  const all = picked.length === items.length;
  const setRow = (id, patch) => onChange({ ...value, [id]: { to: '', program: '', ...value[id], ...patch } });
  const programSelect = (to, v, set, label, keep) => <Select aria-label={label} value={v} disabled={!to} onChange={set} placeholder={!to ? '—' : keep ? 'Keep its program' : `Choose ${PROGRAM.toLowerCase()}`} options={to ? programsOf(to) : []} />;
  return <>
    <div style={{ ...box, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end', background: '#F7F8FA', padding: '10px 12px', marginBottom: 12 }}>
      <div style={{ flex: '1 1 220px' }}><FormField label={`Move ${picked.length} selected to`}>{courseSelect(bulk.to, (v) => setBulk({ to: v, program: '' }), 'Move selected to', more)}</FormField></div>
      {withProgram && <div style={{ flex: '1 1 200px' }}><FormField label={PROGRAM}>{programSelect(bulk.to, bulk.program, (v) => setBulk({ ...bulk, program: v }), `${PROGRAM} for selected`)}</FormField></div>}
      <Btn variant="secondary" disabled={!picked.length || !bulk.to} onClick={() => onChange({ ...value, ...Object.fromEntries(picked.map((id) => [id, { ...bulk }])) })}>Apply to selected</Btn>
    </div>
    <div className="tbl-wrap" style={{ ...box, maxHeight: 340, overflowY: 'auto' }}><table className="tbl">
      <thead><tr><th style={{ width: 32 }}><input type="checkbox" aria-label="Select all" checked={all} onChange={() => setPicked(all ? [] : items.map((i) => i.id))} /></th><th>{LABEL[group]}</th><th style={{ minWidth: 220 }}>Move to</th>{withProgram && <th style={{ minWidth: 190 }}>{PROGRAM}</th>}</tr></thead>
      <tbody>{items.map((i) => { const v = value[i.id] || {}; return (
        <tr key={i.id}>
          <td><input type="checkbox" aria-label={`Select ${i.name}`} checked={picked.includes(i.id)} onChange={() => setPicked((p) => (p.includes(i.id) ? p.filter((x) => x !== i.id) : [...p, i.id]))} /></td>
          <td style={{ maxWidth: 300 }}><div className="clip" style={{ maxWidth: 300, fontWeight: 500 }} title={i.name}>{i.name}</div><div style={{ fontSize: 12, color: '#5C6B7A' }}>{[i.sub, i.programCode].filter(Boolean).join(' · ')}</div></td>
          <td>{courseSelect(v.to || '', (to) => setRow(i.id, { to, program: '' }), `Move ${i.name} to`, more)}</td>
          {withProgram && <td>{i.needsProgram ? programSelect(v.to, v.program || '', (program) => setRow(i.id, { program }), `${PROGRAM} for ${i.name}`, v.to && keeps(i, v.to)) : <span style={{ color: '#6B7280', fontSize: 13 }}>not needed</span>}</td>}
        </tr>); })}</tbody></table></div>
  </>;
}
