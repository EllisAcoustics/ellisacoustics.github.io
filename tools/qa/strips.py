"""On an iPhone, Safari fills the strips above and below the page with one flat colour: that of the first full-screen layer
fixed to the window or, when there is none, the background of <body>. Playwright cannot show those strips, so this follows
the same rule, frame by frame, through every animation that fills the window: the home page's opening, arriving on each page,
the menu opening and closing at the top of a page and further down, following a link, and going home. It reports a layer
fixed to an edge, a colour that jumps instead of fading, and a strip that ends on another colour than the page beside it.
Needs the site served on :8765 (make serve).  Run: python3 tools/qa/strips.py [address]"""

import sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
WATCH = r"""() => {
  if (window.__watching) return; window.__watching = true;
  const S = window.__strips = []; const rgb = (c) => (c.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number);
  const solid = (e) => { const c = rgb(getComputedStyle(e).backgroundColor); return c.length < 4 || c[3] > .5; };
  const fixedAt = (y) => {      // the first solid layer over most of the window's width that belongs to something fixed
    for (const e of document.querySelectorAll('body *')) {
      const s = getComputedStyle(e); if (s.position !== 'fixed' || s.visibility === 'hidden' || s.display === 'none') continue;
      for (const k of [e, ...e.querySelectorAll('*')]) { const r = k.getBoundingClientRect(); if (r.width > innerWidth * .9 && r.top <= y && r.bottom >= y && solid(k)) return k.tagName + '.' + (k.className.baseVal ?? k.className) + ' ' + getComputedStyle(k).backgroundColor; }
    }
    const after = getComputedStyle(document.body, '::after'); if (after.position === 'fixed' && after.content !== 'none') return 'body::after ' + after.backgroundColor;
    return null;
  };
  const tick = (t) => { if (document.body) { const f = fixedAt(2) || fixedAt(innerHeight - 2); S.push({ t, c: rgb(getComputedStyle(document.body).backgroundColor).slice(0, 3), f, cls: document.documentElement.className }); } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}"""
bad, frames = [], 0


def judge(where, page, end):
    """end: the colour the strips must finish on"""
    global frames
    s = page.evaluate('() => window.__strips.splice(0)')
    frames += len(s)
    fixed = sorted({x['f'] for x in s if x['f']})
    if fixed:
        bad.append(f'{where}: a full-screen layer is fixed to the window, so Safari takes its colour: {fixed[0]}')
    for a, b in zip(s, s[1:]):
        jump = sum((p - q) ** 2 for p, q in zip(a['c'], b['c'])) ** 0.5
        gap = max(b['t'] - a['t'], 1)
        if jump > 40 and jump / gap > 2.6:
            bad.append(
                f"{where}: the strips jump from {[round(v) for v in a['c']]} to {[round(v) for v in b['c']]} in {gap:.0f} ms"
            )
            break
    if s:
        want = page.evaluate(
            "(v) => { const i = document.createElement('i'); i.style.color = v; document.body.append(i); const c = getComputedStyle(i).color.match(/[\\d.]+/g).slice(0, 3).map(Number); i.remove(); return c; }",
            end,
        )
        if any(abs(p - q) > 2 for p, q in zip(s[-1]['c'], want)):
            bad.append(f"{where}: the strips end on {s[-1]['c']}, not {want}")


with sync_playwright() as p:
    for engine in (sys.argv[2].split(',') if len(sys.argv) > 2 else ('webkit', 'chromium')):
        b = getattr(p, engine).launch()
        for scheme in (sys.argv[3].split(',') if len(sys.argv) > 3 else ('dark', 'light')):
            c = b.new_context(viewport={'width': 390, 'height': 844}, color_scheme=scheme, has_touch=True)
            c.add_init_script('(' + WATCH + ')()')
            for name in ('', 'research', 'about', 'listen', 'contact', 'privacy'):
                pg = c.new_page()
                tag = f'{engine} {scheme} {name or "home"}'
                pg.goto(URL + name)
                pg.wait_for_timeout(4700 if not name else 2300)
                judge(tag + ', arriving', pg, 'var(--paper)')
                for y in (0, 700):
                    if y and name not in ('research', 'about', 'contact'):
                        continue  # the others have no bar, or are too short for it
                    pg.evaluate('() => { document.documentElement.style.scrollBehavior = "auto"; }')
                    for to in ((900, 860, 820, 780, 740, 700) if y else (0,)):
                        pg.evaluate('(y) => scrollTo(0, y)', to)
                        pg.wait_for_timeout(60)
                    pg.wait_for_timeout(700)
                    pg.evaluate('() => window.__strips.splice(0)')
                    pg.click('.menu-btn')
                    pg.wait_for_timeout(1500)
                    judge(f'{tag}, menu opening at {y}', pg, '#2E6F8E')
                    pg.click('.menu-btn')
                    pg.wait_for_timeout(900)
                    judge(f'{tag}, menu closing at {y}', pg, 'var(--paper)')
                pg.evaluate('() => { window.__strips.splice(0); scrollTo(0, 0); }')
                pg.wait_for_timeout(300)
                if name:  # going home, by the contour
                    pg.click('.topnav .home')
                    pg.wait_for_url(URL)
                    pg.wait_for_timeout(3000)
                    judge(tag + ', going home', pg, 'var(--paper)')
                pg.close()
            c.close()
        b.close()
for line in dict.fromkeys(bad):
    print('  ', line)
print(f'strips: {len(set(bad))} problems in {frames} frames')
sys.exit(bool(bad))
