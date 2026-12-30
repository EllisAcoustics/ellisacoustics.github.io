// The link to the next page, in the bottom right corner of every page but Home: does it fit at fifteen widths, is only the word
// clickable, does it lead where it says, and does the bar name the same page? Kept out of sight while a listening test is running.
//   NODE_PATH=$(npm root -g) node tools/qa/onward.js http://localhost:8765/ [chromium,webkit,firefox]      (the server must answer clean addresses, as GitHub does; the live site works too)
const pw = require('playwright');
(async () => {
  let all = 0;
  const U = process.argv[2] || 'http://localhost:8765/',
    NEXT = {
      research: ['about', 'About'],
      about: ['listen', 'Listen'],
      listen: ['contact', 'Contact'],
      contact: ['', 'Home'],
      press: ['contact', 'Contact'],
      privacy: ['accessibility', 'Accessibility'],
      accessibility: ['credits', 'Image credits'],
      credits: ['', 'Home'],
    };
  for (const n of (process.argv[3] || 'chromium,webkit,firefox').split(',')) {
    const b = await pw[n].launch();
    let bad = 0,
      ok = 0;
    const say = (c, t) => {
      c ? ok++ : (bad++, all++, console.log('   ', n, t));
    };
    for (const w of [280, 320, 360, 390, 430, 600, 639, 640, 768, 820, 1000, 1200, 1440, 1920, 2884]) {
      const c = await b.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' });
      const p = await c.newPage();
      for (const u in NEXT) {
        await p.goto(U + u);
        await p.waitForTimeout(60);
        const r = await p.evaluate(() => {
          const q = (s) => {
            const e = document.querySelector(s);
            const g = document.createRange();
            g.selectNodeContents(e);
            const r = g.getBoundingClientRect();
            return { l: r.left, r: r.right, t: r.top, b: r.bottom, h: r.height };
          };
          const o = document.querySelector('.onward'),
            a = q('.onward'),
            A = o.getBoundingClientRect(),
            c = q('.page-foot small'),
            l = q('.legal'),
            m = document.querySelector('.menu-btn').getBoundingClientRect(),
            W = document.querySelector('footer').getBoundingClientRect(),
            hit = (x, y) => x.l < y.r - 0.5 && y.l < x.r - 0.5 && x.t < y.b - 0.5 && y.t < x.b - 0.5;
          return {
            over: hit(a, c) || hit(a, l),
            one: c.h < 30,
            side: document.documentElement.scrollWidth - innerWidth,
            right: +(
              W.right -
              parseFloat(getComputedStyle(document.querySelector('footer')).paddingRight) -
              A.right
            ).toFixed(1),
            h: A.height,
            extra: +(A.width - (a.r - a.l)).toFixed(1),
            legal: l.h,
            n: 0,
            ar: document.querySelector('.onward .arrow').getBoundingClientRect().right,
          };
        });
        const t = `${u} ${w}`;
        say(!r.over, t + ' overlap');
        say(r.one, t + ' © wraps');
        say(r.side <= 0, t + ' sideways ' + r.side);
        say(Math.abs(r.right) < 2.5, t + ' right edge ' + r.right);
        say(r.h >= 36, t + ' too short to tap ' + r.h);
        say(r.extra < 2, t + ' blank space clickable ' + r.extra);
      }
      await c.close();
    }
    const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await c.newPage();
    for (const u in NEXT) {
      await p.goto(U + u);
      await p.waitForTimeout(2700);
      await p.evaluate(() => scrollTo(0, 1e6));
      await p.waitForTimeout(150);
      await p.click('.onward');
      await p.waitForTimeout(2600);
      const y = await p.evaluate(() => [
        location.pathname,
        scrollY,
        document.documentElement.className,
        document.querySelector('h1').textContent,
      ]);
      say(y[0] === '/' + NEXT[u][0] && y[1] === 0 && !/leaving|arriving/.test(y[2]), u + ' → ' + y);
      const bar = await p.goto(U + u).then(() =>
        p.evaluate(() => {
          const e = document.querySelector('.up-next');
          return e ? e.getAttribute('href') + e.textContent : null;
        }),
      );
      if (bar) say(bar === NEXT[u][0] + NEXT[u][1], u + ' bar says ' + bar);
    }
    await p.goto(U);
    say(
      await p.evaluate(() => !document.querySelector('.onward') && !!document.querySelector('.page-foot small a')),
      'home changed',
    );
    await p.goto('http://localhost:8765/listen');
    await p.evaluate(() => {
      document.querySelector('#lt-gate').hidden = true;
      document.querySelector('#lt-trial').hidden = false;
    });
    say(
      await p.evaluate(() => getComputedStyle(document.querySelector('.onward')).visibility === 'hidden'),
      'shows during the test',
    );
    await b.close();
  }
  console.log('onward: ' + all + ' problems');
})();
