import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, ApiError } from './api';
import { sampleApi } from './sampleApi';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);
const ss = (k, v) => (v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v));

export function Provider({ children }) {
  const [user, setUser] = useState(() => sessionStorage.getItem('cl_user'));
  const [role, setRole] = useState(() => sessionStorage.getItem('cl_role') || 'Operator');
  const [mode, setMode] = useState(() => sessionStorage.getItem('cl_mode') || 'api'); // 'api' = real server, 'sample' = offline sample data
  const [selected, setSelected] = useState('i1');
  const [data, setData] = useState(null);
  const [load, setLoad] = useState('loading');  // loading | ready | error
  const [loadErr, setLoadErr] = useState('');
  const [stale, setStale] = useState(false);     // a background refresh failed; showing older data
  const [alerts, setAlerts] = useState([]);
  const [ticks, setTicks] = useState(['A', 'B']);
  const [log, setLog] = useState([]);            // FR-14 decision log (from the server)
  const [toast, setToast] = useState(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [query, setQuery] = useState('');
  const timer = useRef();

  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const say = useCallback((msg, undo) => {
    clearTimeout(timer.current);
    setToast({ msg, undo });
    timer.current = setTimeout(() => setToast(null), 6000);
  }, []);

  const login = (name, token, r, m = 'api') => {
    ss('cl_user', name); ss('cl_token', token); ss('cl_role', r); ss('cl_mode', m);
    setLoad('loading'); setData(null); setMode(m); setRole(r); setUser(name);
  };
  const logout = useCallback((flash) => {
    ['cl_user', 'cl_token', 'cl_role', 'cl_mode'].forEach((k) => ss(k, null));
    if (flash) sessionStorage.setItem('cl_flash', flash);
    setUser(null); setData(null); setMode('api');
  }, []);

  // Every data request goes through here. A 401 means the token expired: send the person back to sign in.
  const call = useCallback(async (method, path, body) => {
    try { return await (mode === 'sample' ? sampleApi(method, path, body) : api(method, path, body)); }
    catch (e) { if (e instanceof ApiError && e.status === 401 && mode === 'api') logout('Your session has expired. Sign in again.'); throw e; }
  }, [mode, logout]);

  const refresh = useCallback(async (silent) => {
    try {
      const [incidents, overview, resources, hospitals, units, roads, transport, utilities, weather, options, al, decisions] = await Promise.all([
        call('GET', '/incidents'), call('GET', '/overview'), call('GET', '/resources'), call('GET', '/hospitals'), call('GET', '/units'),
        call('GET', '/conditions/roads'), call('GET', '/conditions/transport'), call('GET', '/conditions/utilities'), call('GET', '/conditions/weather'),
        call('GET', '/options'), call('GET', '/alerts'), call('GET', '/decisions')
      ]);
      setData({ lastUpdated: overview.lastUpdated, incidents, counts: resources.counts, resources: resources.rows, hospitals, units, roads, transport, utilities, weather, options });
      setAlerts(al); setLog(decisions); setLoad('ready'); setStale(false);
    } catch (e) {
      if (silent) setStale(true); else { setLoadErr(e.message); setLoad('error'); }
    }
  }, [call]);

  useEffect(() => { if (user) { setLoad('loading'); refresh(false); } }, [user, mode, refresh]);
  useEffect(() => { // keep "last updated" honest: refresh every 30 seconds while signed in
    if (!user || load !== 'ready') return undefined;
    const t = setInterval(() => refresh(true), 30000);
    return () => clearInterval(t);
  }, [user, load, refresh]);

  const alertAct = async (id, action, state) => {
    await call('POST', '/alerts/' + action, { id });
    setAlerts((l) => l.map((a) => (a.id === id ? { ...a, state } : a)));
  };
  const dismiss = (id) => alertAct(id, 'dismiss', 'dismissed').then(() => say('Alert dismissed.', () => alertAct(id, 'restore', 'new').catch((e) => say(e.message)))).catch((e) => say(e.message));
  const ack = (id) => alertAct(id, 'ack', 'ack').then(() => say('Alert acknowledged.')).catch((e) => say(e.message));
  const toggleTick = (id) => setTicks((t) => (t.includes(id) ? t.filter((x) => x !== id) : t.length < 3 ? [...t, id] : t));

  const chosen = log.filter((d) => d.incidentId === selected && !d.undone).map((d) => ({ id: d.optionId, time: d.chosenAt, decisionId: d.id }))[0] || null;
  const choose = async (optionId) => {
    try { const d = await call('POST', '/decisions', { incidentId: selected, optionId }); setLog((l) => [...l, d]); }
    catch (e) { say(e.message); }
  };
  const undoChoice = async () => {
    if (!chosen) return;
    try { const d = await call('POST', `/decisions/${chosen.decisionId}/undo`); setLog((l) => l.map((x) => (x.id === d.id ? d : x))); say('Choice undone.'); }
    catch (e) { say(e.message); }
  };

  const v = { user, role, mode, login, logout, selected, setSelected, data, load, loadErr, refresh, stale, call, startSample: () => login('operator (sample)', null, 'Operator', 'sample'), alerts, dismiss, ack, ticks, toggleTick, chosen, choose, undoChoice, log, toast, setToast, say, online, query, setQuery };
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
