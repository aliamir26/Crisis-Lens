import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from './store';
import Page from './Page';
import { Badge, Banner, Btn, DemoState, StateBlock, Table, useScreenState } from './ui';

const stat = (r) => <Badge kind={r.status} text={r.text} />;

export function ResourceStatus() {
  const nav = useNavigate();
  const { data } = useStore();
  const c = data.counts;
  const avail = data.resources.filter((r) => r.status === 'Available').length;
  return (
    <Page group="res" title="Resource Status" crumb="Resources > Resource Status"
      actions={<><Btn kind="secondary" onClick={() => nav('/units')}>Ambulance & Emergency Resources</Btn><Btn onClick={() => nav('/hospitals')}>Hospital Capacity</Btn></>}>
      <div className="counts">
        <div className="count"><div className="cap">Hospitals</div><b>{c.hospitals[0]}</b><span>of {c.hospitals[1]} available</span></div>
        <div className="count"><div className="cap">Ambulances</div><b>{c.ambulances[0]}</b><span>of {c.ambulances[1]} available</span></div>
        <div className="count"><div className="cap">Fire and Rescue</div><b>{c.fire[0]}</b><span>of {c.fire[1]} available</span></div>
      </div>
      <Table head={['Resource', 'Type', 'Status', 'Last updated']} rows={data.resources.map((r) => [r.name, r.type, stat(r), r.updated])} dimWhen={(r) => r[2].props.kind === 'Full'} />
      <Banner>Area reviewed: Canal Road. {avail} of {data.resources.length} resources listed are available.</Banner>
    </Page>
  );
}

export function Hospitals() {
  const nav = useNavigate();
  const { data, call } = useStore();
  const ss = useScreenState(() => call('GET', '/hospitals'), [], (d) => d.length === 0);
  const [sort, setSort] = useState('beds');
  const page = (children, actions) => <Page group="res" title="Hospital Capacity" crumb="Resources > Hospital Capacity" demo={<DemoState ss={ss} />} actions={actions}>{children}</Page>;
  if (ss.status === 'loading') return page(<StateBlock kind="loading" message="Updating hospital capacity…" sub={ss.slow ? 'Still working… This is taking longer than usual.' : null} />, <Btn disabled>Compare Response Options</Btn>);
  if (ss.status === 'empty') return page(<StateBlock kind="empty" message="No hospital data for this area. Widen the area or check Ambulance & Emergency Resources."><Btn onClick={ss.retry}>Widen Area</Btn><Btn kind="secondary" onClick={() => nav('/units')}>Ambulance & Emergency Resources</Btn></StateBlock>);
  const stale = ss.status === 'error';
  const list = ss.data || data.hospitals; // on error, keep showing the last data we received
  const sorted = [...list].sort((a, b) => sort === 'beds' ? b.beds - a.beds : sort === 'km' ? a.km - b.km : a.name.localeCompare(b.name));
  const free = list.filter((h) => h.status !== 'Full').length;
  return page(<>
    {stale && <Banner kind="err" action={<Btn kind="secondary" onClick={ss.retry}>Try Again</Btn>}>Hospital capacity could not be updated. Showing the last data received ({data.lastUpdated}).</Banner>}
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><span className="cap">Sort by</span>
        <select value={sort} onChange={(e) => setSort(e.target.value)}><option value="beds">Beds free</option><option value="km">Distance</option><option value="name">Name</option></select></label>
      <span className="cap">Area: Canal Road, 8 km</span>
    </div>
    <Table head={['Hospital', 'Beds free', 'ICU free', 'Distance', 'Status', 'Last updated']}
      rows={sorted.map((h) => [h.name, h.beds, h.icu, h.km.toFixed(1) + ' km', <Badge kind={h.status} />, h.updated])} dimWhen={(r) => r[4].props.kind === 'Full'} />
    <Banner>{free} of {list.length} hospitals can take patients. Full hospitals are greyed out and cannot be chosen.</Banner>
  </>, <Btn onClick={() => nav('/compare')}>Compare Response Options</Btn>);
}

export function Units() {
  const nav = useNavigate();
  const { data } = useStore();
  return (
    <Page group="res" title="Ambulance & Emergency Resources" crumb="Resources > Ambulance & Emergency Resources" actions={<Btn onClick={() => nav('/traffic')}>Check Routes</Btn>}>
      <Table head={['Unit', 'Type', 'Status', 'Distance', 'Last updated']} rows={data.units.map((u) => [u.name, u.type, stat(u), u.km.toFixed(1) + ' km', u.updated])} />
      <Banner kind="warn">Units on a call are shown as Busy and are not counted as available.</Banner>
    </Page>
  );
}
