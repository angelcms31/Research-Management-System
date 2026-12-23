// "Export" button with Excel / PDF choices. `request` says what to export: { kind, ...filters }. The API builds the table.
import React, { useState } from 'react';
import { Btn, Icon, useToast } from './ui.jsx';
import { exportTable } from '../lib/export.js';
import { useMenu } from '../lib/hooks.js';

export default function ExportMenu({ request, variant = 'ghost', size = 'md', label = 'Export' }) {
  const [open, setOpen, ref] = useMenu();
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const run = async (fmt) => {
    setOpen(false);
    setBusy(true);
    try {
      if (!await exportTable(request, fmt)) { toast('There is nothing to export for the current selection.', 'warning'); return; }
      toast(fmt === 'xlsx' ? 'Excel file downloaded.' : 'PDF is ready — choose “Save as PDF” in the print dialog.', 'success');
    } catch (e) {
      toast(`Export failed: ${e.message || 'unexpected error'}`, 'error');
    } finally { setBusy(false); }
  };

  const item = { display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '10px 14px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, textAlign: 'left', color: 'var(--text)' };
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <Btn variant={variant} size={size} icon="download" busy={busy} onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu">{busy ? 'Exporting…' : label}<Icon name="chevron-down" size={12} /></Btn>
      {open && (
        <div role="menu" className="popover export-menu" style={{ minWidth: 180 }}>
          <button role="menuitem" type="button" style={item} onClick={() => run('xlsx')}><Icon name="download" size={14} color="var(--good)" />Excel (.xlsx)</button>
          <button role="menuitem" type="button" style={item} onClick={() => run('pdf')}><Icon name="printer" size={14} color="var(--bad)" />PDF (print)</button>
        </div>
      )}
    </div>
  );
}
