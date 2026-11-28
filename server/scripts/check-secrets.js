// Fails (exit 1) if a secret could be committed: .env / .db files tracked by git, or the real JWT secret found in a tracked file.
import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

let root;
try { root = execSync('git rev-parse --show-toplevel', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
catch { console.error('Run this inside the git repository (run git init and git add . first).'); process.exit(2); }
const tracked = execSync('git ls-files', { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
const problems = [];
for (const f of tracked) if (/(^|\/)\.env($|\.)/.test(f) && !f.endsWith('.env.example')) problems.push(`tracked secret file: ${f}`);
for (const f of tracked) if (/\.(db|sqlite)(-wal|-shm)?$/.test(f)) problems.push(`tracked database file: ${f}`);
const envFile = `${root}/server/.env`;
if (existsSync(envFile)) {
  const m = /^JWT_SECRET=(.+)$/m.exec(readFileSync(envFile, 'utf8'));
  if (m && m[1].length >= 16) for (const f of tracked) {
    try { if (readFileSync(`${root}/${f}`, 'utf8').includes(m[1])) problems.push(`JWT secret value found in: ${f}`); } catch { /* binary or deleted file */ }
  }
}
if (problems.length) { console.error('SECRET CHECK FAILED\n' + problems.join('\n')); process.exit(1); }
console.log(`Secret check passed (${tracked.length} tracked files scanned).`);
