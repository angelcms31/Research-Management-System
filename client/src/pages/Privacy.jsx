// Privacy Notice. The wording must come from PLM (its Data Protection Officer); nothing here is an approved text.
import React from 'react';
import { Alert, BackLink, Card } from '../components/ui.jsx';
import { useAuth } from '../api/hooks.jsx';

const SECTIONS = [
  ['Who is responsible for your data', 'Name of the office responsible, and the name and contact details of the PLM Data Protection Officer.'],
  ['What we collect', 'The personal data kept in this system, such as names, email addresses, and student or employee numbers.'],
  ['Why we collect it', 'The purposes, and the legal basis under the Data Privacy Act of 2012 (RA 10173).'],
  ['Who can see it', 'Which offices and roles can see the data, and whether it is shared outside PLM.'],
  ['How long we keep it', 'The retention period, and how data is deleted afterwards.'],
  ['Your rights', 'How to ask for access, correction or deletion, and how to file a complaint.'],
];

export default function Privacy() {
  const { user } = useAuth();
  return (
    <div style={{ minHeight: '100%', background: 'var(--page)', padding: '28px 16px 40px' }}>
      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <Card>
          <BackLink to={user ? '/profile' : '/login'} label={user ? 'Back to my profile' : 'Back to sign in'} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '6px 0 14px' }}>
            <img src="./plm-seal.webp" alt="Seal of Pamantasan ng Lungsod ng Maynila" style={{ width: 52, height: 52, objectFit: 'contain' }} />
            <div>
              <h1 style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.25 }}>Privacy Notice</h1>
              <p style={{ fontSize: 14, color: 'var(--muted)' }}>Pamantasan ng Lungsod ng Maynila</p>
            </div>
          </div>
          <Alert tone="warning" title="Placeholder: PLM must supply this text." style={{ marginBottom: 8 }}>The sections below only list what the notice should cover. They are not an official notice.</Alert>
          {SECTIONS.map(([title, need]) => (
            <section key={title} style={{ padding: '14px 0', borderTop: '1px solid var(--line)' }}>
              <h2 style={{ fontSize: 16, fontWeight: 800, marginBottom: 4 }}>{title}</h2>
              <p style={{ fontSize: 14, lineHeight: 1.6 }}>{need} <span style={{ color: 'var(--muted)' }}>(To be provided by PLM)</span></p>
            </section>
          ))}
        </Card>
      </div>
    </div>
  );
}
