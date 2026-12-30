/* Five ways for the contour to take shape between pages, one for each colour of the contour:
     Research  a heavy drop falls, lands, spreads and bounces up again
     About     the layers turn, one against the next, until they line up
     Listen    two deep beats go through it from the centre outwards, and it grows with each
     Contact   two drops meet in the middle, become one, and wobble
     Home, and the small pages   it vibrates like the skin of a drum
   Each look says when the contour sets off for its corner (`leaves`), when it has come to rest (`rests`: it may still wobble as it
   travels), and what layer i, from the outermost (0) to the yellow centre (4), looks like t milliseconds in. All of them end on
   exactly the same contour. `room` is how far from the middle there is to come from: to the side, and above. */
(() => {
  const { cos, sin, exp, hypot, PI } = Math;
  const { centre, radii, points, shape } = site.contour;
  const [X, Y] = centre;

  // How far t is through a stretch of time: 0 before it, 1 after it. The curves below take that number
  const part = (t, from, long) => Math.min(1, Math.max(0, (t - from) / long));
  const smooth = (x) => x * x * (3 - 2 * x);
  const slowing = (x) => 1 - (1 - x) ** 3;
  const springing = (x) => slowing(x) * (1 + 0.22 * sin(PI * x) * (1 - x)); // a little past 1, and back
  // Something soft, let go at 0, swings about its resting shape, less each time. `long` is how long
  // one swing takes, `fade` how quickly it dies away
  const swing = (t, long, fade) => (t < 0 ? 1 : exp(-t / fade) * cos((2 * PI * t) / long));
  const kick = (t, long, fade) => (t < 0 ? 0 : exp(-t / fade) * sin((2 * PI * t) / long));

  // A layer on its way from a ball (m = 0) to the contour (m = 1)
  const ball = radii.map((ring) => ring.reduce((a, b) => a + b) / points);
  const between = (i, k, m) => ball[i] + (radii[i][k] - ball[i]) * m;

  site.looks = {
    drum: {
      leaves: 600,
      rests: 640,
      layer(t, i) {
        const size = springing(part(t, (4 - i) * 52, 400));
        const shake = (1 - part(t, 0, 640)) ** 1.6;
        const skin = (a) => 0.2 * cos(3 * a - t / 75 + i) + 0.11 * cos(5 * a + t / 52);
        return shape((k, a) => radii[i][k] * size * (1 + shake * skin(a)));
      },
    },

    research: {
      leaves: 840,
      rests: 1460,
      layer(t, i, room) {
        const LANDS = 270;
        const since = t - LANDS;
        const behind = (4 - i) * 13; // each layer a little after the one inside it
        const late = since - behind;
        const life = 1 - smooth(part(t, 1160, 300)); // what is left of the wobble
        const x = part(t, 0, LANDS);
        const fallen = Math.sqrt(x * (0.3 + 0.7 * x));

        // Drawn out as it falls, flattened as it lands
        const flat =
          late < 0
            ? -0.34 * part(t - behind, 0, LANDS) ** 2
            : (-0.34 * swing(late, 330, 240) + 0.92 * kick(late, 330, 240)) * life;
        const wide = flat > 0 ? 1 + flat : 1 / (1 - flat);
        const tall = 1 / wide;

        const size = 0.7 + 0.3 * springing(part(t, LANDS, 380));
        // The heavy middle hangs back as it falls, and goes on sinking when it lands
        const sinks =
          i * (since < 0 ? -1.6 * fallen ** 2 : (-1.6 * swing(since, 330, 260) + 4.2 * kick(since, 330, 260)) * life);
        const y = Y - room.above * (1 - fallen ** 2) + (1 - tall) * 34 * size + sinks;

        const wobble = part(since, 0, 110) * life;
        const three = 0.13 * swing(late - 60, 260, 270) * wobble;
        const four = 0.07 * swing(late - 90, 200, 240) * wobble;
        const m = smooth(part(since, 90, 460));
        return shape((k, a) => between(i, k, m) * size * (1 + three * cos(3 * a + 0.5) + four * cos(4 * a - 0.7)), {
          y,
          wide,
          tall,
        });
      },
    },

    about: {
      leaves: 720,
      rests: 760,
      layer(t, i) {
        const size = springing(part(t, (4 - i) * 22, 260));
        const lined = smooth(part(t, 40 + (4 - i) * 14, 640));
        const turn = (i % 2 ? -1 : 1) * (3.3 - i * 0.25) * (1 - lined);
        return shape((k) => radii[i][k] * size, { turn });
      },
    },

    listen: {
      leaves: 860,
      rests: 1440,
      layer(t, i) {
        const life = 1 - smooth(part(t, 1140, 300));
        const behind = (4 - i) * 30; // each beat reaches the outer layers a little after the centre
        const ripples = [0, 0, 0];
        let size = 0;
        for (const [beat, at] of [60, 430].entries()) {
          const since = t - at - behind;
          if (since < 0) continue;
          size += (beat ? 0.4 : 0.6) * (1 - swing(since, 300, 150) * (1 - part(since, 700, 300)));
          const strength = (beat ? 1.15 : 1) * part(since, 0, 80) * life;
          ripples[0] += 0.16 * swing(since - 50, 310, 290) * strength;
          ripples[1] += 0.12 * swing(since - 50, 250, 290) * strength;
          ripples[2] += 0.075 * swing(since - 50, 200, 290) * strength;
        }
        if (size <= 0) return '';
        const [two, three, four] = ripples;
        const m = smooth(part(t, 430, 420));
        const ripple = (a) => two * cos(2 * a + 0.8) + three * cos(3 * a - 0.4) + four * cos(4 * a + 1.7);
        return shape((k, a) => between(i, k, m) * size * (1 + ripple(a)));
      },
    },

    contact: {
      leaves: 880,
      rests: 1480,
      MEET: 270,
      /** The two drops, speeding up and drawn out as they near each other: side is -1 or 1 */
      drop(t, side, room) {
        const r = 12 * slowing(part(t, 0, 130)) * (1 - part(t - this.MEET, 30, 110));
        if (r <= 0) return '';
        const x = part(t, 0, this.MEET) ** 2;
        const long = 1 + 0.5 * x;
        const thin = 1 - 0.2 * x;
        return shape((k, a) => r / hypot(cos(a) / long, sin(a) / thin), { x: X + side * (7 + room.aside * (1 - x)) });
      },
      /** One drop now: it is flung out sideways, pulls back in and stands up, and so on, with a smaller, quicker shiver on top */
      layer(t, i) {
        const since = t - this.MEET;
        if (since < -26) return '';
        const life = 1 - smooth(part(t, 1180, 300));
        const late = since - (4 - i) * 20;
        const size = springing(part(since, -26 + (4 - i) * 14, 330));
        if (size <= 0) return '';
        const flung = (0.52 * swing(late, 340, 300) + 0.08 * swing(late, 180, 200)) * life;
        const wide = flung > 0 ? 1 + flung : 1 / (1 - flung);
        const three = 0.13 * swing(late - 30, 250, 300) * part(since, 0, 90) * life;
        const four = 0.06 * swing(late - 60, 190, 280) * part(since, 0, 120) * life;
        const sway = (i + 1) * 2.1 * kick(Math.max(0, since), 340, 300) * part(since, 0, 60) * life;
        const m = smooth(part(since, 80, 480));
        return shape((k, a) => between(i, k, m) * size * (1 + three * cos(3 * a) + four * cos(4 * a + 0.6)), {
          x: X + sway,
          wide,
          tall: 1 / wide,
        });
      },
    },
  };
})();
