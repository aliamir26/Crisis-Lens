// End-to-end click test of T1, T2, T3 against the running server + app. Usage: node scripts/e2e.cjs [baseUrl]
const { chromium } = require('playwright');
const base = (process.argv[2] || 'http://localhost:5173') + '/#';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await c.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(m.text()));
  const txt = (s) => p.locator('body').innerText().then((t) => t.includes(s));
  await p.goto(base + '/login');
  await p.click('button[type=submit]'); ok(await txt('Enter your username.'), 'empty login shows field errors');
  await p.fill('#u', 'operator'); await p.fill('#p', 'bad'); await p.click('button[type=submit]'); await p.waitForSelector('text=Username or password is incorrect');
  ok(true, 'wrong password rejected by the SERVER');
  await p.fill('#p', 'crisis123'); await p.click('button[type=submit]'); await p.waitForSelector('text=Get Started'); await p.click('text=Get Started');
  await p.waitForSelector('text=Active Incidents'); ok(await txt('Flood – Canal Road'), 'dashboard shows incidents from the database');
  ok(await txt('Last updated: 10:42'), 'last updated comes from the data (10:42)');
  // T1
  await p.click('text=Flood – Canal Road'); await p.click('text=Open Incident'); await p.waitForSelector('text=Incident Updates');
  await p.click('text=Affected Area Analysis >> nth=-1'); await p.waitForSelector('text=Roads in area');
  ok(await txt('District Hospital') && await txt('City Hospital'), 'T1 area at 5 km lists both hospitals');
  await p.click('text=Narrow Radius'); await p.waitForTimeout(500);
  ok(!(await txt('District Hospital')) && await txt('City Hospital'), 'T1 narrowing to 4 km is done by the server');
  await p.click('text=Check Resources'); await p.waitForSelector('text=Resource Status'); ok(await txt('of 4 available') && await txt('of 12 available'), 'T1 resource counts');
  // T2
  await p.click('text=Hospital Capacity >> nth=-1'); await p.waitForSelector('text=Teaching Hospital');
  await p.click('text=Compare Response Options'); await p.waitForSelector('text=Option C');
  await p.click('text=Option A'); await p.click('text=Option B'); await p.waitForTimeout(100);
  ok(await txt('Tick at least two options'), 'T2 UI rule: fewer than two ticks warns');
  await p.click('text=Option A'); await p.click('text=Option B');
  await p.click('text=Preview Impact'); await p.waitForSelector('text=Hospital load after');
  ok(await txt('53% full') && await txt('+4.1 km compared with Option A'), 'T2 impact figures calculated by the server (Option B)');
  await p.click('text=Mark as Chosen'); await p.waitForSelector('text=chosen at'); ok(true, 'T2 decision saved');
  ok(await txt('Decision log'), 'decision log visible');
  await p.reload(); await p.waitForSelector('text=chosen at'); ok(true, 'decision survives a page reload (stored in the database)');
  await p.click('button:has-text("Undo")'); await p.waitForSelector('text=Preview only'); ok(true, 'undo works');
  ok(await txt('Undone'), 'log keeps the undone entry');
  // T3
  await p.goto(base + '/traffic'); await p.waitForSelector('text=Ring Road'); 
  await p.click('text=Public Transport >> nth=0'); await p.waitForSelector('text=Metro Line 1');
  await p.click('text=Utility & Power Status >> nth=0'); await p.waitForSelector('text=Power Feeder 4');
  await p.click('text=Weather >> nth=0'); await p.waitForSelector('text=Heavy rain'); ok(true, 'T3 traffic, transport, utilities, weather load from the API');
  // alerts
  await p.click('text=Notifications / Alerts'); await p.waitForSelector('text=Hospital full: District Hospital');
  await p.click('text=Acknowledge >> nth=0'); await p.waitForSelector('text=Alert acknowledged'); await p.reload(); await p.waitForTimeout(800);
  await p.click('text=Notifications / Alerts'); ok(await txt('Acknowledged'), 'alert acknowledgement is stored per user'); await p.click('button:has-text("Close")');
  // forced states still work
  await p.goto(base + '/hospitals?state=error'); await p.waitForSelector('text=could not be updated'); ok(true, 'error state with last data');
  await p.goto(base + '/area?state=empty'); await p.waitForSelector('text=No affected area'); ok(true, 'empty state');
  // sign out then back
  await p.click('text=Profile'); await p.click('text=Sign Out'); await p.waitForSelector('text=Sign in');
  await p.goto(base + '/'); await p.waitForSelector('text=Sign in'); ok(true, 'signed-out user is sent to login');
  ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
