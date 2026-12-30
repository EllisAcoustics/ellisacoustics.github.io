"""The vertiport on the landing page.

craft.c is a small 3D model of the air taxi and the delivery drone. This script photographs them from the page's
viewpoint, traces the pictures into flat vector shapes, and lays out the pads, shadows, lights and propellers to match:

    python3 design/aircraft/vertiport.py

It writes assets/images/electric-air-taxi.svg and medical-delivery-drone.svg, and the two drawings that Home is built from:
src/drawings/home/vertiport.html, and blueprint.html for the opening (blueprint.py). How they move is in
src/styles/pages/vertiport.css and opening.css. Needs gcc, and: pip install numpy opencv-python potracer"""

import math, os, re, subprocess, sys, tempfile

import cv2
import numpy as np
import potrace

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(os.path.dirname(HERE))
_tool = []


def raster(kind, heading, yaw, sp, S, W, H, cx, cy, bank=0):
    """The model as a picture: each pixel holds which part it is and how light it is"""
    if not _tool:
        _tool.append(os.path.join(tempfile.mkdtemp(), 'craft'))
        subprocess.run(
            ['gcc', '-O2', '-ffp-contract=off', '-fopenmp', '-o', _tool[0], os.path.join(HERE, 'craft.c'), '-lm'],
            check=True,
        )
    out = subprocess.run(
        [_tool[0], kind] + [str(v) for v in (W, H, S, cx, cy, heading, yaw, sp, bank)], capture_output=True, check=True
    ).stdout
    picture = np.frombuffer(out[: W * H], np.uint8).reshape(H, W)
    return (
        (picture, np.frombuffer(out[W * H :], np.float32).reshape(H, W)) if kind.startswith('part') else picture
    )  # one part on its own comes with its distance


def proj(yaw, sp):
    """Where a point in the scene (x and y on the ground, z up) lands on the page"""
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    cp = math.sqrt(1 - sp * sp)
    return lambda x, y, z=0: (x * c + y * s, -x * s * sp + y * c * sp - z * cp)


PART = {1: 'h', 2: 'g', 3: 'a', 4: 'k', 5: 'b', 6: 'w'}  # hull, glass, accent, dark parts, the case, its plus
# each propeller: forward, to the right, up, and its radius
HUBS = {
    'taxi': [
        (0.93, y, z, r) for y, z, r in ((3.05, 1.78, 1.36), (-3.05, 1.78, 1.36), (5.9, 1.86, 1.36), (-5.9, 1.86, 1.36))
    ]
    + [(-3.98, 1.95, 2.54, 1.12), (-3.98, -1.95, 2.54, 1.12)],
    'drone': [(x, y, 0.64, 1.3) for x in (1.75, -1.75) for y in (1.53, -1.53)],
}


FILL = {
    'h1': '#A9AEC4',
    'h2': '#C6CADA',
    'h3': '#DDE0EA',
    'h4': '#EEF0F6',
    'g1': '#17153A',
    'g2': '#232052',
    'g3': '#2E2A66',
    'g4': '#3C3776',
    'a1': '#1E4A60',
    'a2': '#265C77',
    'a3': '#2E6F8E',
    'a4': '#3C83A5',
    'k1': '#17171C',
    'k2': '#212128',
    'k3': '#2B2B34',
    'k4': '#363641',
    'b1': '#157A60',
    'b2': '#1B9273',
    'b3': '#22A884',
    'b4': '#3BBD99',
    'w1': '#D8D9DE',
    'w2': '#E6E7EB',
    'w3': '#F3F4F6',
    'w4': '#fff',
}
U = 250  # drawing units per model unit: 0.004 of a unit, about a sixth of a pixel on a large screen


def compact(mask, S, cx, cy, x0, y0, turd, k=1.0, tol=0.6):
    out = []
    q = lambda p: (round(((p.x - cx) / S - x0) * U), round(((p.y - cy) / S - y0) * U))

    def j(v):
        s = ''
        for n in v:
            s += str(n) if n < 0 or not s else ' ' + str(n)
        return s

    for c in potrace.Bitmap(~np.asarray(mask, bool)).trace(turdsize=turd, alphamax=k, opticurve=True, opttolerance=tol):
        p = q(c.start_point)
        d = 'M%d %d' % p
        last = ''
        for s in c.segments:
            if s.is_corner:
                for e in (q(s.c), q(s.end_point)):
                    r = (e[0] - p[0], e[1] - p[1])
                    if r != (0, 0):
                        t = j(r)
                        d += ('l' if last != 'l' else ('' if t[0] == '-' else ' ')) + t
                        last = 'l'
                    p = e
            else:
                a, b, e = q(s.c1), q(s.c2), q(s.end_point)
                t = j((a[0] - p[0], a[1] - p[1], b[0] - p[0], b[1] - p[1], e[0] - p[0], e[1] - p[1]))
                d += ('c' if last != 'c' else ('' if t[0] == '-' else ' ')) + t
                last = 'c'
                p = e
        out.append(d + 'z')
    return ''.join(out)


def export(kind, heading, S, W, H, turd, yaw=30, sp=0.44):
    cx, cy = W / 2, H * 0.55
    a = raster(kind, heading, yaw, sp, S, W, H, cx, cy)
    ys, xs = np.where(a > 0)
    pad = 0.03
    x0, x1, y0, y1 = (
        (xs.min() - cx) / S - pad,
        (xs.max() + 1 - cx) / S + pad,
        (ys.min() - cy) / S - pad,
        (ys.max() + 1 - cy) / S + pad,
    )
    # specks of one tone inside another add nothing: fold them into the tone around them
    b = a.copy()
    for v in np.unique(a):
        if v == 0:
            continue
        n, lab, st, _ = cv2.connectedComponentsWithStats((a == v).astype(np.uint8), connectivity=4)
        for i in range(1, n):
            if st[i, 4] < turd:
                m = (lab == i).astype(np.uint8)
                ring = (cv2.dilate(m, np.ones((3, 3), np.uint8)) - m).astype(bool) & (a > 0)
                if ring.any():
                    b[lab == i] = np.bincount(b[ring]).argmax()
    k3 = np.ones((3, 3), np.uint8)
    L = []
    for m, n in PART.items():
        for t in (1, 2, 3, 4):
            q = (b == m * 8 + t).astype(np.uint8)
            if q.any():
                L.append((int(q.sum()), n + str(t), q))
    P = '<path fill="%s" d="%s"/>' % (FILL['h2'], compact(a > 0, S, cx, cy, x0, y0, turd))
    for area, c, q in sorted(L, key=lambda x: -x[0]):
        d = compact(cv2.dilate(q, k3) & (a > 0), S, cx, cy, x0, y0, turd // 2)
        if d:
            P += f'<path fill="{FILL[c]}" d="{d}"/>'
    w, h = x1 - x0, y1 - y0
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w*40:.0f}" height="{h*40:.0f}" viewBox="0 0 {w*U:.0f} {h*U:.0f}">{P}</svg>\n',
        (x0, y0, w, h),
    )


YAW, SP = 30, 0.44  # the camera: turned 30 degrees, looking down by asin(.44), 26 degrees
P = proj(YAW, SP)
c, s = math.cos(math.radians(YAW)), math.sin(math.radians(YAW))
CP = math.sqrt(1 - SP * SP)
GROUND = '%.4f %.4f %.4f %.4f' % (c, -s * SP, s, c * SP)  # lays a flat drawing on the ground
CRAFT = {  # where each aircraft lands, which way it points, and its height in the air and on its wheels
    'taxi': dict(at=(0, 0), heading=165, air=5.0, down=1.61, S=170, size=(17, 12), pad=7.5, mark=57),
    'drone': dict(at=(7.15, 9.35), heading=188, air=4.4, down=1.305, S=260, size=(9, 7), pad=3.05, mark=55),
}
# mark: the angle of the cross and H; the larger pad's is turned 2 degrees more, which looks level with the other
BOXES = (
    {}
)  # the finished pictures' own frames (left, top, width, height, in metres), once they are drawn: the blueprint lies on them
FILES = {'taxi': 'electric-air-taxi.svg', 'drone': 'medical-delivery-drone.svg'}
PICTURE = (
    'Two landing pads. A white electric air taxi hovers above the larger, green pad, which is marked with an H, as a medical delivery '
    'drone carrying a green box with a white cross flies above a smaller, blue one. They take turns to lift off and land.'
)  # for screen readers


def spin(kind, x, y):
    """Which way a propeller turns, seen from above (+x is forward, +y is the right-hand side).
    Drone: the standard layout, front left and rear right clockwise, so diagonal pairs match and neighbours oppose.
    Air taxi: every propeller is mirrored by its partner on the other side, neighbours along the wing oppose, and the
    wing-tip ones turn inboard-up in cruise, against the wing-tip vortices. Either way the torques cancel."""
    left = y < 0
    if kind == 'drone':
        return 'cw' if (x > 0) == left else 'ccw'
    outer = abs(y) > 5 or x < -3
    return 'cw' if left == outer else 'ccw'


def build(site):
    boxes = {}
    for k, v in CRAFT.items():
        svg, box = export(k, v['heading'], v['S'], int(v['S'] * v['size'][0]), int(v['S'] * v['size'][1]), 60, YAW, SP)
        BOXES[k] = boxes[k] = [float(b) for b in box]
        open(os.path.join(site, 'assets/images', FILES[k]), 'w').write(svg)
    # the frame round everything: aircraft at full height above, pads below
    xs, ys = [], []
    for k, v in CRAFT.items():
        x0, y0, w, h = boxes[k]
        px, py = P(*v['at'], v['air'])
        R = v['pad']
        gx, gy = P(*v['at'])
        hd = math.radians(v['heading'])
        for hx, hy, hz, r in HUBS[k]:
            q = P(hx * math.cos(hd) - hy * math.sin(hd), hx * math.sin(hd) + hy * math.cos(hd), hz)
            xs += [px + q[0] - r, px + q[0] + r]
            ys += [py + q[1] - r * SP]
        xs += [px + x0, px + x0 + w, gx - R, gx + R]
        ys += [py + y0, gy + R * SP + 0.36]
    X0, X1, Y0, Y1 = min(xs) - 0.02, max(xs) + 0.02, min(ys) - 0.02, max(ys) + 0.02
    W, H = X1 - X0, Y1 - Y0
    pc = lambda v: ('%.3f' % v).rstrip('0').rstrip('.') + '%'
    n2 = lambda v: ('%.2f' % v).rstrip('0').rstrip('.')

    glow = ['', '', '']

    def pad(k, attributes, dashes, lamps):
        v = CRAFT[k]
        R = v['pad']
        u = R / 7.5
        gx, gy = P(*v['at'])
        t = 0.34 * (1 if R > 5 else 0.8)
        f = lambda q: n2(q * u)
        dash = f'<path class="dashes" pathLength="{dashes * 2}" d="M0-{f(6.98)}A{f(6.98)} {f(6.98)} 0 1 1-.01-{f(6.98)}" stroke-width="{f(.32)}" stroke-dasharray="1.06 .94"/>'
        a, b = f(1.25), f(3.75)
        h, w, e, m = f(1.36), f(0.98), f(0.5), f(0.25)
        for i in range(lamps):
            x, y = 5.85 * u * math.cos(2 * math.pi * i / lamps + 0.13), 5.85 * u * math.sin(
                2 * math.pi * i / lamps + 0.13
            )
            glow[
                i % 3
            ] += f'<ellipse cx="{n2(gx + x * c + y * s)}" cy="{n2(gy - x * s * SP + y * c * SP)}" rx="{f(.17)}" ry="{f(.17 * SP * 1.25)}"/>'
        return (
            f'<g{attributes} transform="translate({n2(gx)} {n2(gy)})"><path class="side" d="M-{n2(R)} 0V{n2(t)}A{n2(R)} {n2(R * SP)} 0 0 0 {n2(R)} {n2(t)}V0Z"/>'
            f'<g transform="matrix({GROUND} 0 0)"><circle class="deck" r="{n2(R)}"/>{dash}<circle class="ring" r="{f(4.75)}" stroke-width="{f(.27)}"/>'
            f'<g transform="rotate({v['mark']})"><path class="cross" d="M-{a}-{b}H{a}V-{a}H{b}V{a}H{a}V{b}H-{a}V{a}H-{b}V-{a}H-{a}Z"/>'
            f'<path class="letter" d="M-{w}-{h}H-{e}V-{m}H{e}V-{h}H{w}V{h}H{e}V{m}H-{e}V{h}H-{w}Z"/></g></g></g>'
        )

    def shade(k, cls):
        v = CRAFT[k]
        S = 60
        n = 1000
        a = raster(k, v['heading'], 0, 0.9999, S, n, n, n / 2, n / 2) > 0
        yy, xx = np.where(a)
        gx, gy = P(*v['at'])
        G = lambda x, y: (x * c + y * s, -x * s * SP + y * c * SP)
        # project the plan view onto the ground, then trace it: the shadow is one flat shape that only fades and shrinks
        Z = 90
        M = np.float32([[c * Z / S, s * Z / S, 0], [-s * SP * Z / S, c * SP * Z / S, 0]])
        X, Y = G((xx - n / 2) / S, (yy - n / 2) / S)
        x0, x1, y0, y1 = X.min() - 0.05, X.max() + 0.05, Y.min() - 0.05, Y.max() + 0.05
        M[:, 2] = [-(M[0, 0] + M[0, 1]) * n / 2 - x0 * Z, -(M[1, 0] + M[1, 1]) * n / 2 - y0 * Z]
        g = (
            cv2.warpAffine(
                (a * 255).astype(np.uint8), M, (int((x1 - x0) * Z) + 1, int((y1 - y0) * Z) + 1), flags=cv2.INTER_AREA
            )
            > 127
        )
        d = compact(g, Z, 0, 0, 0, 0, 40, tol=0.8)
        U = 250
        return (
            f'<svg class="shadow {cls}" aria-hidden="true" style="left:{pc((gx + x0 - X0) / W * 100)};top:{pc((gy + y0 - Y0) / H * 100)};width:{pc((x1 - x0) / W * 100)};transform-origin:{pc(-x0 / (x1 - x0) * 100)} {pc(-y0 / (y1 - y0) * 100)}" '
            f'viewBox="0 0 {(x1 - x0) * U:.0f} {(y1 - y0) * U:.0f}"><path d="{d}"/></svg>'
        )

    def craft(k, name):
        v = CRAFT[k]
        x0, y0, w, h = boxes[k]
        px, py = P(*v['at'], v['air'])
        hd = math.radians(v['heading'])
        r_ = []
        for i, (hx, hy, hz, r) in enumerate(HUBS[k]):
            q = P(hx * math.cos(hd) - hy * math.sin(hd), hx * math.sin(hd) + hy * math.cos(hd), hz)
            r_.append(
                (
                    q[1],
                    f'<div class="propeller{' ccw' if spin(k, hx, hy) == 'ccw' else ''}" style="left:{pc((q[0] - r - x0) / w * 100)};top:{pc((q[1] - r * SP - y0) / h * 100)};width:{pc(2 * r / w * 100)};--at:{-(i * 37 % 100) / 100:.2f}"><div class="blades"></div></div>',
                )
            )
        img = f'<img src="assets/images/{FILES[k]}" alt="" width="{w * 40:.0f}" height="{h * 40:.0f}" decoding="sync" fetchpriority="high">'
        # its size goes to the stylesheet, which rounds it to whole pixels: browsers do that to a picture but not to a line drawing, and the blueprint has to lie on it exactly
        size = f"--wide:{pc(w / W * 100)};--high:{pc(round(h * 40) / round(w * 40) * w / H * 100)}"
        return '\n'.join(
            [
                f'<div class="craft {name}" aria-hidden="true" style="left:{pc((px + x0 - X0) / W * 100)};top:{pc((py + y0 - Y0) / H * 100)};{size}">',
                img,
                *(t for _, t in sorted(r_)),
                '</div>',
            ]
        )

    frame = ' '.join(n2(v) for v in (X0, Y0, W, H))
    html = '\n'.join(
        [
            f'<div class="vertiport finished" role="img" aria-label="{PICTURE}">',
            f'<svg class="pads" aria-hidden="true" viewBox="{frame}">',
            pad('taxi', '', 24, 12),
            pad('drone', ' class="blue"', 16, 6),
            '</svg>',
            *(
                f'<svg class="lamps" aria-hidden="true" viewBox="{frame}" style="--after:{n2(.8 * i)}s">{lamps}</svg>'
                for i, lamps in enumerate(glow)
            ),
            shade('taxi', 'under-taxi'),
            shade('drone', 'under-drone'),
            craft('taxi', 'taxi'),
            craft('drone', 'drone'),
            '</div>\n',
        ]
    )
    drop = {
        k: (v['air'] - v['down']) * CP / boxes[k][3] * 100 for k, v in CRAFT.items()
    }  # how far down the pad is, as a share of the aircraft's own height
    return html, dict(
        RATIO='%.4f' % (W / H),
        GROUND=GROUND.replace(' ', ', '),
        TAXI='%.1f' % drop['taxi'],
        DRONE='%.1f' % drop['drone'],
        SQUASH=str(SP),
    )


def main():
    import blueprint

    port, _ = build(SITE)
    for name, drawing in (('vertiport', port), ('blueprint', blueprint.build(port))):
        with open(os.path.join(SITE, 'src/drawings/home', name + '.html'), 'w', encoding='utf8') as f:
            f.write(drawing)
    for k, name in (('taxi', 'Air taxi'), ('drone', 'Drone')):
        print(
            name
            + ', seen from above: '
            + ', '.join(
                '%s %s %s'
                % (
                    'rear' if x < 0 else 'front',
                    ('left' if y < 0 else 'right') + (' tip' if abs(y) > 5 else ''),
                    {'cw': 'clockwise', 'ccw': 'anticlockwise'}[spin(k, x, y)],
                )
                for x, y, z, r in HUBS[k]
            )
        )


if __name__ == '__main__':
    import vertiport

    vertiport.main()  # by name, so that blueprint.py finds the same BOXES
