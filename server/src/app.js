import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

const ISSUER = 'crisis-lens';
const LOAD_POINTS = 5;        // model assumption: sending one more patient group adds 5 points to a hospital's load
const ALERT_LOW_AMBULANCES = 2; // alert when free ambulances are at or below this

export function createApp(db, cfg) {
  const app = express();
  const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10); // keeps login timing the same for unknown users
  const hhmm = (d) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: cfg.timezone }).format(d);

  // ---------- security basics
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind Render's proxy, so rate limits see the real client address
  app.use(helmet());
  app.use(cors({ origin: (o, cb) => cb(null, !o || cfg.origins.includes(o)), methods: ['GET', 'POST'], allowedHeaders: ['Content-Type', 'Authorization'], maxAge: 600 }));
  app.use(express.json({ limit: '10kb' }));
  const limiter = (limit, extra = {}) => rateLimit({ windowMs: 15 * 60 * 1000, limit, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many requests. Wait a few minutes and try again.' }, ...extra });
  app.use('/api', limiter(cfg.apiLimit));

  const bad = (res, message, status = 400) => res.status(status).json({ message });
  const parse = (schema, data, res, message) => {
    const p = schema.safeParse(data);
    if (!p.success) { bad(res, message); return null; }
    return p.data;
  };

  // ---------- public routes
  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  const LoginBody = z.object({ username: z.string().min(1).max(64), password: z.string().min(1).max(128) }).strict();
  app.post('/api/auth/login', limiter(cfg.loginLimit, { skipSuccessfulRequests: true }), (req, res) => {
    const b = parse(LoginBody, req.body, res, 'Enter your username and password.');
    if (!b) return;
    const u = db.prepare('SELECT * FROM users WHERE username = ?').get(b.username.trim());
    const ok = bcrypt.compareSync(b.password, u ? u.password_hash : DUMMY_HASH) && !!u;
    if (!ok) return bad(res, 'Username or password is incorrect. Check them and try again.', 401);
    const token = jwt.sign({ sub: u.id, role: u.role }, cfg.jwtSecret, { algorithm: 'HS256', expiresIn: '8h', issuer: ISSUER });
    res.json({ token, user: { username: u.username, role: u.role } });
  });

  // ---------- everything below needs a valid token
  app.use('/api', (req, res, next) => {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    try {
      const p = jwt.verify(m ? m[1] : '', cfg.jwtSecret, { algorithms: ['HS256'], issuer: ISSUER });
      const user = db.prepare('SELECT id, username, role FROM users WHERE id = ?').get(p.sub);
      if (!user) throw new Error('unknown user');
      req.user = user;
      next();
    } catch { bad(res, 'Your session has expired. Sign in again.', 401); }
  });

  app.get('/api/me', (req, res) => res.json({ username: req.user.username, role: req.user.role }));

  // ---------- incidents (T1)
  const incidentRow = (i) => ({
    id: i.id, title: i.title, type: i.type, severity: i.severity, location: i.location, reported: i.reported, updated: i.updated, status: i.status, pin: [i.x, i.y],
    updates: db.prepare('SELECT at, note FROM incident_updates WHERE incident_id = ? ORDER BY id').all(i.id).map((u) => [u.at, u.note])
  });
  app.get('/api/incidents', (_req, res) => res.json(db.prepare('SELECT * FROM incidents ORDER BY id').all().map(incidentRow)));

  const AreaQuery = z.object({ radius: z.coerce.number().int().min(1).max(10).default(5) });
  app.get('/api/incidents/:id/area', (req, res) => {
    const inc = db.prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
    if (!inc) return bad(res, 'No such incident.', 404);
    const q = parse(AreaQuery, req.query, res, 'Radius must be a whole number from 1 to 10 km.');
    if (!q) return;
    res.json({
      incidentId: inc.id, radiusKm: q.radius, population: inc.population,
      roads: db.prepare('SELECT name, status, label FROM area_roads WHERE incident_id = ? ORDER BY id').all(inc.id).map((r) => [r.name, r.status, r.label]),
      // The real work: only hospitals inside the chosen radius, nearest first.
      hospitals: db.prepare('SELECT name, km FROM area_hospitals WHERE incident_id = ? AND km <= ? ORDER BY km').all(inc.id, q.radius).map((h) => [h.name, h.km.toFixed(1) + ' km']),
      utilities: db.prepare('SELECT name, status, label FROM area_utilities WHERE incident_id = ? ORDER BY id').all(inc.id).map((u) => [u.name, u.status, u.label])
    });
  });

  // ---------- resources
  app.get('/api/hospitals', (_req, res) => res.json(db.prepare('SELECT name, beds, icu, km, status, updated FROM hospitals ORDER BY km').all()));
  app.get('/api/units', (_req, res) => res.json(db.prepare('SELECT name, type, status, label AS text, km, updated FROM units ORDER BY km').all().map((u) => (u.text ? u : { ...u, text: undefined }))));
  app.get('/api/resources', (_req, res) => {
    const hosp = db.prepare("SELECT COUNT(*) total, SUM(status != 'Full') free FROM hospitals").get();
    const fleet = Object.fromEntries(db.prepare('SELECT type, available, total FROM fleet').all().map((f) => [f.type, [f.available, f.total]]));
    res.json({
      counts: { hospitals: [hosp.free, hosp.total], ambulances: fleet.Ambulance, fire: fleet['Fire and Rescue'] },
      rows: db.prepare('SELECT name, type, status, label AS text, updated FROM resources ORDER BY id').all().map((r) => (r.text ? r : { ...r, text: undefined }))
    });
  });

  // ---------- conditions (T3)
  app.get('/api/conditions/:kind', (req, res) => {
    const k = parse(z.enum(['roads', 'transport', 'utilities', 'weather']), req.params.kind, res, 'Unknown condition type.');
    if (!k) return;
    if (k === 'weather') {
      const w = db.prepare('SELECT now, temp, wind, until FROM weather WHERE id = 1').get();
      return res.json({ ...w, forecast: db.prepare('SELECT at, text, rain FROM forecast ORDER BY id').all().map((f) => [f.at, f.text, f.rain]) });
    }
    res.json(db.prepare('SELECT name, status, label, note, updated FROM conditions WHERE kind = ? ORDER BY id').all(k).map((r) => [r.name, r.status, r.label, r.note, r.updated]));
  });

  // ---------- overview: counts and the newest timestamp in the data
  app.get('/api/overview', (_req, res) => {
    const latest = db.prepare(`SELECT MAX(t) AS t FROM (SELECT MAX(updated) t FROM hospitals UNION ALL SELECT MAX(updated) FROM units UNION ALL SELECT MAX(updated) FROM resources UNION ALL SELECT MAX(updated) FROM conditions UNION ALL SELECT MAX(updated) FROM incidents)`).get().t;
    res.json({ lastUpdated: latest, activeIncidents: db.prepare("SELECT COUNT(*) n FROM incidents WHERE status = 'Active'").get().n });
  });

  // ---------- response options: compare and preview impact (T2)
  app.get('/api/options', (_req, res) => res.json(db.prepare('SELECT id, hospital, km, minutes AS min, load, status FROM options ORDER BY id').all()));

  const CompareBody = z.object({ incidentId: z.string().max(20), optionIds: z.array(z.string().max(10)).min(2).max(3) }).strict();
  app.post('/api/options/compare', (req, res) => {
    const b = parse(CompareBody, req.body, res, 'Tick at least two options to compare (two or three).');
    if (!b) return;
    if (new Set(b.optionIds).size !== b.optionIds.length) return bad(res, 'Each option can be ticked only once.');
    if (!db.prepare('SELECT 1 FROM incidents WHERE id = ?').get(b.incidentId)) return bad(res, 'No such incident.', 404);
    const all = db.prepare('SELECT * FROM options').all();
    const chosen = b.optionIds.map((id) => all.find((o) => o.id === id));
    if (chosen.some((o) => !o)) return bad(res, 'One of the options does not exist.');
    if (chosen.some((o) => o.status === 'Full')) return bad(res, 'A full hospital cannot be compared.');
    const open = all.filter((o) => o.status !== 'Full');
    const base = open.reduce((a, o) => (o.km < a.km ? o : a)); // nearest open option is the yardstick
    const amb = db.prepare("SELECT available, total FROM fleet WHERE type = 'Ambulance'").get();
    res.json({
      incidentId: b.incidentId,
      options: chosen.map((o) => {
        const dKm = +(o.km - base.km).toFixed(1), dMin = o.minutes - base.minutes;
        return {
          id: o.id, hospital: o.hospital, km: o.km, min: o.minutes, load: o.load, status: o.status,
          impact: {
            extraKm: dKm === 0 ? '0 km (nearest)' : `+${dKm.toFixed(1)} km compared with Option ${base.id}`,
            extraMin: dMin === 0 ? '0 min' : `+${dMin} min`,
            loadAfter: `${Math.min(100, o.load + LOAD_POINTS)}% full`,
            ambAfter: `${Math.max(0, amb.available - 1)} of ${amb.total}`,
            route: o.route
          }
        };
      })
    });
  });

  // ---------- decision log with Undo (FR-14). The server stamps the time; the browser clock is not trusted.
  const decisionRow = (d) => ({ id: d.id, incidentId: d.incident_id, optionId: d.option_id, hospital: d.hospital, chosenBy: d.chosen_by_name, chosenAt: hhmm(new Date(d.chosen_at)), chosenAtIso: d.chosen_at, undone: !!d.undone_at, undoneAtIso: d.undone_at });
  const DECISION_SQL = 'SELECT d.*, o.hospital, u.username AS chosen_by_name FROM decisions d JOIN options o ON o.id = d.option_id JOIN users u ON u.id = d.chosen_by';
  const DecisionBody = z.object({ incidentId: z.string().max(20), optionId: z.string().max(10) }).strict();
  app.post('/api/decisions', (req, res) => {
    const b = parse(DecisionBody, req.body, res, 'Choose an option first.');
    if (!b) return;
    if (!db.prepare('SELECT 1 FROM incidents WHERE id = ?').get(b.incidentId)) return bad(res, 'No such incident.', 404);
    const opt = db.prepare('SELECT * FROM options WHERE id = ?').get(b.optionId);
    if (!opt || opt.status === 'Full') return bad(res, 'That option is not available.');
    if (db.prepare('SELECT 1 FROM decisions WHERE incident_id = ? AND undone_at IS NULL').get(b.incidentId)) return bad(res, 'A choice is already recorded for this incident. Undo it first.', 409);
    const id = db.prepare('INSERT INTO decisions (incident_id, option_id, chosen_by, chosen_at) VALUES (?,?,?,?)').run(b.incidentId, b.optionId, req.user.id, new Date().toISOString()).lastInsertRowid;
    res.status(201).json(decisionRow(db.prepare(DECISION_SQL + ' WHERE d.id = ?').get(id)));
  });
  app.post('/api/decisions/:id/undo', (req, res) => {
    const id = parse(z.coerce.number().int().positive(), req.params.id, res, 'No such decision.');
    if (!id) return;
    const d = db.prepare('SELECT * FROM decisions WHERE id = ?').get(id);
    if (!d) return bad(res, 'No such decision.', 404);
    if (d.chosen_by !== req.user.id) return bad(res, 'Only the person who chose can undo it.', 403);
    if (d.undone_at) return bad(res, 'This choice was already undone.', 409);
    db.prepare('UPDATE decisions SET undone_at = ? WHERE id = ?').run(new Date().toISOString(), id);
    res.json(decisionRow(db.prepare(DECISION_SQL + ' WHERE d.id = ?').get(id)));
  });
  app.get('/api/decisions', (req, res) => {
    const inc = typeof req.query.incidentId === 'string' ? req.query.incidentId : null;
    const rows = inc ? db.prepare(DECISION_SQL + ' WHERE d.incident_id = ? ORDER BY d.id').all(inc) : db.prepare(DECISION_SQL + ' ORDER BY d.id').all();
    res.json(rows.map(decisionRow));
  });

  // ---------- alerts from real thresholds (FR-10, FR-11). Acknowledge / dismiss is stored per user.
  const computeAlerts = () => {
    const out = [];
    for (const h of db.prepare("SELECT name, updated FROM hospitals WHERE status = 'Full'").all()) out.push({ id: 'hospital:' + h.name, kind: 'error', title: `Hospital full: ${h.name}`, time: h.updated });
    for (const r of db.prepare("SELECT name, updated FROM conditions WHERE kind = 'roads' AND label = 'Closed'").all()) out.push({ id: 'road:' + r.name, kind: 'error', title: `Road closed: ${r.name}`, time: r.updated });
    for (const u of db.prepare("SELECT name, updated FROM conditions WHERE kind = 'utilities' AND label = 'Outage'").all()) out.push({ id: 'utility:' + u.name, kind: 'warning', title: u.name.startsWith('Power ') ? `Power outage: ${u.name.slice(6)}` : `Outage: ${u.name}`, time: u.updated });
    const amb = db.prepare("SELECT available FROM fleet WHERE type = 'Ambulance'").get();
    if (amb.available <= ALERT_LOW_AMBULANCES) out.push({ id: 'fleet:ambulance', kind: 'warning', title: `Low ambulances: ${amb.available} free`, time: hhmm(new Date()) });
    return out;
  };
  app.get('/api/alerts', (req, res) => {
    const st = Object.fromEntries(db.prepare('SELECT alert_key, state FROM alert_state WHERE user_id = ?').all(req.user.id).map((s) => [s.alert_key, s.state]));
    res.json(computeAlerts().map((a) => ({ ...a, state: st[a.id] || 'new' })));
  });
  const ALERT_ACTIONS = { ack: 'ack', dismiss: 'dismissed', restore: 'new' };
  app.post('/api/alerts/:action', (req, res) => {
    const state = ALERT_ACTIONS[req.params.action];
    if (!state) return bad(res, 'Unknown action.', 404);
    const b = parse(z.object({ id: z.string().min(1).max(100) }).strict(), req.body, res, 'Choose an alert first.');
    if (!b) return;
    if (!computeAlerts().some((a) => a.id === b.id)) return bad(res, 'No such alert.', 404);
    db.prepare('INSERT INTO alert_state (user_id, alert_key, state) VALUES (?,?,?) ON CONFLICT(user_id, alert_key) DO UPDATE SET state = excluded.state').run(req.user.id, b.id, state);
    res.json({ id: b.id, state });
  });

  // ---------- fallbacks: JSON only, never a stack trace
  app.use('/api', (_req, res) => bad(res, 'Not found.', 404));
  app.use((_req, res) => bad(res, 'Not found.', 404));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.too.large') return bad(res, 'Request is too large.', 413);
    if (err.status === 400 || err.type === 'entity.parse.failed') return bad(res, 'The request could not be read.');
    console.error('Unhandled error:', err.message);
    bad(res, 'Something went wrong on our side. Try again in a moment.', 500);
  });
  return app;
}
