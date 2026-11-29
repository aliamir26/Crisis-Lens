import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Route, Routes } from 'react-router-dom';
import './styles.css';
import { Provider } from './store';
import Shell from './Shell';
import Login from './Login';
import { Area, Dashboard, Details, LiveMap } from './Incidents';
import { Hospitals, ResourceStatus, Units } from './Resources';
import { Traffic, Transport, Utilities, Weather } from './Conditions';
import { Compare, Impact } from './Planning';
import { Btn, StateBlock } from './ui';

class Boundary extends Component {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  render() {
    return this.state.bad
      ? <div style={{ padding: 32 }}><StateBlock kind="error" message="Something went wrong on our side. Try again in a moment."><Btn onClick={() => location.reload()}>Try Again</Btn></StateBlock></div>
      : this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Boundary>
      <Provider>
        <HashRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<Shell />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/map" element={<LiveMap />} />
              <Route path="/incident" element={<Details />} />
              <Route path="/area" element={<Area />} />
              <Route path="/resources" element={<ResourceStatus />} />
              <Route path="/hospitals" element={<Hospitals />} />
              <Route path="/units" element={<Units />} />
              <Route path="/traffic" element={<Traffic />} />
              <Route path="/transport" element={<Transport />} />
              <Route path="/utilities" element={<Utilities />} />
              <Route path="/weather" element={<Weather />} />
              <Route path="/compare" element={<Compare />} />
              <Route path="/impact" element={<Impact />} />
              <Route path="*" element={<Dashboard />} />
            </Route>
          </Routes>
        </HashRouter>
      </Provider>
    </Boundary>
  </StrictMode>
);
