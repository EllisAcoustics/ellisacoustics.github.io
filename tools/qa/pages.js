/* Checks About, Contact, Listen, Press, Privacy, Accessibility, Credits, the 404 page and the CV, the way visitors might use them.

     NODE_PATH=$(npm root -g) node tools/qa/pages.js [http://localhost:8765]      (the site has to be served; needs Playwright, and pdftotext for the CV)

   Prints one line for each problem, then "pages: N problems". About 3 minutes.

     1 words      the facts Max changed, the CV against About, dates, old wording, the PDF's text, pages and links
     2 layout     every page at 17 window sizes: nothing off the page, cut off, overlapping, blurry or out of line, no word alone on a line
     3 text       the same at twice the text size
     4 names      titles, headings, landmarks, and a name for everything a screen reader can stop at, in light and dark
     5 keyboard   every link and button can be reached, is on screen when it is, and shows where you are
     6 links      every address on the site exists; addresses elsewhere are well formed; downloads are what they say
     7 bare       without JavaScript, in forced colours, on paper, and on a slow connection (nothing jumps as pictures and fonts arrive)
     8 buttons    Copy, the light/dark choice, the 404 page at the top level and in a folder
     9 listen     the gate, and then the whole test, with a stand-in for its sounds

   The listening test's own files are never opened. Part 9 answers the page's requests for them with a stand-in made afresh in memory on
   every run: a random pass phrase, a random key and 48 half-second tones. */
const fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { execFileSync } = require('child_process');
const {
  webcrypto: { subtle },
  randomBytes,
} = require('crypto');
const { chromium, firefox, webkit } = require('playwright');

const SITE = (process.argv[2] || 'http://localhost:8765').replace(/\/$/, ''),
  ROOT = path.resolve(__dirname, '../..');
const PAGES = ['about', 'contact', 'press', 'privacy', 'accessibility', 'credits', 'listen', '404'];
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const problems = new Set(),
  bad = (where, what) => {
    const line = `${where}: ${what}`;
    if (!problems.has(line)) {
      problems.add(line);
      console.log(line);
    }
  };
const same = (where, what, got, want) => {
  if (got !== want) bad(where, `${what}: "${got}", not "${want}"`);
};

/* GitHub Pages serves /about from about.html and the 404 page for anything it doesn't have; a plain local server doesn't */
const likeGitHub = (context) =>
  context.route(
    (u) => u.href.startsWith(SITE) && !/\.\w+$/.test(u.pathname) && u.pathname !== '/',
    async (route) => {
      const u = new URL(route.request().url()),
        found = await route.fetch({ url: `${SITE}${u.pathname}.html`, maxRedirects: 0 }).catch(() => null);
      if (found && found.ok() && !u.pathname.endsWith('/')) return route.fulfill({ response: found });
      return route.fulfill({
        status: 404,
        contentType: 'text/html; charset=utf-8',
        body: await (await fetch(`${SITE}/404.html`)).text(),
      });
    },
  );
const open = async (browser, options = {}) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    ...options,
  });
  await likeGitHub(context);
  const page = await context.newPage(),
    noise = [];
  page.on('pageerror', (e) => noise.push(e.message));
  page.on('console', (m) => /error|warning/.test(m.type()) && !/404 \(/.test(m.text()) && noise.push(m.text()));
  page.go = async (name, wait = 150) => {
    noise.length = 0;
    await page.goto(`${SITE}/${name}`);
    await page
      .evaluate(() => {
        const shown = [...document.querySelectorAll('img')].filter((i) => {
          i.loading = 'eager';
          return i.offsetWidth;
        });
        return Promise.race([
          Promise.all([
            document.fonts.ready,
            ...shown.map(
              (i) =>
                i.complete ||
                new Promise((k) => {
                  i.onload = i.onerror = k;
                }),
            ),
          ]),
          new Promise((k) => setTimeout(k, 3000)),
        ]).then(() => 0);
      })
      .catch(() => {});
    await page.waitForTimeout(wait);
    noise.forEach((n) => bad(name, 'the console says ' + n.slice(0, 120)));
  };
  return page;
};

/* ---------- 1 Words ---------- */
const plain = (html) =>
  html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
const words = () => {
  const about = read('about.html'),
    cv = read('tools/cv.html');
  // "Specialist Consultant" is what the job was called before: nowhere on the site any more
  const walk = (d) =>
    fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).forEach((f) => {
      const p = path.join(d, f.name);
      if (/^(\.git|node_modules|qa)$/.test(f.name)) return;
      if (f.isDirectory()) walk(p);
      else if (/\.(html|md|json|xml|txt|svg|vcf|js|css|py)$/.test(f.name) && /specialist consultant/i.test(read(p)))
        bad(p, 'still says "Specialist Consultant"');
    });
  walk('.');
  const posts = (html, item, title, when) =>
    [...html.matchAll(item)].map((m) => [plain(m[0].match(title)[1]), plain(m[0].match(when)[1]), m[0]]);
  const section = (html, id) =>
    html.slice(html.indexOf(`id="${id}"`), html.indexOf('</section>', html.indexOf(`id="${id}"`)));
  const site = ['experience', 'academic'].flatMap((id) =>
    posts(section(about, id), /<li\b[\s\S]*?<\/li>/g, /<h3>(.*?)<\/h3>/, /class="date">(.*?)</),
  );
  const paper = posts(cv, /<article>[\s\S]*?<\/article>/g, /<h3>(.*?)<\/h3>/, /class="when">(.*?)</);
  const find = (list, title) => (list.find((p) => p[0] === title) || [])[1];
  for (const [title, dates] of [
    ['Acoustic Consultant – Aviation Noise & Data (PhD Placement)', 'Aug 2026 – Oct 2026'],
    ['Teaching Assistant in Applied Acoustics', 'Jan 2026 – Dec 2026'],
  ]) {
    same('about', title, find(site, title), dates);
    same('cv', title, find(paper, title), dates);
  }
  site.forEach(([title, dates, markup]) => {
    same('cv', `dates of ${title}`, find(paper, title), dates);
    if (/<ul|<p(?! class="(?:org|date)")/.test(markup))
      bad('about', `${title} has details under it: they belong in the CV only`);
  });
  // every point that used to stand under those jobs on the website is in the CV
  for (const fact of [
    'open-source noise measurements',
    'modelled noise maps',
    'infrastructure assessment',
    'airport expansion',
    'field campaign',
    'physical and perceptual dominance of aircraft noise',
    'Co-supervisor',
    'SCQF Level 10 Music Technology Major Project (Dissertation module)',
    'Soundscapes and Perception Studies',
    'Teaching, marking and moderation',
    'online MSc Computer Science suite',
    'Module reviewer and author',
    'Lab demonstrator',
    'Environmental Noise Measurement and Modelling (BEng/MSc)',
  ])
    if (!plain(cv).includes(fact)) bad('cv', `is missing "${fact}"`);

  const pdf = path.join(ROOT, 'cv/Max-Ellis-CV.pdf'),
    tool = (...a) => execFileSync(a[0], a.slice(1), { encoding: 'utf8' });
  let pages;
  try {
    pages = tool('pdftotext', '-layout', pdf, '-')
      .split('\f')
      .filter((p) => p.trim());
  } catch (e) {
    return bad('cv', 'pdftotext is needed to read the PDF: ' + e.message.slice(0, 80));
  }
  same('cv', 'pages', pages.length, 2);
  const squash = (t) => t.replace(/[\s–-]+/g, '').toLowerCase(),
    text = squash(pages.join(' '));
  // the PDF is the current one: every line of the source is in it
  plain(cv.slice(cv.indexOf('<body>')).replace(/<\/(p|h\d|li|dd|dt)>/g, '¶'))
    .split('¶')
    .map((t) => t.trim())
    .filter(Boolean)
    .forEach((t) => {
      if (!text.includes(squash(t)))
        bad('cv', `the PDF doesn't have "${t.slice(0, 60)}": run python3 tools/make_cv.py`);
    });
  // nothing begins at the foot of the first page and ends on the second
  const last = pages[0].trimEnd().split('\n').pop().trim(),
    heads = [...cv.matchAll(/<h[23]>(.*?)<\/h[23]>/g)].map((m) => plain(m[1]));
  if (heads.some((h) => last.startsWith(h))) bad('cv', `a heading stands alone at the foot of page 1: ${last}`);
  if (/^–|^ {2,}\S/.test(pages[1].split('\n').find((l) => l.trim())))
    bad('cv', 'an entry is split across the two pages');
  [...cv.matchAll(/href="([^"]+)"/g)].forEach(([, h]) => {
    if (!/^(https:\/\/[\w.-]+\.\w+(\/\S*)?|mailto:[\w.]+@[\w.]+|tel:\+\d+)$/.test(h)) bad('cv', 'odd address ' + h);
  });
};

/* ---------- 2 Layout ---------- */
const LAYOUT = ({ large }) => {
  const W = document.documentElement.clientWidth,
    out = [];
  const seen = (e) => {
    for (let x = e; x && x !== document.body; x = x.parentElement) {
      const s = getComputedStyle(x);
      if (
        s.display === 'none' ||
        s.visibility === 'hidden' ||
        +s.opacity === 0 ||
        s.position === 'fixed' ||
        x.matches('.visually-hidden, .skip, .links, noscript, .where-am, .up-next')
      )
        return false;
    }
    return true;
  };
  if (document.documentElement.scrollWidth > W)
    out.push(`scrolls sideways, ${document.documentElement.scrollWidth} in ${W}`);
  // the lines each block of text falls into
  const lines = (e) => {
    const L = [],
      walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    while (walk.nextNode())
      for (const m of walk.currentNode.data.matchAll(/[^\s\u00a0]+/g)) {
        const g = document.createRange();
        g.setStart(walk.currentNode, m.index);
        g.setEnd(walk.currentNode, m.index + m[0].length);
        for (const q of g.getClientRects()) {
          if (q.width < 0.5) continue;
          const k = q.top + q.height / 2;
          let l = L.find((x) => Math.abs(x.k - k) < q.height * 0.45);
          if (!l) L.push((l = { k, a: q.left, b: q.right, t: q.top, o: q.bottom, n: 0 }));
          l.a = Math.min(l.a, q.left);
          l.b = Math.max(l.b, q.right);
          l.n++;
        }
      }
    return L.sort((x, y) => x.k - y.k);
  };
  const all = [];
  document
    .querySelectorAll('h1, h2, h3, p, li, figcaption, button, label, legend, .name, .value, .date, th, td, a, output')
    .forEach((e) => {
      if (![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || !seen(e)) return;
      const L = lines(e),
        id = `${e.tagName.toLowerCase()} "${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
      if (L.some((l) => l.b > W + 0.5 || l.a < -2.5)) out.push(`off the page: ${id}`); // a large letter hangs a hair past the margin on purpose
      // a last line of one word; a title of up to three words can't always avoid it
      if (
        !large &&
        L.length > 1 &&
        L[L.length - 1].n === 1 &&
        L.some((l) => l.n > 1) &&
        e.textContent.trim().split(/[\s\u00a0]+/).length > 3 &&
        !e.closest('.lt-trial, button, a')
      )
        out.push(`one word left on a line: ${id}`);
      if (!e.matches('p a, li p a, h3 a, .way a, li > a')) L.forEach((l) => all.push([l, e, id]));
    });
  all.forEach(([p, e, a], i) =>
    all.slice(i + 1).forEach(([q, f, b]) => {
      if (e.contains(f) || f.contains(e)) return;
      if (
        Math.min(p.b, q.b) - Math.max(p.a, q.a) > 1 &&
        Math.min(p.o, q.o) - Math.max(p.t, q.t) > Math.min(p.o - p.t, q.o - q.t) * 0.3
      )
        out.push(`overlap: ${a} and ${b}`);
    }),
  );
  document.querySelectorAll('main *, footer *').forEach((e) => {
    if (
      /hidden|clip/.test(getComputedStyle(e).overflowX) &&
      e.clientWidth &&
      e.scrollWidth > e.clientWidth + 1 &&
      seen(e)
    )
      out.push(`cut off: ${e.tagName.toLowerCase()}.${e.className}`);
  });
  document.querySelectorAll('img').forEach((i) => {
    if (!i.offsetWidth || !seen(i)) return;
    const r = i.getBoundingClientRect(),
      name = (i.currentSrc || i.src).split('/').pop();
    if (!i.complete || !i.naturalWidth) return out.push('missing picture ' + name);
    if (r.right > W + 1) out.push('picture off the page ' + name);
    if (!/svg/.test(name) && Math.abs(i.naturalWidth / i.naturalHeight / (r.width / r.height) - 1) > 0.03)
      out.push('stretched picture ' + name);
    if (!/svg/.test(name) && i.naturalWidth < r.width * 0.98 && r.width < 1400)
      out.push(`blurry picture ${name}: ${i.naturalWidth} px shown ${Math.round(r.width)} wide`);
  });
  return [...new Set(out)];
};
/* About: the sections stand the same distance apart, and the one industry post fills its row on the lines of the posts below it */
const EVEN = () => {
  const out = [],
    ink = (s) =>
      Math.max(
        ...[...s.querySelectorAll('h3, p, span, a, img')]
          .filter((e) => e.offsetWidth)
          .map((e) => {
            const g = document.createRange();
            g.selectNodeContents(e);
            return (e.tagName === 'IMG' ? e : g).getBoundingClientRect().bottom;
          }),
      );
  const secs = ['experience', 'academic', 'education', 'collaborations', 'memberships'].map((id) =>
      document.getElementById(id),
    ),
    gaps = secs.map((s) => Math.round(s.nextElementSibling.getBoundingClientRect().top - ink(s)));
  if (Math.max(...gaps) - Math.min(...gaps) > 4) out.push(`uneven space under the sections: ${gaps.join(', ')}`);
  const left = (q) =>
      [...document.querySelectorAll(q)]
        .filter((e) => e.offsetWidth)
        .map((e) => Math.round(e.getBoundingClientRect().left)),
    W = innerWidth;
  if (W >= 640) {
    const cols = left('#academic li'),
      post = [left('#experience h3')[0], left('#experience .date')[0], left('#experience img')[0]];
    const want = W >= 760 ? cols : [cols[0], cols[0], cols[2]];
    if (cols.length !== 3 || new Set(cols).size !== 3 || post.some((x, i) => Math.abs(x - want[i]) > 1))
      out.push(`the industry post is not on the columns below it: ${post} against ${want}`);
  }
  for (const id of ['academic', 'memberships', 'software', 'certificates', 'education', 'collaborations']) {
    // no hole at the end of a list
    const li = [...document.querySelectorAll(`#${id} > :is(ul, ol) > li`)].map((e) =>
        Math.round(e.getBoundingClientRect().top),
      ),
      rows = [...new Set(li)].map((t) => li.filter((x) => x === t).length);
    if (new Set(rows).size > 1) out.push(`${id}: rows of ${rows.join(', ')}`);
  }
  const mid = [...document.querySelectorAll('#academic img')]
    .filter((i) => i.offsetWidth)
    .map((i) => {
      const r = i.getBoundingClientRect();
      return Math.round(r.top + r.height / 2);
    });
  if (W >= 640 && Math.max(...mid) - Math.min(...mid) > 1) out.push(`the logos don't share a centre line: ${mid}`);
  return out;
};
const SIZES = [
  [280, 600],
  [320, 256],
  [360, 640],
  [390, 844],
  [600, 900],
  [639, 900],
  [640, 360],
  [759, 900],
  [820, 1180],
  [1000, 700],
  [1199, 800],
  [1200, 700],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
  [3840, 2000],
  [5760, 3600],
]; // from a watch-sized window, or 500% zoom, to 25% zoom
const layout = async (browser) => {
  const page = await open(browser);
  for (const name of PAGES)
    for (const [w, h] of SIZES) {
      if (w === SIZES[0][0]) {
        await page.setViewportSize({ width: w, height: h });
        await page.go(name);
      } else {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(190);
      } // resized, not reloaded: headings are evened out again 150 ms after a resize
      (await page.evaluate(LAYOUT, {})).forEach((x) => bad(`${name} at ${w}`, x));
      if (name === 'about') (await page.evaluate(EVEN)).forEach((x) => bad(`about at ${w}`, x));
    }
  // twice the text size, as phones and browsers offer
  await page.setViewportSize({ width: 390, height: 844 });
  for (const name of PAGES) {
    await page.go(name);
    await page.evaluate(() => {
      const E = [...document.querySelectorAll('body, body *')]
        .filter((e) => !e.closest('svg'))
        .map((e) => [e, parseFloat(getComputedStyle(e).fontSize), parseFloat(getComputedStyle(e).lineHeight)]);
      E.forEach(([e, f, l]) => {
        e.style.setProperty('font-size', f * 2 + 'px', 'important');
        if (l) e.style.setProperty('line-height', l * 2 + 'px', 'important');
      });
    });
    await page.waitForTimeout(80);
    (await page.evaluate(LAYOUT, { large: true })).forEach((x) => bad(`${name}, text at 200%`, x));
  }
  await page.context().close();
};
/* Firefox and Safari break lines their own way */
const otherEngines = async () => {
  for (const [label, engine] of [
    ['Firefox', firefox],
    ['WebKit', webkit],
  ]) {
    const browser = await engine.launch(),
      page = await open(browser);
    for (const name of PAGES) {
      for (const w of [390, 820, 1440]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.go(name, 220); // opened afresh: Safari doesn't choose a larger picture when a window grows
        (await page.evaluate(LAYOUT, {}))
          .concat(name === 'about' ? await page.evaluate(EVEN) : [])
          .forEach((x) => bad(`${name} at ${w} in ${label}`, x));
      }
    }
    if (label === 'WebKit') await listen(browser, label);
    await browser.close();
  }
};

/* ---------- 4 Names ---------- */
const names = async (browser) => {
  const titles = new Set();
  for (const scheme of ['dark', 'light']) {
    const page = await open(browser, { colorScheme: scheme }),
      cdp = await page.context().newCDPSession(page);
    for (const name of PAGES) {
      await page.go(name);
      const where = `${name}, ${scheme}`;
      const { nodes } = await cdp.send('Accessibility.getFullAXTree'),
        tree = nodes.filter((n) => !n.ignored && n.role),
        role = (n) => n.role.value,
        said = (n) => ((n.name && n.name.value) || '').trim();
      tree.forEach((n) => {
        if (
          /^(link|button|image|img|textbox|slider|checkbox|switch|tab|heading|navigation|region|dialog)$/.test(
            role(n),
          ) &&
          !said(n)
        )
          bad(where, `a ${role(n)} without a name`);
      });
      const count = (r) => tree.filter((n) => role(n) === r).length,
        levels = tree
          .filter((n) => role(n) === 'heading')
          .map((n) => n.properties.find((p) => p.name === 'level').value.value);
      if (levels.filter((l) => l === 1).length !== 1 || levels[0] !== 1) bad(where, `main titles: ${levels}`);
      levels.forEach((l, i) => {
        if (i && l > levels[i - 1] + 1) bad(where, `heading level ${l} after ${levels[i - 1]}`);
      });
      for (const r of ['banner', 'main', ...(name === '404' ? [] : ['contentinfo'])])
        if (count(r) !== 1) bad(where, `${count(r)} ${r} landmarks`);
      const links = tree.filter((n) => role(n) === 'link').map(said),
        twice = await page.evaluate(() => {
          const by = {};
          document.querySelectorAll('main a[href]').forEach((a) => {
            const n = (a.getAttribute('aria-label') || a.textContent).trim();
            (by[n] ||= new Set()).add(a.href);
          });
          return Object.keys(by).filter((k) => by[k].size > 1);
        });
      twice.forEach((t) => bad(where, `"${t}" is the name of links to different places`));
      if (links.length < 5) bad(where, 'links have gone');
      if (name === 'about')
        for (const who of [
          'Noise Consultants Ltd. (part of Logika Group)',
          'University of the West of Scotland',
          'St Mary’s University London',
          'University of Salford, Acoustics Innovation Institute',
        ])
          if (tree.filter((n) => /^ima?ge?$/.test(role(n)) && said(n) === `${who} logo`).length !== 1)
            bad(where, `the logo of ${who} is not read out once`);
      const doc = await page.evaluate(() => ({
        lang: document.documentElement.lang,
        title: document.title,
        ids: [...document.querySelectorAll('[id]')].map((e) => e.id).filter((id, i, a) => a.indexOf(id) !== i),
        dangling: [...document.querySelectorAll('[aria-labelledby], [aria-describedby], [aria-controls], label[for]')]
          .flatMap((e) =>
            ['aria-labelledby', 'aria-describedby', 'aria-controls', 'for'].flatMap((k) =>
              (e.getAttribute(k) || '').split(' ').filter(Boolean),
            ),
          )
          .filter((id) => !document.getElementById(id)),
      }));
      if (doc.lang !== 'en-GB') bad(where, `language ${doc.lang}`);
      if (doc.ids.length) bad(where, `the same id twice: ${doc.ids}`);
      if (doc.dangling.length) bad(where, `points at nothing: ${doc.dangling}`);
      if (scheme === 'dark') {
        if (titles.has(doc.title) || !/ \| Ellis Acoustics$/.test(doc.title)) bad(where, `title "${doc.title}"`);
        titles.add(doc.title);
      }
    }
    await page.context().close();
  }
};

/* ---------- 5 Keyboard ---------- */
const keyboard = async (browser) => {
  for (const [w, h] of [
    [1440, 700],
    [360, 560],
  ]) {
    const page = await open(browser, { viewport: { width: w, height: h } });
    for (const name of PAGES) {
      await page.go(name);
      const where = `${name} at ${w}, keyboard`;
      const want = await page.evaluate(
        () =>
          [...document.querySelectorAll('a[href], button, input, [tabindex="0"]')].filter(
            (e) => !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden',
          ).length,
      );
      const got = new Set();
      let first = '';
      for (let i = 0; i < want + 6; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(12);
        const at = await page.evaluate(() => {
          const e = document.activeElement;
          if (!e || e === document.body) return null;
          const s = getComputedStyle(e),
            r = [...e.getClientRects()].find((q) => q.width > 1) || e.getBoundingClientRect();
          e.dataset.n ||= String(Math.random());
          const x = r.left + Math.min(r.width / 2, 40),
            y = r.top + r.height / 2,
            over = document.elementFromPoint(x, y);
          return {
            n: e.dataset.n,
            id: `${e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30)}"`,
            skip: e.matches('.skip'),
            ring: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2,
            seen: r.bottom > 0 && r.top < innerHeight && x > 0 && x < innerWidth,
            free: !over || e.contains(over) || over.contains(e) || getComputedStyle(e).pointerEvents === 'none',
          };
        });
        if (!at) break;
        if (got.has(at.n)) break;
        got.add(at.n);
        first ||= at.id;
        if (!at.ring) bad(where, `${at.id} doesn't show that it is chosen`);
        if (!at.seen) bad(where, `${at.id} is off the screen when it is chosen`);
        else if (!at.free) bad(where, `${at.id} is covered when it is chosen`);
      }
      if (got.size < want) bad(where, `reaches ${got.size} of ${want} links and buttons`);
      if (name !== '404' && !/Skip to content/.test(first)) bad(where, `starts at ${first}, not at "Skip to content"`);
    }
    await page.go('about');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    if (!(await page.evaluate(() => document.querySelector('main').contains(document.activeElement))))
      bad(`about at ${w}, keyboard`, '"Skip to content" doesn’t skip');
    await page.context().close();
  }
};

/* ---------- 6 Links ---------- */
const links = async () => {
  const ids = {},
    idsOf = (f) => (ids[f] ||= [...read(f).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])),
    checked = new Map();
  for (const name of PAGES) {
    const html = read(`${name}.html`).replace(/<script\b[\s\S]*?<\/script>/g, '');
    for (const [tag] of html.matchAll(/<(?:a|link|img|script)\b[^>]*>/g)) {
      const at = (k) => (tag.match(new RegExp(`\\s${k}="([^"]*)"`)) || [])[1],
        href = (at('href') || at('src') || '').replace(/&amp;/g, '&');
      if (!href) continue;
      const sources = [
        href,
        ...(at('srcset') || '')
          .split(',')
          .map((x) => x.trim().split(' ')[0])
          .filter(Boolean),
      ];
      for (const h of sources) {
        if (/^mailto:/.test(h)) {
          if (h !== 'mailto:M.Ellis7@salford.ac.uk') bad(name, `odd address ${h}`);
          continue;
        }
        if (/^tel:/.test(h)) {
          if (!/^tel:\+44\d{10}$/.test(h)) bad(name, `odd number ${h}`);
          continue;
        }
        if (/^https?:/.test(h) && !h.startsWith('https://ellisacoustics.com')) {
          try {
            const u = new URL(h);
            if (u.protocol !== 'https:' || !/^[\w-]+(\.[\w-]+)+$/.test(u.hostname) || /\s/.test(h)) throw 0;
          } catch (e) {
            bad(name, `odd address ${h}`);
          }
          if (at('target') === '_blank' && !/noopener/.test(at('rel') || ''))
            bad(name, `${h} opens a new tab without rel="noopener"`);
          continue;
        }
        const u = new URL(h.replace(/^https:\/\/ellisacoustics\.github\.io/, ''), `${SITE}/${name}`),
          file =
            u.pathname === '/'
              ? 'index.html'
              : /\.\w+$/.test(u.pathname)
                ? u.pathname.slice(1)
                : `${u.pathname.slice(1)}.html`;
        if (!checked.has(file))
          checked.set(
            file,
            fetch(`${SITE}/${file}`)
              .then((r) => r.ok && r.arrayBuffer())
              .then((b) => b && Buffer.from(b)),
          );
        const body = await checked.get(file);
        if (!body) {
          bad(name, `${h} goes nowhere`);
          continue;
        }
        if (u.hash.length > 1 && !idsOf(file).includes(u.hash.slice(1))) bad(name, `${h}: no such place on the page`);
        const kind = file.split('.').pop(),
          start = { pdf: '%PDF-', jpg: '\xff\xd8\xff', png: '\x89PNG' }[kind];
        if (start && body.subarray(0, start.length).toString('latin1') !== start) bad(name, `${h} is not a ${kind}`);
        if (/\bdownload\b/.test(tag) && !/\.(pdf|jpg|png|vcf|csv)$/.test(file))
          bad(name, `${h} is offered as a download`);
      }
    }
  }
  // the press kit says what it gives you
  const press = read('press.html'),
    jpeg = (f) => {
      const b = fs.readFileSync(path.join(ROOT, f));
      for (let i = 2; i < b.length;) {
        const m = b[i + 1],
          len = b.readUInt16BE(i + 2);
        if (m >= 0xc0 && m <= 0xc3) return `${b.readUInt16BE(i + 7)} × ${b.readUInt16BE(i + 5)}`;
        i += 2 + len;
      }
    };
  for (const [, f, size] of press.matchAll(/<a href="([^"]+\.jpg)" download[^>]*>.*?<\/a> <span>JPG, (.*?) pixels/g))
    same('press', `size of ${f}`, size, jpeg(f));
  for (const [, , n, text] of press.matchAll(
    /<h3>(Short|Full) bio <span>(\d+) words[\s\S]*?<p id="[^"]+">([\s\S]*?)<\/p>/g,
  ))
    same('press', 'words in the bio', String(plain(text).split(' ').length), n);
};

/* ---------- 7 Bare ---------- */
const bare = async (browser) => {
  // no JavaScript
  const quiet = await open(browser, { javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  for (const name of PAGES) {
    await quiet.goto(`${SITE}/${name}`);
    (await quiet.evaluate(LAYOUT, {})).forEach((x) => bad(`${name} without JavaScript`, x));
    const nav = await quiet.locator('nav a:visible').count();
    if (nav < 4) bad(`${name} without JavaScript`, `${nav} links to other pages`);
    if (await quiet.locator('.copy:visible, #gate-pw:visible').count())
      bad(`${name} without JavaScript`, 'shows a control that does nothing');
  }
  await quiet.context().close();
  // forced colours: words, links and buttons take the visitor's colours, and the main button keeps an edge
  const forced = await open(browser, { forcedColors: 'active' });
  for (const name of ['about', 'listen', '404']) {
    await forced.go(name);
    const o = await forced.evaluate(() => {
      const b = document.querySelector('.btn, .lt-btn.primary, nav a[href="/"]'),
        s = getComputedStyle(b);
      return {
        on: matchMedia('(forced-colors: active)').matches,
        edge: s.borderTopStyle,
        body: getComputedStyle(document.body).backgroundColor,
      };
    });
    if (!o.on || o.edge === 'none')
      bad(`${name}, forced colours`, `the main button has no edge (${JSON.stringify(o)})`);
  }
  await forced.context().close();
  // paper: dark mode prints dark on white, in a sensible number of sheets
  const paper = await open(browser),
    tmp = path.join(os.tmpdir(), `pages-${process.pid}.pdf`);
  for (const name of PAGES) {
    await paper.go(name);
    await paper.pdf({ path: tmp, preferCSSPageSize: true });
    const pages = execFileSync('pdftotext', ['-layout', tmp, '-'], { encoding: 'utf8' })
      .split('\f')
      .filter((p) => p.trim());
    if (pages.length > (name === 'about' ? 6 : 3)) bad(`${name} on paper`, `${pages.length} sheets`);
    await paper.emulateMedia({ media: 'print' });
    await paper.evaluate(() => dispatchEvent(new Event('beforeprint')));
    const ink = await paper.evaluate(() => getComputedStyle(document.querySelector('h1')).color);
    await paper.evaluate(() => dispatchEvent(new Event('afterprint')));
    await paper.emulateMedia({ media: 'screen' });
    if (!/^rgb\((\d|1\d|2\d), /.test(ink)) bad(`${name} on paper`, `the title prints in ${ink}`);
  }
  fs.rmSync(tmp, { force: true });
  await paper.context().close();
  // a slow connection: pictures and fonts come late, and nothing on the page moves when they do
  for (const w of [390, 1440]) {
    const slow = await open(browser, { viewport: { width: w, height: 900 } });
    await slow.route(/\.(png|jpe?g|svg|woff2)(\?|$)/, async (r) => {
      await new Promise((k) => setTimeout(k, 350));
      r.continue().catch(() => {});
    });
    for (const name of PAGES) {
      await slow.goto(`${SITE}/${name}`, { waitUntil: 'commit' });
      const moved = await slow.evaluate(
        () =>
          new Promise((done) => {
            let sum = 0;
            const what = [];
            new PerformanceObserver((l) =>
              l.getEntries().forEach((e) => {
                sum += e.value;
                (e.sources || []).forEach((s) => s.node && what.push(s.node.className || s.node.nodeName));
              }),
            ).observe({ type: 'layout-shift', buffered: true });
            setTimeout(() => done([sum, [...new Set(what)].slice(0, 4).join(', ')]), 1100);
          }),
      );
      if (moved[0] > 0.02)
        bad(`${name} at ${w}, slow connection`, `things move as it loads (${moved[0].toFixed(3)}: ${moved[1]})`);
    }
    await slow.context().close();
  }
};

/* ---------- 8 Buttons ---------- */
const buttons = async (browser) => {
  const page = await open(browser, { permissions: ['clipboard-read', 'clipboard-write'] });
  await page.go('press');
  for (const id of ['credit-line', 'short-bio', 'full-bio']) {
    const b = page.locator(`[data-copy="${id}"]`),
      was = await b.getAttribute('aria-label');
    await b.dblclick();
    await page.waitForTimeout(60);
    same('press', 'after pressing Copy', await b.textContent(), 'Copied');
    const got = await page.evaluate(() => navigator.clipboard.readText());
    if (got !== (await page.textContent(`#${id}`)).trim().replaceAll('\u00a0', ' ') || got.includes('\n'))
      bad('press', `Copy gives the wrong text for ${id}`);
    await page.waitForTimeout(1900);
    same(
      'press',
      'the Copy button afterwards',
      `${await b.textContent()}, ${await b.getAttribute('aria-label')}`,
      `Copy, ${was}`,
    );
  }
  // a wrong address, at the top level and in a folder; it keeps the visitor's own light or dark choice
  for (const theme of ['light', 'dark'])
    for (const wrong of ['nowhere', 'some/folder/nowhere', 'about/']) {
      await page.evaluate((t) => localStorage.setItem('theme', t), theme);
      const r = await page.goto(`${SITE}/${wrong}`);
      await page.waitForTimeout(150);
      const o = await page.evaluate(() => ({
        title: document.querySelector('h1').textContent,
        ground: getComputedStyle(document.body).backgroundColor,
        font: document.fonts.check('16px Inter'),
        links: [...document.querySelectorAll('a')].map((a) => a.pathname).join(),
      }));
      same(`404 (/${wrong})`, 'answer', r.status(), 404);
      same(`404 (/${wrong})`, 'title', o.title, 'Page not found');
      same(`404 (/${wrong})`, `${theme} mode`, o.ground, theme === 'dark' ? 'rgb(11, 11, 12)' : 'rgb(255, 255, 255)');
      same(`404 (/${wrong})`, 'links', o.links, '/,/,/research,/about,/listen,/contact');
      if (!o.font) bad(`404 (/${wrong})`, 'its font is not found from here');
    }
  // the contour, title and first lines stand where they do on every other page
  const place = () =>
    page.evaluate(() =>
      ['.home .contour', 'h1', '.lede, main p']
        .map((q) => {
          const r = document.querySelector(q).getBoundingClientRect();
          return [r.left, r.top].map((v) => Math.round(v)).join();
        })
        .join(' '),
    );
  for (const [w, h] of [
    [360, 640],
    [820, 1180],
    [1440, 900],
    [2560, 1300],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await page.go('privacy');
    const want = await place();
    await page.go('404');
    same(`404 at ${w}`, 'contour, title and first line', await place(), want);
  }
  await page.context().close();
};

/* ---------- 9 Listen ---------- */
const standIn = async (seconds) => {
  const b64 = (b) => Buffer.from(b).toString('base64'),
    phrase = randomBytes(9).toString('hex'),
    raw = randomBytes(32),
    iter = 1000;
  const K = await subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const seal = async (data) => {
    const iv = randomBytes(12);
    return Buffer.concat([iv, Buffer.from(await subtle.encrypt({ name: 'AES-GCM', iv }, K, data))]);
  };
  const wrap = async (word) => {
    const salt = randomBytes(16),
      iv = randomBytes(12),
      base = await subtle.importKey('raw', Buffer.from(word), 'PBKDF2', false, ['deriveKey']);
    const k = await subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt'],
    );
    return { salt: b64(salt), iv: b64(iv), ct: b64(await subtle.encrypt({ name: 'AES-GCM', iv }, k, raw)) };
  };
  const rate = 8000,
    n = Math.round(rate * seconds),
    wav = Buffer.alloc(44 + n * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + n * 2, 4);
  wav.write('WAVEfmt ', 8);
  [
    [16, 4],
    [1, 2],
    [1, 2],
    [rate, 4],
    [rate * 2, 4],
    [2, 2],
    [16, 2],
  ].reduce((at, [v, size]) => {
    wav.writeUIntLE(v, at, size);
    return at + size;
  }, 16);
  wav.write('data', 36);
  wav.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round(600 * Math.sin(i / 5)), 44 + i * 2);
  const items = Array.from({ length: 48 }, (_, i) => ({
    id: 'tone' + i,
    name: 'Tone ' + i,
    set: i % 2 ? 'Ambient + Vehicle' : 'Ambient',
  }));
  const keys = JSON.stringify({
      iter,
      p: await wrap(phrase),
      a: await wrap(randomBytes(9).toString('hex')),
      m: b64(await seal(Buffer.from(JSON.stringify(items)))),
    }),
    sound = await seal(wav),
    net = { keys: true, sounds: true };
  return {
    phrase,
    net,
    install: (page) =>
      page.route('**/assets/lt/**', (r) => {
        const k = r.request().url().includes('keys.json');
        return (k ? net.keys : net.sounds)
          ? r.fulfill(
              k
                ? { body: keys, contentType: 'application/json' }
                : { body: sound, contentType: 'application/octet-stream' },
            )
          : r.abort('internetdisconnected');
      }),
  };
};
const listen = async (browser, engine = 'Chromium') => {
  const S = await standIn(0.4),
    where = `listen in ${engine}`,
    enter = async (options) => {
      const page = await open(browser, options);
      await S.install(page);
      await page.go('listen');
      return page;
    };
  const page = await enter({ viewport: { width: 1920, height: 1080 } }),
    $ = (q) => page.textContent(q),
    msg = '#gate-msg',
    settled = () =>
      page.waitForFunction(
        () =>
          !/Checking/.test(document.querySelector('#gate-msg').textContent) &&
          !document.querySelector('#gate-form button').disabled,
      );
  const say = async (what, q, want) => {
    const got = (await $(q)).trim();
    if (!want.test(got)) bad(where, `${what}: "${got}"`);
  };

  // the gate
  await page.click('#gate-form button');
  if (await page.isHidden('#lt-gate')) bad(where, 'an empty entry opens the test');
  for (const [what, entry, how] of [
    ['a wrong entry', 'not it'],
    ['a very long one', 'x'.repeat(60000)],
    ['only spaces', '   '],
    ['a wrong entry, double click', 'not it', 'dblclick'],
    ['the same again', 'not it'],
  ]) {
    await page.fill('#gate-pw', entry);
    await (how ? page.dblclick('#gate-form button') : page.keyboard.press('Enter'));
    await settled();
    await say(what, msg, /^That password isn’t right/);
    if (
      !(await page.evaluate(
        () => document.activeElement.id === 'gate-pw' && document.activeElement.getAttribute('aria-invalid') === 'true',
      ))
    )
      bad(where, `after ${what}, the box is not ready for the next try`);
  }
  S.net.keys = false;
  await page.reload();
  await page.fill('#gate-pw', 'not it');
  await page.keyboard.press('Enter');
  await settled();
  await say('without a connection', msg, /Check your connection/);
  S.net.keys = true;
  await page.fill('#gate-pw', ` ${S.phrase} `);
  await page.keyboard.press('Enter');
  await page
    .waitForSelector('#lt-who:not([hidden])', { timeout: 4000 })
    .catch(() => bad(where, 'a pasted entry with spaces round it is refused'));
  if (await page.isHidden('#lt-who')) return page.context().close();

  // the connection drops while the first sound loads: the page keeps still and keeps what has been entered
  const ready = () => page.waitForFunction(() => !document.querySelector('#play').disabled, null, { timeout: 9000 }),
    dot = () => page.evaluate(() => getComputedStyle(document.querySelector('.g-dot')).display !== 'none');
  const play = async () => {
    await page.click('#play');
    await page.waitForFunction(() => /^Played through/.test(document.querySelector('#status').textContent), null, {
      timeout: 8000,
    });
  };
  S.net.sounds = false;
  await page.click('[data-name=Ruth]');
  await page.click('#start-go');
  await page.waitForTimeout(3300);
  if ((await page.getAttribute('#tab-readme', 'aria-selected')) !== 'true')
    bad(where, 'a sound that doesn’t load takes you away from the README');
  await page.click('#go-test');
  await page.fill('#other', 'a horn');
  await page.locator('#grid').click({ position: { x: 100, y: 100 } });
  await page.waitForTimeout(3200);
  if ((await page.inputValue('#other')) !== 'a horn' || !(await dot()))
    bad(where, 'what was entered is lost while the sound is fetched again');
  S.net.sounds = true;
  await ready();
  await say('back online', '#status', /^Ready/);

  // sliders, switch, grid
  await page.evaluate(() => {
    const s = document.querySelector('#play');
    s.click();
    s.click();
  });
  await page.waitForTimeout(250);
  await say('the switch pressed twice at once', '#status', /^(Paused|Ready|Played)/);
  await page.focus('[name=annoy]');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('PageUp');
  same(where, 'the annoyance scale by keyboard', await page.inputValue('[name=annoy]'), '6.1');
  await page.focus('#grid');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Shift+ArrowRight');
  if (!/^Pleasantness -?\d\.\d, eventfulness -?\d\.\d$/.test(await $('#grid-live')))
    bad(where, 'the grid doesn’t read out where the dot is');
  const ticks = await page.evaluate(() => {
    const r = document.querySelector('[name=annoy]').getBoundingClientRect();
    return [...document.querySelectorAll('.lt-ticks span')].map((s, i) => {
      const g = document.createRange();
      g.selectNodeContents(s);
      const q = g.getBoundingClientRect();
      return Math.abs(q.left + q.width / 2 - r.left - 8 - (i * (r.width - 16)) / 10);
    });
  });
  if (Math.max(...ticks) > 1) bad(where, 'the numbers don’t stand under their places on the scale');
  if (await page.isEnabled('#next')) bad(where, 'Next is open before the sound has been heard');
  await play();
  if (!(await page.isEnabled('#next'))) bad(where, 'Next stays shut after the sound has been heard');

  // Enter in the description, a double click on Next
  await page.focus('#other');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  await say('Enter in the description', '#count', /^1 of/);
  await page.locator('#next').scrollIntoViewIfNeeded();
  const box = await page.locator('#next').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let i = 0; i < 2; i++) {
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(90);
  }
  await page.waitForTimeout(700);
  await say('a double click on Next', '#count', /^2 of/);
  if ((await page.inputValue('[name=annoy]')) !== '5' || (await dot()))
    bad(where, 'a double click on Next sets a scale on the next trial');

  // reload half-way, start again, another person
  await page.reload();
  await page.fill('#gate-pw', S.phrase);
  await page.keyboard.press('Enter');
  await page.waitForSelector('#lt-who:not([hidden])');
  await page.click('[data-name=Ruth]');
  await say('after a reload', '#start-msg', /rated 1 of 48; you’ll pick up at trial 2/);
  await page.click('#start-over');
  await say('Start again asks first', '#start-over', /^Erase my ratings/);
  await page.click('#start-go');
  await ready();
  await page.click('#switch-user');
  await page.click('[data-name=Ruth]');
  await say('Start again, next time', '#start-over', /^Start again$/);

  // during a trial: the bar stays away from the volume, and the menu covers it
  await page.click('#start-go');
  await ready();
  await page.mouse.move(900, 600);
  for (const d of [300, 300, 300, -60, -60]) {
    await page.mouse.wheel(0, d);
    await page.waitForTimeout(90);
  }
  await page.waitForTimeout(500);
  const volume = () =>
    page.evaluate(() => {
      const r = document.querySelector('#vol-r').getBoundingClientRect(),
        e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!e && e.id === 'vol-r';
    });
  if (!(await volume())) bad(where, 'scrolling up covers the volume');
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.click('.menu-btn');
  await page.waitForTimeout(1500);
  if (await volume()) bad(where, 'the volume shows through the menu');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  if (!(await volume())) bad(where, 'the volume is gone after the menu');

  // a browser that won't store anything says so, and keeps the ratings while the page is open
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error('full');
    };
  });
  await play();
  await page.locator('#grid').click({ position: { x: 100, y: 100 } });
  await page.click('#next');
  await page.waitForTimeout(300);
  if (!(await page.isVisible('#unsaved'))) bad(where, 'says nothing when progress can’t be saved');
  await page.click('#switch-user');
  await page.click('[data-name=Ruth]');
  await say('unsaved ratings', '#start-msg', /rated 2 of 48/);

  // the CSV
  await page.click('#start-go');
  await ready();
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#dl-now')]),
    csv = fs
      .readFileSync(await file.path(), 'utf8')
      .trim()
      .split('\r\n');
  if (csv.length !== 3 || !/^Ruth,1,Tone \d+,Ambient \+ Vehicle,6\.1,/.test(csv[1]) || !/a horn/.test(csv[1]))
    bad(where, `the CSV is wrong: ${csv.slice(1).join(' / ').slice(0, 120)}`);
  await page.context().close();

  // every step on small and large screens
  if (engine !== 'Chromium') return;
  const step = await enter();
  await step.fill('#gate-pw', S.phrase);
  await step.keyboard.press('Enter');
  await step.waitForSelector('#lt-who:not([hidden])');
  const fits = async (label) => {
    for (const [w, h] of [
      [280, 600],
      [320, 256],
      [390, 844],
      [820, 1180],
      [1440, 900],
      [5120, 1400],
    ]) {
      await step.setViewportSize({ width: w, height: h });
      await step.waitForTimeout(180);
      (await step.evaluate(LAYOUT, {})).forEach((x) => bad(`listen, ${label}, at ${w}`, x));
    }
    await step.setViewportSize({ width: 1440, height: 900 });
  };
  await step.click('[data-name=Admin]');
  await fits('names');
  await step.click('[data-name=Zuza]');
  await fits('welcome');
  await step.click('#start-go');
  await fits('README');
  await step.click('#go-test');
  await fits('trial');
  await step.context().close();
};

(async () => {
  const started = Date.now(),
    only = process.env.ONLY && process.env.ONLY.split(','),
    run = async (name, part) => {
      if (only && !only.includes(name)) return;
      const t = Date.now();
      try {
        await part();
      } catch (e) {
        bad(name, `the check stopped: ${e.message.split('\n')[0]}`);
      }
      if (process.env.TIMES) console.log(`  (${name} ${Math.round((Date.now() - t) / 1000)} s)`);
    };
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  await run('words', words);
  await run('links', links);
  for (const [name, part] of Object.entries({ layout, names, keyboard, bare, buttons, listen }))
    await run(name, () => part(browser));
  await browser.close();
  await run('engines', otherEngines);
  console.log(
    `pages: ${problems.size} problem${problems.size === 1 ? '' : 's'}${process.env.TIMES ? ` in ${Math.round((Date.now() - started) / 1000)} s` : ''}`,
  );
  process.exit(problems.size ? 1 : 0);
})();
