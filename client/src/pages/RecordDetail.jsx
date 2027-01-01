// Read-only record view: label/value pairs, authors' other outputs, audit metadata and change history.
import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Async, Badge, Btn, Card, CardTitle, ConfirmModal, EmptyState, Icon, Sheet, useToast } from '../components/ui.jsx';
import LetterModal from '../components/Letter.jsx';
import { AgendaEditModal } from '../components/Agenda.jsx';
import * as api from '../api/index.js';
import { useLookups, useQuery, useUser } from '../api/hooks.jsx';
import { EMAIL_STATUS, KINDS, PROGRAM, STATUS, TYPES, UNIT, metaOf } from '../../../shared/schema.js';
import { isAdmin, recordCollege } from '../../../shared/perm.js';
import { DRIVE_HELP, parseDriveLink } from '../../../shared/drive.js';
import { authorLabel, authorList, editPath, fmtDate, fmtDateTime, indexOf, isIncomplete, moveNoteText, nameOf, semesterName } from '../../../shared/data.js';
import { agendaLabel, agendaOf } from '../../../shared/agenda.js';
import { splitKeywords } from '../../../shared/text.js';
import { IncompleteNote } from '../components/RecordForm.jsx';
import NotFound from './NotFound.jsx';
import { ARCHIVE_NOTE } from '../../../shared/archive.js';

// Embedded Google Drive / Docs preview (the link is converted to its /preview form) with an "Open in Google Drive" fallback.
function DocumentCard({ link, canAdd, editTo }) {
  const d = parseDriveLink(link);
  const open = d.ok && (
    <a href={d.openUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap' }}>
      <Icon name="external" size={14} />Open in Google Drive
    </a>
  );
  return (
    <Card style={{ marginTop: 16 }}>
      <CardTitle title="Research document" right={open || undefined} />
      {!link && (
        <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6 }}>
          No Google Drive link has been added yet.{' '}
          {canAdd && <>Edit this record to add one. <Link to={editTo}>Add link</Link></>}
        </p>
      )}
      {link && !d.ok && <p role="alert" style={{ fontSize: 14, color: 'var(--bad)' }}>{d.error || 'This link is not a valid Google Drive link.'}</p>}
      {import.meta.env.DEV && d.ok && d.placeholder && (
        <p style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.6 }}>
          <strong style={{ color: 'var(--text)' }}>Sample link.</strong> This sample record points to a made-up Drive file, so there is nothing to preview.{' '}
          {canAdd ? <>Edit the record and paste a real shared link to see the live preview here.</> : <>A real shared link would be previewed here.</>}
        </p>
      )}
      {d.ok && !(import.meta.env.DEV && d.placeholder) && (
        <>
          <iframe title="Research document preview" src={d.previewUrl} loading="lazy" allow="autoplay" sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
            style={{ width: '100%', height: 560, border: '1px solid var(--line)', borderRadius: 'var(--radius-field)', background: 'var(--soft)' }} />
          <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 8, lineHeight: 1.5 }}>
            Can’t see the document? The file’s sharing must be “Anyone with the link can view”. You can also use <strong>Open in Google Drive</strong> above.
          </p>
        </>
      )}
      {!link && canAdd && <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 8 }}>{DRIVE_HELP}</p>}
    </Card>
  );
}

// One label and its value. `wide` takes the full row; `prose` is for long text.
const Fact = ({ label, children, wide, prose }) => (
  <div className={wide || prose ? 'wide' : undefined}><dt>{label}</dt><dd className={prose ? 'prose' : undefined}>{children || '—'}</dd></div>
);
const Lines = ({ items, empty }) => (items.length ? <ul className="activity wrap">{items.map(({ key, to, title, note }) => <li key={key}>{to ? <Link to={to}>{title}</Link> : <span>{title}</span>}{note}</li>)}</ul> : <p style={{ fontSize: 14, color: 'var(--muted)' }}>{empty}</p>);

export default function RecordDetail() {
  const { type, id } = useParams();
  const q = useQuery(() => api.records.get(id), [id]);
  const t = TYPES[type];
  if (!t) return <NotFound />;
  if (q.error?.status === 404 || (q.data && q.data.record.type !== type)) {
    return <div className="page"><Card pad={false}><EmptyState icon="search" title="Record not found" desc="It may have been archived or deleted, or you may not have access to it." action={<Btn to={`/records/${type}`} variant="secondary">Back to {t.label}</Btn>} /></Card></div>;
  }
  if (!q.data) return <div className="page"><Card pad={false}><Async q={q} rows={10} /></Card></div>;
  return <Detail {...q.data} />;
}

function Detail({ record: r, letter: sent, history, related }) {
  const { type } = r;
  const db = useLookups();
  const user = useUser();
  const nav = useNavigate();
  const toast = useToast();
  const [del, setDel] = useState(false);
  const [letter, setLetter] = useState(false);
  const [tagEdit, setTagEdit] = useState(false);
  const t = TYPES[type];
  const m = metaOf(r);

  const authors = authorList(db, r);
  const collegeId = recordCollege(db, r);
  const idx = indexOf(db, r.indexing);
  const tag = agendaOf(r);

  return (
    <div className="page">
      <div className="grid-bottom" style={{ '--cols': 'minmax(0, 1fr) 340px' }}>
        <Sheet back={{ to: `/records/${type}`, label: `Back to ${t.label}` }} title={r.title}
          sub={<span style={{ display: 'flex', gap: '4px 14px', alignItems: 'center', flexWrap: 'wrap', marginTop: 6 }}><span>{t.singular}</span><strong style={{ color: 'var(--text)' }}>{r.controlNo}</strong><Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge>{isIncomplete(r) && <Badge variant="warning">Incomplete</Badge>}</span>}>
          <div className="sheet-body">
            {(r.can.edit || r.can.archive) && <div className="sheet-actions" style={{ marginBottom: 18 }}>
              {r.can.edit && <Btn icon="edit" to={editPath(r, true)}>Edit</Btn>}
              {r.can.archive && <Btn variant="ghost" icon="archive" onClick={() => setDel(true)}>Archive</Btn>}
            </div>}
            <IncompleteNote r={r} style={{ marginBottom: 18 }} />
            <dl className="facts">
              <Fact wide label={m.people === 'students' ? 'Students' : m.people === 'employees' ? 'Employees' : 'Authors'}>
                {authors.map((p, i) => <div key={p.id}>{authorLabel(r, p)}<span style={{ color: 'var(--muted)', fontWeight: 400 }}>{i === 0 && authors.length > 1 && ' (lead)'}, {m.unit === 'office' ? nameOf(db, 'offices', p.office) : nameOf(db, 'colleges', p.college, 'abbr')}</span></div>)}
              </Fact>
              {t.kinds && <Fact label="Author type">{KINDS[m.people].kindLabel}</Fact>}
              <Fact label="Number of authors">{r.authors.length}</Fact>
              <Fact label="Email address">{r.email && <a href={`mailto:${r.email}`}>{r.email}</a>}</Fact>
              {m.unit === 'office'
                ? <><Fact label="Office">{nameOf(db, 'offices', r.office)}</Fact><Fact label="Office category">{nameOf(db, 'offices', r.office, 'category')}</Fact></>
                : <Fact label={UNIT.one}>{nameOf(db, 'colleges', r.college)}{db.colleges.find((c) => c.id === r.college)?.active === false && <span style={{ color: 'var(--muted)', fontWeight: 400 }}> (deactivated)</span>}</Fact>}
              {m.unit === 'office' && collegeId && <Fact label={`Attached ${UNIT.lower}`}>{nameOf(db, 'colleges', collegeId)}</Fact>}
              {m.course && <Fact label={PROGRAM}>{nameOf(db, 'courses', r.course)}</Fact>}
              <Fact label="Academic year">{r.year}</Fact>
              <Fact label="Semester">{semesterName(db, r.semester)}</Fact>
              {t.event && <><Fact label="Event">{r.event}</Fact><Fact label="Venue">{r.venue}</Fact><Fact label="Event date">{fmtDate(r.eventDate)}</Fact></>}
              {t.journal && <>
                <Fact label="Journal">{r.journal}</Fact><Fact label="ISSN">{r.issn}</Fact><Fact label="Volume">{r.volume}</Fact><Fact label="Year published">{r.yearPublished}</Fact>
                <Fact label="DOI">{r.doi && <a href={`https://doi.org/${r.doi}`} target="_blank" rel="noopener noreferrer">{r.doi}</a>}</Fact>
                <Fact label="Journal Type">{idx && <>{idx.name}{idx.id === 'others' && r.journalTypeOther && `: ${r.journalTypeOther}`}</>}</Fact>
              </>}
              {t.funding && <>
                <Fact label="Funding status">{r.funded ? 'Funded' : 'Not funded'}</Fact>
                {r.funded && <Fact label="Funding agency">{nameOf(db, 'fundingAgencies', r.fundingAgency)}</Fact>}
              </>}
              <Fact label="Research Agenda">{agendaLabel(tag.agenda)}<div style={{ fontSize: 13, fontWeight: 400, color: 'var(--muted)' }}>{tag.manual ? `Corrected by the administrator${r.agendaCorrectedAt ? ` on ${fmtDate(r.agendaCorrectedAt)}` : ''}` : 'Tagged automatically'}{isAdmin(user) && <> · <button type="button" className="text-btn" style={{ padding: 0, fontSize: 13 }} onClick={() => setTagEdit(true)}>Correct tag</button></>}</div></Fact>
              <Fact label="Sustainability agenda">{tag.sustainable ? 'Yes' : 'No'}</Fact>
              <Fact wide label="Keywords">{splitKeywords(r.keywords).join(', ')}</Fact>
              <Fact prose label="Abstract">{r.abstract}</Fact>
            </dl>
            <p className="edit-note" style={{ marginTop: 18 }}>Created by {r.createdByName} on {fmtDateTime(r.createdAt)} · Last edited by {r.updatedByName} on {fmtDateTime(r.updatedAt)}</p>
          </div>
        </Sheet>

        <div className="stack">
          <Card>
            <CardTitle title="Acknowledgement Letter" right={sent && <Badge variant={EMAIL_STATUS[sent.status].variant}>{EMAIL_STATUS[sent.status].label}</Badge>} />
            {!sent && <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6 }}>No letter was sent for this paper{r.imported ? ' because it was imported from older records' : ''}.</p>}
            {sent && <>
              <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6, marginBottom: 12, overflowWrap: 'anywhere' }}>{sent.status === 'failed' ? 'Could not be delivered to ' : 'Sent to '}<strong style={{ color: 'var(--text)' }}>{sent.to}</strong> on {fmtDateTime(sent.sentAt)}.</p>
              {sent.status === 'failed' && <Alert tone="error" title="Letter not delivered." style={{ marginBottom: 12 }}>The paper is saved. {isAdmin(user) ? 'Send it again from the Email Log.' : 'The Research Office can send it again.'}</Alert>}
              <Btn variant="secondary" size="sm" icon="eye" onClick={() => setLetter(true)}>View / download letter</Btn>
            </>}
          </Card>
          {r.moveNotes?.length > 0 && <Card>
            <CardTitle title="Placement history" />
            <Lines items={[...r.moveNotes].reverse().map((n, i) => ({ key: i, title: moveNoteText(db, n), note: `by ${n.byName} · ${n.mode === 'merge' ? 'merged' : 'split'}` }))} />
          </Card>}
          <Card>
            <CardTitle title="Other outputs by these authors" />
            <Lines empty="No other records." items={related.map((x) => ({ key: x.id, to: `/records/${x.type}/${x.id}`, title: x.title, note: `${TYPES[x.type].label} · ${x.year}` }))} />
          </Card>
          <Card>
            <CardTitle title="Record history" />
            <Lines empty="No history recorded." items={history.map((a) => ({ key: a.id, title: a.summary, note: `${a.userName} · ${fmtDateTime(a.ts)}` }))} />
          </Card>
        </div>
      </div>

      {r.showDrive && <DocumentCard link={r.driveLink} canAdd={r.can.edit} editTo={editPath(r, true)} />}

      {letter && <LetterModal recordId={r.id} onClose={() => setLetter(false)} />}
      {tagEdit && <AgendaEditModal r={r} onClose={() => setTagEdit(false)} />}
      <ConfirmModal isOpen={del} onClose={() => setDel(false)} title="Archive record" confirmLabel="Archive" danger={false} message={`Archive “${r.title}”? It will leave every list and report. ${ARCHIVE_NOTE}`}
        onConfirm={async () => { await api.records.archive(r.id); toast('Record archived.', 'success'); nav(`/records/${type}`); }} />
    </div>
  );
}
