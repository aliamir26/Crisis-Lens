import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import data from './data.json';
import { useStore } from './store';
import { api } from './api';
import { Banner, Btn, Icon } from './ui';

export default function Login() {
  const { user, login, startSample } = useStore();
  const nav = useNavigate();
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [flash] = useState(() => { const f = sessionStorage.getItem('cl_flash'); sessionStorage.removeItem('cl_flash'); return f; });
  if (user) return <Navigate to="/" replace />;
  const submit = async (e) => {
    e.preventDefault();
    const x = {};
    if (!u.trim()) x.u = 'Enter your username.';
    if (!p) x.p = 'Enter your password.';
    setErr(x);
    if (Object.keys(x).length) return;
    setBusy(true);
    try {
      // The first request can take up to a minute if the free server is asleep.
      const r = await api('POST', '/auth/login', { username: u.trim(), password: p }, { timeout: 75000, auth: false });
      login(r.user.username, r.token, r.user.role);
      nav('/', { replace: true });
    } catch (ex) {
      setErr(ex.status === 0 ? { offline: ex.message } : { form: ex.message });
    } finally { setBusy(false); }
  };
  const Msg = ({ t }) => t ? <span className="msg" role="alert"><Icon n="err" size={16} />{t}</span> : null;
  return (
    <div className="login">
      <form className="modal" onSubmit={submit} noValidate>
        <h1 style={{ color: 'var(--primary)', display: 'flex', gap: 8, alignItems: 'center' }}><Icon n="eye" size={32} />Crisis Lens</h1>
        <h2>Sign in</h2>
        <div className="cap">Sample sign-in for the course demo. No real accounts are used.</div>
        {flash && <Banner kind="warn">{flash}</Banner>}
        {err.form && <Banner kind="err">{err.form}</Banner>}
        {err.offline && <><Banner kind="err">Cannot reach the server. It may be waking up, so try again in a minute.</Banner>
          <Btn type="button" kind="secondary" onClick={startSample}>Continue with sample data (nothing is saved)</Btn></>}
        <div className={'field' + (err.u ? ' bad' : '')}><label htmlFor="u">Username</label><input id="u" value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" aria-invalid={!!err.u} maxLength={64} /><Msg t={err.u} /></div>
        <div className={'field' + (err.p ? ' bad' : '')}><label htmlFor="p">Password</label>
          <div style={{ display: 'flex', gap: 8 }}><input id="p" style={{ flex: 1 }} type={show ? 'text' : 'password'} value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" aria-invalid={!!err.p} maxLength={128} />
            <Btn type="button" kind="secondary" onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</Btn></div><Msg t={err.p} /></div>
        <div className="field"><label htmlFor="r">Role</label><select id="r"><option>{data.user.role}</option></select></div>
        <Btn type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign In'}</Btn>
        {busy && <div className="cap" role="status">Contacting the server. If it was asleep this can take up to a minute.</div>}
        <div className="cap">Demo account: {data.user.username} / {data.user.password}</div>
      </form>
    </div>
  );
}
