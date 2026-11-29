import { useNavigate } from 'react-router-dom';
import { useStore } from './store';
import Page from './Page';
import { Badge, Banner, Btn, Table } from './ui';

const withBadge = (rows, i = 1, j = 2) => rows.map((r) => r.map((c, k) => (k === i ? <Badge kind={c} text={r[j]} /> : c)).filter((_, k) => k !== j));

export function Traffic() {
  const nav = useNavigate();
  const { data } = useStore();
  return (
    <Page group="ct" title="Traffic & Route Information" crumb="Conditions & Transport > Traffic & Route Information" actions={<Btn onClick={() => nav('/transport')}>Public Transport</Btn>}>
      <Table head={['Road / route', 'Condition', 'Delay', 'Last updated']} rows={withBadge(data.roads)} />
      <Banner kind="warn">Canal Road is closed. Ambulance routes to City Hospital use Ring Road.</Banner>
    </Page>
  );
}

export function Transport() {
  const nav = useNavigate();
  const { data } = useStore();
  return (
    <Page group="ct" title="Public Transport" crumb="Conditions & Transport > Public Transport" actions={<Btn onClick={() => nav('/utilities')}>Utility & Power Status</Btn>}>
      <Table head={['Service', 'Status', 'Note', 'Last updated']} rows={withBadge(data.transport)} />
      <Banner>Public transport near Canal Road is reduced. Metro is running normally.</Banner>
    </Page>
  );
}

export function Utilities() {
  const nav = useNavigate();
  const { data } = useStore();
  return (
    <Page group="ct" title="Utility & Power Status" crumb="Conditions & Transport > Utility & Power Status" actions={<Btn onClick={() => nav('/weather')}>Weather</Btn>}>
      <Table head={['Utility', 'Status', 'Affected area', 'Last updated']} rows={withBadge(data.utilities)} />
      <Banner kind="err">Power outage on Feeder 4. Hospitals in the area may be on backup power.</Banner>
    </Page>
  );
}

export function Weather() {
  const nav = useNavigate();
  const { data } = useStore();
  const w = data.weather;
  return (
    <Page group="ct" title="Weather" crumb="Conditions & Transport > Weather" actions={<Btn onClick={() => nav('/compare')}>Compare Response Options</Btn>}>
      <div className="counts">
        {[['Now', w.now], ['Temperature', w.temp], ['Wind', w.wind], ['Rain expected until', w.until]].map(([k, v]) => <div className="count" key={k}><div className="cap">{k}</div><b>{v}</b></div>)}
      </div>
      <Table head={['Next hours', 'Forecast', 'Rain chance']} rows={w.forecast} />
      <Banner kind="warn">Rain may keep flooding Canal Road. Check if the response plan still fits.</Banner>
    </Page>
  );
}
