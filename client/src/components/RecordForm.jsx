// Add/Edit record form. One component, driven by TYPES config, rendered either in a side drawer
// (short forms) or as a sectioned full page (Published Journal) — see pages/Records.jsx.
import React, { useState } from 'react';
import { Alert, Btn, FormField, Icon, Input, Modal, MultiSelect, Select, TagInput, Textarea, useToast } from './ui.jsx';
import * as api from '../api/index.js';
import { useAction, useLookups, useQuery, useUser } from '../api/hooks.jsx';
import { KINDS, PROGRAM, ROLE_KIND, TYPES, UNIT, metaOf } from '../../../shared/schema.js';
import { byId, fmtDateTime, isIncomplete, nameOf, options } from '../../../shared/data.js';
import { fieldLabel, normalizeDoi, validateRecord } from '../../../shared/validate.js';
import { ABSTRACT_MAX_WORDS, ABSTRACT_MIN_WORDS, HONORIFICS, KEYWORDS_MAX, KEYWORD_MAX_LENGTH, honorificEntry, joinKeywords, splitKeywords, wordCount } from '../../../shared/text.js';
import { DRIVE_HELP } from '../../../shared/drive.js';

const CONTRIBUTORS = ['faculty', 'student', 'employee'];

export function blankRecord(type, db, user) {
  const t = TYPES[type];
  const r = { type, authorKind: t.kinds ? (ROLE_KIND[user.role] || 'faculty') : null, title: '', authors: [], honorifics: {}, email: CONTRIBUTORS.includes(user.role) ? user.email : '', abstract: '', keywords: '',
    college: '', office: '', course: '', year: db.settings.activeYear, semester: db.settings.defaultSemester, funded: false, fundingAgency: '',
    event: '', venue: '', eventDate: '', journal: '', issn: '', volume: '', yearPublished: '', doi: '', indexing: '', journalTypeOther: '', driveLink: '' };
  if (user.role === 'coordinator') r.college = user.college; // college locked to the coordinator's own
  if (user.personId && CONTRIBUTORS.includes(user.role)) { // "My Research" flow: pre-fill the signed-in author
    const m = metaOf(r);
    const p = user.person;
    if (p) { r.authors = [p.id]; if (m.unit === 'office') r.office = p.office; else { r.college = p.college; if (m.course) r.course = p.course; } }
  }
  return r;
}

// `record` comes from the API with its `version`. Saving sends that version back, so a newer change is never overwritten.
export function useRecordForm(type, record, onSaved) {
  const db = useLookups();
  const user = useUser();
  const toast = useToast();
  const [busy, run] = useAction();
  const [form, setForm] = useState(() => {
    const blank = blankRecord(type, db, user);
    return record ? { ...blank, ...Object.fromEntries(Object.keys(blank).map((k) => [k, record[k] ?? blank[k]])), id: record.id, funded: !!record.funded } : blank;
  });
  const [errors, setErrors] = useState({});
  const [conflict, setConflict] = useState(null); // { by, at }: someone else saved first
  const kind = metaOf(form).people;
  const peopleQ = useQuery(() => api.people(kind), [kind]);
  const people = peopleQ.data || record?.people || (user.person ? [user.person] : []);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const fail = (e, message) => {
    setErrors(e);
    toast(message, 'error');
    setTimeout(() => document.querySelector('form [aria-invalid="true"]')?.focus(), 50);
  };
  const submit = () => run(async () => {
    // every author gets an explicit title (their own choice, or their default from Maintenance); titles of removed authors are dropped
    const honorifics = Object.fromEntries(form.authors.map((id) => [id, form.honorifics?.[id] ?? honorificEntry(byId(people, id)?.honorific)]));
    const rec = { ...form, honorifics, email: (form.email || '').trim(), abstract: (form.abstract || '').trim(), keywords: joinKeywords(splitKeywords(form.keywords)), driveLink: (form.driveLink || '').trim(), doi: normalizeDoi(form.doi || ''), issn: (form.issn || '').trim().toUpperCase(),
      yearPublished: form.yearPublished ? Number(form.yearPublished) : null, fundingAgency: form.funded ? form.fundingAgency : null, title: form.title.trim(), college: form.college || null, office: form.office || null, course: form.course || null,
      indexing: form.indexing || null, journalTypeOther: form.indexing === 'others' ? (form.journalTypeOther || '').trim() : '' };
    const e = validateRecord(rec, { ...db, records: [] }); // the server repeats every check and also looks for duplicate titles
    if (Object.keys(e).length) { fail(e, 'Please fix the highlighted fields before saving.'); return; }
    setErrors({});
    try {
      const saved = record ? await api.records.update(record.id, { ...rec, version: record.version }) : await api.records.create(rec);
      toast(record ? 'Record updated successfully.' : `Uploaded. Control No. ${saved.controlNo}: an Acknowledgement Letter was emailed to ${saved.email}.`, 'success');
      onSaved(saved);
    } catch (err) {
      if (err.status === 409) setConflict(err.data);
      else if (err.errors) fail(err.errors, 'Please fix the highlighted fields before saving.');
      else toast(err.message, 'error');
    }
  });
  return { form, set, errors, submit, busy, db, user, people, peopleError: peopleQ.error, record, conflict, closeConflict: () => setConflict(null) };
}

// Shown when the paper changed after this form was opened. Nothing is overwritten.
export function ConflictModal({ ctl, onReload }) {
  const { conflict, closeConflict } = ctl;
  return (
    <Modal isOpen={!!conflict} onClose={closeConflict} title="Someone else changed this paper" width={480}
      footer={<><Btn variant="ghost" onClick={closeConflict}>Keep my text open</Btn><Btn icon="undo" onClick={() => { closeConflict(); onReload(); }}>Load latest version</Btn></>}>
      <div style={{ display: 'flex', gap: 12 }}>
        <Icon name="alert" size={20} color="#B7791F" />
        <div style={{ fontSize: 14.5, lineHeight: 1.6 }}>
          <p><strong>{conflict?.by}</strong> saved a change on {fmtDateTime(conflict?.at)}, after you opened this form. Your changes were <strong>not saved</strong>, so theirs were not overwritten.</p>
          <p style={{ marginTop: 10, color: '#5C6B7A' }}>Loading the latest version replaces what you typed here. To keep your text, choose “Keep my text open” and copy it first.</p>
        </div>
      </div>
    </Modal>
  );
}

// Older imported papers may have gaps; every field must be filled in before the next save.
export const IncompleteNote = ({ r, style }) => isIncomplete(r) && (
  <Alert tone="warning" style={style}><strong>Incomplete paper.</strong> Missing: {r.missing.map(fieldLabel).join(', ')}. Fill in these fields to save any change.</Alert>
);

const Radio = ({ name, checked, onChange, children }) => (
  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 14, marginRight: 18 }}>
    <input type="radio" name={name} checked={checked} onChange={onChange} style={{ accentColor: '#1F3A93' }} />{children}
  </label>
);

// The fields. `sections` = group labels shown as fieldsets on the full-page layout.
export function RecordFields({ type, ctl, sectioned }) {
  const { form, set, errors, db, user, people } = ctl;
  const t = metaOf(form);
  const isOffice = t.unit === 'office';
  const contributor = CONTRIBUTORS.includes(user.role);
  const person = (id) => byId(people, id);
  const unitOf = (p) => (isOffice ? p.office : p.college);
  const lead = form.authors[0] || '';
  const co = form.authors.slice(1);
  const unitVal = isOffice ? form.office : form.college;

  const label = (p) => `${p.name}${!unitVal ? ` — ${isOffice ? nameOf(db, 'offices', p.office, 'code') : nameOf(db, 'colleges', p.college, 'abbr')}` : ''}`;
  // the current lead stays selectable even if their course differs from the paper's (e.g. after a paper was moved to another course)
  const leadOptions = people.filter((p) => (p.active !== false || p.id === lead) && (!unitVal || unitOf(p) === unitVal || p.id === lead)).map((p) => ({ value: p.id, label: label(p) }));
  const coOptions = people.filter((p) => (p.active !== false || co.includes(p.id)) && p.id !== lead)
    .map((p) => ({ value: p.id, label: `${p.name} — ${isOffice ? nameOf(db, 'offices', p.office, 'code') : nameOf(db, 'colleges', p.college, 'abbr')}` }));

  const setUnit = (v) => {
    const patch = isOffice ? { office: v } : { college: v };
    if (lead && person(lead) && unitOf(person(lead)) !== v) { patch.authors = []; } // lead no longer belongs to that unit
    if (t.course && db.courses.find((c) => c.id === form.course)?.college !== v) patch.course = '';
    set(patch);
  };
  const setLead = (v) => {
    const p = person(v);
    const patch = { authors: v ? [v, ...co.filter((c) => c !== v)] : co };
    if (p && !unitVal) patch[isOffice ? 'office' : 'college'] = unitOf(p); // unit defaults from the lead author
    if (p && t.course && !form.course && p.course) patch.course = p.course;
    set(patch);
  };
  const setCo = (v) => set({ authors: [...(lead ? [lead] : []), ...v] });

  const unitField = isOffice ? (
    <FormField label="Office" required error={errors.office}>
      <Select value={form.office} onChange={setUnit} error={errors.office} placeholder="Select office" disabled={contributor} options={options(db.offices.filter((o) => user.role !== 'coordinator' || o.college === user.college), 'name', form.office)} />
    </FormField>
  ) : (
    <FormField label={UNIT.one} required error={errors.college}>
      <Select value={form.college} onChange={setUnit} error={errors.college} placeholder={`Select ${UNIT.lower}`} disabled={user.role === 'coordinator' || contributor} options={options(db.colleges, 'abbr', form.college)} />
    </FormField>
  );
  const office = isOffice ? byId(db.offices, form.office) : null;
  const peopleNoun = t.noun;
  const setKind = (v) => set({ authorKind: v, authors: [], honorifics: {}, office: '', course: '', college: user.role === 'coordinator' ? user.college : '' });
  const kindField = TYPES[type].kinds && !contributor && (
    <FormField label="Author type" required hint="Decides which master list the authors come from.">
      <Select value={t.people} onChange={setKind} disabled={!!form.id} options={Object.entries(KINDS).filter(([v]) => user.role !== 'coordinator' || v !== 'employees').map(([v, k]) => ({ value: v, label: k.kindLabel }))} />
    </FormField>
  );

  const { data: savedKeywords } = useQuery(api.keywords.list);

  // Plain function (not a component) so inputs keep focus across re-renders.
  const group = (title, children) => (sectioned
    ? <fieldset key={title} id={`sec-${title.slice(0, 1)}`} style={{ border: '1px solid #D9DEE4', borderRadius: 8, padding: '18px 20px', margin: 0, scrollMarginTop: 12 }}><legend style={{ padding: '0 8px', fontWeight: 600, fontSize: 14, color: '#1F3A93' }}>{title}</legend><div className="form-stack">{children}</div></fieldset>
    : <React.Fragment key={title}>{children}</React.Fragment>);

  // Rev 3 · title editor: one honorific per author for this paper (dropdown of common ones, or "Other" with free text).
  const setTitle = (id, h) => set({ honorifics: { ...form.honorifics, [id]: h } });
  const titleEditor = form.authors.length > 0 && (
    <FormField label="Author titles" error={errors.honorifics} hint="Shown with each name in tables, details, the Acknowledgement Letter and exports. Defaults come from Maintenance.">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {form.authors.map((id) => {
          const p = person(id);
          if (!p) return null;
          const h = form.honorifics?.[id] ?? honorificEntry(p.honorific);
          return (
            <div key={id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ flex: '1 1 150px', fontSize: 13.5, minWidth: 0 }}>{p.name}{id === lead && form.authors.length > 1 && <span style={{ color: '#5C6B7A', fontSize: 12 }}> (lead)</span>}</span>
              <div style={{ width: 118 }}>
                <Select aria-label={`Title for ${p.name}`} value={h.sel} onChange={(v) => setTitle(id, { sel: v, other: v === 'Other' ? h.other : '' })}
                  options={[{ value: '', label: 'No title' }, ...HONORIFICS.map((x) => ({ value: x, label: x })), { value: 'Other', label: 'Other…' }]} />
              </div>
              {h.sel === 'Other' && <div style={{ width: 118 }}><Input aria-label={`Custom title for ${p.name}`} value={h.other} onChange={(v) => setTitle(id, { sel: 'Other', other: v })} placeholder="e.g. Hon." maxLength={12} error={errors.honorifics && !h.other.trim()} /></div>}
            </div>
          );
        })}
      </div>
    </FormField>
  );

  const authors = (
    <>
      <FormField label={`Lead ${peopleNoun}`} required error={errors.authors || (ctl.peopleError && 'The list of names could not be loaded. Close this form and try again.')} hint={contributor ? 'You are the lead author of your submission.' : `Choose from the ${t.plural.toLowerCase()} master list.`}>
        <Select value={lead} onChange={setLead} error={errors.authors} placeholder={`Select lead ${peopleNoun}`} disabled={contributor} options={leadOptions} />
      </FormField>
      <FormField label={`Co-${peopleNoun}s`} hint={`# of ${t.noun}s = ${form.authors.length} (computed automatically)`}>
        <MultiSelect value={co} onChange={setCo} options={coOptions} placeholder={`Add co-${peopleNoun}s (optional)`} />
      </FormField>
      {titleEditor}
    </>
  );
  const when = (
    <div className="form-grid">
      <FormField label="Academic year" required error={errors.year}><Select value={form.year} onChange={(v) => set({ year: v })} error={errors.year} placeholder="Select" options={db.academicYears.filter((y) => y.active !== false || y.id === form.year).map((y) => ({ value: y.id, label: y.label }))} /></FormField>
      <FormField label="Semester" required error={errors.semester}><Select value={form.semester} onChange={(v) => set({ semester: v })} error={errors.semester} placeholder="Select" options={options(db.semesters, 'name', form.semester)} /></FormField>
    </div>
  );
  const funding = t.funding && (
    <div className="form-stack" style={{ gap: 12 }}>
      <FormField label="Funded?">
        <div role="radiogroup" aria-label="Funded?">
          <Radio name="funded" checked={!form.funded} onChange={() => set({ funded: false, fundingAgency: '' })}>No</Radio>
          <Radio name="funded" checked={form.funded} onChange={() => set({ funded: true })}>Yes</Radio>
        </div>
      </FormField>
      {form.funded && <FormField label="Funding agency" required error={errors.fundingAgency}><Select value={form.fundingAgency || ''} onChange={(v) => set({ fundingAgency: v })} error={errors.fundingAgency} placeholder="Select funding agency" options={options(db.fundingAgencies, 'name', form.fundingAgency)} /></FormField>}
    </div>
  );

  const driveField = (
    <FormField label="Google Drive link" error={errors.driveLink} hint={DRIVE_HELP}>
      <Input type="url" value={form.driveLink} onChange={(v) => set({ driveLink: v })} placeholder="https://drive.google.com/file/d/…" error={errors.driveLink} prefix={<Icon name="link" size={14} />} />
    </FormField>
  );

  const titleField = (
    <FormField label={t.journal ? 'Article title' : 'Research title'} required error={errors.title}>
      <Textarea value={form.title} onChange={(v) => set({ title: v })} rows={3} placeholder="Enter the full title" error={errors.title} />
    </FormField>
  );

  // Rev 3 · email, abstract (live word counter, 250–300) and keywords (tag input + saved library; also used by the Research Agenda tagger)
  const words = wordCount(form.abstract);
  const over = words > ABSTRACT_MAX_WORDS;
  const under = words < ABSTRACT_MIN_WORDS;
  const keywords = splitKeywords(form.keywords);
  const emailField = (
    <FormField label="Researcher email address" required error={errors.email} hint="The Acknowledgement Letter is emailed here when the paper is uploaded.">
      <Input type="email" value={form.email} onChange={(v) => set({ email: v })} placeholder="name@example.com" error={errors.email} autoComplete="email" />
    </FormField>
  );
  const abstractField = (
    <FormField label="Abstract" required error={errors.abstract}
      note={<span role="status" aria-live="polite" style={{ fontSize: 12.5, fontWeight: over ? 700 : 400, color: over ? '#9B1B1B' : !words ? '#5C6B7A' : under ? '#B7791F' : '#2E7D4F' }}>
        {words} / {ABSTRACT_MAX_WORDS} words{over ? `: ${words - ABSTRACT_MAX_WORDS} over the limit. Shorten the abstract to save.` : under ? `: ${ABSTRACT_MIN_WORDS - words} more needed (minimum ${ABSTRACT_MIN_WORDS}).` : ''}</span>}>
      <Textarea value={form.abstract} onChange={(v) => set({ abstract: v })} rows={6} placeholder={`Summarize the research in ${ABSTRACT_MIN_WORDS} to ${ABSTRACT_MAX_WORDS} words`} error={errors.abstract || over} />
    </FormField>
  );
  const keywordsField = (
    <FormField label="Keywords" required error={errors.keywords} hint="Pick a saved keyword, or type one and press Enter or comma. Used to tag the Research Agenda automatically."
      note={<span role="status" aria-live="polite" style={{ fontSize: 12.5, color: keywords.length > KEYWORDS_MAX ? '#9B1B1B' : '#5C6B7A' }}>{keywords.length} / {KEYWORDS_MAX}</span>}>
      <TagInput value={keywords} onChange={(v) => set({ keywords: joinKeywords(v) })} suggestions={savedKeywords || []} max={KEYWORDS_MAX} maxLength={KEYWORD_MAX_LENGTH} placeholder="e.g. flood prediction" />
    </FormField>
  );

  if (t.journal) {
    const jt = form.indexing === 'others';
    return (
      <div className="form-stack">
        {group('1 · Article', <>{kindField}{titleField}{authors}{emailField}{abstractField}{keywordsField}</>)}
        {group('2 · Journal', <>
          <FormField label="Journal name" required error={errors.journal}><Input value={form.journal} onChange={(v) => set({ journal: v })} placeholder="Full journal name" error={errors.journal} /></FormField>
          <div className="form-grid">
            <FormField label="ISSN" error={errors.issn} hint="Format: 1234-567X"><Input value={form.issn} onChange={(v) => set({ issn: v })} placeholder="0000-0000" error={errors.issn} /></FormField>
            <FormField label="Volume number"><Input value={form.volume} onChange={(v) => set({ volume: v })} placeholder="e.g. 24" /></FormField>
          </div>
          <div className="form-grid">
            <FormField label="Year published" required error={errors.yearPublished}><Input type="number" value={form.yearPublished} onChange={(v) => set({ yearPublished: v })} placeholder="e.g. 2025" error={errors.yearPublished} min="2000" max={new Date().getFullYear()} /></FormField>
            <FormField label="DOI" error={errors.doi} hint="Rendered as a clickable link"><Input value={form.doi} onChange={(v) => set({ doi: v })} placeholder="10.xxxx/xxxxxx" error={errors.doi} prefix="DOI" /></FormField>
          </div>
        </>)}
        {group('3 · Journal Type', <>
          <FormField label="Journal Type" required error={errors.indexing}><Select value={form.indexing || ''} onChange={(v) => set({ indexing: v, journalTypeOther: v === 'others' ? form.journalTypeOther : '' })} error={errors.indexing} placeholder="Select journal type" options={options(db.indexing, 'name', form.indexing)} /></FormField>
          {jt && <FormField label="Specify the journal type" required error={errors.journalTypeOther} hint="For example: a regional or university-published refereed journal."><Input value={form.journalTypeOther} onChange={(v) => set({ journalTypeOther: v })} placeholder="Type the journal type" error={errors.journalTypeOther} maxLength={80} /></FormField>}
        </>)}
        {group('4 · Context', <>{unitField}{when}</>)}
        {group('5 · Document', driveField)}
      </div>
    );
  }

  return (
    <div className="form-stack">
      {kindField}
      {titleField}
      {unitField}
      {isOffice && office && <FormField label="Office category"><Input value={office.category} readOnly /></FormField>}
      {t.course && (
        <FormField label={PROGRAM} required error={errors.course}>
          <Select value={form.course || ''} onChange={(v) => set({ course: v })} error={errors.course} disabled={!form.college} placeholder={form.college ? `Select ${PROGRAM.toLowerCase()}` : `Select a ${UNIT.lower} first`}
            options={options(db.courses.filter((c) => c.college === form.college), 'name', form.course)} />
        </FormField>
      )}
      {when}
      {authors}
      {emailField}
      {abstractField}
      {keywordsField}
      {t.event && (
        <>
          <FormField label="Event / conference title" required error={errors.event}><Input value={form.event} onChange={(v) => set({ event: v })} placeholder="Full name of the conference or event" error={errors.event} /></FormField>
          <div className="form-grid">
            <FormField label="Venue" required error={errors.venue}><Input value={form.venue} onChange={(v) => set({ venue: v })} placeholder="City, Country" error={errors.venue} /></FormField>
            <FormField label="Event date" required error={errors.eventDate}><Input type="date" value={form.eventDate} onChange={(v) => set({ eventDate: v })} error={errors.eventDate} /></FormField>
          </div>
        </>
      )}
      {funding}
      {driveField}
    </div>
  );
}

export const FormFooter = ({ onCancel, busy, editing }) => (
  <>
    <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
    <Btn type="submit" busy={busy}>{editing ? 'Save changes' : 'Add record'}</Btn>
  </>
);
