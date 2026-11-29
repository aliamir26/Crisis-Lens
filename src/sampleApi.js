// Offline "sample data" mode. Answers the same requests as the server, from src/data.json.
// Used only when the person chooses it (server unreachable). Choices here are NOT saved anywhere.
import data from './data.json';
import { ApiError } from './api';

let decisions = [], nextId = 1;
const alertState = {};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const alertList = () => data.alerts.map((a) => ({ ...a, state: alertState[a.id] || 'new' }));
const row = (d) => ({ ...d, hospital: data.options.find((o) => o.id === d.optionId).hospital, chosenBy: 'operator (sample)' });

export async function sampleApi(method, rawPath, body) {
  await wait(350);
  const [path, qs] = rawPath.split('?');
  const q = new URLSearchParams(qs || '');
  const p = path.split('/').filter(Boolean);
  const bad = (m, s = 400) => { throw new ApiError(s, m); };
  if (method === 'GET') {
    if (p[0] === 'incidents' && p.length === 1) return data.incidents.map(({ area, ...i }) => i);
    if (p[0] === 'incidents' && p[2] === 'area') {
      const i = data.incidents.find((x) => x.id === p[1]); if (!i) bad('No such incident.', 404);
      const r = Number(q.get('radius') || 5);
      return { incidentId: i.id, radiusKm: r, population: i.area.population, roads: i.area.roads, utilities: i.area.utilities, hospitals: i.area.hospitals.filter(([, d]) => parseFloat(d) <= r) };
    }
    if (p[0] === 'hospitals') return data.hospitals;
    if (p[0] === 'units') return data.units;
    if (p[0] === 'resources') return { counts: data.counts, rows: data.resources };
    if (p[0] === 'overview') return { lastUpdated: data.clock, activeIncidents: data.incidents.length };
    if (p[0] === 'conditions') return p[1] === 'weather' ? data.weather : data[p[1]];
    if (p[0] === 'options') return data.options.map(({ impact, ...o }) => o);
    if (p[0] === 'decisions') return decisions.map(row);
    if (p[0] === 'alerts') return alertList();
  }
  if (method === 'POST') {
    if (p[0] === 'options' && p[1] === 'compare') {
      const ids = body.optionIds;
      if (ids.length < 2 || ids.length > 3) bad('Tick at least two options to compare (two or three).');
      return { incidentId: body.incidentId, options: ids.map((id) => data.options.find((o) => o.id === id)) };
    }
    if (p[0] === 'decisions' && p.length === 1) {
      if (decisions.some((d) => d.incidentId === body.incidentId && !d.undone)) bad('A choice is already recorded for this incident. Undo it first.', 409);
      const d = { id: nextId++, incidentId: body.incidentId, optionId: body.optionId, chosenAt: data.chosenAt, undone: false };
      decisions.push(d); return row(d);
    }
    if (p[0] === 'decisions' && p[2] === 'undo') { const d = decisions.find((x) => x.id === Number(p[1])); if (!d) bad('No such decision.', 404); d.undone = true; return row(d); }
    if (p[0] === 'alerts') { alertState[body.id] = { ack: 'ack', dismiss: 'dismissed', restore: 'new' }[p[1]]; return { id: body.id, state: alertState[body.id] }; }
  }
  throw new ApiError(404, 'Not found.');
}
