// Pressing the contour, on Home and on other pages. Follows it on every frame and checks that it stays inside the window, goes
// straight to the logo's place and stops there exactly; that nothing on the page moves, not even by the width of the scroll bar;
// that Home is not loaded again; and that presses, keys, the menu and a change of window size half-way all end cleanly.
//   NODE_PATH=$(npm root -g) node tools/qa/way_home.js http://localhost:8765/ [chromium,webkit,firefox]      (clean addresses, as GitHub serves them)
const pw = require('playwright'), U = process.argv[2] || 'http://localhost:8765/';
const SIZES = [[280, 600, 2], [390, 844, 3], [844, 390, 3], [820, 1180, 2], [1024, 1366, 2], [1280, 720, 1], [1440, 900, 1], [1440, 900, 2], [1309, 818, 1.1], [1152, 720, 1.25], [960, 600, 1.5], [720, 450, 2], [1920, 1080, 1], [2160, 1350, .667], [2884, 2350, .5], [3440, 1440, 1]];      // 1.1 to 2 and below 1: a 1440 window, zoomed
const watch = () => {
  window.same = 1; window.F = [];
  const R = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; };
  const f = () => { if (document.documentElement) F.push({ c: document.documentElement.className.replace('js', '').trim(), at: R('.pass svg'), logo: R('.topnav .logo-mark'), h: R('h1'), art: R('.art'), go: R('.go li:last-child'), btn: R('.menu-btn'), w: document.documentElement.clientWidth, y: scrollY, W: innerWidth, H: innerHeight, t: performance.now() }); requestAnimationFrame(f); };
  requestAnimationFrame(f);
};
(async () => {
  let bad = 0, runs = 0; const seen = new Set();
  for (const n of (process.argv[3] || 'chromium,webkit,firefox').split(',')) {
    const b = await pw[n].launch(n === 'chromium' ? { ignoreDefaultArgs: ['--hide-scrollbars'] } : {});
    const say = (ok, t) => { if (!ok) { bad++; if (bad < 40) console.log('   ', n, t); } };
    const settle = (p) => p.waitForFunction(() => !/opening|arriving|leaving|landing/.test(document.documentElement.className), null, { timeout: 9000 }).then(() => p.waitForTimeout(150));
    const calm = async (p, name) => { const s = await p.evaluate(() => ({ c: document.documentElement.className, y: scrollY, box: !!document.querySelector('.pass'), v: getComputedStyle(document.querySelector('.topnav .logo-mark')).visibility, open: document.querySelector('.menu-btn').getAttribute('aria-expanded'), drop: document.querySelector('.drop').hidden, inert: document.querySelector('main').inert, at: location.pathname })); say(!/opening|arriving|leaving|landing|menu-open/.test(s.c) && s.y === 0 && !s.box && s.v === 'visible' && s.open === 'false' && s.drop && !s.inert && s.at === '/', name + ' did not end cleanly ' + JSON.stringify(s)); };
    for (const [w, h, d] of SIZES) {
      const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d, colorScheme: 'dark' }), p = await c.newPage(); p.on('pageerror', (e) => say(false, 'error ' + e.message)); await p.addInitScript(watch);
      for (const from of ['home', 'home scrolled', 'home menu', 'about scrolled', 'contact']) {
        if (from.startsWith('home')) { if (!p.url().startsWith('http') || new URL(p.url()).pathname !== '/') await p.goto(U); } else await p.goto(U + from.split(' ')[0]);
        if (await p.evaluate(() => document.documentElement.classList.contains('opening'))) await p.keyboard.press('Shift'); await settle(p);
        if (/scrolled/.test(from)) { for (const y of from.startsWith('home') ? [9, 18] : [h, h + 400, h + 100]) {      // Home has no bar: its contour can only be pressed near the top
          await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(60); } await p.waitForTimeout(450); }
        if (/menu/.test(from)) { await p.click('.menu-btn'); await p.waitForTimeout(900); }
        await p.evaluate(() => { F.length = 0; window.same = 2; }); const r = await p.evaluate(() => { const r = document.querySelector('.topnav .home').getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2]; });
        if (r[1] < 0) continue;      // the page is shorter than the window: no bar
        await p.mouse.click(...r); await p.waitForFunction(() => /arriving/.test(document.documentElement.className), null, { timeout: 5000 }).catch(() => say(false, 'nothing played')); await settle(p); runs++;
        const name = `${w}x${h}@${d} from ${from}:`, F = await p.evaluate(() => F), A = F.filter((f) => /arriving/.test(f.c) && f.at), L = A.filter((f) => /landing/.test(f.c)), end = F[F.length - 1];
        say(A.length > 4 && L.length > 2, name + ' too few frames ' + A.length + ' ' + L.length); if (!L.length) continue;
        say(A.every((f) => f.at[0] >= -1 && f.at[1] >= -1 && f.at[0] + f.at[2] <= f.W + 1 && f.at[1] + f.at[3] <= f.H + 1), name + ' leaves the window');
        for (const k of [0, 1, 2]) say(L.every((f, i) => !i || f.at[k] <= L[i - 1].at[k] + .06), name + ' turns back on its way (' + 'xyw'[k] + ')');
        const z = L[L.length - 1]; say([0, 1, 2].every((k) => Math.abs(z.at[k] - end.logo[k]) < .12), name + ' lands ' + z.at.slice(0, 3).map((v, k) => (v - end.logo[k]).toFixed(2)));
        for (const k of ['logo', 'h', 'art', 'go', 'btn']) say(L.every((f) => !f[k] || f[k].every((v, i) => Math.abs(v - end[k][i]) < .12)), name + ' ' + k + ' moves');
        say(L.concat(F.filter((f) => !f.c && f.t > z.t)).every((f) => f.w === end.w), name + ' the scroll bar comes or goes'); await calm(p, name);
        if (from.startsWith('home')) say(await p.evaluate(() => window.same === 2), name + ' Home was loaded again');
      }
      await c.close();
    }
    // the unexpected
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: 'dark' }), p = await c.newPage(); p.on('pageerror', (e) => say(false, 'error ' + e.message)); await p.addInitScript(watch); await p.goto(U); await p.waitForTimeout(300); await p.keyboard.press('Shift'); await settle(p);
      const logo = await p.evaluate(() => { const r = document.querySelector('.topnav .home').getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2]; }), whole = () => p.evaluate(() => F.filter((f) => /landing/.test(f.c)).length);
      const go = async (name, f, full) => { await p.evaluate(() => { F.length = 0; }); await f(); await settle(p); await p.waitForTimeout(250); await settle(p); runs++; await calm(p, `${w} ${name}:`); if (full !== undefined) say((await whole() > 2) === full, `${w} ${name}: ${full ? 'cut short' : 'played on'}`); };
      await go('double click', () => p.mouse.dblclick(...logo), true);
      await go('two presses 120 ms apart', async () => { await p.mouse.click(...logo); await p.waitForTimeout(120); await p.mouse.click(...logo); }, true);
      await go('the last of a flick of the wheel', async () => { await p.mouse.click(...logo); await p.waitForTimeout(210); await p.mouse.wheel(0, -30); }, true);
      await go('Enter', async () => { await p.focus('.skip'); await p.keyboard.press('Tab'); say(await p.evaluate(() => document.activeElement === document.querySelector('.topnav .home')), 'Tab does not reach the contour'); await p.keyboard.press('Enter'); }, true); say(await p.evaluate(() => document.activeElement === document.querySelector('.topnav .home')), w + ' Enter: focus is lost');
      await go('a tap half-way', async () => { await p.mouse.click(...logo); await p.waitForTimeout(700); await p.mouse.click(w / 2, h * .8); });
      await go('a key half-way', async () => { await p.mouse.click(...logo); await p.waitForTimeout(700); await p.keyboard.press('Escape'); });
      for (const at of [100, 500, 1000, 1300]) await go('window changed after ' + at, async () => { await p.mouse.click(...logo); await p.waitForTimeout(at); for (const k of [.9, .75, .6, .8, 1]) { await p.setViewportSize({ width: Math.round(w * k), height: Math.round(h * k) }); await p.waitForTimeout(30); } }, true);
      await go('light, half-way', async () => { await p.mouse.click(...logo); await p.waitForTimeout(600); await p.emulateMedia({ colorScheme: 'light' }); }, true);
      await p.emulateMedia({ reducedMotion: 'reduce' }); await p.evaluate(() => { scrollTo({ top: 300, behavior: 'instant' }); }); await p.waitForTimeout(200); await p.evaluate(() => document.querySelector('.topnav .home').click()); await p.waitForTimeout(300); await calm(p, w + ' less motion:'); await c.close();
    }
    await b.close();
  }
  console.log('way home: ' + bad + ' problems in ' + runs + ' runs');
})();
