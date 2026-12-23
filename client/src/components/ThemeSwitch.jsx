import React from 'react';
import { Icon } from './ui.jsx';
import { setTheme, useTheme } from '../lib/theme.js';

export default function ThemeSwitch() {
  const dark = useTheme() === 'dark';
  return (
    <button type="button" role="switch" aria-checked={dark} aria-label="Dark mode" title={dark ? 'Dark mode is on' : 'Dark mode is off'} className="theme-switch" onClick={() => setTheme(dark ? 'light' : 'dark')}>
      <Icon name="sun" size={16} /><Icon name="moon" size={15} />
      <span className="knob"><Icon name={dark ? 'moon' : 'sun'} size={16} strokeWidth={2.2} /></span>
    </button>
  );
}
