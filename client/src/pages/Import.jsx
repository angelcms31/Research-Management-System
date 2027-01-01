// Import people or older papers from Excel or CSV: choose a file, check every row, then confirm. Nothing is saved before that.
import React, { useState } from 'react';
import { Alert, Badge, Btn, FormField, Select, Sheet, Tabs, useToast } from '../components/ui.jsx';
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

export default function Import(head) {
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
      <Sheet {...head} sub={`Import finished: ${done.label}`}><div className="sheet-body narrow">
        <Alert tone="success" title={`${done.saved} row${done.saved === 1 ? '' : 's'} saved.`}>{done.first && <>Control Numbers {done.first} to {done.last}.</>}</Alert>
        {done.incomplete > 0 && <Alert tone="warning" title={`${done.incomplete} paper${done.incomplete === 1 ? ' is' : 's are'} marked Incomplete.`} style={{ marginTop: 10 }}>The missing fields must be filled in at the next edit.</Alert>}
        {done.skipped > 0 && <Alert tone="error" title={`${done.skipped} row${done.skipped === 1 ? ' was' : 's were'} not saved.`} style={{ marginTop: 10 }}>Fix {done.skipped === 1 ? 'it' : 'them'} in your file and import only {done.skipped === 1 ? 'that row' : 'those rows'} again.</Alert>}
        <div style={{ marginTop: 16 }}><Btn icon="plus" onClick={restart}>Import another file</Btn></div>
      </div></Sheet>
    );
  }

  if (check) {
    const save = check.counts.ok + check.counts.incomplete;
    const rows = check.rows.filter((r) => !show || r.status === show);
    return (
      <Sheet {...head} sub={`Check before saving: ${check.label} · ${check.fileName} · nothing has been saved yet`}>
        <div className="sheet-body" style={{ paddingTop: 0, paddingBottom: 12 }}>
          {check.notice && <Alert tone="info" style={{ marginBottom: 8 }}>{check.notice}</Alert>}
          <Tabs label="Rows" active={show} onChange={setShow} items={[{ id: '', label: 'All rows', count: check.rows.length }, { id: 'ok', label: 'Ready', count: check.counts.ok }, ...(check.paper ? [{ id: 'incomplete', label: 'Incomplete', count: check.counts.incomplete }] : []), { id: 'error', label: 'Not saved', count: check.counts.error }]} />
        </div>
        <div className="tbl-wrap" tabIndex={0} role="region" aria-label="Rows table"><table className="tbl cards">
          <thead><tr><th>Row</th><th>{check.paper ? 'Paper' : 'Name'}</th><th>Result</th><th>Details</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={4} style={{ color: 'var(--muted)' }}>No rows here.</td></tr>}
            {rows.map((r) => (
              <tr key={r.row} className={r.status === 'incomplete' ? 'incomplete' : undefined}>
                <td data-label="Row">{r.row}</td>
                <td data-label={check.paper ? 'Paper' : 'Name'} style={{ minWidth: 220 }}><div><strong>{r.name || '—'}</strong><div className="sub">{r.sub}</div></div></td>
                <td data-label="Result"><Badge variant={STATE[r.status][1]}>{STATE[r.status][0]}</Badge></td>
                <td data-label="Details" style={{ minWidth: 220, lineHeight: 1.5 }}><div>
                  {r.errors.map((e) => <div key={e} style={{ color: 'var(--bad)' }}>{e}</div>)}
                  {r.missing.length > 0 && <div style={{ color: 'var(--warn)' }}>Missing: {r.missing.join(', ')}</div>}
                  {r.status === 'ok' && <span style={{ color: 'var(--muted)' }}>No problems found</span>}
                </div></td>
              </tr>
            ))}
          </tbody></table></div>
        <div className="sheet-body" style={{ paddingTop: 18, borderTop: '1px solid var(--line)' }}>
          {check.paper && (
            <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 14, lineHeight: 1.5, marginBottom: 14, cursor: 'pointer' }}>
              <input type="checkbox" checked={letters} onChange={(e) => setLetters(e.target.checked)} style={{ accentColor: 'var(--link)', marginTop: 4 }} />
              <span>Send Acknowledgement Letters to the researchers of these papers<br /><span style={{ fontSize: 13, color: 'var(--muted)' }}>Off by default. Every saved paper gets a Control Number either way. Papers without an email address get no letter.</span></span>
            </label>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Btn variant="ghost" onClick={restart}>Cancel</Btn>
            <Btn icon="check" busy={busy} disabled={!save} onClick={confirm}>Save {save} row{save === 1 ? '' : 's'}{check.counts.error ? `, skip ${check.counts.error}` : ''}</Btn>
          </div>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet {...head} style={{ maxWidth: 700, margin: '0 auto' }} sub="Add many items from Excel or CSV. Every row is checked first, and nothing is saved until you confirm.">
      <div className="sheet-body form-stack">
        <FormField label="What are you importing?" required><Select value={kind} onChange={(v) => { setKind(v); setError(''); }} placeholder="Choose a list" options={Object.entries(IMPORT_KINDS).map(([value, k]) => ({ value, label: `${k.group}: ${k.label}` }))} /></FormField>
        {cfg && <div style={{ fontSize: 13.5, lineHeight: 1.6, color: 'var(--muted)' }}>
          <strong style={{ color: 'var(--text)' }}>Columns:</strong> {cfg.columns.join(', ')}
          <div style={{ marginTop: 8 }}><Btn size="sm" variant="secondary" icon="download" onClick={() => downloadTemplate(kind)}>Download template (CSV)</Btn></div>
          {cfg.paper && <div style={{ marginTop: 8 }}>Older papers with missing details are accepted and marked Incomplete.</div>}
        </div>}
        <FormField label="File" required error={error} hint="Excel (.xlsx) or CSV, up to 5 MB.">
          <input className="field" type="file" accept=".xlsx,.csv" disabled={!kind} onChange={(e) => choose(e.target.files[0])} style={{ width: '100%', fontSize: 14, border: '1.5px solid var(--control-line)', borderRadius: 'var(--radius-field)', padding: 8, background: 'var(--card)' }} />
        </FormField>
        <div><Btn icon="eye" busy={busy} disabled={!kind || !file} onClick={doCheck}>Check file</Btn></div>
      </div>
    </Sheet>
  );
}
