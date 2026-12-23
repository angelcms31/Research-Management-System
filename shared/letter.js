// Acknowledgement Letter: control numbers, the letter itself and the Email Log entry.
// One structure (`letterParts`) feeds the on-screen preview, the printable PDF and the plain-text email body.
// The parts are saved with the Email Log entry, so a sent letter never changes when the paper is edited later.
import { TYPES, UNIT } from './schema.js';
import { agendaLabel, agendaOf } from './agenda.js';
import { ymd } from './text.js';
import { authorLabel, authorNames, fmtDate, journalTypeText, leadAuthor, nameOf, semesterName } from './data.js';

export const CONTROL_RE = /^PLM-RMS-\d{4}-\d{6}$/;
export const makeControlNo = (year, seq) => `PLM-RMS-${year}-${String(seq).padStart(6, '0')}`;

// Next free control number. The sequence restarts every calendar year (our assumption): PLM-RMS-2026-000001, -000002 …
export function nextControlNo(records, when = new Date()) {
  const year = ymd(when).slice(0, 4);
  const prefix = `PLM-RMS-${year}-`;
  const last = records.reduce((m, r) => (r.controlNo?.startsWith(prefix) ? Math.max(m, parseInt(r.controlNo.slice(prefix.length), 10) || 0) : m), 0);
  return makeControlNo(year, last + 1);
}

export function letterParts(db, r) {
  const t = TYPES[r.type];
  const lead = leadAuthor(db, r);
  const sent = r.createdAt;
  const unit = r.office ? ['Office', nameOf(db, 'offices', r.office)] : [UNIT.one, nameOf(db, 'colleges', r.college)];
  const ag = agendaOf(r);
  const rows = [
    ['Control No.', r.controlNo], ['Record ID', r.id], ['Record type', t.singular], ['Title', r.title], ['Author(s)', authorNames(db, r)], unit,
    ...(r.type === 'published-journals' ? [['Journal', r.journal], ['Journal type', journalTypeText(db, r)]] : []),
    ['Academic year / semester', `${r.year} · ${semesterName(db, r.semester)}`],
    ['Research Agenda', agendaLabel(ag.agenda)], ['Sustainability agenda', ag.sustainable ? 'Yes' : 'No'], ['Uploaded on', fmtDate(sent)],
  ];
  return {
    controlNo: r.controlNo, date: fmtDate(sent), to: r.email, salutation: lead ? authorLabel(r, lead) : 'Researcher', rows,
    paragraphs: [
      `This letter confirms that your research paper, “${r.title}”, has been uploaded and accredited in the PLM Research Management System (PLM-RMS).`,
      `It is recorded under Control No. ${r.controlNo}. Please keep this number and quote it in any correspondence with the Research Office.`,
    ],
    subject: `Acknowledgement Letter ${r.controlNo}: your research has been uploaded and accredited`,
  };
}

// Plain-text version (used as the email body and for the "Open in email app" link).
export function letterText(p) {
  return [
    'Pamantasan ng Lungsod ng Maynila · Research Office', 'ACKNOWLEDGEMENT LETTER', `Control No.: ${p.controlNo}`, `Date: ${p.date}`, '',
    `Dear ${p.salutation},`, '', ...p.paragraphs.flatMap((x) => [x, '']), ...p.rows.map(([k, v]) => `${k}: ${v}`), '',
    'Respectfully,', 'Research Office', 'Pamantasan ng Lungsod ng Maynila',
  ].join('\n');
}
export const mailtoHref = (to, p) => `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(p.subject)}&body=${encodeURIComponent(letterText(p))}`;

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// The printable letter as a complete HTML document (shown in an iframe, printed via the browser's "Save as PDF").
export function letterHtml(p, seal) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(p.controlNo)}</title><style>
    @page { size: A4 portrait; margin: 18mm 18mm 20mm; }
    body { font-family: 'Source Sans 3', Arial, sans-serif; color: #1F2933; font-size: 13px; line-height: 1.55; margin: 0; padding: 28px 34px; }
    header { display: flex; align-items: center; gap: 14px; border-bottom: 3px solid #1F3A93; padding-bottom: 10px; margin-bottom: 18px; }
    header img { width: 62px; height: 62px; } .uni { font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: #5C6B7A; font-weight: 600; } .sys { font-size: 17px; font-weight: 700; color: #1F3A93; }
    h1 { font-size: 17px; letter-spacing: .08em; margin: 0 0 4px; text-align: center; } .ctl { text-align: center; font-size: 15px; font-weight: 700; color: #1F3A93; margin-bottom: 16px; }
    .meta { display: flex; justify-content: space-between; margin-bottom: 14px; } p { margin: 0 0 11px; }
    table { width: 100%; border-collapse: collapse; margin: 6px 0 16px; } td { padding: 5px 8px; border-bottom: 1px solid #D9DEE4; vertical-align: top; } td:first-child { width: 34%; color: #5C6B7A; font-weight: 600; }
    .sig { margin-top: 26px; }
  </style></head><body>
  <header><img src="${seal}" alt="PLM seal"><div><div class="uni">Pamantasan ng Lungsod ng Maynila</div><div class="sys">Research Office · Research Management System</div></div></header>
  <h1>ACKNOWLEDGEMENT LETTER</h1><div class="ctl">Control No. ${esc(p.controlNo)}</div>
  <div class="meta"><span>To: <strong>${esc(p.to)}</strong></span><span>${esc(p.date)}</span></div>
  <p>Dear ${esc(p.salutation)},</p>${p.paragraphs.map((x) => `<p>${esc(x)}</p>`).join('')}
  <table>${p.rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
  <div class="sig">Respectfully,<br><strong>Research Office</strong><br>Pamantasan ng Lungsod ng Maynila</div>
  </body></html>`;
}

// The Email Log entry (id is added by the caller). `to` and `letter` are fixed at the time of sending.
export function makeEmail(db, r, when = new Date()) {
  const letter = letterParts(db, r);
  return { to: r.email, subject: letter.subject, recordId: r.id, controlNo: r.controlNo, sentAt: when.toISOString(), status: 'sent', letter };
}
