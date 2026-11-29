import { NavLink, useNavigate } from 'react-router-dom';
import { useStore } from './store';
import { Btn } from './ui';

export const GROUPS = {
  ia: [['Live City Map', '/map'], ['Incident Details', '/incident'], ['Affected Area Analysis', '/area']],
  res: [['Resource Status', '/resources'], ['Hospital Capacity', '/hospitals'], ['Ambulance & Emergency Resources', '/units']],
  ct: [['Traffic & Route Information', '/traffic'], ['Public Transport', '/transport'], ['Utility & Power Status', '/utilities'], ['Weather', '/weather']],
  rp: [['Response Options Comparison', '/compare'], ['What-if / Response Impact', '/impact']]
};

// Shared screen frame: sub-menu, title row with Back, body, footer with updated time and the primary action (bottom right).
export default function Page({ group, title, crumb, back = true, updated, demo, actions, children }) {
  const nav = useNavigate();
  const { data } = useStore();
  updated = updated || (data && data.lastUpdated);
  return (
    <>
      {group && <div className="tabs" role="tablist">{GROUPS[group].map(([l, to]) => <NavLink key={to} to={to} className={({ isActive }) => 'tab' + (isActive ? ' active' : '')}>{l}</NavLink>)}</div>}
      <div className="titlerow">
        {back && <Btn kind="secondary" onClick={() => nav(-1)}>← Back</Btn>}
        <h1>{title}</h1><span className="spacer" /><span className="cap">{crumb}</span>
      </div>
      <div className="body">{children}</div>
      <div className="footer"><span className="cap demo">Last updated: {updated}{demo}</span><div className="actions">{actions}</div></div>
    </>
  );
}
