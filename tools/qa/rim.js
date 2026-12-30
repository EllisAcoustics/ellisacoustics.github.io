// The opening: no pale (or, in the dark, black) line round the blueprint. From the first frame until the finished aircraft comes
// down, the edge of the window must go straight from the field's purple to the blueprint's blue.
//   NODE_PATH=$(npm root -g) node tools/qa/rim.js http://localhost:8765/ [chromium,webkit,firefox]
const pw = require('playwright'),
  open = require('./dense.js');
const SIZES = [
  [1440, 900, 1],
  [1440, 900, 2],
  [1365, 767, 1.25],
  [1536, 731, 1.5],
  [1920, 1080, 1.1],
  [2560, 1300, 1],
  [1024, 1366, 2],
  [390, 844, 3],
  [360, 740, 2.625],
  [820, 1180, 2],
];
(async () => {
  let bad = 0,
    shots = 0;
  for (const n of (process.argv[3] || 'chromium,webkit,firefox').split(',')) {
    const own = await pw[n].launch(),
      judge = await (await own.newContext()).newPage();
    for (const size of SIZES)
      for (const colorScheme of ['light', 'dark']) {
        const d = size[2],
          [b, p, w, h] = await open(n, size, colorScheme);
        await p.addInitScript(() => {
          const s = window.setTimeout;
          window.setTimeout = (f, ms, ...a) => (ms > 3000 ? 0 : s(f, ms, ...a));
        }); // the pictures take longer than the opening: nothing may end it meanwhile
        await p.goto(process.argv[2], { waitUntil: 'domcontentloaded' });
        const worst = { off: 0 };
        await p.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
        for (const t of [0, 60, 300, 700, 1200, 1700, 1850]) {
          await p.evaluate((t) => {
            document.getAnimations().forEach((a) => {
              a.pause();
              a.currentTime = t;
            });
            return new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
          }, t);
          const box = await p.evaluate(() => {
            const v = getComputedStyle(document.documentElement);
            return ['left', 'top', 'right', 'bottom'].map((k) => parseFloat(v.getPropertyValue('--window-' + k)));
          });
          const png = (await p.screenshot()).toString('base64');
          shots++;
          const off = await judge.evaluate(
            async ([png, L, T, R, U, all]) => {
              const i = new Image();
              i.src = 'data:image/png;base64,' + png;
              await i.decode();
              const k = document.createElement('canvas');
              k.width = i.width;
              k.height = i.height;
              const g = k.getContext('2d');
              g.drawImage(i, 0, 0);
              const D = g.getImageData(0, 0, i.width, i.height).data,
                P = [0x3c, 0x37, 0x76],
                B = [0x2e, 0x6f, 0x8e],
                v = B.map((x, j) => x - P[j]),
                vv = v.reduce((a, x) => a + x * x, 0);
              const far = (x, y) => {
                const o = 4 * (y * i.width + x),
                  q = [D[o], D[o + 1], D[o + 2]],
                  t = Math.max(0, Math.min(1, q.reduce((a, x, j) => a + (x - P[j]) * v[j], 0) / vv));
                return Math.max(...q.map((x, j) => Math.abs(x - P[j] - t * v[j])));
              };
              const at = [];
              // Across each side at many points. Where the drawing itself (white lines) or a word reaches the edge, few points agree: the median is the rim
              const mid = (a) => a.sort((x, y) => x - y)[a.length >> 1],
                side = (f) => {
                  const a = [];
                  for (let s = 0.12; s <= 0.88; s += 0.02) a.push(Math.max(...[-2, -1, 0, 1, 2].map((e) => f(s, e))));
                  return mid(a);
                };
              at.push(
                side((s, e) => far(Math.round(L) + e, Math.round(T + s * (U - T)))),
                side((s, e) => far(Math.round(R) + e, Math.round(T + s * (U - T)))),
                side((s, e) => far(Math.round(L + s * (R - L)), Math.round(T) + e)),
                side((s, e) => far(Math.round(L + s * (R - L)), Math.round(U) + e)),
              );
              // Before the drawing fades in there is nothing but the two colours: every pixel of the picture is looked at, corners and all
              if (all) {
                let most = 0;
                for (let y = 0; y < i.height - 1; y++)
                  for (let x = 0; x < i.width - 1; x++) most = Math.max(most, far(x, y));
                at.push(most);
              }
              return at.map(Math.round);
            },
            [png, ...box.map((v) => v * d), t === 0],
          );
          if (Math.max(...off) > worst.off) Object.assign(worst, { off: Math.max(...off), t, sides: off.join() });
        }
        if (worst.off > 12) {
          bad++;
          console.log(
            `  ${n} ${w}x${h}@${d} ${colorScheme}: a line round the window, ${worst.off} levels off at ${worst.t} ms (left, right, top, bottom, anywhere: ${worst.sides})`,
          );
        }
        await b.close();
      }
    await own.close();
    console.log(`${n}: done`);
  }
  console.log(`rim: ${bad} problems in ${shots} pictures`);
})();
