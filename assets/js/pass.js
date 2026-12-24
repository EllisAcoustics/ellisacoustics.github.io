/* ==========================================================================
   Between pages: the contour takes shape in the middle of the empty page, then
   shrinks into its place in the corner while the colour behind it lifts off the page (or, going
   home, the page drops in from the top). Each page has its own colour, one from each layer of the
   contour, and its own way of taking shape:
     Research  drawn as a map: five thin lines, then the colour floods between them, loudest first
     About     the layers turn, one against the next, until they line up
     Listen    waves leave the centre and each one leaves a layer behind
     Contact   two drops meet in the middle and become one
     Home, and the small pages   vibrating like the skin of a drum
   Runs straight after <body> opens, so nothing shows before it, however the page was reached.
   Skipped for less motion, the back button, reloads and links to a section;
   any scroll, tap or key goes straight to the page.
   ========================================================================== */
(() => {
  const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)');
  const HOMES = /^\/(index(\.html)?)?$/, HOME = HOMES.test(location.pathname);

  const name = (path) => HOMES.test(path) ? 'index' : (path.match(/(\w+)(\.html)?\/?$/) || [])[1], PAGE = name(location.pathname);
  const COLOURS = ['#3C3776', '#2E6F8E', '#22A884', '#8FD14A', '#FDE725'];      // the contour's layers, from the outside in
  const GROUND = { research: 0, index: 1, about: 2, listen: 3, contact: 4, press: 0, privacy: 2, accessibility: 3, credits: 4 };
  const bars = [...document.querySelectorAll('meta[name="theme-color"]')];      // a phone's browser bar takes the colour too
  const tint = (page) => { const c = COLOURS[GROUND[page] ?? 1]; root.style.setProperty('--ground', c); bars.forEach((m) => { m.content = c; }); };
  const untint = () => bars.forEach((m) => { m.content = root.dataset.theme === 'dark' ? '#0B0B0C' : '#FFFFFF'; });

  /* ---------- Leaving: the next page's colour covers this one, then the next one is asked for ---------- */
  addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || still.matches) return;
    if (a.origin !== location.origin || a.target || a.download || a.hash || a.dataset.section || a.pathname === location.pathname || /\.\w+$/.test(a.pathname)) return;
    e.preventDefault();
    tint(name(a.pathname)); root.classList.add('leaving');
    setTimeout(() => { location.href = a.href; }, 170);
    setTimeout(() => { root.classList.remove('leaving'); untint(); }, 5000);      // offline: the page comes back
  });
  addEventListener('pageshow', (e) => { if (e.persisted) { root.classList.remove('leaving', 'arriving', 'to-home', 'landing'); untint(); } });

  /* ---------- Arriving ---------- */
  let type = 'navigate';
  try { type = performance.getEntriesByType('navigation')[0].type; } catch (e) {}
  if (still.matches || type !== 'navigate' || location.hash || root.classList.contains('opening')) return;
  if (window.__goto) return;      // a link to one section of this page

  // The five layers, measured outwards from the yellow centre every 5 degrees
  const C = [38.77, 35.72], R = [[56.65,55.75,54.58,53.22,51.77,50.33,48.99,47.88,47.07,46.62,46.53,46.77,47.28,47.95,48.71,49.46,50.15,50.7,51.08,51.27,51.23,50.98,50.52,49.88,49.08,48.17,47.16,46.11,45.04,43.98,42.95,41.96,41.01,40.12,39.28,38.49,37.74,37.03,36.35,35.71,35.09,34.5,33.94,33.42,32.93,32.5,32.12,31.81,31.58,31.44,31.42,31.52,31.76,32.16,32.76,33.57,34.6,35.89,37.43,39.23,41.24,43.43,45.72,48.02,50.24,52.28,54.04,55.49,56.55,57.19,57.41,57.22], [41.73,41.26,40.63,39.88,39.06,38.23,37.46,36.79,36.27,35.93,35.78,35.81,35.99,36.28,36.63,37,37.34,37.63,37.83,37.93,37.92,37.78,37.53,37.17,36.7,36.16,35.54,34.88,34.18,33.46,32.74,32.02,31.32,30.63,29.97,29.33,28.72,28.14,27.59,27.07,26.58,26.13,25.72,25.35,25.03,24.75,24.54,24.39,24.31,24.3,24.38,24.56,24.84,25.24,25.77,26.43,27.23,28.18,29.27,30.49,31.83,33.23,34.68,36.11,37.48,38.74,39.84,40.74,41.43,41.86,42.06,42.01], [28.2,27.99,27.69,27.33,26.94,26.53,26.13,25.78,25.48,25.27,25.13,25.08,25.11,25.19,25.3,25.44,25.58,25.7,25.79,25.83,25.83,25.76,25.64,25.46,25.22,24.93,24.6,24.23,23.82,23.4,22.95,22.5,22.05,21.59,21.14,20.71,20.28,19.88,19.5,19.14,18.81,18.51,18.24,18.01,17.82,17.67,17.56,17.5,17.5,17.55,17.65,17.83,18.07,18.38,18.76,19.22,19.76,20.37,21.05,21.78,22.56,23.37,24.18,24.97,25.72,26.41,27.01,27.51,27.9,28.16,28.29,28.3], [15.93,15.85,15.75,15.61,15.46,15.3,15.15,15,14.88,14.77,14.7,14.65,14.63,14.63,14.65,14.68,14.72,14.76,14.8,14.82,14.83,14.82,14.79,14.73,14.65,14.55,14.43,14.28,14.11,13.93,13.73,13.53,13.31,13.09,12.87,12.65,12.43,12.22,12.02,11.83,11.66,11.51,11.37,11.25,11.16,11.09,11.05,11.04,11.05,11.1,11.17,11.28,11.42,11.6,11.81,12.05,12.32,12.62,12.94,13.27,13.61,13.96,14.3,14.63,14.94,15.21,15.45,15.65,15.8,15.91,15.96,15.97], [5.66,5.62,5.58,5.53,5.49,5.45,5.41,5.37,5.35,5.33,5.31,5.31,5.31,5.32,5.33,5.36,5.39,5.42,5.46,5.5,5.55,5.59,5.63,5.67,5.71,5.74,5.77,5.79,5.8,5.81,5.81,5.8,5.79,5.77,5.74,5.71,5.68,5.64,5.6,5.56,5.52,5.48,5.44,5.41,5.38,5.36,5.34,5.33,5.33,5.33,5.34,5.36,5.38,5.41,5.45,5.49,5.53,5.57,5.61,5.65,5.69,5.73,5.76,5.78,5.8,5.81,5.81,5.8,5.79,5.77,5.74,5.7]];
  const N = R[0].length;
  const box = document.createElement('div'); box.className = 'pass'; box.setAttribute('aria-hidden', 'true');
  // five filled layers, and five spare shapes for the lines, waves and drops (in front of the layers on Research, behind them elsewhere)
  const FILLS = COLOURS.map((c) => `<path fill="${c}"/>`).join(''), SPARE = COLOURS.map((c) => `<path fill="none" stroke="${PAGE === 'research' ? '#fff' : c}" stroke-width="0"/>`).join('');
  box.innerHTML = `${HOME ? '' : '<i></i>'}<svg viewBox="0 0 95.77 86.87"><g>${PAGE === 'research' ? FILLS : SPARE}</g><g>${PAGE === 'research' ? SPARE : FILLS}</g></svg>`;
  tint(PAGE); document.body.append(box); root.classList.add('arriving'); root.classList.toggle('to-home', HOME);
  const svg = box.lastChild, [fills, spare] = (PAGE === 'research' ? [0, 1] : [1, 0]).map((n) => [...svg.children[n].children]);
  const MOVE = 560;      // milliseconds: how long it travels to its corner

  const out = (x) => 1 - Math.pow(1 - x, 3), clamp = (x) => Math.max(0, Math.min(1, x)), part = (t, from, long) => clamp((t - from) / long);
  const spring = (x) => out(x) * (1 + .22 * Math.sin(Math.PI * x) * (1 - x));
  const set = (p, o) => { for (const k in o) p.setAttribute(k, o[k]); };
  // a smooth closed curve: the radius at each angle, starting anywhere round it, turned, and centred anywhere
  const shape = (radius, first = 0, turn = 0, x = C[0], y = C[1]) => {
    const pts = [], f = (v) => v.toFixed(2); let d = '';
    for (let n = 0; n < N; n++) { const k = (n + first) % N, a = 2 * Math.PI * k / N, r = radius(k, a); pts.push([x + r * Math.cos(a + turn), y + r * Math.sin(a + turn)]); }
    for (let k = 0; k < N; k++) {
      const p0 = pts[(k + N - 1) % N], p1 = pts[k], p2 = pts[(k + 1) % N], p3 = pts[(k + 2) % N];
      if (!k) d = `M${f(p1[0])} ${f(p1[1])}`;
      d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
    }
    return d + 'Z';
  };

  const far = Math.min(125, innerWidth / 2 / (svg.getBoundingClientRect().width / 95.77) - 26);      // how far off the two drops start, kept inside the window
  /* Each look: how long it takes to form, and what layer i (0 the outermost, 4 the yellow centre) looks like t milliseconds in.
     All of them end on exactly the same contour. */
  const LOOKS = {
    drum: [640, (t, i) => {
      const calm = Math.pow(1 - part(t, 0, 640), 1.6), size = spring(part(t, (4 - i) * 52, 400));
      set(fills[i], { d: shape((k, a) => R[i][k] * size * (1 + calm * (.2 * Math.cos(3 * a - t / 75 + i) + .11 * Math.cos(5 * a + t / 52)))) });
    }],
    research: [700, (t, i) => {
      const drawn = part(t, i * 34, 330), flood = part(t, 300 + (4 - i) * 48, 200), e = 1 - Math.pow(1 - flood, 2), inner = R[i + 1];
      set(spare[i], { d: spare[i].getAttribute('d') || shape((k) => R[i][k], (i * 17 + 50) % N), pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 - drawn * drawn * (3 - 2 * drawn), 'stroke-width': drawn ? 1.5 * (1 - part(t, 520, 170)) : 0 });
      set(fills[i], { d: flood ? shape((k) => (inner ? inner[k] : 0) + (R[i][k] - (inner ? inner[k] : 0)) * e) : '' });
    }],
    about: [760, (t, i) => {
      const size = spring(part(t, (4 - i) * 22, 260)), x = part(t, 40 + (4 - i) * 14, 640), home = x * x * (3 - 2 * x);
      set(fills[i], { d: shape((k) => R[i][k] * size, 0, (i % 2 ? -1 : 1) * (3.3 - i * .25) * (1 - home)) });
    }],
    listen: [760, (t, i) => {
      // all the waves travel at one speed; layer i grows with wave 4 - i, and stops at its own outline while the wave goes on
      const reach = (n) => Math.max(0, t - n * 82) * .235 / 49, own = reach(4 - i), wave = reach(i), gone = clamp((wave - .5) / 1.45);
      set(spare[i], { d: wave && gone < 1 ? shape((k) => R[0][k] * wave) : '', 'stroke-width': 2.6 - 1.6 * gone, 'stroke-opacity': 1 - gone * gone });
      set(fills[i], { d: own ? shape((k) => Math.min(R[i][k], R[0][k] * own)) : '' });
    }],
    contact: [760, (t, i) => {
      const HIT = 270, x = part(t, 0, HIT), side = i === 1 ? -1 : 1;
      if (i === 1 || i === 2) {      // the two drops, speeding up and drawn out as they near each other
        const r = 12 * out(part(t, 0, 130)) * (1 - part(t, HIT + 40, 110)), long = 1 + .5 * x * x, thin = 1 - .2 * x * x;
        set(spare[i], { fill: COLOURS[i], d: r > 0 ? shape((k, a) => r / Math.hypot(Math.cos(a) / long, Math.sin(a) / thin), 0, 0, C[0] + side * (7 + far * (1 - x * x)), C[1]) : '' });
      }
      const size = spring(part(t, HIT - 26 + (4 - i) * 16, 300)), calm = Math.pow(1 - part(t, HIT, 470), 1.7);      // squeezed upwards by the meeting, then settling
      set(fills[i], { d: size ? shape((k, a) => R[i][k] * size * (1 - .34 * calm * Math.cos(2 * a) * Math.cos((t - HIT) / 62))) : '' });
    }],
  };
  const [FORM, look] = LOOKS[PAGE] || LOOKS.drum, GO = FORM - 40;      // it sets off just before it has quite settled
  const draw = (t) => { for (let i = 0; i < 5; i++) look(Math.min(t, FORM), i); };

  let start = 0, sent = false, over = false;
  const kinds = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'pagehide'], opts = { passive: true, capture: true };
  const end = () => {
    if (over) return; over = true;
    box.remove(); untint(); root.classList.remove('arriving', 'landing', 'to-home');
    kinds.forEach((k) => removeEventListener(k, end, opts));
  };
  const send = () => {
    const mark = document.querySelector('.topnav .logo-mark');
    if (!mark) return false;      // the page is still on its way: the contour waits
    const from = svg.getBoundingClientRect(), to = mark.getBoundingClientRect();
    svg.style.transition = `transform ${MOVE}ms cubic-bezier(.66, 0, .2, 1)`;
    svg.style.transform = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`;
    root.classList.add('landing'); setTimeout(untint, HOME ? 700 : 420);
    setTimeout(end, HOME ? 1420 : 920);
    return true;
  };
  const frame = (now) => {
    if (over) return;
    if (!start) start = now;
    const t = now - start;
    draw(t);
    if (!sent && t >= GO) sent = send();
    if (!sent || t < FORM) requestAnimationFrame(frame);
  };
  draw(0); requestAnimationFrame(frame);
  kinds.forEach((k) => addEventListener(k, end, opts));
})();
