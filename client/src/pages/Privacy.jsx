// Privacy Notice. The wording must come from PLM (its Data Protection Officer); nothing here is an approved text.
import React from 'react';
import { Link } from 'react-router-dom';
import { Alert, Card } from '../components/ui.jsx';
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
    <div style={{ minHeight: '100%', background: '#F7F8FA', padding: '32px 16px 48px' }}>
      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
          <img src="./plm-seal.png" alt="Seal of Pamantasan ng Lungsod ng Maynila" style={{ width: 60, height: 60, objectFit: 'contain' }} />
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#5C6B7A', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Pamantasan ng Lungsod ng Maynila</div>
            <h1 style={{ fontSize: 24, fontWeight: 700 }}>Privacy Notice</h1>
          </div>
        </div>
        <Alert tone="warning" style={{ marginBottom: 16 }}><strong>Placeholder: PLM must supply this text.</strong> The sections below only list what the notice should cover. They are not an official notice.</Alert>
        <Card>
          {SECTIONS.map(([title, need], i) => (
            <section key={title} style={{ padding: '16px 0', borderTop: i ? '1px solid #F0F2F4' : 'none' }}>
              <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>{title}</h2>
              <p style={{ fontSize: 14, lineHeight: 1.6, color: '#7A5110', background: '#FEF3E2', border: '1px dashed #B7791F88', borderRadius: 6, padding: '10px 14px' }}><strong>[To be provided by PLM]</strong> {need}</p>
            </section>
          ))}
        </Card>
        <p style={{ marginTop: 18, fontSize: 14 }}><Link to={user ? '/dashboard' : '/login'}>{user ? 'Back to the system' : 'Back to sign in'}</Link></p>
      </div>
    </div>
  );
}
