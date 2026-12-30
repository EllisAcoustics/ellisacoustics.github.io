"""The blueprint in the home page's opening: both aircraft as drawings in parts, exactly where the finished ones are.

Each part is traced from the same 3D model (craft.c) and the same camera as the finished picture, and each drawing has the same
frame as the picture it stands for. The page's styles give the two the same place, the same flight and the same clock, so drawing
and aircraft match to the pixel on every frame while the one is uncovered over the other.
Every part is a picture of its own and says how far it starts from its place (--x, --y, as shares of its own size); the styles slide
it home. Separate pictures move without being redrawn, which keeps phones smooth.
vertiport.py writes the result to src/drawings/home/blueprint.html."""

import math, re

import numpy as np

import vertiport as scene

BLADE = 'M6 3C22 7 60 6.4 88 3.2Q97 1.6 98.5-3Q92-5.2 84-5.6C60-7 22-8 6-4Z'

# Each part, as numbered in craft.c: its name in the styles, and how far it starts from its place, in metres: forward, right, up
PARTS = {
    'taxi': {
        0: ('', (0, 0, 0)),
        1: ('wing', (0, 0, 1.5)),
        30: ('fin', (-1.5, 0, 0.35)),
        31: ('fin', (-1.5, 0, 0.35)),
        **{10 + k: ('nacelle', (0, 0, 2.05)) for k in range(4)},
        **{20 + k: ('hub', (0, 0, 2.95)) for k in range(4)},
        32: ('nacelle', (0, 0, 1.25)),
        33: ('nacelle', (0, 0, 1.25)),
        34: ('hub', (0, 0, 2.0)),
        35: ('hub', (0, 0, 2.0)),
        **{40 + k: ('leg', (0, 0, -1.5)) for k in range(3)},
    },
    'drone': {
        50: ('', (0, 0, 0)),
        **{51 + k: ('arm', (1.1 if k < 2 else -1.1, -1 if k & 1 else 1, 0.1)) for k in range(4)},
        **{55 + k: ('nacelle', (0, 0, 1.5)) for k in range(4)},
        59: ('case', (0, 0, -1.7)),
        60: ('leg', (0, 0, -1.4)),
        61: ('leg', (0, 0, -1.4)),
        62: ('canopy', (1.3, 0, 0.1)),
    },
}
SCALE = {
    'taxi': (150, 17, 12),
    'drone': (260, 9, 7),
}  # pixels to a metre when a part is photographed, and the picture's size in metres
TURNED = {'taxi': (20, 50, 95, 5, 70, 35), 'drone': (25, 70, 115, 160)}  # how each propeller happens to stand


def num(q):
    return ('%.3f' % q).rstrip('0').rstrip('.')


class Sheet:
    """One aircraft's drawing, in the frame of its finished picture"""

    def __init__(self, kind):
        self.kind = kind
        self.x, self.y, self.w, self.h = scene.BOXES[kind]
        # the finished picture is a whole number of pixels wide and high, and the browser fits the drawing in it to the middle
        self.iw, self.ih = round(self.w * 40), round(self.h * 40)
        vw, vh = round(self.w * scene.U), round(self.h * scene.U)
        fit = min(self.iw / vw, self.ih / vh)
        self.fit = fit * scene.U
        self.ox, self.oy = (self.iw - vw * fit) / 2, (self.ih - vh * fit) / 2

    def on_screen(self, x, y, z):
        hd = math.radians(scene.CRAFT[self.kind]['heading'])
        return scene.P(x * math.cos(hd) - y * math.sin(hd), x * math.sin(hd) + y * math.cos(hd), z)

    def place(self, box, traced):
        """Where a box (left, top, right, bottom, in metres) is in the frame, in per cent. Traced parts lie as the picture does; propellers as the page places the finished ones"""
        x0, y0, x1, y1 = box
        if traced:
            q = (
                (self.ox + (x0 - self.x) * self.fit) / self.iw,
                (self.oy + (y0 - self.y) * self.fit) / self.ih,
                (x1 - x0) * self.fit / self.iw,
                (y1 - y0) * self.fit / self.ih,
            )
        else:
            q = ((x0 - self.x) / self.w, (y0 - self.y) / self.h, (x1 - x0) / self.w, (y1 - y0) / self.h)
        return 'left:%s%%;top:%s%%;width:%s%%;height:%s%%' % tuple(num(v * 100) for v in q)

    def layer(self, name, box, move, inside, extra='', traced=True):
        """One part: a picture placed by its box, and how far away it starts"""
        x0, y0, x1, y1 = box
        w, h = x1 - x0, y1 - y0
        dx, dy = self.on_screen(*move)[:2]
        return (
            f'<svg class="{f'part {name}'.strip()}" viewBox="{num(x0 * 250)} {num(y0 * 250)} {num(w * 250)} {num(h * 250)}" preserveAspectRatio="none" '
            f'style="{self.place(box, traced)};--x:{num(dx / w * 100)}%;--y:{num(dy / h * 100)}%{extra}">{inside}</svg>'
        )

    def guide(self, x, top, foot, i):
        """The dashed line a propeller comes down along, from where it starts to its hub. The page slides the box down with the propeller and
        the line up inside it by as much, so the line stands still while the propeller uses it up; nothing is redrawn.
        """
        w, h = 0.3, foot - top
        return (
            f'<div class="guide" style="{self.place((x - w / 2, top, x + w / 2, foot), False)};--i:{i}">'
            f'<svg viewBox="0 0 {num(w * 250)} {num(h * 250)}" preserveAspectRatio="none"><path d="M{num(w * 125)} {num(h * 250)}V0"/></svg></div>'
        )

    def drawing(self):
        S, W, H = SCALE[self.kind]
        W, H = int(S * W), int(S * H)
        CX, CY = W / 2, H * 0.55
        parts = PARTS[self.kind]
        ids = list(parts)
        k = S / 150
        seen = {
            n: scene.raster('part%d' % n, scene.CRAFT[self.kind]['heading'], scene.YAW, scene.SP, S, W, H, CX, CY)
            for n in ids
        }
        # the order to draw them in: where two overlap, the farther one first
        behind = {n: set() for n in ids}
        for a in ids:
            for b in ids:
                if a < b:
                    both = (seen[a][0] > 0) & (seen[b][0] > 0)
                    if both.sum() > 40:
                        nearer = np.median(seen[a][1][both] - seen[b][1][both]) < 0
                        (behind[a] if nearer else behind[b]).add(b if nearer else a)
        order = []
        while len(order) < len(ids):
            left = [n for n in ids if n not in order]
            order.append(next((n for n in left if behind[n] <= set(order)), left[0]))

        def edges(mask, pad=0.07):
            ys, xs = np.where(mask)
            return (
                (xs.min() - CX) / S - pad,
                (ys.min() - CY) / S - pad,
                (xs.max() + 1 - CX) / S + pad,
                (ys.max() + 1 - CY) / S + pad,
            )

        def path(mask, smallest=30):
            return f'<path d="{scene.compact(mask, S, CX, CY, 0, 0, int(smallest * k * k), k=1.05, tol=.8)}"/>'

        out = []
        for n in order:
            name, move = parts[n]
            tones = seen[n][0]
            part = tones // 8
            g = path(part > 0)
            if n == 59:  # the case: its faces, and the plus on the one towards the reader
                face = np.isin(tones % 8, [np.bincount((tones % 8)[part == 6]).argmax()]) & (part > 0)
                g += path(face, 200) + path(part == 6)
            elif 20 <= n < 50 and (part == 4).any():
                g += path(part == 4, 10)
            elif n in range(55, 59) and (part == 4).any():
                g += path(part == 4, 10)
            elif n == 1 and (part == 3).any():
                g += path(part == 3, 20)
            out.append(self.layer(name, edges(part > 0), move, g))
            if n == 0:
                out.append(
                    self.layer('canopy', edges(part == 2), (1.7, 0, 0.5), path(part == 2))
                )  # the glass comes on separately
        rotors, axes = [], []
        blades = 3 if self.kind == 'taxi' else 2
        for i, (hx, hy, hz, r) in enumerate(scene.HUBS[self.kind]):
            x, y = self.on_screen(hx, hy, hz)[:2]
            up = 2.6 if self.kind == 'drone' else 4.15 if i < 4 else 3.1
            rise = self.on_screen(0, 0, up)[1]
            axes.append(self.guide(x, y + rise, y + (0.24 if self.kind == 'taxi' else 0.16), i))
            ground = ' '.join(num(float(q) * r * 2.5) for q in scene.GROUND.split())
            rotors.append(
                (
                    y,
                    self.layer(
                        'rotor',
                        (x - r - 0.05, y - r * scene.SP - 0.09, x + r + 0.05, y + r * scene.SP + 0.09),
                        (0, 0, up),
                        f'<g transform="matrix({ground} {num(x * 250)} {num(y * 250)})"><circle class="sweep" r="100"/>'
                        + ''.join(
                            f'<path d="{BLADE}" transform="rotate({TURNED[self.kind][i] + 360 // blades * m})"/>'
                            for m in range(blades)
                        )
                        + '<circle r="8"/></g>',
                        f';--i:{i}',
                        traced=False,
                    ),
                )
            )
        return '\n'.join([*axes, *out, *(t for _, t in sorted(rotors))])


def build(port):
    """The blueprint, laid out exactly over the vertiport it belongs to"""
    pads = re.search(r'<svg class="pads" viewBox="([^"]+)"[^>]*>(.*?)</svg>', port, re.S)
    aircraft = []
    for kind in ('taxi', 'drone'):
        place = re.search(r'<div class="craft %s" style="([^"]+)"' % kind, port)[
            1
        ]  # word for word where the finished one is
        aircraft += [f'<div class="lines {kind}" style="{place}">', Sheet(kind).drawing(), '</div>']
    return '\n'.join(
        [
            '<div class="vertiport blueprint" aria-hidden="true">',
            '<div class="drawing">',
            f'<svg class="ground" viewBox="{pads[1]}"><path class="grid"/><g class="outlines">{pads[2]}</g></svg>',
            *aircraft,
            '</div>',
            '</div>\n',
        ]
    )
