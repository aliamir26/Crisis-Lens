import Database from 'better-sqlite3';
import fs from 'node:fs';
import { dirname } from 'node:path'; // Import just the dirname function to avoid naming conflicts

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS incidents (id TEXT PRIMARY KEY, title TEXT NOT NULL, type TEXT, severity TEXT NOT NULL, location TEXT, reported TEXT, updated TEXT, status TEXT, x REAL, y REAL, radius_km REAL, population TEXT);
CREATE TABLE IF NOT EXISTS incident_updates (id INTEGER PRIMARY KEY, incident_id TEXT NOT NULL REFERENCES incidents(id), at TEXT, note TEXT);
CREATE TABLE IF NOT EXISTS area_roads (id INTEGER PRIMARY KEY, incident_id TEXT NOT NULL REFERENCES incidents(id), name TEXT, status TEXT, label TEXT);
CREATE TABLE IF NOT EXISTS area_hospitals (id INTEGER PRIMARY KEY, incident_id TEXT NOT NULL REFERENCES incidents(id), name TEXT, km REAL);
CREATE TABLE IF NOT EXISTS area_utilities (id INTEGER PRIMARY KEY, incident_id TEXT NOT NULL REFERENCES incidents(id), name TEXT, status TEXT, label TEXT);
CREATE TABLE IF NOT EXISTS hospitals (name TEXT PRIMARY KEY, beds INTEGER, icu INTEGER, km REAL, status TEXT, updated TEXT);
CREATE TABLE IF NOT EXISTS units (name TEXT PRIMARY KEY, type TEXT, status TEXT, label TEXT, km REAL, updated TEXT);
CREATE TABLE IF NOT EXISTS resources (id INTEGER PRIMARY KEY, name TEXT, type TEXT, status TEXT, label TEXT, updated TEXT);
CREATE TABLE IF NOT EXISTS fleet (type TEXT PRIMARY KEY, available INTEGER, total INTEGER);
CREATE TABLE IF NOT EXISTS conditions (id INTEGER PRIMARY KEY, kind TEXT NOT NULL, name TEXT, status TEXT, label TEXT, note TEXT, updated TEXT);
CREATE TABLE IF NOT EXISTS weather (id INTEGER PRIMARY KEY CHECK (id = 1), now TEXT, temp TEXT, wind TEXT, until TEXT);
CREATE TABLE IF NOT EXISTS forecast (id INTEGER PRIMARY KEY, at TEXT, text TEXT, rain TEXT);
CREATE TABLE IF NOT EXISTS options (id TEXT PRIMARY KEY, hospital TEXT NOT NULL, km REAL, minutes INTEGER, load INTEGER, status TEXT, route TEXT);
CREATE TABLE IF NOT EXISTS decisions (id INTEGER PRIMARY KEY, incident_id TEXT NOT NULL REFERENCES incidents(id), option_id TEXT NOT NULL REFERENCES options(id), chosen_by INTEGER NOT NULL REFERENCES users(id), chosen_at TEXT NOT NULL, undone_at TEXT);
CREATE TABLE IF NOT EXISTS alert_state (user_id INTEGER NOT NULL, alert_key TEXT NOT NULL, state TEXT NOT NULL, PRIMARY KEY (user_id, alert_key));
`;

export function openDb(dbFilePath) {
  // 1. Extract the directory from the provided file path
  const dir = dirname(dbFilePath);

  // 2. Check if the directory exists. If not, create it recursively.
  // (dir will be '.' if the path is just 'database.db', and '.' always exists)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // 3. Now it is safe to create the database
  const db = new Database(dbFilePath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  
  return db;
}