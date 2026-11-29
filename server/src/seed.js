import bcrypt from 'bcryptjs';
import { readFileSync } from 'node:fs';

const DATA = new URL('../../src/data.json', import.meta.url);

// Loads the sample data into real tables. Reference data is reloaded every start (so data.json stays the source);
// users, decisions and alert choices are kept.
export function seed(db, { operatorPassword } = {}) {
  const d = JSON.parse(readFileSync(DATA, 'utf8'));
  const ins = (sql) => db.prepare(sql);
  db.transaction(() => {
    for (const t of ['incident_updates', 'area_roads', 'area_hospitals', 'area_utilities', 'hospitals', 'units', 'resources', 'fleet', 'conditions', 'weather', 'forecast']) db.exec(`DELETE FROM ${t}`);
    const incident = ins('INSERT INTO incidents (id,title,type,severity,location,reported,updated,status,x,y,radius_km,population) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,type=excluded.type,severity=excluded.severity,location=excluded.location,reported=excluded.reported,updated=excluded.updated,status=excluded.status,x=excluded.x,y=excluded.y,radius_km=excluded.radius_km,population=excluded.population');
    for (const i of d.incidents) {
      incident.run(i.id, i.title, i.type, i.severity, i.location, i.reported, i.updated, i.status, i.pin[0], i.pin[1], i.area.radiusKm, i.area.population);
      i.updates.forEach(([at, note]) => ins('INSERT INTO incident_updates (incident_id,at,note) VALUES (?,?,?)').run(i.id, at, note));
      i.area.roads.forEach(([n, s, l]) => ins('INSERT INTO area_roads (incident_id,name,status,label) VALUES (?,?,?,?)').run(i.id, n, s, l));
      i.area.hospitals.forEach(([n, km]) => ins('INSERT INTO area_hospitals (incident_id,name,km) VALUES (?,?,?)').run(i.id, n, parseFloat(km)));
      i.area.utilities.forEach(([n, s, l]) => ins('INSERT INTO area_utilities (incident_id,name,status,label) VALUES (?,?,?,?)').run(i.id, n, s, l));
    }
    d.hospitals.forEach((h) => ins('INSERT INTO hospitals VALUES (?,?,?,?,?,?)').run(h.name, h.beds, h.icu, h.km, h.status, h.updated));
    d.units.forEach((u) => ins('INSERT INTO units VALUES (?,?,?,?,?,?)').run(u.name, u.type, u.status, u.text || null, u.km, u.updated));
    d.resources.forEach((r) => ins('INSERT INTO resources (name,type,status,label,updated) VALUES (?,?,?,?,?)').run(r.name, r.type, r.status, r.text || null, r.updated));
    const fleet = { ambulances: 'Ambulance', fire: 'Fire and Rescue', hospitals: 'Hospital' };
    for (const k of ['ambulances', 'fire']) ins('INSERT INTO fleet VALUES (?,?,?)').run(fleet[k], d.counts[k][0], d.counts[k][1]);
    d.roads.forEach(([n, s, l, note, u]) => ins('INSERT INTO conditions (kind,name,status,label,note,updated) VALUES (?,?,?,?,?,?)').run('roads', n, s, l, note, u));
    d.transport.forEach(([n, s, l, note, u]) => ins('INSERT INTO conditions (kind,name,status,label,note,updated) VALUES (?,?,?,?,?,?)').run('transport', n, s, l, note, u));
    d.utilities.forEach(([n, s, l, note, u]) => ins('INSERT INTO conditions (kind,name,status,label,note,updated) VALUES (?,?,?,?,?,?)').run('utilities', n, s, l, note, u));
    const w = d.weather;
    ins('INSERT INTO weather VALUES (1,?,?,?,?)').run(w.now, w.temp, w.wind, w.until);
    w.forecast.forEach(([at, text, rain]) => ins('INSERT INTO forecast (at,text,rain) VALUES (?,?,?)').run(at, text, rain));
        // Upsert (not delete) so saved decisions that point at an option never break a restart.
    d.options.forEach((o) => ins('INSERT INTO options VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET hospital=excluded.hospital,km=excluded.km,minutes=excluded.minutes,load=excluded.load,status=excluded.status,route=excluded.route').run(o.id, o.hospital, o.km, o.min, o.load, o.status, o.impact.route));
    const keep = d.options.map((o) => o.id);
    db.prepare(`DELETE FROM options WHERE id NOT IN (${keep.map(() => '?').join(',')}) AND id NOT IN (SELECT option_id FROM decisions)`).run(...keep);
    // The one sample account. The password is stored only as a bcrypt hash.
    const hash = bcrypt.hashSync(operatorPassword || d.user.password, 10);
    ins('INSERT INTO users (username,password_hash,role) VALUES (?,?,?) ON CONFLICT(username) DO UPDATE SET password_hash=excluded.password_hash, role=excluded.role').run(d.user.username, hash, d.user.role);
  })();
}
