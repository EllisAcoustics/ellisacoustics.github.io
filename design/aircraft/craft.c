// Orthographic view of a small 3D model described by distance fields; writes part and tone per pixel.
// vertiport.py compiles it: gcc -O2 -ffp-contract=off -fopenmp -o craft craft.c -lm
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct {
    float x, y, z;
} v3;
static inline v3 V(float x, float y, float z) {
    v3 r = {x, y, z};
    return r;
}
static inline v3 add(v3 a, v3 b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline v3 sub(v3 a, v3 b) { return V(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline v3 mul(v3 a, float k) { return V(a.x * k, a.y * k, a.z * k); }
static inline float dot(v3 a, v3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline float len(v3 a) { return sqrtf(dot(a, a)); }
static inline float mx(float a, float b) { return a > b ? a : b; }
static inline float mn(float a, float b) { return a < b ? a : b; }
static inline float cl(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float mixf(float a, float b, float t) { return a + (b - a) * t; }
static inline float smin(float a, float b, float k) {
    float h = cl(.5f + .5f * (b - a) / k, 0, 1);
    return mixf(b, a, h) - k * h * (1 - h);
}
static inline float sst(float a, float b, float x) {
    float t = cl((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
}
static float cap(v3 p, v3 a, v3 b, float r1, float r2) {
    v3 pa = sub(p, a), ba = sub(b, a);
    float h = cl(dot(pa, ba) / dot(ba, ba), 0, 1);
    return len(sub(pa, mul(ba, h))) - mixf(r1, r2, h);
}
static float rbox(v3 p, v3 b, float r) {
    float x = fabsf(p.x) - b.x + r, y = fabsf(p.y) - b.y + r, z = fabsf(p.z) - b.z + r;
    float o = sqrtf(mx(x, 0) * mx(x, 0) + mx(y, 0) * mx(y, 0) + mx(z, 0) * mx(z, 0));
    return o + mn(mx(x, mx(y, z)), 0) - r;
}
static float ell(v3 p, v3 r) {
    v3 q = V(p.x / r.x, p.y / r.y, p.z / r.z);
    float k0 = len(q);
    v3 q2 = V(q.x / r.x, q.y / r.y, q.z / r.z);
    float k1 = len(q2);
    return k1 < 1e-5f ? -r.z : k0 * (k0 - 1) / k1;
}
static float cylz(v3 p, float r, float h, float e) {
    float d = sqrtf(p.x * p.x + p.y * p.y) - r + e, q = fabsf(p.z) - h + e;
    return mn(mx(d, q), 0) + sqrtf(mx(d, 0) * mx(d, 0) + mx(q, 0) * mx(q, 0)) - e;
}
enum { HULL = 1, GLASS, ACC, DARK, BOX, MARK };
typedef struct {
    float d;
    int m;
} hit;
static inline void U(hit* h, float d, int m) {
    if (d < h->d) {
        h->d = d;
        h->m = m;
    }
}
static int WHICH = 0;
/* a lifting surface: from root to tip, chord along x, thin across n */
static float fin(v3 p, v3 a, v3 b, float c1, float c2, float t1, float t2) {
    v3 ab = sub(b, a);
    float L = len(V(0, ab.y, ab.z));
    v3 s = V(0, ab.y / L, ab.z / L), n = V(0, -ab.z / L, ab.y / L);
    v3 q = sub(p, a);
    float u = q.y * s.y + q.z * s.z, w = q.y * n.y + q.z * n.z, h = cl(u / L, 0, 1);
    float xc = q.x - ab.x * h, c = mixf(c1, c2, h) * .5f, t = mixf(t1, t2, h) * .5f;
    float ex = fabsf(xc) - c + t, eu = mx(-u, u - L);
    float prof = t * (1 - .55f * cl((xc > 0 ? 0 : -xc / c), 0, 1));
    float dx = mx(ex, 0), dw = mx(fabsf(w) - prof * .4f, 0), du = mx(eu, 0);
    return sqrtf(dx * dx + dw * dw + du * du) - prof * .6f;
}
static hit taxi(v3 p) {
    hit h = {1e9f, 0};
    v3 q = V(p.x, fabsf(p.y), p.z);
    // a rounded cabin running into a slim tail boom
    float cab = ell(sub(p, V(.95f, 0, 0)), V(1.85f, .98f, .96f));
    float aft = cap(p, V(-.2f, 0, .26f), V(-4.35f, 0, .62f), .56f, .13f);
    float body = smin(cab, aft, .95f) * .8f;
    U(&h, body, HULL);
    U(&h, fin(q, V(.25f, 0, 1.03f), V(.05f, 5.9f, 1.2f), 1.5f, .92f, .2f, .13f), HULL);    // wing
    U(&h, smin(cap(p, V(.6f, 0, .74f), V(-.12f, 0, .76f), .36f, .3f), 1e3f, .01f), HULL);  // wing root fairing
    for (int k = 0; k < 2; k++) {
        float y = k ? 5.9f : 3.05f, z = k ? 1.2f : 1.12f;  // pods on the wing, tilted up for hover
        U(&h, cap(q, V(.95f, y, z + .02f), V(-1.15f, y, z - .02f), .27f, .12f), HULL);
        U(&h, cap(q, V(.93f, y, z), V(.93f, y, z + .42f), .25f, .17f), HULL);
        U(&h, cap(q, V(.93f, y, z + .45f), V(.93f, y, z + .62f), .09f, .09f), DARK);
    }
    U(&h, fin(q, V(-3.55f, .05f, .62f), V(-4.35f, 1.95f, 2.0f), 1.35f, .8f, .15f, .1f), ACC);  // tail
    U(&h, cap(q, V(-3.95f, 1.95f, 2.02f), V(-5.0f, 1.95f, 2.0f), .2f, .09f), HULL);
    U(&h, cap(q, V(-3.98f, 1.95f, 2.0f), V(-3.98f, 1.95f, 2.34f), .19f, .13f), HULL);
    U(&h, cap(q, V(-3.98f, 1.95f, 2.36f), V(-3.98f, 1.95f, 2.5f), .08f, .08f), DARK);
    U(&h, cap(p, V(1.55f, 0, -.8f), V(1.6f, 0, -1.38f), .07f, .07f), DARK);
    U(&h, cap(V(p.x, p.y, p.z), V(1.6f, -.07f, -1.42f), V(1.6f, .07f, -1.42f), .19f, .19f), DARK);  // wheels
    U(&h, cap(q, V(-.55f, .45f, -.7f), V(-.6f, .95f, -1.36f), .07f, .07f), DARK);
    U(&h, cap(q, V(-.6f, .9f, -1.42f), V(-.6f, 1.04f, -1.42f), .19f, .19f), DARK);
    return h;
}
static hit drone(v3 p) {
    hit h = {1e9f, 0};
    v3 q = V(fabsf(p.x), fabsf(p.y), p.z);
    float b = rbox(sub(p, V(0, 0, .05f)), V(.92f, .68f, .27f), .25f);
    b = smin(b, ell(sub(p, V(.1f, 0, .25f)), V(.72f, .5f, .27f)), .12f);
    U(&h, b, HULL);
    U(&h, cap(q, V(.5f, .4f, .1f), V(1.72f, 1.5f, .2f), .13f, .095f), HULL);
    U(&h, cylz(sub(q, V(1.75f, 1.53f, .28f)), .2f, .2f, .05f), ACC);
    U(&h, cap(q, V(1.75f, 1.53f, .48f), V(1.75f, 1.53f, .6f), .07f, .07f), DARK);
    v3 bx = sub(p, V(0, 0, -.78f));
    U(&h, rbox(bx, V(.66f, .58f, .5f), .07f), BOX);
    U(&h, rbox(sub(p, V(0, 0, -.24f)), V(.3f, .44f, .08f), .03f), DARK);
    U(&h, cap(q, V(.55f, .62f, -.05f), V(.62f, .98f, -1.2f), .05f, .05f), DARK);
    U(&h, cap(q, V(-.0f, .98f, -1.24f), V(1.02f, .98f, -1.24f), .065f, .065f), DARK);
    U(&h, cap(p, V(.86f, 0, -.02f), V(1.0f, 0, -.05f), .13f, .11f), DARK);
    return h;
}
// One part of an aircraft on its own, for the blueprint. The air taxi: body, wing, then each pod, hub, fin and wheel.
// The drone, from 50: body, four arms, four motors, the case, two skids, the camera
static int PARTNO = -1;
static hit one(v3 p) {
    hit h = {1e9f, 0};
    int n = PARTNO;
    if (n == 0) {
        float cab = ell(sub(p, V(.95f, 0, 0)), V(1.85f, .98f, .96f));
        float aft = cap(p, V(-.2f, 0, .26f), V(-4.35f, 0, .62f), .56f, .13f);
        U(&h, smin(cab, aft, .95f) * .8f, HULL);
        return h;
    }
    if (n == 1) {
        v3 q = V(p.x, fabsf(p.y), p.z);
        U(&h, fin(q, V(.25f, 0, 1.03f), V(.05f, 5.9f, 1.2f), 1.5f, .92f, .2f, .13f), HULL);
        return h;
    }
    if (n >= 10 && n < 14) {
        int k = (n - 10) / 2;
        float sg = (n & 1) ? -1 : 1, y = (k ? 5.9f : 3.05f) * sg, z = k ? 1.2f : 1.12f;
        U(&h, cap(p, V(.95f, y, z + .02f), V(-1.15f, y, z - .02f), .27f, .12f), HULL);
        return h;
    }
    if (n >= 20 && n < 24) {
        int k = (n - 20) / 2;
        float sg = (n & 1) ? -1 : 1, y = (k ? 5.9f : 3.05f) * sg, z = k ? 1.2f : 1.12f;
        U(&h, cap(p, V(.93f, y, z), V(.93f, y, z + .42f), .25f, .17f), HULL);
        U(&h, cap(p, V(.93f, y, z + .45f), V(.93f, y, z + .62f), .09f, .09f), DARK);
        return h;
    }
    if (n == 30 || n == 31) {
        v3 q = V(p.x, n == 31 ? -p.y : p.y, p.z);
        U(&h, fin(q, V(-3.55f, .05f, .62f), V(-4.35f, 1.95f, 2.0f), 1.35f, .8f, .15f, .1f), HULL);
        return h;
    }
    if (n == 32 || n == 33) {
        v3 q = V(p.x, n == 33 ? -p.y : p.y, p.z);
        U(&h, cap(q, V(-3.95f, 1.95f, 2.02f), V(-5.0f, 1.95f, 2.0f), .2f, .09f), HULL);
        return h;
    }
    if (n == 34 || n == 35) {
        v3 q = V(p.x, n == 35 ? -p.y : p.y, p.z);
        U(&h, cap(q, V(-3.98f, 1.95f, 2.0f), V(-3.98f, 1.95f, 2.34f), .19f, .13f), HULL);
        U(&h, cap(q, V(-3.98f, 1.95f, 2.36f), V(-3.98f, 1.95f, 2.5f), .08f, .08f), DARK);
        return h;
    }
    if (n == 40) {
        U(&h, cap(p, V(1.55f, 0, -.8f), V(1.6f, 0, -1.38f), .07f, .07f), HULL);
        U(&h, cap(p, V(1.6f, -.07f, -1.42f), V(1.6f, .07f, -1.42f), .19f, .19f), DARK);
        return h;
    }
    if (n == 41 || n == 42) {
        v3 q = V(p.x, n == 42 ? -p.y : p.y, p.z);
        U(&h, cap(q, V(-.55f, .45f, -.7f), V(-.6f, .95f, -1.36f), .07f, .07f), HULL);
        U(&h, cap(q, V(-.6f, .9f, -1.42f), V(-.6f, 1.04f, -1.42f), .19f, .19f), DARK);
        return h;
    }
    if (n == 50) {
        float b = rbox(sub(p, V(0, 0, .05f)), V(.92f, .68f, .27f), .25f);
        U(&h, smin(b, ell(sub(p, V(.1f, 0, .25f)), V(.72f, .5f, .27f)), .12f), HULL);
        return h;
    }
    if (n >= 51 && n < 59) {
        int k = (n - 51) & 3;
        v3 q = V(k < 2 ? p.x : -p.x, k & 1 ? -p.y : p.y, p.z);
        if (n < 55)
            U(&h, cap(q, V(.5f, .4f, .1f), V(1.72f, 1.5f, .2f), .13f, .095f), HULL);
        else {
            U(&h, cylz(sub(q, V(1.75f, 1.53f, .28f)), .2f, .2f, .05f), ACC);
            U(&h, cap(q, V(1.75f, 1.53f, .48f), V(1.75f, 1.53f, .6f), .07f, .07f), DARK);
        }
        return h;
    }
    if (n == 59) {
        U(&h, rbox(sub(p, V(0, 0, -.78f)), V(.66f, .58f, .5f), .07f), BOX);
        return h;
    }
    if (n == 60 || n == 61) {
        v3 q = V(fabsf(p.x), n == 61 ? -p.y : p.y, p.z);
        U(&h, cap(q, V(.55f, .62f, -.05f), V(.62f, .98f, -1.2f), .05f, .05f), DARK);
        U(&h, cap(q, V(-.0f, .98f, -1.24f), V(1.02f, .98f, -1.24f), .065f, .065f), DARK);
        return h;
    }
    if (n == 62) {
        U(&h, cap(p, V(.86f, 0, -.02f), V(1.0f, 0, -.05f), .13f, .11f), DARK);
        return h;
    }
    return h;
}
static hit map(v3 p) { return PARTNO >= 0 ? one(p) : WHICH ? drone(p) : taxi(p); }
static int paint(int m, v3 p) {  // windows and markings, painted on the surface
    if (!WHICH && m == HULL) {
        float ay = fabsf(p.y);
        float belt = -.1f + .16f * (1 - sst(-.2f, 2.2f, p.x)),
              top = p.x > .82f ? mixf(.62f, 1.2f, sst(.82f, 1.5f, p.x)) : mixf(.5f, .62f, sst(-1.f, .8f, p.x));
        if (p.x > -1.05f && p.x < 2.9f && p.z > belt && p.z < top && p.z < .93f) {
            int pillar = fabsf(p.x - .82f) < .05f || fabsf(p.x + .12f) < .045f || (p.x > 1.f && ay < .05f);
            float round = (p.x < -.8f) ? hypotf(p.x + .8f, (p.z - .33f) * .9f) : 0;
            if (!pillar && round < .26f) return GLASS;
            return m;
        }
        if (ay > 4.75f && ay < 5.3f && p.z > 1.0f && p.x < .62f && p.x > -.62f) return ACC;
    }
    if (WHICH && m == BOX && p.y < -.5f) {
        float u = fabsf(p.x), v = fabsf(p.z + .78f);
        if ((u < .115f && v < .33f) || (u < .33f && v < .115f)) return MARK;
    }  // a plus on the side that faces the viewer
    return m;
}
int main(int c, char** a) {
    WHICH = !strcmp(a[1], "drone");
    if (!strncmp(a[1], "part", 4)) PARTNO = atoi(a[1] + 4);
    if (PARTNO >= 50) WHICH = 1;
    int W = atoi(a[2]), H = atoi(a[3]);
    float S = atof(a[4]), cx = atof(a[5]), cy = atof(a[6]), head = atof(a[7]) * M_PI / 180,
          yaw = atof(a[8]) * M_PI / 180, sp = atof(a[9]), bank = atof(a[10]) * M_PI / 180;
    float cp = sqrtf(1 - sp * sp);
    v3 R = V(cosf(yaw), sinf(yaw), 0), D = V(-sinf(yaw) * sp, cosf(yaw) * sp, -cp),
       N = V(-sinf(yaw) * cp, cosf(yaw) * cp, sp);
    v3 L = V(-.52f, .36f, .78f);
    L = mul(L, 1 / len(L));
    unsigned char* o = calloc(W * H, 1);
    float* z = calloc(W * H, 4);
    float ch = cosf(head), sh = sinf(head), cb = cosf(bank), sb = sinf(bank);
#pragma omp parallel for schedule(dynamic, 8)
    for (int j = 0; j < H; j++)
        for (int i = 0; i < W; i++) {
            float sx = (i - cx) / S, sy = (j - cy) / S;
            v3 o0 = add(add(mul(R, sx), mul(D, sy)), mul(N, 14)), d = mul(N, -1);
            float t = 0;
            hit h = {0, 0};
            int ok = 0;
#define LOC(w)                                                          \
    ({                                                                  \
        v3 _w = (w);                                                    \
        v3 _a = V(_w.x * ch + _w.y * sh, -_w.x * sh + _w.y * ch, _w.z); \
        V(_a.x* cb + _a.z * sb, _a.y, -_a.x * sb + _a.z * cb);          \
    })
            for (int k = 0; k < 220 && t < 28; k++) {
                h = map(LOC(add(o0, mul(d, t))));
                if (h.d < .0009f) {
                    ok = 1;
                    break;
                }
                t += mx(h.d * .8f, .0006f);
            }
            if (!ok) continue;
            v3 w = add(o0, mul(d, t));
            float e = .004f;
            float gx = map(LOC(add(w, V(e, 0, 0)))).d - map(LOC(sub(w, V(e, 0, 0)))).d,
                  gy = map(LOC(add(w, V(0, e, 0)))).d - map(LOC(sub(w, V(0, e, 0)))).d,
                  gz = map(LOC(add(w, V(0, 0, e)))).d - map(LOC(sub(w, V(0, 0, e)))).d;
            v3 n = V(gx, gy, gz);
            n = mul(n, 1 / (len(n) + 1e-9f));
            float s = dot(n, L);
            int tone = s > .80f ? 4 : s > .45f ? 3 : s > .08f ? 2 : 1;
            int m = paint(h.m, LOC(w));
            o[j * W + i] = m * 8 + tone;
            z[j * W + i] = t;
        }
    fwrite(o, 1, W * H, stdout);
    if (PARTNO >= 0) fwrite(z, 4, W * H, stdout);
    return 0;
}
