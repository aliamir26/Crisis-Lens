import 'dotenv/config';
import { fileURLToPath } from 'node:url';

// All configuration comes from environment variables. Nothing secret is written in code.
export function loadConfig(env = process.env) {
  const secret = env.JWT_SECRET || '';
  if (secret.length < 32 || /change-me|secret|password/i.test(secret)) {
    throw new Error('JWT_SECRET is missing, too short (need 32+ characters) or still a placeholder. Copy .env.example to .env and set a long random value.');
  }
  return {
    port: Number(env.PORT) || 4000,
    jwtSecret: secret,
    // Comma-separated list of exact browser origins allowed to call the API. No wildcard.
    origins: (env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
    dbPath: env.DB_PATH || fileURLToPath(new URL('../crisislens.db', import.meta.url)),
    timezone: env.APP_TIMEZONE || 'Asia/Karachi',
    operatorPassword: env.SEED_OPERATOR_PASSWORD || '', // empty = use the documented demo password from data.json
    loginLimit: Number(env.LOGIN_RATE_LIMIT) || 10,
    apiLimit: Number(env.API_RATE_LIMIT) || 300
  };
}
