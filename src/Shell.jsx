import { useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from './store';
import { Banner, Btn, Icon, StateBlock } from './ui';

const NAV = [
  ['Dashboard', '/', 'dash', ['/']],
  ['Incidents & Areas', '/map', 'warn', ['/map', '/incident', '/area']],
  ['Resources', '/resources', 'res', ['/resources', '/hospitals', '/units']],
  ['Conditions & Transport', '/traffic', 'cloud', ['/traffic', '/transport', '/utilities', '/weather']],
  ['Response Planning', '/compare', 'plan', ['/compare', '/impact']]
];

function Notifications({ onClose }) {
  const { alerts, ack, dismiss } = useStore();
  const list = alerts.filter((a) => a.state !== 'dismissed');
  return (
    <div className="scrim right" onClick={onClose}>
      <aside className="drawer" role="dialog" aria-label="Notifications and alerts" onClick={(e) => e.stopPropagation()}>
        <div className="dh"><h2>Notifications / Alerts</h2><Btn kind="secondary" onClick={onClose}>Close</Btn></div>
        {list.length === 0 && <div className="dalert"><b>No alerts right now.</b><span className="cap">New alerts appear here when availability crosses its set limit.</span></div>}
        {list.map((a) => (
          <div className="dalert" key={a.id}>
            <div className="t"><Icon n={a.kind === 'error' ? 'err' : 'warn'} size={22} color={a.kind === 'error' ? 'var(--error)' : 'var(--warning)'} />
              <div><b>{a.title}</b><div className="cap">Updated {a.time}{a.state === 'ack' ? ' · Acknowledged' : ''}</div></div></div>
            <div className="actions">
              <Btn kind="secondary" disabled={a.state === 'ack'} onClick={() => ack(a.id)}>{a.state === 'ack' ? 'Acknowledged' : 'Acknowledge'}</Btn>
              <Btn kind="text" onClick={() => dismiss(a.id)}>Dismiss</Btn>
            </div>
          </div>
        ))}
        <div style={{ marginTop: 'auto', padding: 16 }} className="cap">Alerts appear when hospital or ambulance availability crosses its set limit.</div>
      </aside>
    </div>
  );
}

function Onboarding({ onDone }) {
  return (
    <div className="scrim center">
      <div className="modal" role="dialog" aria-label="Welcome">
        <h1 style={{ color: 'var(--primary)' }}>Welcome to Crisis Lens</h1>
        <div className="cap">Three steps to your first review:</div>
        {['Pick an incident on the Dashboard.', 'Review the affected area and the resources nearby.', 'Compare response options. You make the final decision.'].map((t, i) => (
          <div className="step" key={i}><i>{i + 1}</i><span>{t}</span></div>
        ))}
        <div className="actions"><Btn onClick={onDone}>Get Started</Btn><Btn kind="text" onClick={onDone}>Skip</Btn></div>
      </div>
    </div>
  );
}

export default function Shell() {
  const { user, role, mode, logout, alerts, online, query, setQuery, toast, setToast, say, data, load, loadErr, refresh, startSample, stale } = useStore();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [onb, setOnb] = useState(() => !localStorage.getItem('cl_onboarded'));
  const loc = useLocation();
  const nav = useNavigate();
  if (!user) return <Navigate to="/login" replace />;
  const unread = alerts.filter((a) => a.state === 'new').length;
  const notBuilt = (n) => say(n + ' is not part of this version.');
  return (
    <div className="app">
      <header className="header">
        <Link to="/" className="logo"><Icon n="eye" size={28} />Crisis Lens</Link>
        <input className="search" placeholder="Search incidents, hospitals, areas, roads" aria-label="Search incidents"
          value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && nav('/')} />
        <span className="spacer" />
        <button className="btn hdr" onClick={() => setOpen(true)}><Icon n="bell" />Notifications / Alerts{unread > 0 && <span className="badgecount" aria-label={unread + ' new'}>{unread}</span>}</button>
        <button className="btn hdr" onClick={() => notBuilt('Settings')}>Settings</button>
        <button className="btn hdr" onClick={() => notBuilt('Help')}>Help</button>
        <div style={{ position: 'relative' }}>
          <button className="btn hdr" aria-expanded={menu} onClick={() => setMenu(!menu)}>Profile</button>
          {menu && <div className="card" style={{ position: 'absolute', right: 0, top: 52, padding: 16, width: 220, zIndex: 10, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span className="cap">Signed in as {user} ({role})</span>
            <Btn kind="secondary" onClick={() => { logout(); nav('/login'); }}>Sign Out</Btn></div>}
        </div>
      </header>
      <nav className="side" aria-label="Main">
        {NAV.map(([label, to, ic, group]) => (
          <NavLink key={to} to={to} className={'nav' + (group.includes(loc.pathname) ? ' active' : '')}><Icon n={ic} />{label}</NavLink>
        ))}
        <div className="note">Recommendations only. A person makes the final decision.</div>
      </nav>
      <main className="main">
        {!online && <Banner kind="err">You are offline. Showing data from {data ? data.lastUpdated : 'the last visit'}. Updates resume when the connection returns.</Banner>}
        {mode === 'sample' && <Banner kind="warn">Sample data mode: the server is not being used and nothing you choose is saved.</Banner>}
        {stale && online && mode === 'api' && <Banner kind="warn" action={<Btn kind="secondary" onClick={() => refresh(true)}>Try Again</Btn>}>The latest data could not be loaded. Showing data from {data.lastUpdated}. Trying again every 30 seconds.</Banner>}
        {load === 'loading' && <StateBlock kind="loading" message="Loading the latest data…" sub="If the server was asleep this can take up to a minute." />}
        {load === 'error' && <StateBlock kind="error" message={loadErr || 'The data could not be loaded.'}><Btn onClick={() => refresh(false)}>Try Again</Btn><Btn kind="secondary" onClick={startSample}>Use sample data</Btn></StateBlock>}
        {load === 'ready' && data && <Outlet />}
      </main>
      {open && <Notifications onClose={() => setOpen(false)} />}
      {onb && <Onboarding onDone={() => { localStorage.setItem('cl_onboarded', '1'); setOnb(false); }} />}
      {toast && <div className="toast" role="status">{toast.msg}{toast.undo && <Btn kind="text" onClick={() => { toast.undo(); setToast(null); }}>Undo</Btn>}</div>}
    </div>
  );
}
