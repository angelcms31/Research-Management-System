// Courses (administrator only): deactivate a course, then merge or split everything that is still linked to it:
// papers, faculty, students, programs, offices and coordinator accounts.
// Merge = everything goes to one active course. Split = each item can go somewhere different. Both end in a preview + confirm step.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ADMIN_BACK, ActionMenu, Alert, Async, Badge, Btn, Card, CardTitle, ConfirmModal, EmptyState, FilterSelect, FormField, Modal, Select, Sheet, Tabs, useToast } from '../components/ui.jsx';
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
const box = { border: '1px solid var(--line)', borderRadius: 'var(--radius-field)' };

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
      <Sheet back={ADMIN_BACK} title={UNIT.many} sub={`Deactivate a ${UNIT.lower}, then merge or split what is linked to it. Every change is previewed first.`}
        tools={<>
          <FilterSelect value={show} onChange={setShow} placeholder={`All ${UNIT.lowerMany}`} options={[{ value: 'on', label: 'Active only' }, { value: 'off', label: 'Deactivated only' }]} />
          {q.data && <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--muted)' }}>{all.length - deactivated.length} active · {deactivated.length} deactivated</span>}
        </>}>
        <Async q={q}>{() => (list.length === 0 ? <EmptyState icon="layers" title={`No ${UNIT.lowerMany} to show`} desc={show ? 'Choose another filter.' : `Add a ${UNIT.lower} in Maintenance.`} /> : <>
          <div className="tbl-wrap" tabIndex={0} role="region" aria-label={`${UNIT.many} table`}><table className="tbl cards">
            <caption className="sr-only">{UNIT.many}</caption>
            <thead><tr><th>Code</th><th>{UNIT.one}</th><th>Status</th><th className="num">Papers</th><th className="num">Via office</th><th className="act">Actions</th></tr></thead>
            <tbody>{list.map((c) => {
              const off = c.active === false;
              return (
                <tr key={c.id} className={off ? 'off' : undefined}>
                  <td className="beside-btn" style={{ fontWeight: 700 }}>{c.abbr}</td>
                  <td data-label={UNIT.one} style={{ minWidth: 200 }}>{c.name}</td>
                  <td data-label="Status"><Badge variant={off ? 'error' : 'success'}>{off ? 'Deactivated' : 'Active'}</Badge></td>
                  <td data-label="Papers" className="num">{c.counts.papers}</td>
                  <td data-label="Via office" className="num">{c.counts.viaOffice || '—'}</td>
                  <td>{off ? (
                    <ActionMenu label={`Actions for ${c.abbr}`} items={[
                      linkedCount(c) > 0 && { icon: 'layers', label: 'Merge', onClick: () => open(c, 'merge') },
                      linkedCount(c) > 0 && { icon: 'sliders', label: 'Split', onClick: () => open(c, 'split') },
                      { icon: 'check', label: 'Reactivate', onClick: () => setToggle(c) },
                    ]} />
                  ) : <div className="row-actions"><button type="button" className="act-btn" aria-label={`Deactivate ${c.abbr}`} onClick={() => setToggle(c)}>Deactivate</button></div>}</td>
                </tr>);
            })}</tbody></table></div>
          <p className="sheet-note" style={{ borderTop: '1px solid var(--line)' }}>“Via office” counts Employee Research of an attached office; it follows its office.</p>
        </>)}</Async>
      </Sheet>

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
    <Card style={{ marginTop: 16 }}>
      <CardTitle title={`${c.abbr} — ${c.name}`} sub={`Deactivated. ${total ? `Still linked: ${GROUPS.filter(([k]) => c.counts[k]).map(([k, , one]) => plural(c.counts[k], one).replace('facultys', 'faculty')).join(', ')}.` : 'Nothing is linked to it.'}`}
        right={total > 0 && <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Btn size="sm" icon="layers" onClick={() => onOpen(c, 'merge')}>Merge all…</Btn><Btn size="sm" variant="secondary" icon="sliders" onClick={() => onOpen(c, 'split')}>Split…</Btn></span>} />
      {c.counts.papers > 0 && <Async q={q} rows={4}>{({ papers }) => (
          <div className="tbl-wrap" tabIndex={0} role="region" aria-label={`Papers of ${c.abbr}`} style={{ maxHeight: 300, overflowY: 'auto', margin: '0 -22px -20px', borderRadius: '0 0 var(--radius-card) var(--radius-card)' }}><table className="tbl cards">
            <thead><tr><th>Title</th><th>ID</th><th>Type</th><th>Authors</th><th>{PROGRAM}</th></tr></thead>
            <tbody>{papers.map((r) => (
              <tr key={r.id}>
                <td style={{ maxWidth: 380 }}><Link to={`/records/${r.type}/${r.id}`} className="title-link">{r.name}</Link></td>
                <td data-label="ID" style={{ whiteSpace: 'nowrap' }}>{r.id}</td>
                <td data-label="Type">{TYPES[r.type].singular}</td>
                <td data-label="Authors">{r.authors}</td>
                <td data-label={PROGRAM}>{r.programCode || '—'}</td>
              </tr>))}</tbody></table></div>)}</Async>}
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
        <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.55, marginBottom: 14 }}>Merge moves <strong>everything</strong> linked to {course.abbr} into one active {UNIT.lower}: {groups.map(([k, , one]) => plural(linked[k].length, one).replace('facultys', 'faculty')).join(', ')}. Each paper keeps a note of where it came from.</p>
        <div className="form-grid">
          <FormField label={`Receiving ${UNIT.lower}`} required>{courseSelect(merge.college, (v) => setMerge({ ...merge, college: v, program: '' }), `Receiving ${UNIT.lower}`)}</FormField>
          {linked.coordinators.length > 0 && <FormField label={`Coordinator account${linked.coordinators.length === 1 ? '' : 's'}`} required hint={linked.coordinators.map((c) => c.sub).join(', ')}><Select value={merge.coordinators} onChange={(v) => setMerge({ ...merge, coordinators: v })} placeholder="Choose what happens" options={[{ value: DEACTIVATE, label: 'Deactivate the account' }, { value: 'move', label: `Move to the receiving ${UNIT.lower}` }]} /></FormField>}
          {linked.programs.length > 0 && <FormField label="Programs" required hint={linked.programs.map((p) => p.name).join('; ')}><Select value={merge.programs} onChange={(v) => setMerge({ ...merge, programs: v || 'move', program: '' })} options={[{ value: 'move', label: 'Move them too: students and papers keep their program' }, { value: 'stay', label: 'Leave them: choose another program' }]} /></FormField>}
          {(merge.programs === 'stay' || !linked.programs.length) && (linked.students.length > 0 || linked.papers.some((r) => r.needsProgram)) && <FormField label="Program for students and Student Research" required><Select value={merge.program} disabled={!merge.college} onChange={(v) => setMerge({ ...merge, program: v })} placeholder={merge.college ? 'Choose program' : '—'} options={programsOf(merge.college)} /></FormField>}
        </div>
      </>}

      {!plan && mode === 'split' && <>
        <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.55, marginBottom: 12 }}>Choose where each item goes, one list at a time. Items left blank stay in {course.abbr}. If a program moves, its students and papers can keep it.</p>
        <div style={{ marginBottom: 12 }}>
          <Tabs label="What to move" active={tab} onChange={setTab} items={groups.map(([k, label]) => ({ id: k, label, count: `${Object.values(assign[k] || {}).filter((a) => a.to).length}/${linked[k].length}` }))} />
        </div>
        <SplitList key={tab} group={tab} items={linked[tab]} value={assign[tab] || {}} onChange={(v) => setAssign((a) => ({ ...a, [tab]: v }))} {...{ courseSelect, programsOf, keeps }} more={extra(tab)} />
      </>}

      {plan && <>
        <p style={{ fontSize: 14, lineHeight: 1.55, marginBottom: 12 }}>You are about to {mode} <strong>{plural(plan.items.length, 'item')}</strong> out of <strong>{course.abbr}</strong>. Nothing changes until you confirm.</p>
        <div className="tbl-wrap" style={{ ...box, maxHeight: 300, overflowY: 'auto', marginBottom: 14 }}><table className="tbl">
          <thead><tr><th>Item</th><th>Goes to</th></tr></thead>
          {GROUPS.map(([k, label]) => { const items = plan.items.filter((i) => i.group === k); return items.length > 0 && (
            <tbody key={k}>
              <tr><th colSpan={2} scope="rowgroup" style={{ background: 'var(--soft)', textAlign: 'left' }}>{label} ({items.length})</th></tr>
              {items.map((i) => <tr key={i.id}><td style={{ maxWidth: 380 }}><div className="clip" style={{ maxWidth: 380, fontWeight: 500 }} title={i.name}>{i.name}</div><div style={{ fontSize: 13, color: 'var(--muted)' }}>{i.sub}</div></td><td style={{ fontSize: 13, fontWeight: 600, color: i.to ? 'var(--text)' : 'var(--warn)' }}>{i.to || i.note}</td></tr>)}
            </tbody>); })}
        </table></div>
        {plan.counts.length > 0 && <>
          <h4 style={{ fontSize: 15, fontWeight: 800, marginBottom: 4 }}>Papers after the change</h4>
          <p style={{ display: 'flex', gap: '4px 24px', flexWrap: 'wrap', marginBottom: 12, fontSize: 14 }}>{plan.counts.map((c) => <span key={c.abbr}>{c.abbr}: {c.before} → <strong>{c.after}</strong></span>)}</p>
        </>}
        {left.length > 0 && <Alert tone="warning" title={`Still linked to ${course.abbr} afterwards:`} style={{ marginBottom: 12 }}>{left.map(([k]) => `${LABEL[k].toLowerCase()} (${plan.left[k]})`).join(', ')}.</Alert>}
        <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.55 }}>Each moved paper gets a history note (“Moved from {course.abbr}” with today’s date) and an audit-log entry. The dashboard and reports update straight away.</p>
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
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 14 }}>
      <div style={{ flex: '1 1 220px' }}><FormField label={`Move ${picked.length} selected to`}>{courseSelect(bulk.to, (v) => setBulk({ to: v, program: '' }), 'Move selected to', more)}</FormField></div>
      {withProgram && <div style={{ flex: '1 1 200px' }}><FormField label={PROGRAM}>{programSelect(bulk.to, bulk.program, (v) => setBulk({ ...bulk, program: v }), `${PROGRAM} for selected`)}</FormField></div>}
      <Btn variant="secondary" disabled={!picked.length || !bulk.to} onClick={() => onChange({ ...value, ...Object.fromEntries(picked.map((id) => [id, { ...bulk }])) })}>Apply to selected</Btn>
    </div>
    <div className="tbl-wrap" style={{ ...box, maxHeight: 340, overflowY: 'auto' }}><table className="tbl">
      <thead><tr><th style={{ width: 32 }}><input type="checkbox" aria-label="Select all" checked={all} onChange={() => setPicked(all ? [] : items.map((i) => i.id))} /></th><th>{LABEL[group]}</th><th style={{ minWidth: 220 }}>Move to</th>{withProgram && <th style={{ minWidth: 190 }}>{PROGRAM}</th>}</tr></thead>
      <tbody>{items.map((i) => { const v = value[i.id] || {}; return (
        <tr key={i.id}>
          <td><input type="checkbox" aria-label={`Select ${i.name}`} checked={picked.includes(i.id)} onChange={() => setPicked((p) => (p.includes(i.id) ? p.filter((x) => x !== i.id) : [...p, i.id]))} /></td>
          <td style={{ maxWidth: 300 }}><div className="clip" style={{ maxWidth: 300, fontWeight: 500 }} title={i.name}>{i.name}</div><div style={{ fontSize: 13, color: 'var(--muted)' }}>{[i.sub, i.programCode].filter(Boolean).join(' · ')}</div></td>
          <td>{courseSelect(v.to || '', (to) => setRow(i.id, { to, program: '' }), `Move ${i.name} to`, more)}</td>
          {withProgram && <td>{i.needsProgram ? programSelect(v.to, v.program || '', (program) => setRow(i.id, { program }), `${PROGRAM} for ${i.name}`, v.to && keeps(i, v.to)) : <span style={{ color: 'var(--muted)', fontSize: 13 }}>not needed</span>}</td>}
        </tr>); })}</tbody></table></div>
  </>;
}
