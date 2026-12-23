// Read-only record view: label/value pairs, authors' other outputs, audit metadata and change history.
import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Async, Badge, Btn, Card, CardTitle, ConfirmModal, EmptyState, Icon, IndexBadge, PageHeader, useToast } from '../components/ui.jsx';
import LetterModal from '../components/Letter.jsx';
import { AgendaBadge, AgendaEditModal, SustainBadge } from '../components/Agenda.jsx';
import * as api from '../api/index.js';
import { useLookups, useQuery, useUser } from '../api/hooks.jsx';
import { EMAIL_STATUS, KINDS, PROGRAM, STATUS, TYPES, UNIT, metaOf } from '../../../shared/schema.js';
import { isAdmin, recordCollege } from '../../../shared/perm.js';
import { DRIVE_HELP, parseDriveLink } from '../../../shared/drive.js';
import { authorLabel, authorList, editPath, fmtDate, fmtDateTime, indexOf, isIncomplete, moveNoteText, nameOf, semesterName } from '../../../shared/data.js';
import { agendaOf } from '../../../shared/agenda.js';
import { splitKeywords } from '../../../shared/text.js';
import { IncompleteNote } from '../components/RecordForm.jsx';
import NotFound from './NotFound.jsx';

// Embedded Google Drive / Docs preview (the link is converted to its /preview form) with an "Open in Google Drive" fallback.
function DocumentCard({ link, canAdd, editTo }) {
  const d = parseDriveLink(link);
  const open = d.ok && (
    <a href={d.openUrl} target="_blank" rel="noopener noreferrer" className="btn" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 500, padding: '5px 12px', borderRadius: 6, border: '1.5px solid #1F3A93', color: '#1F3A93', background: '#fff', textDecoration: 'none' }}>
      <Icon name="external" size={14} />Open in Google Drive
    </a>
  );
  return (
    <Card style={{ marginTop: 16 }}>
      <CardTitle title="Research document" sub="Google Drive" right={open || undefined} />
      {!link && (
        <p style={{ fontSize: 14, color: '#5C6B7A', lineHeight: 1.6 }}>
          No Google Drive link has been added yet.{' '}
          {canAdd && <>Edit this record to add one. <Link to={editTo}>Add link</Link></>}
        </p>
      )}
      {link && !d.ok && <p role="alert" style={{ fontSize: 14, color: '#9B1B1B' }}>{d.error || 'This link is not a valid Google Drive link.'}</p>}
      {import.meta.env.DEV && d.ok && d.placeholder && (
        <div style={{ background: '#F6F0DA', border: '1px dashed #C8A12A', borderRadius: 8, padding: '28px 20px', textAlign: 'center', color: '#5C4A0E', fontSize: 14, lineHeight: 1.6 }}>
          <strong>Sample link.</strong> This sample record points to a made-up Drive file, so there is nothing to preview.<br />
          {canAdd ? <>Edit the record and paste a real shared link to see the live preview here.</> : <>A real shared link would be previewed here.</>}
        </div>
      )}
      {d.ok && !(import.meta.env.DEV && d.placeholder) && (
        <>
          <iframe title="Research document preview" src={d.previewUrl} loading="lazy" allow="autoplay" sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
            style={{ width: '100%', height: 560, border: '1px solid #D9DEE4', borderRadius: 6, background: '#F7F8FA' }} />
          <p style={{ fontSize: 12.5, color: '#5C6B7A', marginTop: 8, lineHeight: 1.5 }}>
            Can’t see the document? The file’s sharing must be “Anyone with the link can view”. You can also use <strong>Open in Google Drive</strong> above.
          </p>
        </>
      )}
      {!link && canAdd && <p style={{ fontSize: 12.5, color: '#5C6B7A', marginTop: 8 }}>{DRIVE_HELP}</p>}
    </Card>
  );
}

const KV = ({ label, children }) => (
  <div className="kv"><span style={{ fontSize: 13, fontWeight: 500, color: '#5C6B7A' }}>{label}</span><span style={{ fontSize: 14, minWidth: 0, overflowWrap: 'anywhere' }}>{children || '—'}</span></div>
);

export default function RecordDetail() {
  const { type, id } = useParams();
  const q = useQuery(() => api.records.get(id), [id]);
  const t = TYPES[type];
  if (!t) return <NotFound />;
  if (q.error?.status === 404 || (q.data && q.data.record.type !== type)) {
    return <div className="page"><Card pad={false}><EmptyState icon="search" title="Record not found" desc="It may have been deleted, or you may not have access to it." action={<Btn to={`/records/${type}`} variant="secondary">Back to {t.label}</Btn>} /></Card></div>;
  }
  if (!q.data) return <div className="page" style={{ maxWidth: 1100 }}><Card pad={false}><Async q={q} rows={10} /></Card></div>;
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
    <div className="page" style={{ maxWidth: 1100 }}>
      <PageHeader back={{ to: `/records/${type}`, label: `Back to ${t.label}` }} title={r.title}
        subtitle={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span>{t.singular} · {r.id}</span><Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge>{isIncomplete(r) && <Badge variant="warning">Incomplete</Badge>}<span style={{ fontWeight: 600, color: '#1F3A93' }}>{r.controlNo}</span></span>}
        actions={<>
          {sent && <Btn variant="secondary" icon="file-text" onClick={() => setLetter(true)}>Acknowledgement Letter</Btn>}
          {r.can.edit && <Btn icon="edit" to={editPath(r, true)}>Edit</Btn>}
          {r.can.delete && <Btn variant="ghost" icon="trash" onClick={() => setDel(true)} style={{ color: '#9B1B1B' }}>Delete</Btn>}
        </>} />

      <IncompleteNote r={r} style={{ marginBottom: 16 }} />

      <div className="grid-bottom" style={{ '--cols': 'minmax(0, 1fr) 340px' }}>
        <Card>
          <CardTitle title="Record details" />
          <KV label="Control Number"><strong style={{ color: '#1F3A93' }}>{r.controlNo}</strong></KV>
          <KV label="Record type">{t.singular}</KV>
          {t.kinds && <KV label="Author type">{KINDS[m.people].kindLabel}</KV>}
          <KV label={m.people === 'students' ? 'Students' : m.people === 'employees' ? 'Employees' : 'Authors'}>
            {authors.map((p, i) => <div key={p.id}>{authorLabel(r, p)}{i === 0 && authors.length > 1 && <span style={{ color: '#5C6B7A', fontSize: 12 }}> (lead)</span>}<span style={{ color: '#5C6B7A', fontSize: 12 }}> — {m.unit === 'office' ? nameOf(db, 'offices', p.office) : nameOf(db, 'colleges', p.college, 'abbr')}</span></div>)}
          </KV>
          <KV label="Number of authors">{r.authors.length}</KV>
          <KV label="Email address">{r.email && <a href={`mailto:${r.email}`}>{r.email}</a>}</KV>
          {m.unit === 'office'
            ? <><KV label="Office">{nameOf(db, 'offices', r.office)}</KV><KV label="Office category">{nameOf(db, 'offices', r.office, 'category')}</KV></>
            : <KV label={UNIT.one}>{nameOf(db, 'colleges', r.college)}{db.colleges.find((c) => c.id === r.college)?.active === false && <Badge variant="muted" style={{ marginLeft: 8 }}>Deactivated</Badge>}</KV>}
          {m.unit === 'office' && collegeId && <KV label={`Attached ${UNIT.lower}`}>{nameOf(db, 'colleges', collegeId)}</KV>}
          {m.course && <KV label={PROGRAM}>{nameOf(db, 'courses', r.course)}</KV>}
          <KV label="Academic year">{r.year}</KV>
          <KV label="Semester">{semesterName(db, r.semester)}</KV>
          {t.event && <><KV label="Event">{r.event}</KV><KV label="Venue">{r.venue}</KV><KV label="Event date">{fmtDate(r.eventDate)}</KV></>}
          {t.journal && <>
            <KV label="Journal">{r.journal}</KV><KV label="ISSN">{r.issn}</KV><KV label="Volume">{r.volume}</KV><KV label="Year published">{r.yearPublished}</KV>
            <KV label="DOI">{r.doi && <a href={`https://doi.org/${r.doi}`} target="_blank" rel="noopener noreferrer">{r.doi}</a>}</KV>
            <KV label="Journal Type">{idx && <><IndexBadge idx={idx} />{idx.id === 'others' && r.journalTypeOther && <span style={{ marginLeft: 8 }}>{r.journalTypeOther}</span>}</>}</KV>
          </>}
          <KV label="Research Agenda"><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><AgendaBadge r={r} /><span style={{ fontSize: 12, color: '#5C6B7A' }}>{tag.manual ? `Corrected by the administrator${r.agendaCorrectedAt ? ` on ${fmtDate(r.agendaCorrectedAt)}` : ''}` : 'Tagged automatically'}</span>
            {isAdmin(user) && <Btn variant="link" size="sm" icon="edit" onClick={() => setTagEdit(true)}>Correct tag</Btn>}</span></KV>
          <KV label="Sustainability agenda"><SustainBadge r={r} /></KV>
          <KV label="Keywords"><span style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{splitKeywords(r.keywords).map((k) => <Badge key={k}>{k}</Badge>)}</span></KV>
          <KV label="Abstract"><span style={{ whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>{r.abstract}</span></KV>
          {t.funding && <>
            <KV label="Funding status"><Badge variant={r.funded ? 'funded' : 'unfunded'}>{r.funded ? 'Funded' : 'Not funded'}</Badge></KV>
            {r.funded && <KV label="Funding agency">{nameOf(db, 'fundingAgencies', r.fundingAgency)}</KV>}
          </>}
          <div style={{ marginTop: 16, background: '#F7F8FA', borderRadius: 6, padding: '12px 14px', fontSize: 12.5, color: '#5C6B7A', display: 'flex', gap: '6px 24px', flexWrap: 'wrap' }}>
            <span>Created by <strong>{r.createdByName}</strong> on {fmtDateTime(r.createdAt)}</span>
            <span>Last edited by <strong>{r.updatedByName}</strong> on {fmtDateTime(r.updatedAt)}</span>
          </div>
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          <Card>
            <CardTitle title="Acknowledgement Letter" sub={sent ? 'Emailed when the paper was uploaded' : 'Not sent'} right={sent && <Badge variant={EMAIL_STATUS[sent.status].variant}>{EMAIL_STATUS[sent.status].label}</Badge>} />
            <div style={{ fontSize: 20, fontWeight: 700, color: '#1F3A93', marginBottom: 4 }}>{r.controlNo}</div>
            {!sent && <p style={{ fontSize: 13, color: '#5C6B7A', lineHeight: 1.6 }}>No letter was sent for this paper{r.imported ? ' because it was imported from older records' : ''}.</p>}
            {sent && <>
              <div style={{ fontSize: 13, color: '#5C6B7A', lineHeight: 1.6, marginBottom: 10, overflowWrap: 'anywhere' }}>{sent.status === 'failed' ? 'Could not be delivered to ' : 'Sent to '}<strong style={{ color: '#1F2933' }}>{sent.to}</strong> on {fmtDateTime(sent.sentAt)}. It confirms the research was uploaded and accredited.</div>
              {sent.status === 'failed' && <Alert tone="error" style={{ marginBottom: 10, fontSize: 13 }}>The paper is saved, but its letter was not delivered. {isAdmin(user) ? 'Send it again from the Email Log.' : 'The Research Office can send it again.'}</Alert>}
              <Btn variant="secondary" size="sm" icon="eye" onClick={() => setLetter(true)}>View / download letter</Btn>
            </>}
          </Card>
          {r.moveNotes?.length > 0 && <Card>
            <CardTitle title="Placement history" sub="Moved between courses" />
            {[...r.moveNotes].reverse().map((n, i) => <div key={i} style={{ padding: '7px 0', borderBottom: '1px solid #F0F2F4', fontSize: 13 }}><div><strong>{moveNoteText(db, n)}</strong></div><div style={{ fontSize: 12, color: '#5C6B7A' }}>by {n.byName} · {n.mode === 'merge' ? 'merged' : 'split'}</div></div>)}
          </Card>}
          <Card>
            <CardTitle title="Other outputs by these authors" />
            {related.length === 0 && <p style={{ fontSize: 13.5, color: '#5C6B7A' }}>No other records.</p>}
            {related.map((x) => (
              <Link key={x.id} to={`/records/${x.type}/${x.id}`} style={{ display: 'block', padding: '8px 0', borderBottom: '1px solid #F0F2F4', textDecoration: 'none', color: 'inherit' }}>
                <div style={{ fontSize: 13.5, fontWeight: 500, lineHeight: 1.35 }}>{x.title}</div>
                <div style={{ fontSize: 12, color: '#5C6B7A' }}>{TYPES[x.type].label} · {x.year}</div>
              </Link>
            ))}
          </Card>
          <Card>
            <CardTitle title="Record history" sub="From the audit log" />
            {history.length === 0 && <p style={{ fontSize: 13.5, color: '#5C6B7A' }}>No history recorded.</p>}
            {history.map((a) => (
              <div key={a.id} style={{ padding: '7px 0', borderBottom: '1px solid #F0F2F4', fontSize: 13 }}>
                <div><strong>{a.summary}</strong></div>
                <div style={{ fontSize: 12, color: '#5C6B7A' }}>{a.userName} · {fmtDateTime(a.ts)}</div>
              </div>
            ))}
          </Card>
        </div>
      </div>

      {r.showDrive && <DocumentCard link={r.driveLink} canAdd={r.can.edit} editTo={editPath(r, true)} />}

      {letter && <LetterModal recordId={r.id} onClose={() => setLetter(false)} />}
      {tagEdit && <AgendaEditModal r={r} onClose={() => setTagEdit(false)} />}
      <ConfirmModal isOpen={del} onClose={() => setDel(false)} title="Delete record" message={`Delete “${r.title}”? This cannot be undone, and the deletion will be recorded in the audit log.`}
        onConfirm={async () => { await api.records.remove(r.id); toast('Record deleted.', 'success'); nav(`/records/${type}`); }} />
    </div>
  );
}
