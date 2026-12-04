# Crisis Lens — The City That Thinks

> A decision-support dashboard for emergency responders. It shows **what is affected**, **what resources are left**, and **what each response option would cost** — so a person can decide faster and with more confidence.
>
> **Recommendations only. A person makes the final decision.**

CS3014 Applied Human-Computer Interaction · Project Phase 04 · FAST-NUCES, BCS-5B, Fall 2026

| | |
|---|---|
| **Live demo** | https://aliamir26.github.io/Crisis-Lens/ |
| **Figma file (hi-fi design + prototype)** | https://www.figma.com/design/IMEddDCD3vD4NZmxXmaTGR/Crisis-Lens-%E2%80%94-Hi-Fi-Design--Phase-4-?node-id=1-3&t=pKXvtPh2gkiBrr4F-1 |
| **Test login** | `operator` / `crisis123` (sample account for the demo) |


![Dashboard](docs/screenshots/dashboard.png)

---

## Table of contents

1. [The idea](#the-idea)
2. [Who it is for and what they need to do](#who-it-is-for-and-what-they-need-to-do)
3. [How the design was made in Figma](#how-the-design-was-made-in-figma)
4. [How the Figma design became the working app](#how-the-figma-design-became-the-working-app)
5. [Screenshots of the live app](#screenshots-of-the-live-app)
6. [Features and honest status](#features-and-honest-status)
7. [Getting started](#getting-started)
8. [Project structure](#project-structure)
9. [Accessibility](#accessibility)
10. [Security](#security)
11. [Known limitations](#known-limitations)
12. [Team and AI declaration](#team-and-ai-declaration)

---

## The idea

When a flood, fire or accident hits a city, the person in the control room has to answer three questions under time pressure:

1. **What is affected?** Which roads, utilities and neighbourhoods are inside the incident area?
2. **What do I still have?** Which hospitals have beds, which ambulances are free?
3. **What happens if I choose option X?** If a hospital is full, where do patients go, and what does that cost in time and load?

Today that information is scattered across radios, phone calls and separate systems. Crisis Lens puts it on **one screen flow**, shows it in plain language, and lets the operator **compare two or three response options side by side before committing** to one — with an **Undo** on every decision.

Design principles that came out of the HCI research (Phases 1–3):

- **Calm, not alarming.** A light, quiet theme with one deep-blue primary colour. Red is kept for real errors.
- **Status is never colour alone.** Every status is **colour + icon + word** (for example a red circle, an exclamation icon and the word "Full"), so it works for colour-blind users and in bad light.
- **Recommendations, not commands.** The system suggests; the human chooses. This is written on every screen (bottom of the side menu).
- **Forgiving.** Destructive actions are confirmed or undoable. Error messages say what went wrong and what to do next.
- **Always show the time.** "Last updated 10:42" is visible, because stale data in a crisis is dangerous.

---

## Who it is for and what they need to do

Primary users are control-room operators and planners. Three core tasks drive every screen:

| Task | Persona / user story | Screen path | Taps |
|---|---|---|---|
| **T1** Find affected areas and resources | Sana Malik · US-02 | S-01 Dashboard → S-03 Incident → S-04 Affected Area → S-05 Resources | 3 (via *Open Incident*) |
| **T2** Compare options when a hospital is unavailable | Bilal Raza · US-06 | S-01 → S-05 → S-06 Hospitals → S-12 Compare → S-13 Impact → *Mark as Chosen* | 5 |
| **T3** Check road, transport, utility and weather conditions | Bilal Raza · US-04 | S-01 → S-08 Traffic → S-09 Transport → S-10 Utilities → S-11 Weather → S-12 | 4–5 |

Usability targets the design is measured against: learnability 4 of 5 first-time users unaided; core task under 90 seconds; fewer than 1 unconfirmed destructive action per 10 sessions; SUS score ≥ 70.

---

## How the design was made in Figma

All visual design was done in Figma first, **before** any code. The Figma file has three pages:

### 1. Design System
- **Foundations:** colour tokens (primary `#1D4E89`, surface, text, error / warning / success with matching tints), type scale (Inter), spacing and radius.
- **Contrast-checked colours:** every text/background pair was calculated against **WCAG 2.1 AA** (4.5:1 for body text) rather than eyeballed.
- **Components:** buttons, inputs, status badges (colour + icon + word), navigation, header, incident row, toasts, dialogs, empty and loading blocks — each with variants for its states.
- **Icons:** Material Symbols, used consistently at one size grid.

![Foundations](docs/figma/foundations.png)
![Components](docs/figma/components.png)

### 2. Alternatives (A/B designs)
For the three most important screens (**S-01 Dashboard, S-04 Affected Area, S-12 Compare Options**) two different layouts were designed, so the final choice can be based on comparison and critique, not first instinct. (The critique and the A/B selection are recorded in the Phase 4 report.)

| Alternative A — S-01 | Alternative B — S-01 |
|---|---|
| ![A](docs/figma/A_S01.png) | ![B](docs/figma/B_S01.png) |

### 3. Screens & Prototype
- **15 desktop screens** at **1280 × 800**: S-01 to S-13 from the Phase 2/3 plan, plus **S-14 Login** and **S-15 Notifications / Alerts** that were added during hi-fi design.
- **State frames** for the data screens: loading, empty, error and disabled (so the app never shows a blank page).
- **App-wide states:** first-use onboarding, offline banner, server-error page, session-expired dialog.
- A **clickable prototype** wired for the three tasks (side menu, tabs, Back button and header buttons all work in Present mode).

| S-06 Hospital Capacity | S-12 Compare Options | S-13 Success state |
|---|---|---|
| ![S06](docs/figma/S06.png) | ![S12](docs/figma/S12.png) | ![S13](docs/figma/S13_success.png) |

| Loading state | Error state | Empty state |
|---|---|---|
| ![loading](docs/figma/S04_loading.png) | ![error](docs/figma/S06_error.png) | ![empty](docs/figma/S12_empty.png) |

---

## How the Figma design became the working app

The app is a **hand-built React front end that follows the Figma file**, not an auto-export. The steps were:

1. **Tokens first.** The Figma colours, type sizes, spacing and radii were copied into CSS variables at the top of [`src/styles.css`](src/styles.css) (`--primary`, `--error`, `--selected`, …). Change a token once and the whole app updates, exactly like a Figma style.
2. **Components next.** Each Figma component became one small React component in [`src/ui.jsx`](src/ui.jsx): `Btn`, `Badge`, `Banner`, `Table`, `StateBlock`, `KV`, `Icon`.
3. **One screen = one route.** Each Figma frame (S-01…S-15) became a route, so the screen IDs in the Figma file match the code and the documentation.
4. **States are real.** Loading, empty and error are not just pictures: each data screen really shows a ~0.6 s loading state, and you can force any state with `?state=loading|empty|error` or the **Demo state** list in the footer.
5. **Then the back end.** Once every screen worked on sample data, the data moved behind an API (`server/`). Screens did not change layout: they read the same data shapes from `fetch` instead of from a file, so the Figma design stayed the reference.
6. **Differences are documented.** Where the app differs from Figma (for example the map preview size), the Phase 4 report lists the difference, the reason and whether it will be fixed.

**Tech stack**

| Layer | Choice | Why |
|---|---|---|
| UI | React 18 | Component model matches Figma components 1:1 |
| Build | Vite 5 | Fast dev server, simple static build |
| Routing | React Router 6 (`HashRouter`) | Hash routes (`/#/map`) work on any static host with no server config |
| Styling | Plain CSS with design tokens | No framework to learn; tokens mirror Figma variables |
| Font | Inter via `@fontsource/inter` | Same font as the Figma file, bundled (no external request) |
| API | Express 4 + SQLite (`better-sqlite3`) | Real database, login, server-side validation: see [docs/BACKEND.md](docs/BACKEND.md) |
| Auth and safety | bcrypt, JWT, helmet, CORS allow-list, rate limits, zod validation | Secrets stay out of the repo; 0 known vulnerable packages |
| Data | `src/data.json` | Sample incidents, hospitals, units, roads and weather. It seeds the database and powers sample-data mode |

---

## Screenshots of the live app

Captured from the running app at 1280 × 800.

### Sign in and first use
| Login (S-14) | First-use welcome |
|---|---|
| ![Login](docs/screenshots/login.png) | ![Onboarding](docs/screenshots/onboarding.png) |

### Task 1 — Affected areas and resources
| Live City Map (S-02) | Incident Details (S-03) |
|---|---|
| ![Map](docs/screenshots/map.png) | ![Incident](docs/screenshots/incident.png) |

| Affected Area Analysis (S-04) | Resource Status (S-05) |
|---|---|
| ![Area](docs/screenshots/area.png) | ![Resources](docs/screenshots/resources.png) |

| Hospital Capacity (S-06) | Ambulance & Emergency Resources (S-07) |
|---|---|
| ![Hospitals](docs/screenshots/hospitals.png) | ![Units](docs/screenshots/units.png) |

### Task 2 — Compare options and choose
| Response Options Comparison (S-12) | What-if / Response Impact (S-13) |
|---|---|
| ![Compare](docs/screenshots/compare.png) | ![Impact](docs/screenshots/impact.png) |

| Decision recorded, with Undo and the Decision log |
|---|
| ![Done](docs/screenshots/impact-log.png) |

### Task 3 — Conditions
| Traffic & Routes (S-08) | Public Transport (S-09) |
|---|---|
| ![Traffic](docs/screenshots/traffic.png) | ![Transport](docs/screenshots/transport.png) |

| Utility & Power (S-10) | Weather (S-11) |
|---|---|
| ![Utilities](docs/screenshots/utilities.png) | ![Weather](docs/screenshots/weather.png) |

### Alerts and error handling
| Notifications / Alerts (S-15) | Offline banner |
|---|---|
| ![Alerts](docs/screenshots/alerts.png) | ![Offline](docs/screenshots/offline.png) |

| Loading | Error with Try Again | Empty with next step |
|---|---|---|
| ![Loading](docs/screenshots/area-loading.png) | ![Error](docs/screenshots/hospitals-error.png) | ![Empty](docs/screenshots/compare-empty.png) |

---

## Features and honest status

| Feature | Status |
|---|---|
| Login with sample account (FR-12) | Built (server checks a hashed password and issues a token) |
| Incident list, map, details, affected area (FR-01 to FR-03) | Built |
| Resource status, hospital capacity, units (FR-04 to FR-06) | Built |
| Roads, transport, utilities, weather (FR-07) | Built |
| Compare 2–3 options and preview impact (FR-08, FR-09) | Built |
| Alerts with acknowledge and dismiss, Undo on dismiss (FR-10, FR-11) | Built (alerts are computed from thresholds; choices are saved per user) |
| Timestamped log of chosen option (FR-14) | Built (stored in the database; shown on S-13 as the Decision log) |
| Settings, Help, Profile page | Not built (shows a message; Profile only offers Sign Out) |
| Session expired and permission denied states | Designed in Figma only |
| Back end / database | Built (Express + SQLite). Data inside it is still fictional sample data |

---

## Getting started

You need **Node.js 20.19 or newer** ([nodejs.org](https://nodejs.org)) and **Git**.

```bash
git clone https://github.com/aliamir26/crisis-lens.git
cd crisis-lens

# 1. Start the API (terminal 1)
cd server
npm install
cp .env.example .env          # open .env and replace JWT_SECRET (the file shows the command that makes one)
npm start                     # http://localhost:4000

# 2. Start the app (terminal 2, project root)
cd ..
npm install
npm run dev                   # http://localhost:5173
```

Other commands:

```bash
npm run build                 # production build into dist/
npm run preview               # serve dist/ at http://localhost:4173
npm run server:test           # 11 back-end tests
npm run e2e                   # 20 browser checks of T1-T3 (both servers running)
```

If the API is not running, the sign-in screen says so and offers **sample-data mode** (data from `src/data.json`, nothing saved).

### Test login

| Field | Value |
|---|---|
| Username | `operator` |
| Password | `crisis123` |

This is a **sample account for a university demo**; there is no real credential in this project. The password is stored in the database only as a bcrypt hash.

### Try the three tasks

- **T1:** Dashboard → pick an incident → **Open Incident** → Affected Area Analysis → **Check Resources**.
- **T2:** Dashboard → Resource Status → Hospital Capacity → **Compare Response Options** → tick two or three → **Preview Impact** → **Mark as Chosen** (then **Undo**).
- **T3:** Dashboard → Conditions & Transport → Public Transport → Utility & Power → Weather → Compare Response Options.


## Project structure

```
crisis-lens/
├── src/                      # React front end
│   ├── main.jsx              # routes (one per Figma screen) and error boundary
│   ├── Shell.jsx             # header, side menu, notifications panel, banners
│   ├── Page.jsx              # shared page layout: title, breadcrumb, actions
│   ├── ui.jsx                # reusable components + useScreenState (loading / empty / error)
│   ├── store.jsx             # app state: session, data, alerts, decisions
│   ├── api.js                # fetch wrapper for the API (adds the token)
│   ├── sampleApi.js          # offline sample-data mode (same answers, from data.json)
│   ├── Login.jsx             # S-14
│   ├── Incidents.jsx         # S-01 Dashboard, S-02 Map, S-03 Incident, S-04 Area
│   ├── Resources.jsx         # S-05 Resources, S-06 Hospitals, S-07 Units
│   ├── Conditions.jsx        # S-08 Traffic, S-09 Transport, S-10 Utilities, S-11 Weather
│   ├── Planning.jsx          # S-12 Compare, S-13 Impact + Decision log
│   ├── data.json             # sample data (seeds the database)
│   └── styles.css            # design tokens + styles
├── server/                   # Express + SQLite API
│   ├── src/                  # app.js (routes, validation, security), db.js, seed.js, config.js, index.js
│   ├── test/api.test.js      # 11 tests
│   ├── scripts/check-secrets.js
│   └── .env.example          # placeholders only; the real .env is git-ignored
├── docs/
│   ├── screenshots/          # live-app screenshots used in this README
│   ├── figma/                # exports from the Figma file
│   └── BACKEND.md            # API, database, security
├── scripts/                  # take-screenshots.cjs, e2e.cjs
├── .github/workflows/deploy.yml   # GitHub Pages deployment
├── render.yaml               # Render deployment of the API
├── index.html, vite.config.js, package.json
└── .gitignore
```

---

## Accessibility

- Colour pairs checked against **WCAG 2.1 AA**.
- Status is always **colour + icon + word**.
- Buttons and touch targets are at least 44 px high.
- Visible keyboard focus ring (3 px) on every control; option cards work with Space/Enter.
- Plain-language messages that say what happened and what to do next.

Not yet done: a full screen-reader test and an automated audit on the built app.

## Security

Bcrypt-hashed password, signed login tokens, CORS allow-list, rate limits, strict input validation, prepared SQL, security headers, no secrets in the repo, and 0 known vulnerable packages. What is protected, how it is tested and what is **not** covered: [docs/BACKEND.md](docs/BACKEND.md#security).

---

## Known limitations

- All data is fictional sample data; "live" means the app refreshes it from the API every 30 seconds. The sample data's own clock is fixed at 10:42.
- On the free Render plan the API sleeps when idle (first request can take about a minute) and its database resets on each redeploy, so logged decisions are lost then.
- One sample account; no admin screen or password reset.
- Desktop layout only (minimum width about 1100 px).
- English only.

---

## Author

_Ali Amir_

@FAST-NUCES

---

**Academic note:** This is a university coursework project (CS3014). Incident data, hospitals and people are fictional sample data.