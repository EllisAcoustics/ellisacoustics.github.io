/* ==========================================================================
   Between pages: the contour takes shape in the middle of the empty page, then
   shrinks into its place in the corner while the colour behind it slides off the page: upwards, or,
   going home, downwards. The page itself is already where it stays. Each page has its own colour,
   one from each layer of the contour, and its own way of taking shape:
     Research  a heavy drop falls, lands, spreads and bounces up again
     About     the layers turn, one against the next, until they line up
     Listen    two deep beats go through it from the centre outwards, and it grows with each
     Contact   two drops meet in the middle, become one, and wobble
     Home, and the small pages   vibrating like the skin of a drum
   Runs straight after <body> opens, so nothing shows before it, however the page was reached.
   Not played for less motion, the back button, reloads and links to a section. Pressing the
   contour on Home plays Home's again, on the page that is already there.
   By design it is always seen to its end: until then clicks, taps, keys and scrolling do nothing,
   and the same goes for the opening on Home.
   ========================================================================== */
(() => {
  const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)');
  const PACE = parseFloat(getComputedStyle(root).getPropertyValue('--pace')) || 1;      // how fast it all plays: set in system.css
  const HOMES = /^\/(index(\.html)?)?$/, HOME = HOMES.test(location.pathname);

  // The five layers, measured outwards from the yellow centre every 5 degrees
  const C = [38.77, 35.72], R = [[56.65,55.75,54.58,53.22,51.77,50.33,48.99,47.88,47.07,46.62,46.53,46.77,47.28,47.95,48.71,49.46,50.15,50.7,51.08,51.27,51.23,50.98,50.52,49.88,49.08,48.17,47.16,46.11,45.04,43.98,42.95,41.96,41.01,40.12,39.28,38.49,37.74,37.03,36.35,35.71,35.09,34.5,33.94,33.42,32.93,32.5,32.12,31.81,31.58,31.44,31.42,31.52,31.76,32.16,32.76,33.57,34.6,35.89,37.43,39.23,41.24,43.43,45.72,48.02,50.24,52.28,54.04,55.49,56.55,57.19,57.41,57.22], [41.73,41.26,40.63,39.88,39.06,38.23,37.46,36.79,36.27,35.93,35.78,35.81,35.99,36.28,36.63,37,37.34,37.63,37.83,37.93,37.92,37.78,37.53,37.17,36.7,36.16,35.54,34.88,34.18,33.46,32.74,32.02,31.32,30.63,29.97,29.33,28.72,28.14,27.59,27.07,26.58,26.13,25.72,25.35,25.03,24.75,24.54,24.39,24.31,24.3,24.38,24.56,24.84,25.24,25.77,26.43,27.23,28.18,29.27,30.49,31.83,33.23,34.68,36.11,37.48,38.74,39.84,40.74,41.43,41.86,42.06,42.01], [28.2,27.99,27.69,27.33,26.94,26.53,26.13,25.78,25.48,25.27,25.13,25.08,25.11,25.19,25.3,25.44,25.58,25.7,25.79,25.83,25.83,25.76,25.64,25.46,25.22,24.93,24.6,24.23,23.82,23.4,22.95,22.5,22.05,21.59,21.14,20.71,20.28,19.88,19.5,19.14,18.81,18.51,18.24,18.01,17.82,17.67,17.56,17.5,17.5,17.55,17.65,17.83,18.07,18.38,18.76,19.22,19.76,20.37,21.05,21.78,22.56,23.37,24.18,24.97,25.72,26.41,27.01,27.51,27.9,28.16,28.29,28.3], [15.93,15.85,15.75,15.61,15.46,15.3,15.15,15,14.88,14.77,14.7,14.65,14.63,14.63,14.65,14.68,14.72,14.76,14.8,14.82,14.83,14.82,14.79,14.73,14.65,14.55,14.43,14.28,14.11,13.93,13.73,13.53,13.31,13.09,12.87,12.65,12.43,12.22,12.02,11.83,11.66,11.51,11.37,11.25,11.16,11.09,11.05,11.04,11.05,11.1,11.17,11.28,11.42,11.6,11.81,12.05,12.32,12.62,12.94,13.27,13.61,13.96,14.3,14.63,14.94,15.21,15.45,15.65,15.8,15.91,15.96,15.97], [5.66,5.62,5.58,5.53,5.49,5.45,5.41,5.37,5.35,5.33,5.31,5.31,5.31,5.32,5.33,5.36,5.39,5.42,5.46,5.5,5.55,5.59,5.63,5.67,5.71,5.74,5.77,5.79,5.8,5.81,5.81,5.8,5.79,5.77,5.74,5.71,5.68,5.64,5.6,5.56,5.52,5.48,5.44,5.41,5.38,5.36,5.34,5.33,5.33,5.33,5.34,5.36,5.38,5.41,5.45,5.49,5.53,5.57,5.61,5.65,5.69,5.73,5.76,5.78,5.8,5.81,5.81,5.8,5.79,5.77,5.74,5.7]];
  const N = R[0].length;
  // a smooth closed curve: the radius at each angle, then turned, moved and squashed
  const shape = (radius, turn = 0, x = C[0], y = C[1], wide = 1, tall = 1) => {
    const pts = [], f = (v) => v.toFixed(2); let d = '';
    for (let k = 0; k < N; k++) { const a = 2 * Math.PI * k / N, r = radius(k, a); pts.push([x + r * Math.cos(a + turn) * wide, y + r * Math.sin(a + turn) * tall]); }
    for (let k = 0; k < N; k++) {
      const p0 = pts[(k + N - 1) % N], p1 = pts[k], p2 = pts[(k + 1) % N], p3 = pts[(k + 2) % N];
      if (!k) d = `M${f(p1[0])} ${f(p1[1])}`;
      d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
    }
    return d + 'Z';
  };

  window.__contour = { C, R };      // the Research page draws the same contour on its circumplex

  const name = (path) => HOMES.test(path) ? 'index' : (path.match(/(\w+)(\.html)?\/?$/) || [])[1], PAGE = name(location.pathname);
  const COLOURS = ['#3C3776', '#2E6F8E', '#22A884', '#8FD14A', '#FDE725'];      // the contour's layers, from the outside in
  const GROUND = { research: 0, index: 1, about: 2, listen: 3, contact: 4, press: 0, privacy: 2, accessibility: 3, credits: 4 };
  // A phone's browser bar takes the colour of whatever fills the window: this colour, the menu's blue, or the page
  const bars = [...document.querySelectorAll('meta[name="theme-color"]')]; let ground = null;
  const paint = window.__paint = () => { const c = ground || (root.classList.contains('menu-open') ? '#2E6F8E' : root.dataset.theme === 'dark' ? '#0B0B0C' : '#FFFFFF'); bars.forEach((m) => { m.content = c; }); };
  const tint = (page) => { ground = COLOURS[GROUND[page] ?? 1]; root.style.setProperty('--ground', ground); paint(); };
  const untint = () => { ground = null; paint(); };

  /* ---------- Seen to the end: while an animation plays, nothing on the page can be pressed, typed at or scrolled. Left alone are the
     browser's own shortcuts, Escape, zooming and the right button. Returns what sets the page free again ---------- */
  const lock = () => {
    let down = false, held = true; const opts = { capture: true, passive: false };
    const stop = (e) => {
      if (e.type === 'keydown' ? e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape' || /^F\d+$/.test(e.key) : e.type === 'wheel' ? e.ctrlKey : e.touches ? e.touches.length > 1 : e.button === 2) return;
      if (/^(pointer|mouse)down|^touchstart/.test(e.type)) down = true; else if (/^(pointer|mouse)up|^touchend/.test(e.type)) down = false;
      if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation();
    };
    const kinds = ['wheel', 'touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'auxclick', 'dblclick', 'keydown'];
    const back = () => { if (scrollY || scrollX) scrollTo({ top: 0, left: 0, behavior: 'instant' }); };      // by the scroll bar, say
    kinds.forEach((k) => addEventListener(k, stop, opts)); addEventListener('scroll', back);
    return () => {
      if (!held) return; held = false;
      kinds.forEach((k) => removeEventListener(k, stop, opts)); removeEventListener('scroll', back);
      if (!down) return;      // still pressed as it ends: letting go must not press what has just been uncovered
      const last = (e) => { e.preventDefault(); e.stopImmediatePropagation(); }, enough = () => removeEventListener('click', last, true); addEventListener('click', last, true);
      addEventListener('pointerup', () => setTimeout(enough, 60), { capture: true, once: true }); setTimeout(enough, 1000);
    };
  };

  /* ---------- Fetching: the browser keeps what it is given for ten minutes, so a page fetched here opens at once ---------- */
  const had = new Map();      // address: { at, page: a promise that is kept once all of it is here }
  window.__fetch = (href) => {
    const url = href.split('#')[0], old = had.get(url); if (old && Date.now() - old.at < 540000) return old.page;
    const stop = new AbortController(), one = { at: Date.now(), stop, page: null };
    one.page = fetch(url, { signal: stop.signal, priority: 'low' }).then((r) => { if (!r.ok) throw 0; return r.text(); }).then(() => { one.done = true; return true; }).catch(() => { had.delete(url); return false; });
    had.set(url, one); return one.page;
  };

  /* ---------- Leaving: the next page's colour covers this one, but only once the next page is here. If it is slow to come,
     this page stays in view and the browser shows that it is loading, instead of a blank colour ---------- */
  let trip = null;      // the page being gone to
  const stay = () => { if (!trip) return; trip.timers.forEach(clearTimeout); trip = null; if (root.classList.contains('leaving')) { root.classList.remove('leaving'); untint(); } };
  addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (HOME && a.origin === location.origin && !a.target && !a.download && !a.hash && HOMES.test(a.pathname)) { e.preventDefault(); stay(); again(a, a.matches(':focus-visible')); return; }      // home already
    if (still.matches) return;
    if (a.origin !== location.origin || a.target || a.download || a.hash || a.dataset.section || a.pathname === location.pathname || /\.\w+$/.test(a.pathname)) return;
    e.preventDefault(); if (trip && trip.href === a.href) return;      // pressed twice: already on its way
    stay(); const t = trip = { href: a.href, timers: [] }, later = (f, ms) => t.timers.push(setTimeout(f, ms));      // changed their mind: only the last link pressed counts
    const go = (here) => {
      if (trip !== t || t.gone) return; t.gone = true;
      if (!here) { const f = had.get(t.href); if (f && !f.done) f.stop.abort(); trip = null; location.href = t.href; return; }
      tint(name(a.pathname)); root.classList.add('leaving');
      later(() => { location.href = t.href; }, 170 / PACE);
      later(stay, 2700);      // it never came after all: this page comes back
    };
    window.__fetch(t.href).then(go); later(() => go(false), 160);
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') stay(); });      // Escape stops the browser loading the next page, so this one comes back
  // The browser may keep this page and show it again on the way back: it is put away as it should be found
  addEventListener('pagehide', stay); addEventListener('pageshow', (e) => { if (e.persisted) stay(); });

  /* ---------- Home, pressed on Home: nothing is loaded again. The colour covers the page, which goes back to its top behind it ---------- */
  let playing = false;      // between the press and the end
  const top = () => { dispatchEvent(new Event('contour:home')); scrollTo({ top: 0, left: 0, behavior: 'instant' }); };      // site.js shuts the menu
  const again = (link, keys) => {
    if (playing) return;
    if (still.matches) { top(); return; }
    playing = true; tint(PAGE); root.classList.add('leaving'); const free = lock();
    setTimeout(() => { top(); arrive(free, () => { if (keys) link.focus({ preventScroll: true }); }); root.classList.remove('leaving'); }, 190 / PACE);
  };

  /* ---------- Arriving ---------- */
  const arrive = (free = lock(), after) => {
    playing = true;
    const box = document.createElement('div'); box.className = 'pass'; box.setAttribute('aria-hidden', 'true');
    // five layers, over the two drops that meet on Contact
    box.innerHTML = `<i></i><b></b><svg viewBox="0 0 95.77 86.87">${COLOURS.slice(1, 3).concat(COLOURS).map((c) => `<path fill="${c}"/>`).join('')}</svg>`;
    tint(PAGE); document.body.append(box); root.classList.add('arriving'); root.classList.toggle('to-home', HOME);
    const svg = box.lastChild, spot = svg.previousSibling, drops = [...svg.children], fills = drops.splice(2);
    const out = (x) => 1 - Math.pow(1 - x, 3), clamp = (x) => Math.max(0, Math.min(1, x)), part = (t, from, long) => clamp((t - from) / long);
    const spring = (x) => out(x) * (1 + .22 * Math.sin(Math.PI * x) * (1 - x));
    const set = (p, o) => { for (const k in o) p.setAttribute(k, o[k]); };
    let far, high;      // where the drops start: inside the window, and above it
    const size = () => { const unit = spot.getBoundingClientRect().width / 95.77; far = Math.min(125, innerWidth / 2 / unit - 26); high = innerHeight * .46 / unit + 44; }; size();
    // Something soft, let go: it swings about its resting shape, less each time. t since it was let go, how long a swing takes, how fast it dies away
    const swing = (t, long, fade) => t < 0 ? 1 : Math.exp(-t / fade) * Math.cos(2 * Math.PI * t / long), kick = (t, long, fade) => t < 0 ? 0 : Math.exp(-t / fade) * Math.sin(2 * Math.PI * t / long);
    const smooth = (x) => x * x * (3 - 2 * x), MEAN = R.map((r) => r.reduce((a, b) => a + b) / N), round = (i, k, m) => MEAN[i] + (R[i][k] - MEAN[i]) * m;      // from a ball (m 0) to the contour (m 1)
    /* Each look: when it sets off for its corner, when it has come to rest (the wobble carries on as it travels), and what layer i (0 the outermost, 4 the yellow centre) looks like t milliseconds in.
       All of them end on exactly the same contour. */
    const LOOKS = {
      drum: [600, 640, (t, i) => {
        const calm = Math.pow(1 - part(t, 0, 640), 1.6), size = spring(part(t, (4 - i) * 52, 400));
        set(fills[i], { d: shape((k, a) => R[i][k] * size * (1 + calm * (.2 * Math.cos(3 * a - t / 75 + i) + .11 * Math.cos(5 * a + t / 52)))) });
      }],
      research: [840, 1460, (t, i) => {
        const LAND = 270, u = t - LAND, lag = (4 - i) * 13, own = part(t - lag, 0, LAND), late = u - lag, rest = 1 - smooth(part(t, 1160, 300)), x = part(t, 0, LAND), fall = Math.sqrt(x * (.3 + .7 * x));
        const squash = late < 0 ? -.34 * own * own : (-.34 * swing(late, 330, 240) + .92 * kick(late, 330, 240)) * rest, wide = squash > 0 ? 1 + squash : 1 / (1 - squash), tall = 1 / wide;
        const size = .7 + .3 * spring(part(t, LAND, 380)), sink = i * (u < 0 ? -1.6 * fall * fall : (-1.6 * swing(u, 330, 260) + 4.2 * kick(u, 330, 260)) * rest);      // the heavy middle hangs back as it falls, and goes on sinking when it lands
        const y = C[1] - high * (1 - fall * fall) + (1 - tall) * 34 * size + sink, ramp = part(u, 0, 110) * rest, m = smooth(part(u, 90, 460));
        const w3 = .13 * swing(late - 60, 260, 270) * ramp, w4 = .07 * swing(late - 90, 200, 240) * ramp;
        set(fills[i], { d: shape((k, a) => round(i, k, m) * size * (1 + w3 * Math.cos(3 * a + .5) + w4 * Math.cos(4 * a - .7)), 0, C[0], y, wide, tall) });
      }],
      about: [720, 760, (t, i) => {
        const size = spring(part(t, (4 - i) * 22, 260)), x = part(t, 40 + (4 - i) * 14, 640), home = x * x * (3 - 2 * x);
        set(fills[i], { d: shape((k) => R[i][k] * size, (i % 2 ? -1 : 1) * (3.3 - i * .25) * (1 - home)) });
      }],
      listen: [860, 1440, (t, i) => {
        const rest = 1 - smooth(part(t, 1140, 300)), late = (4 - i) * 30, beats = [60, 430], m = smooth(part(t, 430, 420));
        let size = 0, ripple = [0, 0, 0];
        beats.forEach((at, n) => {      // each beat reaches the outer layers a little after the centre
          const u = t - at - late; if (u < 0) return;
          size += (n ? .4 : .6) * (1 - swing(u, 300, 150) * (1 - part(u, 700, 300)));
          [[2, 310, .16], [3, 250, .12], [4, 200, .075]].forEach(([, long, big], q) => { ripple[q] += big * (n ? 1.15 : 1) * swing(u - 50, long, 290) * part(u, 0, 80) * rest; });
        });
        set(fills[i], { d: size > 0 ? shape((k, a) => round(i, k, m) * size * (1 + ripple[0] * Math.cos(2 * a + .8) + ripple[1] * Math.cos(3 * a - .4) + ripple[2] * Math.cos(4 * a + 1.7))) : '' });
      }],
      contact: [880, 1480, (t, i) => {
        const HIT = 270, x = part(t, 0, HIT), u = t - HIT, rest = 1 - smooth(part(t, 1180, 300));
        if (i < 2) {      // the two drops, speeding up and drawn out as they near each other
          const r = 12 * out(part(t, 0, 130)) * (1 - part(u, 30, 110)), long = 1 + .5 * x * x, thin = 1 - .2 * x * x;
          set(drops[i], { d: r > 0 ? shape((k, a) => r / Math.hypot(Math.cos(a) / long, Math.sin(a) / thin), 0, C[0] + (i ? 1 : -1) * (7 + far * (1 - x * x)), C[1]) : '' });
        }
        // one drop now: it is flung out sideways, pulls back in and stands up, and so on, with a smaller, quicker shiver on top
        const late = u - (4 - i) * 20, size = u < -26 ? 0 : spring(part(t, HIT - 26 + (4 - i) * 14, 330)), e = (.52 * swing(late, 340, 300) + .08 * swing(late, 180, 200)) * rest, wide = e > 0 ? 1 + e : 1 / (1 - e);
        const w3 = .13 * swing(late - 30, 250, 300) * part(u, 0, 90) * rest, w4 = .06 * swing(late - 60, 190, 280) * part(u, 0, 120) * rest, sway = (i + 1) * 2.1 * Math.sin(2 * Math.PI * u / 340) * Math.exp(-Math.max(0, u) / 300) * part(u, 0, 60) * rest;
        set(fills[i], { d: size > 0 ? shape((k, a) => round(i, k, smooth(part(u, 80, 480))) * size * (1 + w3 * Math.cos(3 * a) + w4 * Math.cos(4 * a + .6)), 0, C[0] + sway, C[1], wide, 1 / wide) : '' });
      }],
    };
    const [GO, FORM, look] = LOOKS[PAGE] || LOOKS.drum;
    const draw = (t) => { for (let i = 0; i < 5; i++) look(Math.min(t, FORM), i); };

    let start = 0, formed = false, sent = false, over = false, was = ''; const timers = [];
    const end = () => {
      if (over) return; over = true; playing = false; timers.forEach(clearTimeout);
      box.remove(); untint(); root.classList.remove('arriving', 'shown', 'landing', 'landed', 'to-home');
      removeEventListener('pagehide', end); removeEventListener('resize', size); free(); if (after) after();
    };
    // It is laid out in its corner, on the page's own logo, and drawn from the middle (.pass b): however the window or the page
    // changes on the way, it lands exactly there
    const place = () => {
      const mark = document.querySelector('.topnav .logo-mark'); if (!mark) return false;
      const on = box.getBoundingClientRect(), from = spot.getBoundingClientRect(), to = mark.getBoundingClientRect(), now = [to.left - on.left, to.top - on.top, to.width, from.left - to.left, from.top - to.top, from.width / to.width];
      if (now.join() !== was) {
        was = now.join(); const [x, y, w, dx, dy, s] = now;
        Object.assign(svg.style, { left: x + 'px', top: y + 'px', width: w + 'px' }); svg.style.setProperty('--from', `translate(${dx}px, ${dy}px) scale(${s})`);
      }
      return true;
    };
    const send = () => {
      if (!place()) { if (document.readyState !== 'loading') end(); return false; }      // the page is still on its way: the contour waits
      root.classList.add('landing'); timers.push(setTimeout(untint, (HOME ? 660 : 420) / PACE), setTimeout(end, (HOME ? 1080 : 920) / PACE));
      return true;
    };
    // Home, with its aircraft, takes the browser a moment to draw. That happens while the contour is at rest, and the contour sets
    // off once frames come evenly again, so nothing that moves is ever held up
    let shown = 0, last = 0, even = 0;
    const drawn = (now) => {
      if (!HOME) return true;
      if (!shown) { shown = now; root.classList.add('shown'); return false; }
      even = now - last < 40 ? even + 1 : 0; return even > 1 || now - shown > 600;
    };
    // On Home the page's own logo takes over the moment the contour has landed and the blue is off it: in Safari, at some zooms, the two
    // are drawn a fraction of a pixel apart, which can't be seen as it comes to rest but could be once all is still
    let off = 0, landed = false;
    const land = (now) => {
      off = off || now; if (!HOME || landed || now - off < 570 / PACE) return;
      const colour = box.firstChild.getBoundingClientRect(), mark = document.querySelector('.topnav .logo-mark').getBoundingClientRect();
      if (colour.top - 58 > mark.bottom) { landed = true; svg.style.visibility = 'hidden'; root.classList.add('landed'); }
    };
    const frame = (now) => {
      if (over) return;
      if (!start) start = now;
      const t = (now - start) * PACE;
      if (!formed) { draw(t); formed = t >= FORM; }
      if (sent) { place(); land(now); } else if (t >= (HOME ? FORM : GO) && drawn(now)) sent = send();
      last = now;
      requestAnimationFrame(frame);
    };
    draw(0); requestAnimationFrame(frame);
    addEventListener('pagehide', end); addEventListener('resize', size);
  };

  let type = 'navigate';
  try { type = performance.getEntriesByType('navigation')[0].type; } catch (e) {}
  if (root.classList.contains('opening')) {      // Home's opening, played by the page itself, which says when it is over
    const free = lock(), late = () => { if (document.hidden) setTimeout(late, 3000); else free(); };
    addEventListener('opened', free, { once: true }); setTimeout(late, 9500);      // whatever happens, the page is never left locked
    return;
  }
  if (still.matches || type !== 'navigate' || location.hash || window.__goto) return;      // __goto: a link to one section of this page
  arrive();
})();
