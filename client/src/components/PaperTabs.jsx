// The tabs of Research Papers: every paper in one search, then one list per kind of paper.
import React from 'react';
import { Tabs } from './ui.jsx';
import { useUser } from '../api/hooks.jsx';
import { visibleTypes } from '../../../shared/perm.js';

const SHORT = { 'faculty-research': 'Faculty', 'student-research': 'Student', 'employee-research': 'Employee', 'presented-papers': 'Presented', 'published-journals': 'Journals' };

export default function PaperTabs({ active }) {
  const types = visibleTypes(useUser()).map((t) => ({ id: t.id, label: SHORT[t.id], to: `/records/${t.id}` }));
  return <Tabs label="Kind of paper" active={active} items={[{ id: 'all', label: 'All', to: '/repository' }, ...types]} />;
}
