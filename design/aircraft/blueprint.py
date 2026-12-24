"""The blueprint in the home page's opening: the air taxi as a drawing in parts.

Each part is traced from the same 3D model (craft.c) and the same camera as the finished picture, so the drawing and the
aircraft match exactly. Every part is a picture of its own and says how far it starts from its place (--x, --y, as shares of
its own size); the page's styles slide it home. Separate pictures move without being redrawn, which keeps phones smooth.
vertiport.py puts the result in index.html, after the vertiport itself."""
import math, re

import numpy as np

import vertiport as scene

S = 150                                    # pixels to a metre when a part is photographed
W, H = int(S * 17), int(S * 12)
CX, CY = W / 2, H * .55
HEADING = scene.CRAFT['taxi']['heading']
IDS = [0, 1, 10, 11, 12, 13, 20, 21, 22, 23, 30, 31, 32, 33, 34, 35, 40, 41, 42]      # as numbered in craft.c
BLADE = 'M6 3C22 7 60 6.4 88 3.2Q97 1.6 98.5-3Q92-5.2 84-5.6C60-7 22-8 6-4Z'

# how far each part starts from its place, in metres: forward, right, up
MOVE = {0: (0, 0, 0), 1: (0, 0, 1.5), 30: (-1.5, 0, .35), 31: (-1.5, 0, .35), 40: (0, 0, -1.5), 41: (0, 0, -1.5), 42: (0, 0, -1.5),
        32: (0, 0, 1.25), 33: (0, 0, 1.25), 34: (0, 0, 2.0), 35: (0, 0, 2.0)}
MOVE.update({10 + k: (0, 0, 2.05) for k in range(4)}); MOVE.update({20 + k: (0, 0, 2.95) for k in range(4)})


def kind(n): return 'body' if n == 0 else 'wing' if n == 1 else 'nac' if n < 14 else 'tow' if n < 24 else 'fin' if n < 32 else 'nac' if n < 34 else 'tow' if n < 36 else 'leg'


def num(q): return ('%.3f' % q).rstrip('0').rstrip('.')


def on_screen(x, y, z):
    hd = math.radians(HEADING)
    return scene.P(x * math.cos(hd) - y * math.sin(hd), x * math.sin(hd) + y * math.cos(hd), z)


def layer(name, box, move, inside, extra=''):
    """One part: a picture placed by its box (left, top, right, bottom, in metres on screen), and how far away it starts"""
    x0, y0, x1, y1 = box; w, h = x1 - x0, y1 - y0; X0, Y0, FW, FH = layer.frame; dx, dy = on_screen(*move)[:2]
    return (f'<svg class="p {name}" viewBox="{num(x0 * 250)} {num(y0 * 250)} {num(w * 250)} {num(h * 250)}" focusable="false" style="left:{num((x0 - X0) / FW * 100)}%;top:{num((y0 + layer.down - Y0) / FH * 100)}%;'
            f'width:{num(w / FW * 100)}%;--x:{num(dx / w * 100)}%;--y:{num(dy / h * 100)}%{extra}">{inside}</svg>')


def guide(x, top, foot, i):
    """The dashed line a propeller comes down along, from where it starts to its hub. The page slides the box down with the propeller and
    the line up inside it by as much, so the line stands still while the propeller uses it up; nothing is redrawn."""
    X0, Y0, FW, FH = layer.frame; w, h = .3, foot - top
    return (f'<i class="ax" style="left:{num((x - w / 2 - X0) / FW * 100)}%;top:{num((top + layer.down - Y0) / FH * 100)}%;width:{num(w / FW * 100)}%;height:{num(h / FH * 100)}%;--i:{i}">'
            f'<svg viewBox="0 0 {num(w * 250)} {num(h * 250)}" focusable="false"><path d="M{num(w * 125)} {num(h * 250)}V0"/></svg></i>')


def edges(mask, pad=.07):
    ys, xs = np.where(mask)
    return (xs.min() - CX) / S - pad, (ys.min() - CY) / S - pad, (xs.max() + 1 - CX) / S + pad, (ys.max() + 1 - CY) / S + pad


def drawing():
    seen = {n: scene.raster('part%d' % n, HEADING, scene.YAW, scene.SP, S, W, H, CX, CY) for n in IDS}
    # the order to draw them in: where two overlap, the farther one first
    behind = {n: set() for n in IDS}
    for a in IDS:
        for b in IDS:
            if a < b:
                both = (seen[a][0] > 0) & (seen[b][0] > 0)
                if both.sum() > 40:
                    nearer = np.median(seen[a][1][both] - seen[b][1][both]) < 0
                    (behind[a] if nearer else behind[b]).add(b if nearer else a)
    order = []
    while len(order) < len(IDS):
        left = [n for n in IDS if n not in order]
        order.append(next((n for n in left if behind[n] <= set(order)), left[0]))

    def path(mask, smallest=30): return f'<path d="{scene.compact(mask, S, CX, CY, 0, 0, smallest, k=1.05, tol=.8)}"/>'
    parts = []
    for n in order:
        part = seen[n][0] // 8; g = path(part > 0)
        if n >= 20 and (part == 4).any(): g += path(part == 4, 10)
        elif n == 1 and (part == 3).any(): g += path(part == 3, 20)
        parts.append(layer(kind(n), edges(part > 0), MOVE[n], g))
        if n == 0: parts.append(layer('canopy', edges(part == 2), (1.7, 0, .5), path(part == 2)))      # the glass comes on separately
    rotors, axes = [], []
    for i, (hx, hy, hz, r) in enumerate(scene.HUBS['taxi']):
        x, y = on_screen(hx, hy, hz)[:2]; up = 4.15 if i < 4 else 3.1; rise = on_screen(0, 0, up)[1]
        axes.append(guide(x, y + rise, y + .24, i))
        ground = ' '.join(num(float(q) * r * 2.5) for q in scene.GROUND.split()); turned = (20, 50, 95, 5, 70, 35)[i]
        rotors.append((y, layer('rotor', (x - r - .05, y - r * scene.SP - .09, x + r + .05, y + r * scene.SP + .09), (0, 0, up),
                                f'<g transform="matrix({ground} {num(x * 250)} {num(y * 250)})"><circle class="sweep" r="100"/>'
                                + ''.join(f'<path d="{BLADE}" transform="rotate({turned + 120 * m})"/>' for m in range(3)) + '<circle r="8"/></g>', f';--i:{i}')))
    return ''.join(axes), ''.join(parts) + ''.join(t for _, t in sorted(rotors))


def build(port):
    """The blueprint, laid out exactly over the vertiport it belongs to"""
    pads = re.search(r'<svg class="pads" viewBox="([^"]+)"[^>]*>(.*?)</svg>', port, re.S)
    layer.frame = tuple(map(float, pads[1].split())); layer.down = -scene.CRAFT['taxi']['down'] * scene.CP      # the aircraft stands on its pad
    axes, parts = drawing()
    grid = ''.join(f'M{x} -40V40' for x in range(-30, 40, 2)) + ''.join(f'M-40 {y}H50' for y in range(-30, 40, 2))
    return (f'<div class="port plan"><div><svg class="sheet-lines" viewBox="{pads[1]}" focusable="false"><path class="grid" d="{grid}"/><g class="drawn">{pads[2]}</g></svg>'
            f'{axes}{parts}</div></div>')
