// The opening: everything in it is where the finished page has it, to the pixel. At each size, light and dark:
//   words      each word of the opening against its twin in the page's headline: the boxes, then the letters themselves on screen
//   drawings   each blueprint against its finished aircraft at five moments of the flight: boxes, then outlines on screen
//   reveal     the picture in the window just before it grows against the same place on the finished page
//   live       a real run: drawing and aircraft at one height on every frame, and no jump in the flight from first frame to last
//   NODE_PATH=$(npm root -g) node tools/qa/exact.js http://localhost:8765/ [chromium,webkit,firefox] [WxH@D,...]
const pw = require('playwright');
const SIZES = (
  process.argv[4] ||
  '1440x900@1,1440x900@2,1536x731@1.25,1920x1080@1,2560x1300@1,1280x720@1.5,1024x1366@2,820x1180@2,1200x1600@1,700x900@1,390x844@3,430x932@3,360x740@2.625,320x568@2,844x390@3'
)
  .split(',')
  .map((s) => s.split(/[x@]/).map(Number));
const open = require('./dense.js');
const worst = {},
  most = (k, v) => {
    worst[k] = Math.max(worst[k] || 0, v);
    return v;
  };
(async () => {
  let bad = 0;
  const fail = (...m) => {
    bad++;
    console.log('  ', ...m);
  };
  for (const n of (process.argv[3] || 'chromium,webkit,firefox').split(',')) {
    const own = await pw[n].launch(),
      judge = await (await own.newContext()).newPage();
    // How far apart two pictures of one shape are, in device pixels, from how much ink each pixel holds: fine enough for a twentieth of one
    const apart = (a, c, from) =>
      judge.evaluate(
        async ([a, c, from]) => {
          const ink = async (p, [bg, fg]) => {
            const i = new Image();
            i.src = 'data:image/png;base64,' + p;
            await i.decode();
            const k = document.createElement('canvas');
            k.width = i.width;
            k.height = i.height;
            const g = k.getContext('2d', { willReadFrequently: true });
            g.drawImage(i, 0, 0);
            const D = g.getImageData(0, 0, i.width, i.height).data,
              v = fg.map((x, j) => x - bg[j]),
              vv = v.reduce((s, x) => s + x * x, 0),
              o = new Float64Array(i.width * i.height);
            for (let q = 0; q < o.length; q++)
              o[q] = Math.max(
                0,
                Math.min(
                  1,
                  ((D[4 * q] - bg[0]) * v[0] + (D[4 * q + 1] - bg[1]) * v[1] + (D[4 * q + 2] - bg[2]) * v[2]) / vv,
                ),
              );
            return [o, i.width, i.height];
          };
          const [A, w, h] = await ink(a, from[0]),
            [C] = await ink(c, from[1]);
          let xx = 0,
            yy = 0,
            xy = 0,
            dx = 0,
            dy = 0,
            sum = 0,
            dif = 0;
          for (let y = 1; y < h - 1; y++)
            for (let x = 1; x < w - 1; x++) {
              const q = y * w + x,
                gx = (A[q + 1] - A[q - 1] + C[q + 1] - C[q - 1]) / 4,
                gy = (A[q + w] - A[q - w] + C[q + w] - C[q - w]) / 4,
                d = A[q] - C[q];
              xx += gx * gx;
              yy += gy * gy;
              xy += gx * gy;
              dx += d * gx;
              dy += d * gy;
              sum += C[q];
              dif += Math.abs(d);
            }
          const det = xx * yy - xy * xy;
          return sum < 4 ? null : { x: (dx * yy - dy * xy) / det, y: (dy * xx - dx * xy) / det, dif: dif / sum };
        },
        [a, c, from],
      );
    for (const size of SIZES)
      for (const colorScheme of ['light', 'dark']) {
        const d = size[2],
          [b, p, w, h] = await open(n, size, colorScheme),
          name = `${n} ${w}x${h}@${d} ${colorScheme}:`;
        p.on('pageerror', (e) => fail(name, e.message));
        await p.addInitScript(() => {
          const s = window.setTimeout;
          window.setTimeout = (f, ms, ...a) => (ms > 3000 ? 0 : s(f, ms, ...a));
        }); // the pictures take longer than the opening: nothing may end it meanwhile
        await p.goto(process.argv[2]);
        await p.evaluate(() => document.fonts.ready);
        const at = (t) =>
          p.evaluate((t) => {
            document.getAnimations().forEach((a) => {
              a.pause();
              a.currentTime = t;
            });
            return new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
          }, t);
        const shot = async (clip) => (await p.screenshot(clip ? { clip } : {})).toString('base64');
        await at(2480);
        const words = await p.evaluate(() => {
          // word by word, as each copy of the question lays it out and as the page does
          const list = (q) => {
            const o = [],
              r = document.createRange(),
              w = document.createTreeWalker(q, NodeFilter.SHOW_TEXT),
              at = q.getBoundingClientRect();
            while (w.nextNode())
              for (const m of w.currentNode.data.matchAll(/\S+/g)) {
                r.setStart(w.currentNode, m.index);
                r.setEnd(w.currentNode, m.index + m[0].length);
                const b = r.getBoundingClientRect();
                o.push({
                  word: m[0],
                  n: [q.children[0], ...q.children[1].children, q.children[2]].findIndex((c) =>
                    c.contains(w.currentNode),
                  ),
                  box: [b.left, b.top, b.width, b.height],
                });
              }
            return o;
          };
          const T = list(document.querySelector('h1')),
            C = [...document.querySelectorAll('.field .question')].map(list);
          return T.map((q, i) => {
            const c = C[q.n][i];
            return {
              ...q,
              same: c.word === q.word && C[q.n].length === T.length,
              off: Math.max(...c.box.map((v, j) => Math.abs(v - q.box[j]))),
            };
          });
        });
        const early = await p.evaluate(() =>
          [...document.querySelectorAll('.piece')].flatMap((w, n) =>
            [...w.querySelectorAll('span, em')]
              .filter((e) => {
                const q = w.querySelector('.question');
                return (
                  (getComputedStyle(e).visibility === 'visible') !==
                  [q.children[0], ...q.children[1].children, q.children[2]][n].contains(e)
                );
              })
              .map((e) => 'piece ' + (n + 1) + ' has "' + e.textContent + '" wrong'),
          ),
        );
        if (early.length) fail(name, early.join('; '));
        const wrap = await p.evaluate(() =>
          [document.querySelector('h1'), ...document.querySelectorAll('.field .question')].map(
            (q) => Math.round(q.getBoundingClientRect().height * 100) / 100,
          ),
        );
        if (Math.max(...wrap) - Math.min(...wrap) > 0.1) fail(name, 'the lines break differently', wrap.join());
        const edge = await p.evaluate(() =>
          parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--window-top')),
        ); // a line's box may reach a little below the window's top edge, which is not the word's
        const seen = words.filter((q) => q.box[1] + q.box[3] < h - 2),
          clips = seen.map(({ box: [x, y, W, H] }) => ({
            x: Math.max(0, Math.floor(x - 1)),
            y: Math.max(0, Math.floor(y)),
            width: Math.min(w, Math.ceil(W + 3)),
            height:
              Math.floor(Math.min(y + H, y < edge && y + 0.84 * H < edge ? edge - 1 : 1e9)) -
              Math.max(0, Math.floor(y)),
          }));
        const before = [];
        for (const q of clips) before.push(await shot(q));
        // on its way in no piece goes behind the window or through another
        for (let t = 100; t < 2480; t += 60) {
          await at(t);
          const hits = await p.evaluate(() => {
            const v = getComputedStyle(document.documentElement),
              W = ['left', 'top', 'right', 'bottom'].map((k) => parseFloat(v.getPropertyValue('--window-' + k))),
              r = document.createRange(),
              P = [...document.querySelectorAll('.piece .question')].map((q, n) => {
                const e = [q.children[0], ...q.children[1].children, q.children[2]][n];
                r.selectNodeContents(e);
                return [
                  e.textContent.trim(),
                  ...[...r.getClientRects()].map((b) => [
                    b.left + 2,
                    b.top + 0.2 * b.height,
                    b.right - 2,
                    b.bottom - 0.24 * b.height,
                  ]),
                ];
              }),
              over = (a, b) => a[2] > b[0] && a[0] < b[2] && a[3] > b[1] && a[1] < b[3],
              out = [];
            P.forEach(([word, ...a], i) => {
              if (a.some((q) => over(q, W))) out.push(word + ' goes behind the window');
              P.slice(i + 1).forEach(([other, ...b]) => {
                if (a.some((q) => b.some((z) => over(q, z)))) out.push(word + ' and ' + other + ' cross');
              });
            });
            return out;
          });
          if (hits.length) {
            fail(name, 'at', t, 'ms', hits.join('; '));
            break;
          }
        }
        // the drawings against the finished aircraft
        for (const t of [900, 1500, 1890, 2200, 2480]) {
          await at(t);
          const boxes = await p.evaluate(() =>
            ['taxi', 'drone'].map((k) => {
              const a = document.querySelector('.craft.' + k).getBoundingClientRect(),
                b = document.querySelector('.lines.' + k).getBoundingClientRect();
              return Math.max(...['left', 'top', 'width', 'height'].map((q) => Math.abs(a[q] - b[q])));
            }),
          );
          boxes.forEach((v, i) => {
            if (most('drawings, boxes', v) > 0.04)
              fail(name, ['air taxi', 'drone'][i], 'drawing is', v.toFixed(3), 'px off at', t, 'ms');
          });
          if (t === 1890 || t === 2480)
            for (const k of ['taxi', 'drone']) {
              // the drawing filled in black, and the finished picture's own outline, read from it on white and on black
              const only = (which, ground) =>
                p.evaluate(
                  ([k, which, ground]) => {
                    let s = document.querySelector('#only');
                    if (!s) {
                      s = document.createElement('style');
                      s.id = 'only';
                      document.head.append(s);
                    }
                    s.textContent =
                      `html.opening .sheet { clip-path: none !important; background: ${ground} !important; animation: none !important; } .sheet *, .sheet *::before, .sheet *::after, .sheet::after { visibility: hidden !important; } html.opening .finished { clip-path: none !important; } ` +
                      (which === 'drawing'
                        ? `.lines.${k} .part:not(.rotor), .lines.${k} .part:not(.rotor) * { visibility: visible !important; } .blueprint .part path { fill: #000 !important; stroke: none !important; }`
                        : `.craft.${k} img { visibility: visible !important; }`);
                    const r = document.querySelector('.craft.' + k + ' img').getBoundingClientRect();
                    return new Promise((f) =>
                      requestAnimationFrame(() =>
                        requestAnimationFrame(() =>
                          f({
                            x: Math.floor(r.left - 4),
                            y: Math.floor(r.top - 4),
                            width: Math.ceil(r.width + 8),
                            height: Math.ceil(r.height + 8),
                          }),
                        ),
                      ),
                    );
                  },
                  [k, which, ground],
                );
              let q = await only('drawing', '#fff');
              q = {
                x: Math.max(0, q.x),
                y: Math.max(0, q.y),
                width: Math.min(w - Math.max(0, q.x), q.width),
                height: Math.min(h - Math.max(0, q.y), q.height),
              };
              if (q.height < 20) {
                await p.evaluate(() => document.querySelector('#only').remove());
                continue;
              }
              const A = await shot(q);
              await only('aircraft', '#fff');
              const W = await shot(q);
              await only('aircraft', '#000');
              const K = await shot(q);
              await p.evaluate(() => document.querySelector('#only').remove());
              const r = await judge.evaluate(
                async ([a, w1, k1]) => {
                  const px = async (p) => {
                    const i = new Image();
                    i.src = 'data:image/png;base64,' + p;
                    await i.decode();
                    const k = document.createElement('canvas');
                    k.width = i.width;
                    k.height = i.height;
                    const g = k.getContext('2d');
                    g.drawImage(i, 0, 0);
                    return [g.getImageData(0, 0, i.width, i.height).data, i.width, i.height];
                  };
                  const [P, w, h] = await px(a),
                    [W] = await px(w1),
                    [K] = await px(k1),
                    A = new Float64Array(w * h),
                    C = new Float64Array(w * h);
                  for (let q = 0; q < A.length; q++) {
                    A[q] = 1 - P[4 * q] / 255;
                    C[q] = 1 - (W[4 * q] - K[4 * q]) / 255;
                  }
                  let xx = 0,
                    yy = 0,
                    xy = 0,
                    dx = 0,
                    dy = 0;
                  for (let y = 1; y < h - 1; y++)
                    for (let x = 1; x < w - 1; x++) {
                      const q = y * w + x,
                        gx = (A[q + 1] - A[q - 1] + C[q + 1] - C[q - 1]) / 4,
                        gy = (A[q + w] - A[q - w] + C[q + w] - C[q - w]) / 4,
                        e = A[q] - C[q];
                      if (Math.abs(gx) + Math.abs(gy) < 0.02) continue;
                      xx += gx * gx;
                      yy += gy * gy;
                      xy += gx * gy;
                      dx += e * gx;
                      dy += e * gy;
                    }
                  const det = xx * yy - xy * xy;
                  return { x: (dx * yy - dy * xy) / det, y: (dy * xx - dx * xy) / det };
                },
                [A, W, K],
              );
              if (most('drawings, outlines on screen (pixels of the screen)', Math.hypot(r.x, r.y)) > 0.3)
                fail(name, k, 'drawing', r.x.toFixed(2), r.y.toFixed(2), 'screen pixels from the aircraft at', t, 'ms');
            }
        }
        // the finished picture in the window, before and after
        await at(2560);
        const box = await p.evaluate(() => {
          const v = getComputedStyle(document.documentElement),
            q = (k) => parseFloat(v.getPropertyValue(k));
          return ['--window-left', '--window-top', '--window-right', '--window-bottom', '--horizon'].map(q);
        });
        const inside = {
            x: Math.ceil(box[0]) + 14,
            y: Math.ceil(box[1]) + 14,
            width: Math.floor(box[2] - box[0]) - 28,
            height: Math.floor(Math.min(box[3], box[4] - 26) - box[1]) - 16,
          },
          was = await shot(inside);
        if (box[0] < 0 || box[1] < 0 || box[2] > w || box[3] > h)
          fail(name, 'the window leaves the screen', box.map(Math.round).join());
        for (const q of seen) {
          const [x, y, W, H] = q.box;
          if (x < box[2] && x + W > box[0] && y + 0.8 * H > box[1] && y + 0.16 * H < box[3])
            fail(name, 'the window covers', q.word);
        }
        await p.evaluate(() =>
          document
            .getAnimations()
            .filter((a) => a.animationName === 'draw-back')
            .forEach((a) => a.finish()),
        );
        await p.waitForFunction(() => !document.documentElement.classList.contains('opening'), null, { timeout: 5000 });
        await at(2560);
        const same = await judge.evaluate(
          async ([a, b]) => {
            const px = async (p) => {
              const i = new Image();
              i.src = 'data:image/png;base64,' + p;
              await i.decode();
              const k = document.createElement('canvas');
              k.width = i.width;
              k.height = i.height;
              const g = k.getContext('2d');
              g.drawImage(i, 0, 0);
              return g.getImageData(0, 0, i.width, i.height).data;
            };
            const A = await px(a),
              B = await px(b);
            let m = 0,
              n = 0;
            for (let i = 0; i < A.length; i++) {
              const v = Math.abs(A[i] - B[i]);
              m = Math.max(m, v);
              if (v > 24) n++;
            }
            return [m, (n / A.length) * 4];
          },
          [was, await shot(inside)],
        );
        most('reveal, share of pixels that change (%)', 100 * same[1]);
        if (same[1] > 0.0004)
          fail(
            name,
            'the picture in the window changes when it is over:',
            (100 * same[1]).toFixed(2) + '% of its pixels, by up to',
            same[0],
            'levels',
          );
        // the page's words in the opening's colours: then they are the same picture, or they are not
        await p.addStyleTag({
          content:
            '.sheet, .sheet::after { background: #3C3776 !important; } h1 { color: #fff !important; } .sheet :is(.masthead, .scene, .pause) { visibility: hidden !important; }',
        });
        await at(2560);
        const field = [
          [0x3c, 0x37, 0x76],
          [255, 255, 255],
        ];
        for (let i = 0; i < clips.length; i++) {
          const r = await apart(before[i], await shot(clips[i]), [field, field]);
          if (!r) continue;
          most('words, share of a word that differs (%)', 100 * r.dif);
          if (most('words, letters on screen (px)', Math.hypot(r.x, r.y) / d) > 0.06)
            fail(
              name,
              seen[i].word,
              'lands',
              (r.x / d).toFixed(2),
              (r.y / d).toFixed(2),
              'px from where the page has it',
            );
        }
        await b.close();
      }
    for (const size of [SIZES[0], SIZES[Math.min(10, SIZES.length - 1)]]) {
      // a real run
      const [b, p, w, h] = await open(n, size);
      await p.addInitScript(() => {
        window.F = [];
        const f = (t) => {
          const g = (s) => document.querySelector(s)?.getBoundingClientRect(),
            y = (s) => {
              const r = g(s);
              return r && r.height ? r.top : null;
            };
          if (document.querySelector('.craft.drone') && !document.documentElement.classList.contains('waiting'))
            F.push([
              t,
              y('.craft.taxi'),
              y('.lines.taxi'),
              y('.craft.drone'),
              y('.lines.drone'),
              y('.pads'),
              g('.pads').left,
              document.documentElement.classList.contains('opening'),
              ...['taxi', 'drone'].map((k) => {
                const [a, b] = ['.craft.', '.lines.'].map(
                  (e) =>
                    document
                      .querySelector(e + k)
                      ?.getAnimations()
                      .find((q) => q.animationName === k)?.currentTime,
                );
                return a === undefined || b === undefined ? 0 : Math.abs(a - b);
              }),
            ]);
          requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      });
      await p.goto(process.argv[2]);
      await p.waitForTimeout(6500);
      // drawing and aircraft run on one clock. Safari's engine reads the two positions out one after the other, so there only the clocks count
      const r = await p.evaluate(() => {
        const o = { frames: F.length, both: 0, gap: 0, clock: 0, pads: 0, jump: 0, ended: F.some((f) => !f[7]) };
        F.forEach((f, i) => {
          if (f[2] !== null && f[7]) {
            o.both++;
            o.gap = Math.max(o.gap, Math.abs(f[1] - f[2]), Math.abs(f[3] - f[4]));
          }
          o.clock = Math.max(o.clock, f[8], f[9]);
          o.pads = Math.max(o.pads, Math.abs(f[5] - F[F.length - 1][5]), Math.abs(f[6] - F[F.length - 1][6]));
          if (i > 1)
            for (const k of [1, 3]) {
              const dt = f[0] - F[i - 1][0];
              o.jump = Math.max(o.jump, (Math.abs(f[k] - F[i - 1][k]) / Math.max(dt, 8)) * 16.7);
            }
        });
        return o;
      });
      most('live, drawing from aircraft on any frame (px)', r.gap);
      most('live, the pads move (px)', r.pads);
      console.log(
        `${n} ${w}x${h}, a real run: ${r.frames} frames, ${r.both} with drawing and aircraft; furthest apart ${r.gap.toFixed(3)} px; pads move ${r.pads.toFixed(3)} px; fastest ${r.jump.toFixed(2)} px a frame`,
      );
      if ((n !== 'webkit' && r.gap > 0.04) || r.clock > 0.001 || r.pads > 0.04 || !r.ended || r.jump > 0.012 * h)
        fail(n, w, 'the real run', JSON.stringify(r));
      await b.close();
    }
    await own.close();
  }
  console.log(
    Object.entries(worst)
      .map(([k, v]) => `  largest: ${k} ${v.toFixed(3)}`)
      .join('\n'),
  );
  console.log(`exact: ${bad} problems`);
})().catch((e) => {
  console.log('stopped:', e.message.slice(0, 400));
  process.exit(1);
});
