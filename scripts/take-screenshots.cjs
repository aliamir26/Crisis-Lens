const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await c.newPage(); const errs = [];
  p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  const base = (process.argv[2] || 'http://localhost:5173') + '/#'; // needs the API running too: see README
  await p.goto(base + '/login'); await p.screenshot({ path: 'docs/screenshots/login.png' });
  await p.click('button[type=submit]'); await p.screenshot({ path: 'docs/screenshots/login-empty-err.png' });
  await p.fill('#u', 'operator'); await p.fill('#p', 'bad'); await p.click('button[type=submit]'); await p.screenshot({ path: 'docs/screenshots/login-bad.png' });
  await p.fill('#p', 'crisis123'); await p.click('button[type=submit]'); await p.waitForSelector('text=Get Started');
  await p.screenshot({ path: 'docs/screenshots/onboarding.png' });
  await p.click('text=Get Started');
  const routes = ['/', '/map', '/incident', '/area', '/resources', '/hospitals', '/units', '/traffic', '/transport', '/utilities', '/weather', '/compare', '/impact'];
  for (const r of routes) { await p.goto(base + r); await p.waitForTimeout(900); await p.screenshot({ path: 'docs/screenshots/' + (r === '/' ? 'dashboard' : r.slice(1)) + '.png' }); }
  for (const [r, s] of [['/area','empty'],['/area','loading'],['/area','error'],['/hospitals','empty'],['/hospitals','loading'],['/hospitals','error'],['/compare','empty'],['/compare','loading'],['/compare','error']]) {
    await p.goto(base + r + '?state=' + s); await p.waitForTimeout(900); await p.screenshot({ path: `docs/screenshots/${r.slice(1)}-${s}.png` });
  }
  await p.goto(base + '/compare'); await p.waitForTimeout(900); await p.click('text=Option B'); await p.screenshot({ path: 'docs/screenshots/compare-one.png' });
  await p.click('text=Option B'); await p.goto(base + '/impact'); await p.waitForSelector('text=Hospital load after'); await p.click('text=Mark as Chosen'); await p.waitForSelector('text=chosen at'); await p.screenshot({ path: 'docs/screenshots/impact-done.png' }); await p.setViewportSize({ width: 1280, height: 980 }); await p.screenshot({ path: 'docs/screenshots/impact-log.png' });
  await p.click('text=Undo'); await p.screenshot({ path: 'docs/screenshots/impact-undone.png' }); await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(6300);
  await p.goto(base + '/'); await p.click('text=Notifications / Alerts'); await p.screenshot({ path: 'docs/screenshots/alerts.png' });
  await p.click('text=Dismiss >> nth=0'); await p.screenshot({ path: 'docs/screenshots/alerts-dismissed.png' });
  await p.waitForTimeout(6300); await p.click('button:has-text("Close")'); await c.setOffline(true); await p.waitForTimeout(300); await p.screenshot({ path: 'docs/screenshots/offline.png' });
  console.log('ERRORS', JSON.stringify(errs)); await b.close();
})();
