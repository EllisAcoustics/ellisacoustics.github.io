/* Between pages: the contour takes shape in the middle of the empty page (looks.js), then shrinks
   into its place in the corner while the colour behind it slides off the page: upwards or, going
   home, downwards. The page itself is already where it stays. Not played for less motion, the back
   button, reloads and links to a section. This runs straight after <body> opens, so nothing shows
   before it. How things look and move is in styles/page-change.css. */
(() => {
  const { root, page, calm, contour, looks } = site;
  const HOME = page === 'index';
  const WIDE = 95.77; // the box the contour is drawn in
  const pace = parseFloat(site.css('--pace')) || 1;
  const wait = (ms) => ms / pace;

  // Each page has its own colour, one of the contour's from its edge (1) to its centre (5)
  const GROUNDS = {
    index: 2,
    research: 1,
    about: 3,
    listen: 4,
    contact: 5,
    press: 1,
    privacy: 3,
    accessibility: 4,
    credits: 5,
  };

  site.pageChange = {
    playing: false,
    wait,
    /** Fills the window with the colour of a page */
    fill(name) {
      const colour = `--contour-${GROUNDS[name] ?? 2}`;
      root.style.setProperty('--ground', `var(${colour})`);
      site.browserBar.fill(colour);
    },
    arrive,
  };

  function layers() {
    const box = document.createElement('div');
    box.className = 'pass';
    box.setAttribute('aria-hidden', 'true');
    // the two drops that meet on Contact, under the five layers
    const paths = [2, 3, 1, 2, 3, 4, 5].map((n) => `<path class="layer-${n}"/>`).join('');
    box.innerHTML = `<i></i><b></b><svg viewBox="0 0 ${WIDE} 86.87">${paths}</svg>`;
    return box;
  }

  function arrive({ free = site.lockInput(), done } = {}) {
    const look = looks[page] ?? looks.drum;
    const box = layers();
    const [ground, middle, drawing] = box.children;
    const [left, right, ...rings] = drawing.children;
    const timers = [];
    const room = {};
    let start = 0; // when the first frame came
    let landing = false; // on its way to the corner
    let over = false;

    site.pageChange.playing = true;
    site.pageChange.fill(page);
    document.body.append(box);
    root.classList.add('arriving');
    root.classList.toggle('to-home', HOME);

    const measure = () => {
      const unit = middle.getBoundingClientRect().width / WIDE;
      room.aside = Math.min(125, innerWidth / 2 / unit - 26);
      room.above = (innerHeight * 0.46) / unit + 44;
    };
    const draw = (t) => {
      rings.forEach((ring, i) => ring.setAttribute('d', look.layer(t, i, room)));
      if (!look.drop) return;
      left.setAttribute('d', look.drop(t, -1, room));
      right.setAttribute('d', look.drop(t, 1, room));
    };

    // It is laid out in its corner, on the page's own logo, and drawn from the middle: however the
    // window or the page changes on the way, it lands exactly there
    const logo = () => document.querySelector('.home .contour');
    let placed = '';
    const place = () => {
      if (!logo()) return false;
      const origin = box.getBoundingClientRect();
      const from = middle.getBoundingClientRect();
      const to = logo().getBoundingClientRect();
      const now = [
        to.left - origin.left,
        to.top - origin.top,
        to.width,
        from.left - to.left,
        from.top - to.top,
        from.width / to.width,
      ];
      if (now.join() === placed) return true;
      placed = now.join();
      const [x, y, width, dx, dy, scale] = now;
      Object.assign(drawing.style, { left: `${x}px`, top: `${y}px`, width: `${width}px` });
      drawing.style.setProperty('--from', `translate(${dx}px, ${dy}px) scale(${scale})`);
      return true;
    };

    // Home, with its aircraft, takes the browser a moment to draw. That happens while the contour
    // is at rest, and the contour sets off once frames come evenly again, so nothing that moves is
    // ever held up
    let shown = 0;
    let last = 0;
    let even = 0;
    const isDrawn = (now) => {
      if (!HOME) return true;
      if (!shown) {
        shown = now;
        root.classList.add('shown');
        return false;
      }
      even = now - last < 40 ? even + 1 : 0;
      return even > 1 || now - shown > 600;
    };

    const land = () => {
      if (!place()) {
        if (document.readyState !== 'loading') end(); // no logo to land on. Otherwise the page is still on its way, and the contour waits
        return;
      }
      landing = true;
      root.classList.add('landing');
      timers.push(
        setTimeout(() => site.browserBar.release(), wait(HOME ? 660 : 420)),
        setTimeout(end, wait(HOME ? 1080 : 920)),
      );
    };

    // On Home the page's own logo takes over the moment the contour has landed and the blue is off
    // it: in Safari, at some zooms, the two are drawn a fraction of a pixel apart, which can't be
    // seen as it comes to rest but could be once all is still
    let landingSince = 0;
    const handOver = (now) => {
      landingSince ||= now;
      if (!HOME || root.classList.contains('landed') || now - landingSince < wait(570)) return;
      if (ground.getBoundingClientRect().top - 58 <= logo().getBoundingClientRect().bottom) return;
      drawing.style.visibility = 'hidden';
      root.classList.add('landed');
    };

    let formed = false;
    const frame = (now) => {
      if (over) return;
      start ||= now;
      const t = (now - start) * pace;
      if (!formed) {
        draw(Math.min(t, look.rests));
        formed = t >= look.rests;
      }
      if (landing) {
        place();
        handOver(now);
      } else if (t >= (HOME ? look.rests : look.leaves) && isDrawn(now)) {
        land();
      }
      last = now;
      requestAnimationFrame(frame);
    };

    function end() {
      if (over) return;
      over = true;
      site.pageChange.playing = false;
      timers.forEach(clearTimeout);
      box.remove();
      site.browserBar.release();
      root.classList.remove('arriving', 'shown', 'landing', 'landed', 'to-home');
      removeEventListener('pagehide', end);
      removeEventListener('resize', measure);
      free();
      done?.();
    }

    measure();
    draw(0);
    requestAnimationFrame(frame);
    addEventListener('pagehide', end);
    addEventListener('resize', measure);
  }

  const isOpening = root.classList.contains('opening'); // Home has an animation of its own
  if (!isOpening && !calm.matches && !location.hash && site.cameBy() === 'navigate') arrive();
})();
