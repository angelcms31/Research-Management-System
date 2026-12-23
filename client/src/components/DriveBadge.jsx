// Table indicator: does this record have a Google Drive document? (the API only says so to people allowed to see it)
import React from 'react';
import { Badge, Icon } from './ui.jsx';

export default function DriveBadge({ r }) {
  if (r.hasDrive) return <Badge variant="success" style={{ gap: 4 }}><Icon name="link" size={12} />Linked</Badge>;
  return <span style={{ color: 'var(--muted)' }} title="No Google Drive link">—</span>;
}
