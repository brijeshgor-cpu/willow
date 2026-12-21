// Plays the real page through real pointer events. Usage: node tests/e2e.cjs [url]   (needs Playwright)
const { chromium } = require('playwright'); const url = process.argv[2] || 'http://localhost:8123/'; const assert = require('assert');
const open = async (b, o) => { const c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, ...o }), p = await c.newPage(); p.setDefaultTimeout(6000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && p.errs.push(m.text())); await p.goto(url + '?debug'); await p.waitForFunction(() => window.WILLOW); return p; };
// dispatches pointer events inside the page, on a frame clock, timed off the ball the way a thumb would be
const bat = (p, secs, late) => p.evaluate(async ([secs, late]) => {
  const { app, input } = WILLOW, el = document.getElementById('field'), sgn = app.set.lefty ? -1 : 1, o = { calls: new Set(), ms: [] }, r = input.r, h = () => input.home, side = document.documentElement.classList.contains('side'), ev = (t, x, y) => { const X = h().x + sgn * x * r, Y = h().y - y * r; el.dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: 'touch', clientX: side ? innerWidth - Y : X, clientY: side ? X : Y, bubbles: true, cancelable: true })); };
  ev('pointerdown', 0, 0); const end = performance.now() + secs * 1000; let last = performance.now();
  while (performance.now() < end && app.state === 'play') {
    const i = app.inn, t = i.phase === 'live' ? i.world.time : -1, s = t < 0 ? 9 : t - (i.delivery.info.creaseT - 0.07 + late); const k = Math.max(0, Math.min(1, s / 0.1));
    if (t < 0) ev('pointermove', 0, 0); else ev('pointermove', -0.8 + 1.6 * k, 0.2); o.calls.add(document.getElementById('call').textContent);
    await new Promise(q => requestAnimationFrame(q)); const n = performance.now(); o.ms.push(n - last); last = n;
  }
  ev('pointerup', 0, 0); o.ms.sort((a, b) => a - b); return { calls: [...o.calls], state: app.state, runs: app.inn.runs, balls: app.inn.balls, p50: o.ms[o.ms.length >> 1], p95: o.ms[Math.floor(o.ms.length * 0.95)] };
}, [secs, late]);
// Deliveries are random, so one innings can end first ball: allow up to three to show that the controls score runs.
const scores = async (p, name) => { for (let i = 0; i < 3; i++) { const r = await bat(p, 14, 0); console.log(name, JSON.stringify(r)); if (r.balls >= 2 && r.runs > 0) return; await p.evaluate(() => WILLOW.app.endless()); } assert.fail(name + ': no runs in three innings'); };
(async () => {
  const b = await chromium.launch();
  const jobs = {
    async plays() { const p = await open(b); await p.click('.go'); let balls = 0, runs = 0; // deliveries are random, so the scripted batter may get out: judge three innings together
      for (let i = 0; i < 3; i++) { const r = await bat(p, 8, 0); console.log('drives', JSON.stringify(r)); balls += r.balls; runs += r.runs; await p.evaluate(() => WILLOW.app.again()); }
      assert(balls >= 3 && runs > 0, `${balls} balls, ${runs} runs`); return p; },
    async out() { const p = await open(b); await p.click('.go'); await bat(p, 40, 0.5); await p.waitForSelector('#panel.over', { timeout: 15000 }); await p.click('[data-v=out]'); await p.waitForTimeout(900); assert(await p.isVisible('#skip')); await p.click('#skip'); await p.click('[data-a=again]'); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => WILLOW.app.state), 'play'); assert.equal(await p.evaluate(() => JSON.parse(localStorage['willow:stats']).innings), 1); return p; },
    async upright() { const p = await open(b, { viewport: { width: 393, height: 660 } }); await p.click('.go'); await p.waitForTimeout(150); await p.tap('[data-a=go]'); const box = await p.evaluate(() => [document.documentElement.classList.contains('side'), WILLOW.view.w, WILLOW.view.h]); assert.deepEqual(box, [true, 660, 393]);
      const c = await p.evaluate(() => { const i = WILLOW.input; return [innerWidth - i.home.y, i.home.x, i.r]; }); await p.mouse.move(c[0], c[1]); await p.mouse.down(); await p.mouse.move(c[0], c[1] - c[2] * 0.7); assert(await p.evaluate(() => WILLOW.input.x < -0.5 && Math.abs(WILLOW.input.y) < 0.1), 'up the screen is backlift'); await p.mouse.up();
      await scores(p, 'upright'); await p.setViewportSize({ width: 740, height: 340 }); await p.waitForTimeout(300); assert(await p.evaluate(() => !document.documentElement.classList.contains('side') && WILLOW.view.w === 740)); return p; },
    async lab() { const p = await b.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.goto(url + 'lab.html'); await p.click('text=Play the game'); await p.waitForSelector('h1:text("Willow")'); return p; },
    async pause() { const p = await open(b); await p.click('.go'); await p.waitForTimeout(400); await p.click('#pause'); const t = await p.evaluate(() => WILLOW.app.inn.world.tick); await p.waitForTimeout(400); assert.equal(await p.evaluate(() => WILLOW.app.inn.world.tick), t); await p.click('[data-a=resume]'); await p.waitForTimeout(300); assert(await p.evaluate(() => WILLOW.app.inn.world.tick) > t); return p; },
    async lefty() { const p = await open(b); await p.evaluate(() => { WILLOW.app.set.lefty = true; WILLOW.app.applySettings(); }); await p.click('.go'); await scores(p, 'left'); return p; },
    async screens() { const p = await open(b, { colorScheme: 'light' }); for (const s of ['how', 'stats', 'settings', 'chase', 'nets', 'menu']) { await p.evaluate(s => WILLOW.app.show(s), s); const w = await p.evaluate(() => { const q = document.getElementById('panel'); return q.scrollWidth - q.clientWidth; }); assert(w <= 0, s + ' overflows'); } await p.evaluate(() => WILLOW.app.show('nets')); await p.click('[data-a=play]'); await p.waitForTimeout(2500); assert(await p.evaluate(() => WILLOW.app.inn.rules.nets)); return p; },
    async adaptive() { const p = await open(b); await p.click('[data-a=adapt]'); await p.click('.go'); assert(await p.evaluate(() => WILLOW.app.inn.rules.adaptive && WILLOW.app.key === 'adaptive')); await bat(p, 40, 0.5); await p.waitForSelector('#panel.over', { timeout: 15000 }); // swings late, so it always gets out soon
      assert.match(await p.innerText('#panel'), /bowler/i); await p.click('[data-a=menu]'); assert.equal(await p.getAttribute('[data-a=adapt]', 'aria-checked'), 'true'); assert(await p.evaluate(() => Object.keys(JSON.parse(localStorage['willow:scout']).types).length > 0)); return p; },
    async modes() { const p = await open(b); await p.click('[data-v=daily]'); const d = () => p.evaluate(() => JSON.stringify(WILLOW.app.inn.delivery)); const a = await d(); await p.evaluate(() => WILLOW.app.again()); assert.equal(await d(), a); return p; },
  };
  const done = await Promise.allSettled(Object.entries(jobs).map(async ([k, f]) => { const p = await f(); assert.deepEqual(p.errs, [], k); return k; }));
  done.forEach((r, i) => console.log(r.status === 'fulfilled' ? 'ok  ' : 'FAIL', Object.keys(jobs)[i], r.reason?.message || '')); await b.close(); process.exit(done.some(r => r.status === 'rejected') ? 1 : 0);
})();
