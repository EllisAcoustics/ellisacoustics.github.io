/* ==========================================================================
   ellisacoustics.github.io: shared behaviour
   The theme itself is set by a tiny inline script in each page's <head>, so
   the page never flashes the wrong colours. This file adds the switch, keeps
   the browser bar in step with it, and says hello in the console.
   ========================================================================== */
(() => {
  const root = document.documentElement;
  const modes = [...document.querySelectorAll('.mode')];

  // The browser bar follows the theme, including the visitor's own choice from the switch
  const syncChrome = () => {
    if (window.__paint) window.__paint();      // the browser bar: assets/js/pass.js knows what fills the window
    const mode = window.__theme ? window.__theme() : 'system';
    modes.forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode ? 'true' : 'false'));
    // SVG <animate> colour sequences cannot read CSS variables, so they take the theme's viridis steps here
    const cs = getComputedStyle(root);
    document.querySelectorAll('animate[data-vr]').forEach((a) => a.setAttribute('values', a.dataset.vr.split(';').map((i) => cs.getPropertyValue('--vr' + i).trim()).join(';')));
  };
  modes.forEach((b) => b.addEventListener('click', () => { if (window.__setTheme) window.__setTheme(b.dataset.mode); syncChrome(); }));
  new MutationObserver(syncChrome).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  // Paper is white: a page printed from dark mode prints in light mode
  let shown = null;
  addEventListener('beforeprint', () => { if (shown) return; shown = root.getAttribute('data-theme'); root.setAttribute('data-theme', 'light'); syncChrome(); });
  addEventListener('afterprint', () => { if (shown) root.setAttribute('data-theme', shown); shown = null; });
  // Light or dark, chosen on another page or in another tab: this one follows
  const follow = () => { let t = null; try { t = localStorage.getItem('theme'); } catch (e) {} if (window.__setTheme && (t || 'system') !== window.__theme()) window.__setTheme(t); syncChrome(); };
  addEventListener('storage', (e) => { if (e.key === 'theme' || e.key === null) follow(); }); addEventListener('pageshow', (e) => { if (e.persisted) follow(); });
  syncChrome();

  // Menu: five sheets in the logo's colours drop over the page, then the links rise into place. It closes on Escape, with
  // its button, or by following a link; meanwhile the page behind can't be reached.
  const menu = document.querySelector('.menu-btn');
  if (menu) {
    const nav = menu.closest('nav'), links = nav.querySelector('.links');
    const drop = document.createElement('div'); drop.className = 'drop'; drop.setAttribute('aria-hidden', 'true');
    drop.innerHTML = [['#FDE725', 0], ['#8FD14A', .08], ['#22A884', .145], ['#3C3776', .345], ['#2E6F8E', .48]].map(([c, d]) => `<i style="--s:${c};--d:${d}s"></i>`).join('');
    drop.hidden = true; nav.parentNode.insertBefore(drop, nav);
    // The sheets lie over the window wherever the page is scrolled to, and go away once they have lifted
    let away; const past = () => parseFloat(getComputedStyle(root).getPropertyValue('--past')) || 0;
    const cover = () => {
      clearTimeout(away); drop.hidden = false; drop.style.top = drop.style.left = '0px';
      const r = drop.getBoundingClientRect(); drop.style.top = -r.top - past() + 'px'; drop.style.left = -r.left + 'px';
    };
    // What the scroll bar takes from the page's width, to a fraction of a pixel (innerWidth and clientWidth are rounded, which
    // shows when the page is zoomed). Nothing, where it floats over the page or the page fits the window
    const gutter = () => {
      const width = () => document.body.getBoundingClientRect().width, was = root.style.overflowY;
      root.style.overflowY = 'auto'; const kept = width(); root.style.overflowY = 'hidden'; const without = width(); root.style.overflowY = was; return without - kept;
    };
    links.querySelectorAll('.set').forEach((set, g) => set.querySelectorAll('.set-h, a, button').forEach((e, i) => { e.classList.add('up'); e.style.setProperty('--i', i + g * 2); }));
    const behind = [...document.querySelectorAll('main, footer, .skip')];
    const isOpen = () => menu.getAttribute('aria-expanded') === 'true';
    const set = (open) => {
      if (open === isOpen()) return;
      root.style.setProperty('--bar-w', open ? gutter() + 'px' : '0px');      // nothing shifts when the scroll bar goes
      menu.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) { cover(); drop.offsetHeight; } else away = setTimeout(() => { drop.hidden = true; }, 520);
      nav.classList.toggle('open', open); drop.classList.toggle('open', open); root.classList.toggle('menu-open', open);
      behind.forEach((e) => { e.inert = open; });
      if (open) links.scrollTop = 0; else if (links.contains(document.activeElement)) menu.focus({ preventScroll: true });
      syncChrome();
    };
    menu.addEventListener('click', () => set(!isOpen()));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { set(false); menu.focus(); } });
    links.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a && (a.download || a.protocol === 'mailto:' || a.pathname === location.pathname)) set(false); });
    // The window may change size, and with it where the page is scrolled to, while the menu is open
    const fit = () => { if (isOpen()) { root.style.setProperty('--bar-w', gutter() + 'px'); cover(); } };
    addEventListener('resize', fit); addEventListener('scroll', () => { if (isOpen()) cover(); }, { passive: true });
    // Left through the menu: the browser may show this page again on the way back, and then the menu is simply shut
    // The same when the contour is pressed on Home with the menu open: it is shut behind the colour (pass.js)
    const shut = () => { if (drop.hidden) return; root.classList.add('at-once'); set(false); clearTimeout(away); drop.hidden = true; void nav.offsetWidth; root.classList.remove('at-once'); };
    addEventListener('pagehide', shut); addEventListener('contour:home', shut);
  }

  // The bar: once the top of the page is out of sight, scrolling back up brings the navigation down with you, showing the
  // section you are in (press it for the others) and the page that comes next on the way to Contact
  const bar = document.querySelector('.topnav'), page = location.pathname.replace(/\.html$/, '').slice(1);
  if (bar && page && page !== 'index') {
    const parts = [...document.querySelectorAll('[data-bar]')], title = document.querySelector('h1').textContent.trim();
    const where = document.createElement('div'); where.className = 'where-am';
    const words = (t) => { const [long, short] = t.split('|'); return `<span class="long">${long}</span>` + (short ? `<span class="short">${short}</span>` : ''); };
    if (parts.length > 1) {
      where.innerHTML = '<button type="button" aria-expanded="false" aria-controls="page-parts"><span></span><svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M1.5 4l4.5 4.5L10.5 4"/></svg></button><ul id="page-parts" hidden>' +
        parts.map((p) => `<li><a href="#${p.id}">${p.dataset.bar.split('|')[0]}</a></li>`).join('') + '</ul>';
    } else where.innerHTML = `<span>${title}</span>`;
    bar.querySelector('.home').after(where);
    const next = { research: ['about', 'About'], about: ['listen', 'Listen'], listen: ['contact', 'Contact'] }[page];
    if (next) where.insertAdjacentHTML('afterend', `<a class="up-next" href="${next[0]}" aria-label="Next page: ${next[1]}">${next[1]}<svg class="ne" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M1.5 10.5L10.5 1.5M3 1.5h7.5V9"/></svg></a>`);
    const button = where.querySelector('button'), list = where.querySelector('ul');
    const unfold = (on) => { if (button) { button.setAttribute('aria-expanded', on ? 'true' : 'false'); list.hidden = !on; } };
    if (button) {
      button.addEventListener('click', () => unfold(list.hidden));
      list.addEventListener('click', () => unfold(false));
      document.addEventListener('pointerdown', (e) => { if (!where.contains(e.target)) unfold(false); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !list.hidden) { unfold(false); button.focus(); } });
      where.addEventListener('focusout', (e) => { if (e.relatedTarget && !where.contains(e.relatedTarget)) unfold(false); });
    }
    let last = scrollY, turn = last, rising = false, now;
    const label = () => {
      if (!button) return;
      const here = scrollY > 170 && scrollY + innerHeight >= root.scrollHeight - 2 ? parts[parts.length - 1] : parts.filter((p) => p.getBoundingClientRect().top < 130).pop();      // the last section can be too short to reach the top
      if (here === now && button.firstChild.childNodes.length) return; now = here;
      button.firstChild.innerHTML = words(here ? here.dataset.bar : title);
      list.querySelectorAll('a').forEach((a, i) => { if (parts[i] === here) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    };
    const moved = () => {
      const y = Math.max(0, Math.min(scrollY, root.scrollHeight - innerHeight));
      if (root.classList.contains('menu-open')) { last = turn = y; return; }
      if (y === last) return;
      const up = y < last; if (up !== rising) { turn = last; rising = up; }
      if (y <= 6) { bar.classList.remove('bar', 'show'); unfold(false); }
      else if (y > 170 && !bar.classList.contains('bar')) { bar.style.transition = 'none'; bar.classList.add('bar'); void bar.offsetTop; bar.style.transition = ''; }
      if (bar.classList.contains('bar')) {
        if (up && turn - y > 8) bar.classList.add('show');
        else if (!up && y - turn > 8 && y > 170) { bar.classList.remove('show'); unfold(false); }      // near the top it stays: its place on the page is still in view, and would be empty
        label();
      }
      last = y;
    };
    addEventListener('scroll', moved, { passive: true }); addEventListener('resize', label); label();
    bar.addEventListener('focusin', (e) => { if (bar.classList.contains('bar') && e.target.matches(':focus-visible')) bar.classList.add('show'); });
  }

  // Pages start loading the moment a link is hovered, pressed or focused; and once this page has settled, so do the pages in
  // the menu, one after another. By the time a link is followed its page is usually here (fetching: assets/js/pass.js).
  const PAGE = /^\/(index|research|about|contact|press|listen|privacy|accessibility|credits)?(\.html)?$/;
  const warm = (a) => { if (a && window.__fetch && a.origin === location.origin && PAGE.test(a.pathname) && a.pathname !== location.pathname) return window.__fetch(a.href); };
  ['pointerover', 'touchstart', 'focusin'].forEach((t) => document.addEventListener(t, (e) => warm(e.target.closest && e.target.closest('a[href]')), { passive: true, capture: true }));
  const net = navigator.connection || {};
  if (page !== 'listen' && !net.saveData && !/2g/.test(net.effectiveType || '')) {      // never beside the listening test's own sounds, or on a connection that is being spared
    const rest = async () => { for (const a of document.querySelectorAll('.topnav .home, .topnav .links .main a')) await warm(a); };
    addEventListener('load', () => setTimeout(rest, 1200));
  }

  // Even line lengths: no wrapped line of text is shorter than 80% of the longest line in its block
  // (in a paragraph of more than six lines, its last line). CSS text-wrap: balance does most of this;
  // browsers stop balancing after about six lines and are sometimes loose, so a block that still fails
  // gets the measure (and, if need be, a hair of word spacing) that evens it out. Trial widths are laid
  // out on a hidden copy in an isolated sandbox, so the page itself never reflows while searching, and
  // a block only changes its number of lines when it is well below the screen (no visible shift).
  // Screen only: the printed CV keeps its own measure.
  const SEL = 'h1, h2, h3, h4';   // headings only: body text fills its column
  let painted = false;   // before the first paint a block may change its number of lines; after it, only off screen
  const lineWidths = (el) => {
    const rg = document.createRange(); rg.selectNodeContents(el);
    const L = [];
    for (const q of rg.getClientRects()) {
      if (q.width < 0.5 || q.height < 4) continue;
      const k = q.top + q.height / 2, l = L.find((x) => Math.abs(x.k - k) < q.height * 0.45);
      if (!l) L.push({ k, a: q.left, b: q.right }); else { l.a = Math.min(l.a, q.left); l.b = Math.max(l.b, q.right); }
    }
    return L.sort((x, y) => x.k - y.k).map((x) => x.b - x.a);
  };
  const ratio = (ws) => (ws.length < 2 ? 1 : (ws.length > 6 ? ws[ws.length - 1] : Math.min(...ws)) / Math.max(...ws));
  const even = (ws) => ratio(ws) >= 0.8;
  const flowsText = (el) => {
    if (el.closest('svg, nav, .no-bal')) return false;
    const cs = getComputedStyle(el);
    if (cs.display.startsWith('inline') || cs.whiteSpace === 'nowrap') return false;
    if (parseFloat(cs.borderLeftWidth) > 0 || !/rgba\(.*, 0\)|transparent/.test(cs.backgroundColor)) return false;   // boxes keep their size
    return [...el.children].every((c) => c.tagName === 'BR' || getComputedStyle(c).display.startsWith('inline'));
  };
  const TYPE = ['font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch', 'font-variant', 'font-feature-settings',
    'font-variation-settings', 'font-optical-sizing', 'font-kerning', 'line-height', 'letter-spacing', 'word-spacing', 'text-transform',
    'hyphens', '-webkit-hyphens', 'white-space', 'vertical-align', 'padding-left', 'padding-right', 'margin-left', 'margin-right', 'display'];
  let box;
  const sandbox = () => {
    if (!box) {
      box = document.createElement('div'); box.setAttribute('aria-hidden', 'true');
      box.style.cssText = 'position:fixed;left:-10000px;top:0;width:0;height:0;overflow:hidden;visibility:hidden;contain:strict;pointer-events:none';
      document.body.appendChild(box);
    }
    return box;
  };
  const copyOf = (el) => {   // a typographically identical copy, every inline run carrying its own computed type
    const c = el.cloneNode(true), src = [el, ...el.querySelectorAll('*')], dst = [c, ...c.querySelectorAll('*')];
    src.forEach((s, i) => { const cs = getComputedStyle(s), d = dst[i]; d.removeAttribute('id'); d.removeAttribute('class');
      TYPE.forEach((k) => d.style.setProperty(k, cs.getPropertyValue(k))); });
    c.style.cssText += ';position:absolute;left:0;top:0;margin:0;padding:0;border:0;box-sizing:content-box;text-wrap:wrap;max-width:none;display:block';
    sandbox().appendChild(c);
    return c;
  };
  const search = (el, ws, mayReflow) => {
    const n = ws.length, cs = getComputedStyle(el);
    const C = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const c = copyOf(el);
    const at = (t) => { c.style.width = t + 'px'; return lineWidths(c); };
    let best = { r: ratio(at(C)), t: 0, sp: 0 };
    const counts = mayReflow ? [n, n - 1, n + 1] : [n];   // near the screen, the number of lines never changes
    for (const sp of [0, 0.05, -0.03, 0.1]) {             // width first; then a hair of word spacing (about a pixel) moves one word across a break
      c.style.wordSpacing = sp ? sp + 'em' : cs.wordSpacing;
      for (const m of counts) {
        if (m < 2) continue;
        const floor = C * (m > n ? 0.8 : 0.6);            // never pinch the column much narrower than its layout
        let lo = floor, hi = C;                           // narrowest measure that still fits m lines
        if (at(hi).length > m) continue;
        while (hi - lo > 1.5) { const mid = (lo + hi) / 2; if (at(mid).length <= m) hi = mid; else lo = mid; }
        for (let i = 0; i < 10; i++) {                    // and a range of wider ones, keeping the most even
          const t = hi + (C - hi) * i / 10, w = at(t);
          if (w.length === m && ratio(w) > best.r + 0.005) best = { r: ratio(w), t, sp };
        }
        if (best.r >= 0.8) break;
      }
      if (best.r >= 0.8) break;
    }
    c.remove();
    if (!best.t) return null;
    const pad = cs.boxSizing === 'border-box' ? parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) : 0;
    return { w: best.t + pad, sp: best.sp, center: cs.textAlign === 'center' };
  };
  const apply = (el, res) => {
    el.classList.toggle('bal', !!res); el.classList.toggle('bal-c', !!(res && res.center));
    if (res) el.style.setProperty('--bal-w', res.w + 'px'); else el.style.removeProperty('--bal-w');
    el.style.wordSpacing = res && res.sp ? res.sp + 'em' : '';
  };
  const balance = (el) => {
    apply(el, null);
    if (!el.offsetWidth || !flowsText(el)) return;
    const ws = lineWidths(el);
    if (even(ws)) return;
    apply(el, search(el, ws, !painted || el.getBoundingClientRect().top > innerHeight + 200));
  };
  if (matchMedia('screen').matches) {
    // one pass over the page in idle time once fonts are in, reading in batches and writing in batches;
    // hidden text (drawers, pop-ups) is balanced when it is first shown
    const idle = window.requestIdleCallback || ((f) => setTimeout(() => f({ timeRemaining: () => 8 }), 1));
    const io = 'IntersectionObserver' in window && new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); balance(e.target); } }));
    let first = true;
    const run = () => {
      const all = [...document.querySelectorAll(SEL)].filter((e) => !e.closest('[data-nobal]'));
      all.forEach((el) => { if (el.classList.contains('bal')) apply(el, null); });
      const queue = [];
      all.forEach((el) => {                                // one read pass: which blocks need help
        if (!el.offsetWidth) { if (io) io.observe(el); return; }
        if (!flowsText(el)) return;
        const r = el.getBoundingClientRect();
        if (first && r.top < innerHeight && r.bottom > 0) return;   // on screen at load: done before first paint, or left to the browser (never a visible shift)
        const ws = lineWidths(el);
        if (!even(ws)) queue.push([el, ws, r.top > innerHeight + 200]);
      });
      const step = (d) => {
        const done = [];
        while (queue.length && (d.timeRemaining() > 4 || !done.length)) { const [el, ws, far] = queue.shift(); done.push([el, search(el, ws, far)]); }
        done.forEach(([el, res]) => apply(el, res));       // writes together, after the reads
        if (queue.length) idle(step);
      };
      if (queue.length) idle(step);
      first = false;
    };
    // Text on screen at load is balanced right now, before the first paint, if the fonts are already in
    // (they are preloaded); otherwise it keeps the browser's balancing so nothing moves after it is drawn.
    if (!document.fonts || document.fonts.status === 'loaded') {
      document.querySelectorAll(SEL).forEach((el) => { if (el.closest('[data-nobal]')) return;
        if (!el.offsetWidth) return;
        const r = el.getBoundingClientRect();
        if (r.top < innerHeight && r.bottom > 0) balance(el);
      });
    }
    requestAnimationFrame(() => { painted = true; });
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => idle(run));
    let lastW = innerWidth, t;
    addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (innerWidth !== lastW) { lastW = innerWidth; run(); } }, 150); });
    window.__balance = balance;   // for text that is swapped in later
  }

  // The illustrated machines spin their fans, rotors and wheels with SVG animation, which CSS cannot pause;
  // visitors who ask for less motion get them still.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) document.querySelectorAll('svg.craft').forEach((v) => v.pauseAnimations && v.pauseAnimations());

  // Tile labels show on hover only, one at a time, and never stay pinned open.
  // On touch screens a tap stands in for hover: that tile's label shows alone, then fades by itself.
  const TILES = '.itile, .vol-tile, .org-tile, .icon-tile, .int';
  let tapT;
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const t = e.target.closest && e.target.closest(TILES);
    document.querySelectorAll('.tap-hover').forEach((x) => { if (x !== t) x.classList.remove('tap-hover'); });
    clearTimeout(tapT);
    if (t) { t.classList.add('tap-hover'); tapT = setTimeout(() => t.classList.remove('tap-hover'), 2500); }
  }, { passive: true });

  // For the developers who open the console
  try {
    console.log(
      '%c▁▂▃▅▇█▇▅▃▂▁▂▃▅▇▅▃▂▁  Max Ellis · psychoacoustics\n%cHand-built: no frameworks, no trackers, no cookies.\nLooking for someone who can hear the future? ellisacoustics.github.io/contact',
      'font: 600 13px ui-monospace, monospace; color: #3FAE3A',
      'font: 12px ui-monospace, monospace; color: inherit'
    );
  } catch (e) {}
})();
