import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

const PATHS = {
  warn: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
  check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  err: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z',
  info: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
  x: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  clock: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
  eye: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
  bell: 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
  dash: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
  res: 'M19 3H5c-1.1 0-1.99.9-1.99 2L3 19c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-1 11h-4v4h-4v-4H6v-4h4V6h4v4h4v4z',
  cloud: 'M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z',
  plan: 'M9.01 14H2v2h7.01v3L13 15l-3.99-4v3zm5.98-1v-3H22V8h-7.01V5L11 9l3.99 4z',
  wifi: 'M1 9l2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.08 2.93 1 9zm8 8l3 3 3-3c-1.65-1.66-4.34-1.66-6 0zm-4-4l2 2c2.76-2.76 7.24-2.76 10 0l2-2C15.14 9.14 8.87 9.14 5 13z'
};

export const Icon = ({ n, size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}>
    <path d={PATHS[n]} fill={color} />
  </svg>
);

const BADGES = {
  High: ['error', 'warn', 'High'], Medium: ['warning', 'diamond', 'Medium'], Low: ['success', 'dot', 'Low'],
  Available: ['success', 'check', 'Available'], Busy: ['warning', 'clock', 'Busy'], Full: ['muted', 'x', 'Full – Unavailable'],
  Limited: ['warning', 'diamond', 'Limited']
};
const shape = (s) =>
  s === 'diamond' ? <span style={{ width: 10, height: 10, background: 'currentColor', transform: 'rotate(45deg)' }} /> :
  s === 'dot' ? <span style={{ width: 10, height: 10, background: 'currentColor', borderRadius: '50%' }} /> :
  <Icon n={s} size={16} />;

export const Badge = ({ kind, text }) => {
  const [cls, ic, label] = BADGES[kind];
  return <span className={'badge ' + cls}>{shape(ic)}{text || label}</span>;
};

export const Btn = ({ kind = 'primary', children, ...p }) => <button className={'btn ' + kind} {...p}>{children}</button>;

export const Banner = ({ kind = 'info', children, action }) => (
  <div className={'banner ' + kind} role={kind === 'err' ? 'alert' : 'status'}>
    <Icon n={{ info: 'info', warn: 'warn', err: 'err', ok: 'check' }[kind]} size={22} />
    <span>{children}</span>{action}
  </div>
);

export const Table = ({ head, rows, dimWhen }) => (
  <div className="tablecard">
    <table>
      {head && <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>}
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className={dimWhen && dimWhen(r) ? 'dim' : ''}>
            {r.map((c, j) => <td key={j}>{c}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const Spinner = () => <div className="spinner" role="progressbar" aria-label="Loading" />;

export const StateBlock = ({ kind, message, sub, children }) => (
  <div className="stateblock" role={kind === 'error' ? 'alert' : 'status'}>
    {kind === 'loading' ? <Spinner /> : <Icon n={kind === 'error' ? 'err' : 'info'} size={40} color={kind === 'error' ? 'var(--error)' : 'var(--primary)'} />}
    <h2>{message}</h2>
    {sub && <div className="cap">{sub}</div>}
    {children && <div className="actions">{children}</div>}
  </div>
);

export const KV = ({ k, v, wide }) => (
  <div className={'kv' + (wide ? ' wide' : '')}><span className="k cap">{k}</span><b>{v}</b></div>
);

// Real loading, empty and error handling for a screen. `loader` returns a promise.
// ?state=loading|empty|error still forces a state, so every state can be shown in the demo and in tests.
export function useScreenState(loader, deps = [], isEmpty = () => false) {
  const [sp, setSp] = useSearchParams();
  const forced = sp.get('state');
  const [st, setSt] = useState({ status: 'loading', data: null, err: null });
  const [slow, setSlow] = useState(false);
  const [tick, setTick] = useState(0);
  const lr = useRef(loader); lr.current = loader;
  const em = useRef(isEmpty); em.current = isEmpty;
  useEffect(() => {
    let live = true;
    setSlow(false);
    const keep = (s) => (s.status === 'ready' && s.data ? s : { ...s, status: 'loading' }); // refresh quietly when data is already shown
    if (forced === 'loading') { setSt(keep); const t = setTimeout(() => setSlow(true), 3000); return () => { live = false; clearTimeout(t); }; }
    if (forced === 'error' || forced === 'empty') { setSt((s) => ({ ...s, status: 'loading' })); const t = setTimeout(() => live && setSt((s) => ({ ...s, status: forced })), 400); return () => { live = false; clearTimeout(t); }; }
    setSt(keep);
    const slowT = setTimeout(() => live && setSlow(true), 3000);
    lr.current().then((d) => live && setSt({ status: em.current(d) ? 'empty' : 'ready', data: d, err: null }), (e) => live && setSt((s) => ({ ...s, status: 'error', err: e }))).finally(() => clearTimeout(slowT));
    return () => { live = false; clearTimeout(slowT); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forced, tick, ...deps]);
  const set = (v) => { const n = new URLSearchParams(sp); v ? n.set('state', v) : n.delete('state'); setSp(n, { replace: true }); };
  return { status: st.status, data: st.data, err: st.err, slow, forced, retry: () => { set(''); setTick((x) => x + 1); }, set };
}

export const DemoState = ({ ss }) => (
  <label className="demo cap">Demo state
    <select value={ss.forced || ''} onChange={(e) => ss.set(e.target.value)} aria-label="Demo state">
      <option value="">Normal</option><option value="loading">Loading</option><option value="empty">Empty</option><option value="error">Error</option>
    </select>
  </label>
);
