// Research Agenda tag + Sustainability flag (Rev 5): badges, and the administrator's correction dialog.
import React, { useState } from 'react';
import { Badge, Btn, FormField, Modal, Select, useToast } from './ui.jsx';
import { records } from '../api/index.js';
import { useAction } from '../api/hooks.jsx';
import { AGENDA_OPTIONS, agendaLabel, agendaOf } from '../../../shared/agenda.js';

export const AgendaBadge = ({ r, style }) => { const a = AGENDA_OPTIONS.find((x) => x.id === agendaOf(r).agenda); return <Badge color={a.color} style={style}>{a.label}</Badge>; };
export const SustainBadge = ({ r }) => { const y = agendaOf(r).sustainable; return <Badge variant={y ? 'success' : 'muted'}>{y ? 'Yes' : 'No'}</Badge>; };

// Administrator only: change the tag by hand, or hand it back to automatic tagging.
export function AgendaEditModal({ r, onClose }) {
  const toast = useToast();
  const cur = agendaOf(r);
  const [agenda, setAgenda] = useState(cur.agenda);
  const [sustainable, setSustainable] = useState(cur.sustainable ? 'yes' : 'no');
  const [busy, run] = useAction();
  const send = (value, message, tone) => run(async () => { try { await records.setAgenda(r.id, value); toast(message, tone); onClose(); } catch (e) { toast(e.message, 'error'); } });
  const save = () => send({ agenda, sustainable: sustainable === 'yes' }, 'Research Agenda tag corrected.', 'success');
  const reset = () => send(null, 'Back to automatic tagging.', 'info');
  return (
    <Modal isOpen onClose={onClose} title="Correct Research Agenda tag" width={460}
      footer={<>{cur.manual && <Btn variant="ghost" onClick={reset} style={{ marginRight: 'auto' }}>Use automatic tag</Btn>}<Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn busy={busy} onClick={save}>Save correction</Btn></>}>
      <p style={{ fontSize: 13.5, color: '#5C6B7A', lineHeight: 1.5, marginBottom: 14 }}>The tag was chosen automatically from the title, abstract and keywords. Correct it if it is wrong; the change is recorded in the audit log.</p>
      <div className="form-stack">
        <FormField label="Research Agenda" required><Select value={agenda} onChange={setAgenda} options={AGENDA_OPTIONS.map((a) => ({ value: a.id, label: a.label }))} /></FormField>
        <FormField label="Falls under the Sustainability agenda?" required hint={`Currently ${agendaLabel(cur.agenda)} · Sustainability ${cur.sustainable ? 'Yes' : 'No'}${cur.manual ? ' (manually corrected)' : ' (automatic)'}.`}>
          <Select value={sustainable} onChange={setSustainable} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} />
        </FormField>
      </div>
    </Modal>
  );
}
