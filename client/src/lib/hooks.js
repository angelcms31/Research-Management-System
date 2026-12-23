import { useEffect, useRef, useState } from 'react';

// sessionStorage-backed state: filters survive navigation within the session (no paper or personal data is kept).
export function useSessionState(key, init) {
  const [v, setV] = useState(() => { try { return { ...init, ...JSON.parse(sessionStorage.getItem(key)) }; } catch { return init; } });
  const set = (patch) => setV((p) => { const n = { ...p, ...patch }; try { sessionStorage.setItem(key, JSON.stringify(n)); } catch { /* ignore */ } return n; });
  return [v, set];
}

// Open/closed state of a small menu that closes when you click outside it or press Esc.
export function useMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const k = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, []);
  return [open, setOpen, ref];
}
