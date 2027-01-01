import React, { Suspense, lazy, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './api/hooks.jsx';
import { ToastProvider } from './components/ui.jsx';
import './theme.css';
import './index.css';

// Role switcher and screen-state preview. `import.meta.env.DEV` is false in a build, so none of it is included there.
const DevBar = import.meta.env.DEV ? lazy(() => import('./dev/DevBar.jsx')) : null;

function Root() {
  const [view, setView] = useState(0); // a new number redraws every page from scratch
  return (
    <>
      <div className="app"><App key={view} /></div>
      {DevBar && <Suspense fallback={null}><DevBar onRedraw={() => setView((v) => v + 1)} /></Suspense>}
    </>
  );
}

// After an update, an old open tab may ask for a screen file that no longer exists: reload once to get the new version.
window.addEventListener('vite:preloadError', (e) => {
  const last = +sessionStorage.getItem('plm-reloaded') || 0;
  if (!navigator.onLine || Date.now() - last < 60000) return;
  sessionStorage.setItem('plm-reloaded', Date.now());
  e.preventDefault();
  window.location.reload();
});

// HashRouter: works from any static host or file server without rewrite rules.
createRoot(document.getElementById('root')).render(
  <HashRouter>
    <ToastProvider>
      <AuthProvider>
        <Root />
      </AuthProvider>
    </ToastProvider>
  </HashRouter>,
);
