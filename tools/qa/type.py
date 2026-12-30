"""Checks every word on every page against the text styles in src/styles/text.css: size, weight, face and colour,
on a phone, a tablet and two desktops, in light and dark. Anything else, or anything that changes colour between
screen sizes, is reported. Needs the site served on :8765 (make serve).  Run: python3 tools/qa/type.py"""

import sys
from playwright.sync_api import sync_playwright

PAGES = ['index', 'research', 'about', 'listen', 'contact', 'press', 'privacy', 'accessibility', 'credits']
SIZES = [(390, 844), (820, 1180), (1100, 800), (1440, 900)]
READ = r"""() => {
  const probe = document.createElement('i'); document.body.append(probe);
  const role = {}; for (const v of ['ink', 'ink-2', 'accent', 'on-accent']) { probe.style.color = `var(--${v})`; role[getComputedStyle(probe).color] = v; } probe.remove();
  const out = {}, walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const t = walk.currentNode, e = t.parentElement;
    if (!t.data.trim() || e.closest('script, style, noscript, svg, nav, .skip, .visually-hidden, .field, [hidden], .lt-vol, #lt-trial, .note')) continue;
    const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || !e.getClientRects().length) continue;
    const cls = typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : '', p = e.parentElement;
    const key = p.tagName.toLowerCase() + (typeof p.className === 'string' && p.className ? '.' + p.className.trim().split(/\s+/)[0] : '') + ' > ' + e.tagName.toLowerCase() + cls;
    const face = s.fontFamily.split(',')[0].replace(/"/g, '');
    out[key + ' ' + [role[s.color] || s.color, parseFloat(s.fontSize), Math.round(parseFloat(s.lineHeight) * 10) / 10, s.fontWeight, face].join('|')] =
      { key, color: role[s.color] || s.color, size: parseFloat(s.fontSize), lh: parseFloat(s.lineHeight), weight: +s.fontWeight, face, h1: !!e.closest('h1'), lead: !!e.closest('.statement'), cite: !!e.closest('sup'), code: !!e.closest('code'), serif: !!e.closest('.papers :is(h3, .authors, .venue), .statement'), label: !!e.closest('.tools .name, .lt-form label'),
        home: !!e.closest('.home-page h1'), h2: !!e.closest('.ruled > h2'), onward: !!e.closest('.onward'), link: !!e.closest('a, button'), button: !!e.closest('.btn, .lt-btn'), sentence: e.closest('p, li, figcaption') && !e.closest('a, strong, .lede, .role, .statement, .name, h3') ? t.data.trim().slice(0, 40) : '', text: t.data.trim().slice(0, 40) };
  }
  return Object.values(out);
}"""


def style(t, wide):
    """The name of the style a piece of text is in, or None"""
    s, lh, w, f, c = t['size'], t['lh'], t['weight'], t['face'], t['color']
    if t['serif'] != (f == 'Sourcerer'):
        return None  # the serif is for the research statement and the papers, and only for them
    if t['label'] and (s, lh, w) != (16, 22, 600):
        return None
    if t['home']:
        return 'Question' if w == 400 and c == 'ink' and f == 'Inter' else None
    if t['h1']:
        return 'Title' if w == 600 and c == 'ink' and f == 'Inter' and 40 <= s <= 96 else None
    if t['lead']:
        return 'Research statement' if f == 'Sourcerer' and w == 400 and 22 <= s <= 44 else None
    if t['onward']:
        return 'Next page' if (s, w, c) == (16, 500, 'ink') and abs(lh - 22) < 0.2 else None
    if t['h2']:
        return 'Heading' if w == 600 and c == 'ink' and 28 <= s <= 48 and abs(lh - s) < 0.2 else None
    if t['cite']:
        return 'Citation' if s == 13 and c == 'ink-2' else None
    if t['code']:
        return 'Code' if f == 'Geist Mono' and c == 'ink-2' else None
    if t['button']:
        return 'Button' if (s, w) in ((16, 600), (16, 500)) else None
    body, statement = ((18, 29), (24, 35)) if wide else ((17, 27), (20, 28))
    text = {'ink-2'} | ({'accent'} if t['link'] else set())
    table = [
        ('Statement', statement, {400}, {'Inter'}, {'ink'} | ({'accent'} if t['link'] else set())),
        ('Name', (19, 23), {600}, {'Inter'}, {'ink'}),
        ('Paper title', (21, 28), {700}, {'Sourcerer'}, {'ink'}),
        ('Label', (16, 22), {600}, {'Inter'}, {'ink'}),
        ('Body', body, {400}, {'Inter'}, text),
        ('Name in text', body, {600}, {'Inter'}, {'ink'}),
        ('Detail', (16, 22), {400, 500}, {'Inter', 'Sourcerer'}, text),
        ('Author', (16, 22), {700}, {'Sourcerer'}, {'ink'}),
        ('Small', (14, 21), {400, 500}, {'Inter', 'Sourcerer'}, text),
    ]
    for name, size, weights, faces, colours in table:
        if (s, lh) == size and w in weights and f in faces and c in colours:
            return name
    return None


bad, words, used = [], 0, {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for page in PAGES:
        for scheme in ('light', 'dark'):
            seen = {}
            for w, h in SIZES:
                pg = b.new_page(viewport={'width': w, 'height': h}, color_scheme=scheme, reduced_motion='reduce')
                pg.goto(f'http://localhost:8765/{page}.html')
                pg.wait_for_timeout(200)
                for t in pg.evaluate(READ):
                    words += 1
                    name = style(t, w >= 1000)
                    if name:
                        used[name] = used.get(name, 0) + 1
                    else:
                        bad.append(
                            f"{page} {w}px {scheme}: {t['key']}  {t['size']:g}/{t['lh']:g} {t['weight']} {t['face']} {t['color']}  “{t['text']}”"
                        )
                    if t['sentence'] and t['color'] == 'ink':
                        bad.append(f"{page} {w}px {scheme}: a sentence in white/black, not grey: “{t['sentence']}”")
                    seen.setdefault(t['key'], set()).add(t['color'])
                pg.close()
            bad += [
                f'{page}: {k} changes colour between screens: {sorted(v)}'
                for k, v in seen.items()
                if len(v) > 1 and 'cite' not in k
            ]
    b.close()
for line in dict.fromkeys(bad):
    print('  ', line)
print(f'type: {len(set(bad))} problems in {words} pieces of text; styles in use: ' + ', '.join(sorted(used)))
sys.exit(bool(bad))
