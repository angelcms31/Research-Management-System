// Import people or older papers from Excel or CSV: choose a file, check every row, then confirm. Nothing is saved before that.
import React, { useState } from 'react';
import { Alert, Badge, Btn, Card, CardTitle, FormField, Select, useToast } from '../components/ui.jsx';
import { imports } from '../api/index.js';
import { useAction } from '../api/hooks.jsx';
import { IMPORT_KINDS } from '../../../shared/imports.js';

const STATE = { ok: ['Ready', 'success'], incomplete: ['Incomplete', 'warning'], error: ['Not saved', 'error'] };

function downloadTemplate(kind) {
  const line = IMPORT_KINDS[kind].columns.map((c) => `"${c}"`).join(',');
  const url = URL.createObjectURL(new Blob([`\uFEFF${line}\r\n`], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: `import-${kind}.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Import() {
  const toast = useToast();
  const [kind, setKind] = useState('');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [check, setCheck] = useState(null);
  const [show, setShow] = useState('');
  const [letters, setLetters] = useState(false);
  const [done, setDone] = useState(null);
  const [busy, run] = useAction();
  const cfg = IMPORT_KINDS[kind];

  const restart = () => { setCheck(null); setDone(null); setFile(null); setShow(''); setLetters(false); setError(''); };
  const choose = (f) => {
    setError(''); setFile(null);
    if (!f) return;
    if (!/\.(xlsx|csv)$/i.test(f.name)) { setError('Choose an Excel (.xlsx) or CSV (.csv) file.'); return; }
    if (f.size > 5 * 1024 * 1024) { setError('The file is larger than 5 MB. Split it into smaller files.'); return; }
    setFile(f);
  };
  const doCheck = () => run(async () => { try { setCheck(await imports.preview(kind, file)); } catch (e) { setError(e.message); } });
  const confirm = () => run(async () => { try { setDone(await imports.confirm(check.id, { sendLetters: letters })); toast('Import finished.', 'success'); } catch (e) { toast(e.message, 'error'); } });

  if (done) {
    return (
      <Card style={{ maxWidth: 640 }}>
        <CardTitle title="Import finished" sub={done.label} />
        <Alert tone="success"><strong>{done.saved} row{done.saved === 1 ? '' : 's'} saved.</strong>{done.first && <> Control Numbers {done.first} to {done.last}.</>}</Alert>
        {done.incomplete > 0 && <Alert tone="warning" style={{ marginTop: 10 }}>{done.incomplete} paper{done.incomplete === 1 ? ' is' : 's are'} marked Incomplete. The missing fields must be filled in at the next edit.</Alert>}
        {done.skipped > 0 && <Alert tone="error" style={{ marginTop: 10 }}>{done.skipped} row{done.skipped === 1 ? ' was' : 's were'} not saved. Fix {done.skipped === 1 ? 'it' : 'them'} in your file and import only {done.skipped === 1 ? 'that row' : 'those rows'} again.</Alert>}
        <div style={{ marginTop: 16 }}><Btn icon="plus" onClick={restart}>Import another file</Btn></div>
      </Card>
    );
  }

  if (check) {
    const save = check.counts.ok + check.counts.incomplete;
    const rows = check.rows.filter((r) => !show || r.status === show);
    return (
      <Card pad={false} style={{ overflow: 'hidden' }}>
        <div style={{ padding: '18px 22px', borderBottom: '1px solid #D9DEE4' }}>
          <CardTitle title={`Check before saving: ${check.label}`} sub={`${check.fileName} · nothing has been saved yet`} />
          {check.notice && <Alert tone="info" style={{ marginBottom: 12 }}>{check.notice}</Alert>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[['', `All rows (${check.rows.length})`], ['ok', `Ready (${check.counts.ok})`], ...(check.paper ? [['incomplete', `Incomplete (${check.counts.incomplete})`]] : []), ['error', `Not saved (${check.counts.error})`]].map(([v, label]) => (
              <button key={v} type="button" className="btn" aria-pressed={show === v} onClick={() => setShow(v)} style={{ padding: '6px 12px', borderRadius: 6, fontSize: 13, cursor: 'pointer', border: `1.5px solid ${show === v ? '#1F3A93' : '#D9DEE4'}`, background: show === v ? '#E9EDF7' : '#fff', color: show === v ? '#1F3A93' : '#1F2933', fontWeight: show === v ? 600 : 400 }}>{label}</button>
            ))}
          </div>
        </div>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Row</th><th>{check.paper ? 'Paper' : 'Name'}</th><th>Result</th><th>Details</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={4} style={{ color: '#5C6B7A' }}>No rows here.</td></tr>}
            {rows.map((r) => (
              <tr key={r.row}>
                <td style={{ color: '#5C6B7A' }}>{r.row}</td>
                <td style={{ minWidth: 220 }}><div style={{ fontWeight: 500 }}>{r.name || '—'}</div><div style={{ fontSize: 12, color: '#5C6B7A' }}>{r.sub}</div></td>
                <td><Badge variant={STATE[r.status][1]}>{STATE[r.status][0]}</Badge></td>
                <td style={{ minWidth: 220, fontSize: 13, lineHeight: 1.5 }}>
                  {r.errors.map((e) => <div key={e} style={{ color: '#9B1B1B' }}>{e}</div>)}
                  {r.missing.length > 0 && <div style={{ color: '#7A5110' }}>Missing: {r.missing.join(', ')}</div>}
                  {r.status === 'ok' && <span style={{ color: '#5C6B7A' }}>No problems found</span>}
                </td>
              </tr>
            ))}
          </tbody></table></div>
        <div style={{ padding: '16px 22px', borderTop: '1px solid #D9DEE4', background: '#FAFBFC' }}>
          {check.paper && (
            <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 14, lineHeight: 1.5, marginBottom: 14, cursor: 'pointer' }}>
              <input type="checkbox" checked={letters} onChange={(e) => setLetters(e.target.checked)} style={{ accentColor: '#1F3A93', marginTop: 4 }} />
              <span>Send Acknowledgement Letters to the researchers of these papers<br /><span style={{ fontSize: 12.5, color: '#5C6B7A' }}>Off by default. Every saved paper gets a Control Number either way. Papers without an email address get no letter.</span></span>
            </label>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Btn variant="ghost" onClick={restart}>Cancel</Btn>
            <Btn icon="check" busy={busy} disabled={!save} onClick={confirm}>Save {save} row{save === 1 ? '' : 's'}{check.counts.error ? `, skip ${check.counts.error}` : ''}</Btn>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card style={{ maxWidth: 640 }}>
      <CardTitle title="Import from Excel or CSV" sub="Every row is checked first. Nothing is saved until you confirm." />
      <div className="form-stack">
        <FormField label="What are you importing?" required><Select value={kind} onChange={(v) => { setKind(v); setError(''); }} placeholder="Choose a list" options={Object.entries(IMPORT_KINDS).map(([value, k]) => ({ value, label: `${k.group}: ${k.label}` }))} /></FormField>
        {cfg && <div style={{ background: '#F7F8FA', border: '1px solid #D9DEE4', borderRadius: 6, padding: '12px 14px', fontSize: 13, lineHeight: 1.6, color: '#5C6B7A' }}>
          <strong style={{ color: '#1F2933' }}>Columns:</strong> {cfg.columns.join(', ')}
          <div style={{ marginTop: 8 }}><Btn size="sm" variant="secondary" icon="download" onClick={() => downloadTemplate(kind)}>Download template (CSV)</Btn></div>
          {cfg.paper && <div style={{ marginTop: 8 }}>Older papers with missing details are accepted and marked Incomplete.</div>}
        </div>}
        <FormField label="File" required error={error} hint="Excel (.xlsx) or CSV, up to 5 MB.">
          <input className="field" type="file" accept=".xlsx,.csv" disabled={!kind} onChange={(e) => choose(e.target.files[0])} style={{ width: '100%', fontSize: 14, border: '1.5px solid #D9DEE4', borderRadius: 6, padding: 8, background: '#fff' }} />
        </FormField>
        <div><Btn icon="eye" busy={busy} disabled={!kind || !file} onClick={doCheck}>Check file</Btn></div>
      </div>
    </Card>
  );
}
