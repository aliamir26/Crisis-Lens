import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from './store';
import Page from './Page';
import { Badge, Banner, Btn, DemoState, Icon, KV, StateBlock, Table, useScreenState } from './ui';

export function Compare() {
  const nav = useNavigate();
  const { ticks, toggleTick, call } = useStore();
  const ss = useScreenState(() => call('GET', '/options'), [], (d) => d.filter((o) => o.status !== 'Full').length < 2);
  const page = (children, actions) => <Page group="rp" title="Response Options Comparison" crumb="Response Planning > Response Options Comparison" demo={<DemoState ss={ss} />} actions={actions}>{children}</Page>;
  if (ss.status === 'loading') return page(<StateBlock kind="loading" message="Preparing options…" sub={ss.slow ? 'Still working… This is taking longer than usual.' : null} />, <Btn disabled>Preview Impact</Btn>);
  if (ss.status === 'error') return page(<StateBlock kind="error" message="Options could not be compared. Check the connection and try again."><Btn onClick={ss.retry}>Try Again</Btn><Btn kind="secondary" onClick={() => nav(-1)}>Go Back</Btn></StateBlock>);
  if (ss.status === 'empty') return page(<StateBlock kind="empty" message="Only one option is available. Check Hospital Capacity."><Btn onClick={() => { ss.set(''); nav('/hospitals'); }}>Go to Hospital Capacity</Btn></StateBlock>);
  const options = ss.data.filter((o) => o.status !== 'Full');
  const on = ticks.filter((t) => options.some((o) => o.id === t));
  return page(<>
    {on.length < 2
      ? <Banner kind="warn">Tick at least two options to compare. {on.length === 1 ? 'Only one is ticked.' : 'None is ticked.'}</Banner>
      : <Banner>Incident: Flood – Canal Road. District Hospital is full. Tick two or three options to compare.</Banner>}
    <div className="opts">
      {options.map((o) => {
        const sel = on.includes(o.id);
        return (
          <div key={o.id} className={'opt' + (sel ? ' on' : '')} role="checkbox" aria-checked={sel} tabIndex={0}
            onClick={() => toggleTick(o.id)} onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), toggleTick(o.id))}>
            <div className="head"><span className="tick">{sel && <Icon n="check" size={22} />}</span><h2>Option {o.id}</h2></div>
            <b>{o.hospital}</b><div><Badge kind={o.status} /></div>
            <dl><div><dt>Distance</dt><dd>{o.km.toFixed(1)} km</dd></div><div><dt>Travel time</dt><dd>{o.min} min</dd></div><div><dt>Load</dt><dd>{o.load}% full</dd></div></dl>
          </div>
        );
      })}
    </div>
  </>, <Btn disabled={on.length < 2} onClick={() => nav('/impact')}>Preview Impact</Btn>);
}

export function Impact() {
  const nav = useNavigate();
  const { ticks, chosen, choose, undoChoice, call, selected, log, data } = useStore();
  const enough = ticks.length >= 2;
  // The server checks the rules (2-3 options, none full) and works out the impact figures.
  const ss = useScreenState(() => (enough ? call('POST', '/options/compare', { incidentId: selected, optionIds: ticks }) : Promise.resolve(null)), [ticks.join(','), selected], (d) => !d);
  const [pick, setPick] = useState(null);
  const P = (children, actions) => <Page group="rp" title="What-if / Response Impact" crumb="Response Planning > What-if / Response Impact" actions={actions}>{children}</Page>;
  if (ss.status === 'loading') return P(<StateBlock kind="loading" message="Preparing impact preview…" sub={ss.slow ? 'Still working… This is taking longer than usual.' : null} />, <Btn disabled>Mark as Chosen</Btn>);
  if (ss.status === 'error') return P(<StateBlock kind="error" message={(ss.err && ss.err.status === 400 ? ss.err.message : 'The impact could not be worked out. Check the connection and try again.')}><Btn onClick={ss.retry}>Try Again</Btn><Btn kind="secondary" onClick={() => nav('/compare')}>Go to Response Options Comparison</Btn></StateBlock>);
  if (ss.status === 'empty') return P(<StateBlock kind="empty" message="No option selected. Choose options on the comparison screen."><Btn onClick={() => { ss.set(''); nav('/compare'); }}>Go to Response Options Comparison</Btn></StateBlock>);
  const options = ss.data.options;
  const opt = options.find((o) => o.id === pick) || options.find((o) => o.id === 'B') || options[0];
  const done = chosen && chosen.id === opt.id;
  const other = chosen && chosen.id !== opt.id;
  const i = opt.impact;
  const history = log.filter((d) => d.incidentId === selected);
  const inc = data.incidents.find((x) => x.id === selected);
  return P(<>
    {done
      ? <Banner kind="ok" action={<Btn kind="secondary" onClick={undoChoice}>Undo</Btn>}>Option {opt.id} chosen at {chosen.time}</Banner>
      : other
        ? <Banner kind="warn" action={<Btn kind="secondary" onClick={undoChoice}>Undo</Btn>}>Option {chosen.id} is already chosen for this incident (at {chosen.time}). Undo it before choosing another.</Banner>
        : <Banner>Preview only. Nothing changes until you mark an option as chosen.</Banner>}
    {options.length > 1 && <div className="seg" role="group" aria-label="Option to preview">{options.map((o) => <Btn key={o.id} kind="secondary" className={'btn secondary' + (o.id === opt.id ? ' on' : '')} aria-pressed={o.id === opt.id} onClick={() => setPick(o.id)}>Option {o.id}</Btn>)}</div>}
    <section className="card"><h2>Option {opt.id}: {opt.hospital}</h2>
      <KV wide k="Extra distance" v={i.extraKm} /><KV wide k="Extra travel time" v={i.extraMin} /><KV wide k="Hospital load after" v={i.loadAfter} /><KV wide k="Ambulances free after" v={i.ambAfter} /><KV wide k="Route" v={i.route} />
    </section>
    {history.length > 0 && <section className="card"><h2>Decision log{inc ? ` – ${inc.title}` : ''}</h2>
      <Table head={['Time', 'Option', 'Hospital', 'Status']} rows={history.map((d) => [d.chosenAt, 'Option ' + d.optionId, d.hospital, d.undone ? <Badge kind="Busy" text="Undone" /> : <Badge kind="Available" text="Chosen" />])} />
    </section>}
  </>, <>
    <Btn kind="secondary" onClick={() => nav('/compare')}>Try Another Option</Btn>
    {done ? <Btn onClick={() => nav('/')}>Back to Dashboard</Btn> : <Btn disabled={!!other} onClick={() => choose(opt.id)}>Mark as Chosen</Btn>}
  </>);
}
