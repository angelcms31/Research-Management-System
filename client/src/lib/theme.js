// Light / dark mode. The choice is kept on this device (localStorage); index.html applies it before the first paint.
import { useSyncExternalStore } from 'react';

const KEY = 'plm-theme';
const listeners = new Set();
const current = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
const apply = (theme) => { document.documentElement.dataset.theme = theme; listeners.forEach((fn) => fn()); };

export function setTheme(theme) {
  try { localStorage.setItem(KEY, theme); } catch { /* private window: works until the tab is closed */ }
  apply(theme);
}
window.addEventListener('storage', (e) => { if (e.key === KEY) apply(e.newValue === 'dark' ? 'dark' : 'light'); }); // other open tabs follow

export const useTheme = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, current);
