# Back End — What Was Built

A small **Node + Express + SQLite** API in [`server/`](../server). It stores the data in a real database, signs users in, checks every request on the server, and does the calculations behind the three tasks. The React app talks to it through [`src/api.js`](../src/api.js).

```
Browser (React app)  ──HTTPS + JWT──▶  Express API  ──SQL──▶  SQLite file
  GitHub Pages                          Render (Node)          crisislens.db
```

## How it meets the four bonus checks

| Marker's check | What exists | Where to look | Proof |
|---|---|---|---|
| **Real database** | 16 SQLite tables, seeded from `src/data.json` on start; decisions and alert choices are written to it | `server/src/db.js`, `seed.js` | Choose an option, reload the page: it is still there |
| **Login** | `POST /api/auth/login`, bcrypt-hashed password, signed JWT (8 h) required on every other route | `server/src/app.js` | `server/test/api.test.js` → "login", "protected routes" |
| **Server-side validation** | Every request body is checked with a strict schema; business rules (2–3 options, no full hospital, one choice per incident, radius 1–10 km) are enforced on the server | `app.js` | Tests send bad input directly to the API, bypassing the UI |
| **No secrets in the repo** | `JWT_SECRET` only in `server/.env` (git-ignored) or the host's settings; `.env.example` has a placeholder; the server refuses to start with a weak secret; `npm run check:secrets` scans the repo | `server/src/config.js`, `scripts/check-secrets.js` | `npm run check:secrets` |

## What the back end does for each task

| Task | API calls | What the server really does |
|---|---|---|
| **T1** affected areas and resources | `GET /incidents`, `GET /incidents/:id/area?radius=`, `GET /resources`, `GET /hospitals`, `GET /units` | Selects only the hospitals inside the chosen radius (nearest first); counts hospitals that are not full |
| **T2** compare and choose | `GET /options`, `POST /options/compare`, `POST /decisions`, `POST /decisions/:id/undo`, `GET /decisions` | Validates the choice, **calculates** extra distance, extra time and the hospital load after sending patients, stores the decision with a **server timestamp**, allows Undo |
| **T3** road, transport, utility, weather | `GET /conditions/{roads,transport,utilities,weather}` | Returns each category from its table with its own "updated" time |
| Alerts (FR-10/11) | `GET /alerts`, `POST /alerts/{ack,dismiss,restore}` | **Computes** alerts from thresholds (hospital full, road closed, power outage, 2 or fewer free ambulances) and stores each user's acknowledge / dismiss choice |

### The calculation model (be ready to explain this)
- **Reference option** = the nearest hospital that is not full. Extra distance and extra time are measured against it.
- **Hospital load after** = current load + 5 percentage points, capped at 100. The 5 points is a documented assumption of the sample model, not a measured value.
- **Ambulances free after** = free ambulances − 1.
- Distances come from the sample data. This is a teaching model, not a real dispatch system.

## API reference

All routes are under `/api`. Everything except `health` and `auth/login` needs `Authorization: Bearer <token>`.

| Method and path | Purpose | Body / query | Main errors |
|---|---|---|---|
| `GET /health` | Is the server up (also used to wake it) | – | – |
| `POST /auth/login` | Sign in | `{ username, password }` | 400 empty, 401 wrong, 429 too many tries |
| `GET /me` | Who am I | – | 401 |
| `GET /incidents` | Incident list | – | 401 |
| `GET /incidents/:id/area` | Affected area | `?radius=1..10` | 400 bad radius, 404 |
| `GET /resources` · `/hospitals` · `/units` | Resource status | – | 401 |
| `GET /conditions/:kind` | roads, transport, utilities, weather | – | 400 unknown kind |
| `GET /overview` | Newest update time, counts | – | 401 |
| `GET /options` | Response options | – | 401 |
| `POST /options/compare` | Compare 2–3 options | `{ incidentId, optionIds[] }` | 400 (fewer than 2, more than 3, duplicate, unknown, full), 404 |
| `POST /decisions` | Mark as chosen | `{ incidentId, optionId }` | 400, 404, 409 (already chosen) |
| `POST /decisions/:id/undo` | Undo | – | 403 not yours, 404, 409 already undone |
| `GET /decisions` | Decision log | `?incidentId=` | 401 |
| `GET /alerts` | Alerts with my state | – | 401 |
| `POST /alerts/ack|dismiss|restore` | Save my choice | `{ id }` | 404 |

Error responses are always `{ "message": "plain sentence" }`. Stack traces are never sent.

## Database tables

`users`, `incidents`, `incident_updates`, `area_roads`, `area_hospitals`, `area_utilities`, `hospitals`, `units`, `resources`, `fleet`, `conditions`, `weather`, `forecast`, `options`, **`decisions`**, **`alert_state`**, plus the sample reference data. `decisions` and `alert_state` are written by users; the rest is reloaded from `data.json` each time the server starts.

## Security

The goal: nobody can read your secrets, forge a login, or break the API with bad input. These are the protections that are **built and tested**:

| Risk | Protection | Tested by |
|---|---|---|
| Secret keys leaking from GitHub | `.env` is git-ignored; only `.env.example` is committed; `npm run check:secrets` fails if a `.env`, a database file, or the real secret is tracked | `check:secrets` |
| Weak or missing signing secret | Server **will not start** unless `JWT_SECRET` is 32+ characters and not a placeholder | "refuses to start" test |
| Secrets exposed by the web server | The API serves only `/api/*` JSON. It has no static file serving, so `/.env`, `/crisislens.db` or source files cannot be downloaded | "no leaks" test requests those paths |
| Stolen / forged logins | JWT signed with HS256 only (so the `alg: none` trick fails), issuer checked, 8-hour expiry; tokens signed with another key, expired tokens and wrong issuers are rejected | "protected routes" test |
| Password theft from the database | Passwords stored only as bcrypt hashes | "bcrypt hash" test |
| Guessing the password | Login is limited to 10 failed tries per 15 minutes per address; the error message is identical for wrong user and wrong password and takes about the same time | rate-limit test, login test |
| Other websites calling the API from a victim's browser | CORS allows only the exact origins in `CLIENT_ORIGIN` (no wildcard) | CORS test |
| SQL injection | Every query uses prepared statements with parameters, never string joining | injection tests |
| Oversized or malformed requests | Body limit 10 KB, strict schemas (unknown fields rejected), numbers and ids range-checked | size, bad-JSON, extra-field tests |
| Browser attacks (clickjacking, sniffing…) | `helmet` sets the standard security headers; `x-powered-by` removed | header test |
| Flooding | A global limit of 300 requests per 15 minutes per address | configured |
| Known-vulnerable packages | `npm audit` reports **0 vulnerabilities** in both the app and the server | `npm audit` |
| Trusting the browser clock | The server stamps decision times | decision test |

### What this does NOT protect against (honest limits)
- **`VITE_` variables are public.** Anything in `VITE_API_URL` is visible in the browser. It holds only the API's address, never a secret. Never put a key in a `VITE_` variable.
- **The sample password is public.** `operator / crisis123` is printed on the login page for the course demo. For a real system you would remove it and create real accounts.
- **Token storage.** The token lives in `sessionStorage`, so a cross-site-scripting bug could read it. React escapes output by default and the app never injects raw HTML, which keeps this risk low; httpOnly cookies would need extra CSRF work and were left out.
- **A determined attack from many addresses** (DDoS) cannot be stopped by a free host and an in-memory rate limiter.
- **Your accounts.** If someone takes over your GitHub or Render account they can read everything. Turn on **two-factor authentication** on both, and rotate `JWT_SECRET` (change it on Render) if you ever suspect a leak: all tokens then stop working.
- **No audit log, password reset, or admin screen** (FR-13 stays Not Built).

## Run it

```bash
cd server
npm install
cp .env.example .env        # then put a long random JWT_SECRET in .env (command inside the file)
npm start                   # http://localhost:4000

# second terminal, project root:
npm install
npm run dev                 # http://localhost:5173 (forwards /api to port 4000)
```

## Tests

```bash
cd server && npm test       # 11 tests: login, token checks, T1, T2, T3, FR-14, alerts, security
npm run e2e                 # from the project root, with both servers running: 20 browser checks of T1–T3
npm run check:secrets       # inside server/, in the git repo
```

## Known limits
- On the free Render plan the server **sleeps** after inactivity (first request can take about a minute) and the SQLite file **resets** on every redeploy or restart. The base data is re-seeded each start, so the app still works, but logged decisions and alert choices are lost. The login screen explains the wait and offers **sample-data mode** if the server cannot be reached.
- Sample-data mode never uses the server and saves nothing.
- Time shown for a decision is the real server time (Asia/Karachi by default), not the fixed sample clock 10:42 used on the Figma frames.
