// The Acknowledgement Letter exactly as it was sent: the saved copy, not one rebuilt from the current record.
import React from 'react';
import { Async, Badge, Btn, Modal, useToast } from './ui.jsx';
import { emails, records } from '../api/index.js';
import { useQuery } from '../api/hooks.jsx';
import { letterHtml, mailtoHref } from '../../../shared/letter.js';
import { EMAIL_STATUS } from '../../../shared/schema.js';
import { fmtDateTime } from '../../../shared/data.js';
import { printHtml } from '../lib/export.js';

const seal = () => new URL('plm-seal.png', document.baseURI).href;

// Open it by record or by Email Log entry.
export default function LetterModal({ recordId, emailId, onClose }) {
  const toast = useToast();
  const q = useQuery(() => (emailId ? emails.get(emailId) : records.letter(recordId)), [emailId, recordId]);
  const m = q.data;
  const row = (k, v) => <div style={{ display: 'flex', gap: 8, fontSize: 13.5, padding: '2px 0' }}><span style={{ width: 62, color: '#5C6B7A', flexShrink: 0 }}>{k}</span><span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{v}</span></div>;
  return (
    <Modal isOpen onClose={onClose} title="Acknowledgement Letter" width={760}
      footer={<>
        <Btn variant="ghost" onClick={onClose}>Close</Btn>
        <Btn variant="secondary" icon="external" disabled={!m} onClick={() => { window.location.href = mailtoHref(m.to, m.letter); toast('Opening your email app…', 'info'); }} title="Opens a ready-to-send draft in your own email program">Open in email app</Btn>
        <Btn icon="printer" disabled={!m} onClick={() => printHtml(letterHtml(m.letter, seal())).then(() => toast('Letter ready: choose “Save as PDF” in the print dialog.', 'success'))}>Download / print (PDF)</Btn>
      </>}>
      <Async q={q}>{(e) => (
        <>
          <div style={{ background: '#F7F8FA', border: '1px solid #D9DEE4', borderRadius: 8, padding: '10px 14px', marginBottom: 12 }}>
            {row('From', 'PLM Research Office')}
            {row('To', e.to)}
            {row('Subject', <strong>{e.subject}</strong>)}
            {row('Sent', <>{fmtDateTime(e.sentAt)} <Badge variant={EMAIL_STATUS[e.status].variant} style={{ marginLeft: 6 }}>{EMAIL_STATUS[e.status].label}</Badge></>)}
          </div>
          <iframe title={`Acknowledgement Letter ${e.controlNo}`} srcDoc={letterHtml(e.letter, seal())} style={{ width: '100%', height: 520, border: '1px solid #D9DEE4', borderRadius: 6, background: '#fff' }} />
        </>
      )}</Async>
    </Modal>
  );
}
