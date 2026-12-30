/* The prediction on the soundscape circumplex. Listeners' answers appear one at a time as dots,
   each in the colour of the ring it falls in. Then the contour is drawn over them from its centre,
   ring by ring: a line runs once round, through the answers that lie on it (every ring has at least
   one), and colour spreads out to it from the ring inside. It stays for a while, fades, and the
   next scene's answers begin: three scenes, round and round. Nothing else in the diagram moves, and
   nothing is redrawn while it stands still. Both drawings share one clock. It rests while out of
   sight, and for less motion. */
(() => {
  const { calm, contour } = site;
  const { centre, radii, points } = contour;
  const [X, Y] = centre;

  // Where the scenes sit: turned about the middle of the circle, how far out, how large, and the
  // contour's own turn
  const SCENES = [
    { turn: 0, far: 1, size: 1, own: 0 },
    { turn: 172, far: 0.74, size: 0.94, own: 24 },
    { turn: 84, far: 0.9, size: 0.86, own: -18 },
  ];

  // Seconds within a scene
  const ANSWERS = { first: 0.15, last: 1.85, forms: 0.5 };
  const FADES = { at: 7, for: 0.8 };
  const LASTS = 8;
  const FINISHED = 6.4; // a moment when all of it is drawn
  // Each ring from the centre outwards: how long its line takes to go round (a longer way for the
  // outer ones), and when it sets off, just as the one before closes. Near the end of its round its
  // colour spreads, and then the line lifts off
  const ROUNDS = [0.3, 0.375, 0.45, 0.525, 0.6];
  const SETS_OFF = ROUNDS.map((_, i) => ROUNDS.slice(0, i).reduce((at, round) => at + round * 0.94, 2.3));
  const SPREADS = 0.28;
  const LIFTS = 0.25;

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (v) => v * v * v * (v * (6 * v - 15) + 10);

  /* ---------- The answers: the same on every visit ----------
     They crowd towards the centre of the contour, as its rings say they do, and thin out to its
     edge; they come at uneven moments. */
  let seed = 16414;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  const HOW_MANY = 26;
  const ON_RINGS = [3, 3, 2, 2, 1]; // how many lie on each ring itself, from the outermost in
  const DOT = 2.4; // the radius of a dot
  const SPREAD = 0.4;
  const MOST = 1 - Math.exp(-((0.91 / SPREAD) ** 2) / 2);

  const answersFor = ({ size }) => {
    const answers = [];
    const add = (k, r, ring) => {
      const angle = (2 * Math.PI * k) / points;
      const [x, y] = [X + r * Math.cos(angle), Y + r * Math.sin(angle)];
      if (answers.some((other) => Math.hypot(other.x - x, other.y - y) < 5)) return false;
      answers.push({ x, y, ring });
      return true;
    };
    for (let ring = 4; ring >= 0; ring--) {
      // On the outermost, just inside its line, so the finished contour keeps its shape
      const inset = ring ? 0 : DOT / size;
      const from = random();
      for (let j = 0; j < ON_RINGS[ring]; j++) {
        for (let tries = 0; tries < 60; tries++) {
          const k = Math.floor(points * (from + (j + 0.5 * random()) / ON_RINGS[ring] + tries / 60)) % points;
          if (add(k, radii[ring][k] - inset, ring)) break;
        }
      }
    }
    while (answers.length < HOW_MANY) {
      const k = Math.floor(random() * points);
      const r = radii[0][k] * SPREAD * Math.sqrt(-2 * Math.log(1 - random() * MOST));
      const gap = Math.min(...radii.map((ring) => Math.abs(ring[k] - r)));
      // well inside one ring, so its colour is never in doubt
      if (gap > DOT * 0.8)
        add(
          k,
          r,
          radii.reduce((inside, ring, i) => (r <= ring[k] ? i : inside), 0),
        );
    }
    return answers
      .map((answer) => [random(), answer])
      .sort((a, b) => a[0] - b[0])
      .map(([, answer]) => answer);
  };
  const answers = SCENES.map(answersFor);

  const gaps = Array.from({ length: HOW_MANY - 1 }, () => 0.35 + 1.3 * random());
  const allGaps = gaps.reduce((a, b) => a + b);
  const begins = [ANSWERS.first];
  for (const gap of gaps) begins.push(begins.at(-1) + (gap * (ANSWERS.last - ANSWERS.first)) / allGaps);

  /* ---------- Drawing it ---------- */
  const numbers = (d) => d.match(/-?[\d.]+/g).map(Number);
  const make = (kind, attributes) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', kind);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  };
  // Only what changes is written
  const written = new Map();
  const write = (element, name, value) => {
    if (!written.has(element)) written.set(element, {});
    const had = written.get(element);
    if (had[name] === value) return;
    had[name] = value;
    element.setAttribute(name, value);
  };
  // A ring's own outline, as a line. Each begins at a different point, so they don't all start from
  // one side
  const outline = (ring, i) => {
    const along = numbers(ring.getAttribute('d'));
    const curves = (along.length - 2) / 6;
    const first = (i * 17 + 50) % curves;
    const start = along.slice(6 * first, 6 * first + 2);
    const rest = Array.from({ length: curves }, (_, j) => {
      const at = 2 + 6 * ((j + first) % curves);
      return along.slice(at, at + 6).join(' ');
    });
    const d = `M${start.join(' ')}C${rest.join('C')}`;
    return make('path', { class: `outline of-${5 - i}`, d, pathLength: 1, opacity: 0 });
  };

  let clock = 0; // seconds
  document.querySelectorAll('.circumplex .contour').forEach((group) => {
    const disc = group.parentNode.querySelector('.disc');
    const rings = [...group.children].reverse(); // from the centre outwards
    const inPlace = group.getAttribute('transform');
    const matrix = group.transform.baseVal.consolidate().matrix;
    // the middle of the circle, in the contour's own units, and the contour's place from there
    const middle = [(disc.cx.baseVal.value - matrix.e) / matrix.a, (disc.cy.baseVal.value - matrix.f) / matrix.a];
    const away = [X - middle[0], Y - middle[1]];

    const finished = rings.map((ring) => ring.getAttribute('d'));
    const shapes = finished.map(numbers);
    const asPoint = shapes[0].map((_, i) => centre[i % 2]);
    const withNumbers = (values) => {
      let i = 0;
      return finished[0].replace(/-?[\d.]+/g, () => values[i++].toFixed(2));
    };
    const dots = begins.map(() => make('circle', { class: 'answer' }));
    const outlines = rings.map(outline);

    const placeScene = (n) => {
      const { turn, far, size, own } = SCENES[n];
      const angle = (turn * Math.PI) / 180;
      const x = middle[0] + far * (away[0] * Math.cos(angle) - away[1] * Math.sin(angle));
      const y = middle[1] + far * (away[0] * Math.sin(angle) + away[1] * Math.cos(angle));
      const moved = `translate(${x.toFixed(3)} ${y.toFixed(3)}) rotate(${turn + own}) scale(${size}) translate(${-X} ${-Y})`;
      write(group, 'transform', n ? `${inPlace} ${moved}` : inPlace);
      dots.forEach((dot, i) => {
        const answer = answers[n][i];
        write(dot, 'cx', answer.x.toFixed(2));
        write(dot, 'cy', answer.y.toFixed(2));
        write(dot, 'class', `answer of-${answer.ring + 1}`);
      });
      return size;
    };

    const draw = (time) => {
      const t = time % LASTS;
      const size = placeScene(Math.floor(time / LASTS) % SCENES.length);
      write(group, 'opacity', +(1 - ease(clamp((t - FADES.at) / FADES.for))).toFixed(3));
      dots.forEach((dot, i) => {
        const formed = ease(clamp((t - begins[i]) / ANSWERS.forms));
        write(dot, 'r', +((DOT / size) * (0.5 + 0.5 * formed)).toFixed(3));
        write(dot, 'opacity', +formed.toFixed(3));
      });
      let inside = asPoint;
      rings.forEach((ring, i) => {
        const round = clamp((t - SETS_OFF[i]) / ROUNDS[i]);
        const nearlyRound = SETS_OFF[i] + ROUNDS[i] * 0.72;
        const spread = ease(clamp((t - nearlyRound) / SPREADS));
        const lifted = ease(clamp((t - nearlyRound - SPREADS * 0.55) / LIFTS));
        write(outlines[i], 'opacity', round && lifted < 1 ? +(1 - lifted).toFixed(3) : 0);
        if (round) write(outlines[i], 'stroke-dashoffset', +(1 - round * round * (3 - 2 * round)).toFixed(4));
        write(ring, 'opacity', spread ? 1 : 0);
        if (!spread) return;
        const from = inside;
        inside = spread === 1 ? shapes[i] : shapes[i].map((to, j) => from[j] + (to - from[j]) * spread);
        write(ring, 'd', spread === 1 ? finished[i] : withNumbers(inside));
      });
    };

    /* ---------- Playing it, while it can be seen ---------- */
    let last = 0;
    let seen = false;
    let request = 0;
    const setUp = () => {
      if (dots[0].parentNode) return;
      group.prepend(...dots);
      group.append(...outlines);
    };
    const frame = (now) => {
      clock += Math.min(50, last ? now - last : 0) / 1000;
      last = now;
      draw(clock);
      request = requestAnimationFrame(frame);
    };
    const rest = () => {
      cancelAnimationFrame(request);
      request = 0;
    };
    const play = () => {
      if (!seen || calm.matches || request) return;
      setUp();
      last = 0;
      request = requestAnimationFrame(frame);
    };
    // on paper, and for less motion: the finished contour in its first place
    const finish = () => {
      rest();
      draw(FINISHED);
    };
    if (!calm.matches) {
      setUp();
      draw(clock);
    }
    new IntersectionObserver((entries) => {
      seen = entries.at(-1).isIntersecting;
      if (seen) play();
      else rest();
    }).observe(disc);
    addEventListener('beforeprint', finish);
    addEventListener('afterprint', play);
    calm.addEventListener('change', () => (calm.matches ? finish() : play()));
  });
})();
