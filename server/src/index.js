import { loadConfig } from './config.js';
import { openDb } from './db.js';
import { seed } from './seed.js';
import { createApp } from './app.js';

const cfg = loadConfig();
const db = openDb(cfg.dbPath);
seed(db, { operatorPassword: cfg.operatorPassword });
createApp(db, cfg).listen(cfg.port, () => console.log(`Crisis Lens API listening on port ${cfg.port}`));
