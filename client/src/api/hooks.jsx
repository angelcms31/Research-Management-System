// How the screens read data: loading, error and "keep showing the old rows while the new ones load" in one place.
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as api from './index.js';
import { onDataChange } from './transport.js';

export function useQuery(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => onDataChange(reload), [reload]);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, error: null, loading: true }));
    fn().then((data) => live && setState({ data, error: null, loading: false }), (error) => live && setState({ data: null, error, loading: false }));
    return () => { live = false; };
  }, [...deps, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, reload };
}

// Waits for a pause in typing before the value is used in a request.
export function useDebounced(value, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

// Runs one save at a time: `busy` disables the button, so a double click cannot save twice.
export function useAction() {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const run = async (fn) => {
    if (lock.current) return undefined;
    lock.current = true; setBusy(true);
    try { return await fn(); } finally { lock.current = false; setBusy(false); }
  };
  return [busy, run];
}

// ─── Signed-in user ────────────────────────────────────────────────────────────
const AuthCtx = createContext(null);
export function AuthProvider({ children }) {
  const q = useQuery(() => api.auth.me().catch((e) => { if (e.status === 401) return { user: null }; throw e; }));
  const { reload } = q;
  // A delegation starts and ends by date, so check again now and then.
  useEffect(() => { const t = setInterval(reload, 60000); return () => clearInterval(t); }, [reload]);
  return <AuthCtx.Provider value={{ user: q.data?.user || null, loading: q.loading && !q.data, error: q.error, reload }}>{children}</AuthCtx.Provider>;
}
export const useAuth = () => useContext(AuthCtx);
export const useUser = () => useContext(AuthCtx).user;

// ─── Reference data (courses, programs, offices, semesters, years, journal types, agencies, settings) ──
const LookupCtx = createContext(null);
export const LookupProvider = LookupCtx.Provider;
export const useLookups = () => useContext(LookupCtx);
