// The opening: no pale (or, in the dark, black) line round the blueprint. From the first frame until the finished aircraft comes
// down, the edge of the window must go straight from the field's purple to the blueprint's blue.
//   NODE_PATH=$(npm root -g) node tools/qa/rim.js http://localhost:8765/ [chromium,webkit,firefox]
const pw = require('playwright');
const SIZES = [[1440, 900, 1], [1440, 900, 2], [1365, 767, 1.25], [1536, 731, 1.5], [1920, 1080, 1.1], [2560, 1300, 1], [1024, 1366, 2], [390, 844, 3], [360, 740, 2.625], [820, 1180, 2]];
(async () => {
  let bad = 0, shots = 0;
  for (const n of (process.argv[3] || 'chromium,webkit,firefox').split(',')) {
    const b = await pw[n].launch(), judge = await (await b.newContext()).newPage();
    for (const [w, h, d] of SIZES) for (const colorScheme of ['light', 'dark']) {
      const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d, colorScheme }), p = await c.newPage();
      await p.addInitScript(() => { const s = window.setTimeout; window.setTimeout = (f, ms, ...a) => ms > 3000 ? 0 : s(f, ms, ...a); });      // the pictures take longer than the opening: nothing may end it meanwhile
      await p.goto(process.argv[2], { waitUntil: 'domcontentloaded' }); const worst = { off: 0 };
      await p.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
      for (const t of [0, 60, 300, 700, 1200, 1700, 1850]) {
        await p.evaluate((t) => { document.getAnimations().forEach((a) => { a.currentTime = t; }); return new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))); }, t);
        const box = await p.evaluate(() => { const e = document.createElement('div'); e.style.cssText = 'position:fixed;visibility:hidden;width:var(--ww);height:var(--wh)'; document.body.append(e); const r = [e.getBoundingClientRect().width, e.getBoundingClientRect().height]; e.remove(); return r; });
        const png = (await p.screenshot()).toString('base64'); shots++;
        const off = await judge.evaluate(async ([png, bw, bh, d, all]) => {
          const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const g = k.getContext('2d'); g.drawImage(i, 0, 0);
          const D = g.getImageData(0, 0, i.width, i.height).data, P = [0x3C, 0x37, 0x76], B = [0x2E, 0x6F, 0x8E], v = B.map((x, j) => x - P[j]), vv = v.reduce((a, x) => a + x * x, 0);
          const far = (x, y) => { const o = 4 * (y * i.width + x), q = [D[o], D[o + 1], D[o + 2]], t = Math.max(0, Math.min(1, q.reduce((a, x, j) => a + (x - P[j]) * v[j], 0) / vv)); return Math.max(...q.map((x, j) => Math.abs(x - P[j] - t * v[j]))); };
          const X = i.width / 2, Y = i.height / 2, L = X - bw * d / 2, R = X + bw * d / 2, T = Y - bh * d / 2, U = Y + bh * d / 2, at = [];
          // Across each side at many points. Where the drawing itself (white lines) or a word reaches the edge, few points agree: the median is the rim
          const mid = (a) => a.sort((x, y) => x - y)[a.length >> 1], side = (f) => { const a = []; for (let s = .12; s <= .88; s += .02) a.push(Math.max(...[-2, -1, 0, 1, 2].map((e) => f(s, e)))); return mid(a); };
          at.push(side((s, e) => far(Math.round(L) + e, Math.round(T + s * (U - T)))), side((s, e) => far(Math.round(R) + e, Math.round(T + s * (U - T)))), side((s, e) => far(Math.round(L + s * (R - L)), Math.round(T) + e)), side((s, e) => far(Math.round(L + s * (R - L)), Math.round(U) + e)));
          // Before the drawing fades in there is nothing but the two colours: every pixel of the picture is looked at, corners and all
          if (all) { let most = 0; for (let y = 0; y < i.height - 1; y++) for (let x = 0; x < i.width - 1; x++) most = Math.max(most, far(x, y)); at.push(most); }
          return at.map(Math.round); }, [png, box[0], box[1], d, t === 0]);
        if (Math.max(...off) > worst.off) Object.assign(worst, { off: Math.max(...off), t, sides: off.join() });
      }
      if (worst.off > 12) { bad++; console.log(`  ${n} ${w}x${h}@${d} ${colorScheme}: a line round the window, ${worst.off} levels off at ${worst.t} ms (left, right, top, bottom, anywhere: ${worst.sides})`); }
      await c.close();
    }
    await b.close(); console.log(`${n}: done`);
  }
  console.log(`rim: ${bad} problems in ${shots} pictures`);
})();
