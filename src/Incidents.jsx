import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from './store';
import Page from './Page';
import { Badge, Banner, Btn, DemoState, Icon, KV, StateBlock, Table, useScreenState } from './ui';

export function MapView({ incidents, selected, onSelect, area, h = 420, fixed }) {
  const W = 700;
  const focus = incidents[0];
  return (
    <div className="mapbox" style={fixed ? { flex: 1, height: h, alignSelf: 'flex-start' } : { flex: 1, minHeight: h }} aria-label="Stylised sample map">
      <svg viewBox={`0 0 ${W} ${h}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label="Sample city map">
        <rect width={W} height={h} fill="#E6ECF4" />
        <path d={`M0 ${h * .62} C${W * .25} ${h * .45} ${W * .45} ${h * .78} ${W} ${h * .55} L${W} ${h * .68} C${W * .5} ${h * .92} ${W * .25} ${h * .62} 0 ${h * .78}Z`} fill="#BFD4EC" />
        <g stroke="#fff" strokeWidth="10" fill="none"><path d={`M0 ${h * .25}H${W}`} /><path d={`M${W * .3} 0V${h}`} /><path d={`M${W * .72} 0V${h}`} /><path d={`M0 ${h * .9}L${W} ${h * .2}`} /></g>
      </svg>
      {area && focus && <span className="area" style={{ left: focus.pin[0] * 100 + '%', top: focus.pin[1] * 100 + '%' }} aria-label="Affected area outline" />}
      {incidents.map((i) => (
        <button key={i.id} className="pin" style={{ left: i.pin[0] * 100 + '%', top: i.pin[1] * 100 + '%' }} onClick={() => onSelect && onSelect(i.id)} aria-label={`${i.title}, ${i.severity} severity${selected === i.id ? ', selected' : ''}`}>
          {selected === i.id && <span className="ring" />}
          <span className={'shape ' + i.severity}>{i.severity === 'High' ? '!' : ''}</span>
          <span className="lbl"><Badge kind={i.severity} /></span>
        </button>
      ))}
    </div>
  );
}

export function Dashboard() {
  const nav = useNavigate();
  const { selected, setSelected, alerts, query, data } = useStore();
  const q = query.trim().toLowerCase();
  const list = data.incidents.filter((i) => !q || (i.title + i.location).toLowerCase().includes(q));
  const shown = alerts.filter((a) => a.state !== 'dismissed');
  const c = data.counts;
  return (
    <Page title="Dashboard" crumb="Dashboard" back={false} actions={<Btn disabled={!selected} onClick={() => nav('/incident')}>Open Incident</Btn>}>
      <div className="counts">
        <div className="count"><div className="cap">Active Incidents</div><b>{data.incidents.length}</b></div>
        <div className="count"><div className="cap">Hospitals Available</div><b>{c.hospitals[0]}</b><span>of {c.hospitals[1]}</span></div>
        <div className="count"><div className="cap">Ambulances Available</div><b>{c.ambulances[0]}</b><span>of {c.ambulances[1]}</span></div>
        <div className="count"><div className="cap">New Alerts</div><b>{alerts.filter((a) => a.state === 'new').length}</b></div>
      </div>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <section className="card" style={{ flex: 1.5 }}>
          <h2>Active Incidents</h2>
          <div className="incs">
            {list.length === 0 && <div className="cap" style={{ padding: 16 }}>No incident matches “{query}”. Clear the search to see all incidents.</div>}
            {list.map((i) => (
              <button key={i.id} className={'inc' + (selected === i.id ? ' sel' : '')} aria-pressed={selected === i.id} onClick={() => setSelected(i.id)}>
                <Badge kind={i.severity} />
                <span><b>{i.title}</b><span className="cap">Reported {i.reported} · Updated {i.updated}</span></span>
                {selected === i.id && <span className="seltag"><Icon n="check" size={18} />Selected</span>}
              </button>
            ))}
          </div>
        </section>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <section className="card">
            <h2>Alerts</h2>
            {shown.length === 0 && <div className="alert cap">No alerts right now.</div>}
            {shown.map((a) => (
              <div className="alert" key={a.id}><Icon n={a.kind === 'error' ? 'err' : 'warn'} size={20} color={a.kind === 'error' ? 'var(--error)' : 'var(--warning)'} /><span><b>{a.title}</b><span className="cap">Updated {a.time}</span></span></div>
            ))}
          </section>
          <section className="card"><h2>Live City Map (preview)</h2><div style={{ display: 'flex' }}><MapView incidents={data.incidents} selected={selected} h={130} /></div></section>
        </div>
      </div>
    </Page>
  );
}

export function LiveMap() {
  const nav = useNavigate();
  const { selected, setSelected, data } = useStore();
  const inc = data.incidents.find((i) => i.id === selected);
  return (
    <Page group="ia" title="Live City Map" crumb="Incidents & Areas > Live City Map" actions={<Btn disabled={!inc} onClick={() => nav('/incident')}>View Incident Details</Btn>}>
      <div className="row">
        <MapView incidents={data.incidents} selected={selected} onSelect={setSelected} />
        <aside className="card" style={{ width: 260, alignSelf: 'flex-start' }}>
          <h2>Selected incident</h2>
          {inc ? <>
            <KV k="Incident" v={inc.title} /><div className="kv"><span className="k cap">Severity</span><Badge kind={inc.severity} /></div>
            <KV k="Reported" v={inc.reported} /><KV k="Status" v={inc.status} />
          </> : <div className="cap" style={{ padding: 16 }}>Select an incident pin on the map.</div>}
          <div style={{ padding: '12px 16px' }} className="cap">Severity key<br />High: red circle with !<br />Medium: amber diamond<br />Low: green dot</div>
        </aside>
      </div>
    </Page>
  );
}

export function Details() {
  const nav = useNavigate();
  const { selected, data } = useStore();
  const inc = data.incidents.find((i) => i.id === selected);
  if (!inc) return <Page group="ia" title="Incident Details" crumb="Incidents & Areas > Incident Details"><StateBlock kind="empty" message="No incident selected. Choose one on the Dashboard or Live City Map."><Btn onClick={() => nav('/map')}>Go to Live City Map</Btn></StateBlock></Page>;
  return (
    <Page group="ia" title="Incident Details" crumb="Incidents & Areas > Incident Details" actions={<Btn onClick={() => nav('/area')}>Affected Area Analysis</Btn>}>
      <div className="row">
        <section className="card" style={{ flex: 1 }}>
          <h2>{inc.title}</h2>
          <KV k="Type" v={inc.type} /><div className="kv"><span className="k cap">Severity</span><Badge kind={inc.severity} /></div>
          <KV k="Location" v={inc.location} /><KV k="Reported" v={`${inc.reported} (updated ${inc.updated})`} /><KV k="Status" v={inc.status} />
        </section>
        <div style={{ width: 368 }}><MapView incidents={[inc]} selected={inc.id} h={250} /></div>
      </div>
      <section className="card"><h2>Incident Updates</h2>
        {inc.updates.map(([t, x]) => <div className="kv" key={t + x}><b style={{ width: 70 }}>{t}</b><span>{x}</span></div>)}
      </section>
    </Page>
  );
}

export function Area() {
  const nav = useNavigate();
  const { selected, data, call } = useStore();
  const [r, setR] = useState(5);
  const inc = data.incidents.find((i) => i.id === selected);
  // The affected area is worked out on the server for the chosen radius.
  const ss = useScreenState(() => (inc ? call('GET', `/incidents/${inc.id}/area?radius=${r}`) : Promise.resolve(null)), [selected, r], (d) => !d);
  const page = (children, actions) => <Page group="ia" title="Affected Area Analysis" crumb="Incidents & Areas > Affected Area Analysis" demo={<DemoState ss={ss} />} actions={actions}>{children}</Page>;
  if (ss.status === 'loading') return page(<StateBlock kind="loading" message="Loading affected area…" sub={ss.slow ? 'Still working… This is taking longer than usual.' : null} />, <Btn disabled>Check Resources</Btn>);
  if (ss.status === 'error') return page(<StateBlock kind="error" message="Could not load the affected area. Check the connection and try again."><Btn onClick={ss.retry}>Try Again</Btn><Btn kind="secondary" onClick={() => nav(-1)}>Go Back</Btn></StateBlock>);
  if (ss.status === 'empty' || !inc) return page(<StateBlock kind="empty" message="No affected area to show. Select an incident on the Live City Map."><Btn onClick={() => { ss.set(''); nav('/map'); }}>Go to Live City Map</Btn></StateBlock>);
  const a = ss.data;
  const hosp = a.hospitals;
  const badge = ([n, s, t]) => [n, <Badge kind={s} text={t} />];
  return page(<>
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 16px', justifyContent: 'space-between' }}>
      <b>Incident: {inc.title} · Area radius: {r} km</b>
      <div className="actions" style={{ alignItems: 'center' }}>
        <Btn kind="secondary" disabled={r <= 1} onClick={() => setR(r - 1)}>Narrow Radius</Btn><b>Radius: {r} km</b><Btn kind="secondary" disabled={r >= 10} onClick={() => setR(r + 1)}>Expand Radius</Btn>
      </div>
    </div>
    <div className="row">
      <MapView incidents={[inc]} selected={inc.id} area h={330} fixed />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
        <section className="card"><h2 style={{ font: '600 16px/24px var(--font)' }}>Roads in area</h2>{a.roads.length ? <Table head={null} rows={a.roads.map(badge)} /> : <div className="cap" style={{ padding: 12 }}>No roads reported.</div>}</section>
        <section className="card"><h2 style={{ font: '600 16px/24px var(--font)' }}>Hospitals in area</h2>{hosp.length ? <Table head={null} rows={hosp} /> : <div className="cap" style={{ padding: 12 }}>No hospital within {r} km. Expand the radius.</div>}</section>
        <section className="card"><h2 style={{ font: '600 16px/24px var(--font)' }}>Utilities in area</h2>{a.utilities.length ? <Table head={null} rows={a.utilities.map(badge)} /> : <div className="cap" style={{ padding: 12 }}>No utility problems reported.</div>}</section>
        <b>Population in area: {a.population}</b>
      </div>
    </div>
  </>, <Btn onClick={() => nav('/resources')}>Check Resources</Btn>);
}
