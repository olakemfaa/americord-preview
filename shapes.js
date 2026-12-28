// Runs in the background. Works out where every cell sits for each shape, so the page never stutters.
const S = Math.sin, K = Math.cos, PI = Math.PI, R = Math.random, hyp = Math.hypot;
const CORAL = [.945, .33, .25], RED = [.82, .16, .15], PEACH = [1, .7, .58], SKIN = [1, .56, .45], TEAL = [.5, .79, .84], ICE = [.8, .93, .96], NAVY = [.2, .28, .46], WHITE = [1, .97, .95], GOLD = [1, .78, .42];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const norm = v => { const l = hyp(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const smin = (a, b, k) => { const h = cl(.5 + .5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); };

// ---- evenly spaced points: throw darts, keep the ones that aren't too close to another
function pack(N, gen, area, order) {
  const P = new Float32Array(N * 4), C = new Float32Array(N * 4), Q = new Float32Array(N * 4); let n = 0, r = Math.sqrt(area / N) * .8;
  const M = 1 << 17, head = new Int32Array(M), next = new Int32Array(N); let miss = 0;
  const key = (a, b, c) => ((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) & (M - 1);
  const rebuild = () => { head.fill(-1); for (let i = 0; i < n; i++) { const k = key(Math.floor(P[i * 4] / r), Math.floor(P[i * 4 + 1] / r), Math.floor(P[i * 4 + 2] / r)); next[i] = head[k]; head[k] = i; } }; rebuild();
  while (n < N) {
    const g = gen(); if (!g) continue; const p = g.p, a = Math.floor(p[0] / r), b = Math.floor(p[1] / r), c = Math.floor(p[2] / r), m = g.r || 1, rr = r * r * m * m; let ok = true;
    for (let i = -1; i < 2 && ok; i++) for (let j = -1; j < 2 && ok; j++) for (let k = -1; k < 2 && ok; k++) for (let q = head[key(a + i, b + j, c + k)]; q >= 0; q = next[q]) { const x = P[q * 4] - p[0], y = P[q * 4 + 1] - p[1], z = P[q * 4 + 2] - p[2]; if (x * x + y * y + z * z < rr) { ok = false; break; } }
    if (!ok) { if (++miss > N * .45) { r *= .88; miss = 0; rebuild(); } continue; }
    if (g.fin) g.fin();
    P.set([p[0], p[1], p[2], (g.s || 1)], n * 4); C.set([g.c[0], g.c[1], g.c[2], g.a ?? 1], n * 4); Q.set([g.n[0], g.n[1], g.n[2], g.w ?? 0], n * 4);
    const k = key(a, b, c); next[n] = head[k]; head[k] = n++;
  }
  const base = r * 1.0; for (let i = 0; i < N; i++) P[i * 4 + 3] *= base;
  // neighbours travel together: order the cells by height, with some shuffle
  const idx = [...Array(N).keys()], v = idx.map(i => order ? order(P[i * 4], P[i * 4 + 1], P[i * 4 + 2]) : P[i * 4 + 1] + (R() - .5) * .7); idx.sort((x, y) => v[x] - v[y]);
  const o = [P, C, Q].map(A => { const B = new Float32Array(N * 4); idx.forEach((s, d) => { B[d * 4] = A[s * 4]; B[d * 4 + 1] = A[s * 4 + 1]; B[d * 4 + 2] = A[s * 4 + 2]; B[d * 4 + 3] = A[s * 4 + 3]; }); return B; }); return { P: o[0], C: o[1], Q: o[2] };
}
// ---- pieces
const sph = (x, y, z, r) => p => hyp(p[0] - x, p[1] - y, p[2] - z) - r;
const ell = (x, y, z, a, b, c) => p => { const u = (p[0] - x) / a, v = (p[1] - y) / b, w = (p[2] - z) / c, k = hyp(u, v, w); return (k - 1) * Math.min(a, b, c) * (k < 1 ? 1 : 1) ; };
const cap = (a, b, r1, r2) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] * d[0] + d[1] * d[1] + d[2] * d[2]; return p => { const q = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], h = cl((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / L); return hyp(q[0] - d[0] * h, q[1] - d[1] * h, q[2] - d[2] * h) - (r1 + (r2 - r1) * h); }; };
function surface(sdf, box, color, band = .05) {
  const g = (p, d, e = .004) => norm([sdf([p[0] + e, p[1], p[2]]) - d, sdf([p[0], p[1] + e, p[2]]) - d, sdf([p[0], p[1], p[2] + e]) - d]);
  // look only in the small boxes the surface passes through
  const M = 26, st = [0, 1, 2].map(k => (box[k + 3] - box[k]) / M), reach = hyp(...st) / 2 * 1.5 + band, live = []; for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) for (let k = 0; k < M; k++) { const c = [box[0] + i * st[0], box[1] + j * st[1], box[2] + k * st[2]]; if (Math.abs(sdf(c.map((v, q) => v + st[q] / 2))) < reach) live.push(c); }
  return () => { const v = live[R() * live.length | 0], p = [v[0] + R() * st[0], v[1] + R() * st[1], v[2] + R() * st[2]]; let d = sdf(p); if (Math.abs(d) > band) return null; let n = g(p, d); for (let q = 0; q < 3; q++) p[q] -= n[q] * d;
    const o = { p, n, c: WHITE }; o.fin = () => { d = sdf(p); n = g(p, d); for (let q = 0; q < 3; q++) p[q] -= n[q] * d; const ao = cl(sdf([p[0] + n[0] * .16, p[1] + n[1] * .16, p[2] + n[2] * .16]) / .16) * .5 + cl(sdf([p[0] + n[0] * .06, p[1] + n[1] * .06, p[2] + n[2] * .06]) / .06) * .5; Object.assign(o, { n }, color(p, n, .35 + .65 * ao)); }; return o; };
}
// a tube along a path; w runs 0..1 along it, so a pulse of light can travel through
function tube(path, r, c, t0 = 0, t1 = 1, s = 1) {
  const f = t => { const e = .002, a = path(t), b = path(t + e), T = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), U = norm(cross(T, Math.abs(T[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), V = cross(T, U); return [a, U, V]; };
  return () => { const t = t0 + R() * (t1 - t0), [a, U, V] = f(t), h = R() * 2 * PI, q = typeof r === 'function' ? r(t) : r, n = [U[0] * K(h) + V[0] * S(h), U[1] * K(h) + V[1] * S(h), U[2] * K(h) + V[2] * S(h)]; return { p: [a[0] + n[0] * q, a[1] + n[1] * q, a[2] + n[2] * q], n, c: typeof c === 'function' ? c(t, h) : c, w: t, s, a: 1 }; };
}
const pick = list => { const T = list.reduce((a, b) => a + b[0], 0); return () => { let x = R() * T; for (const [w, g] of list) { if ((x -= w) <= 0) return g(); } return list[0][1](); }; };
const ball = (x, y, z, r, c, w = 0, s = 1) => () => { const u = R() * 2 - 1, h = R() * 2 * PI, q = Math.sqrt(1 - u * u), n = [q * K(h), u, q * S(h)]; return { p: [x + n[0] * r, y + n[1] * r, z + n[2] * r], n, c, w, s, a: 1 }; };
const spin = (p, ax, ay) => { let [x, y, z] = p, c = K(ax), s = S(ax);[y, z] = [y * c - z * s, y * s + z * c]; c = K(ay); s = S(ay); return [x * c + z * s, y, -x * s + z * c]; };

// ---- the shapes
const MAKE = {
  logo(N) { // Americord's own mark: one round cell beside two that are joined
    const a = p => hyp(p[0] + .82, p[1] + .62, p[2]) - .36, b = p => smin(smin(hyp(p[0] + .28, p[1] - .52, p[2]) - .4, hyp(p[0] - .5, p[1] + .58, p[2]) - .4, .05), cap([-.28, .52, 0], [.5, -.58, 0], .13, .13)(p), .34);
    return pack(N, surface(p => Math.min(a(p), b(p)), [-1.3, -1.2, -.6, 1.2, 1.2, .6], (p, n, o) => ({ c: a(p) < b(p) ? CORAL : TEAL, a: o })), 6);
  },
  baby(N) {
    const both = f => [f(1), f(-1)].flat();
    const head = [ell(.06, .86, 0, .6, .56, .5), ell(-.2, .7, 0, .44, .46, .42), ...both(s => ell(-.4, .52, .15 * s, .25, .22, .22)), ell(-.47, .4, 0, .16, .13, .18), ell(-.63, .66, 0, .09, .075, .085), ell(-.6, .49, 0, .07, .05, .1)];
    const ear = both(s => ell(.13, .68, .47 * s, .12, .16, .07));
    const body = [cap([.24, .4, 0], [.5, .02, 0], .3, .42), cap([.5, .02, 0], [.42, -.55, 0], .42, .45), ell(.3, -.72, 0, .44, .36, .46)];
    const legs = both(s => [cap([.26, -.66, .24 * s], [-.44, -.3, .33 * s], .27, .2), cap([-.44, -.3, .33 * s], [-.22, -.86, .22 * s], .185, .125), cap([-.22, -.88, .2 * s], [-.5, -.98, .16 * s], .115, .085), ell(-.55, -.97, .15 * s, .1, .085, .1)]);
    const arms = both(s => [cap([.2, .22, .33 * s], [-.02, -.16, .52 * s], .17, .145), cap([-.02, -.16, .52 * s], [-.47, .14, .3 * s], .14, .1), ell(-.56, .2, .24 * s, .135, .125, .1), cap([-.58, .24, .22 * s], [-.62, .33, .17 * s], .045, .04)]);
    const G = (l, k) => p => { let d = 9; for (const f of l) d = smin(d, f(p), k); return d; }, H = G(head, .1), E = G(ear, .02), B = G(body, .16), L = G(legs, .05), A = G(arms, .05);
    const hatY = p => .31 * (p[0] + .5) + .95 * (p[1] - .99), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, knot = ell(.33, 1.42, 0, .13, .11, .13);
    const hat = p => { const f = hatY(p), h0 = H(p); return f < -.05 ? h0 : Math.min(h0 - .03 * ss(-.02, .02, f) - .035 * ss(-.02, .03, f) * (1 - ss(.1, .15, f)), smin(h0 - .03, knot(p), .05)); };
    const sdf = p => { const h = smin(hat(p), E(p), .035), b = smin(B(p), L(p), .07); return Math.min(smin(h, b, .06), smin(A(p), b, .035)); };
    const arc = (x, y, z, cx, cy, rx, ry) => { const u = (x - cx) / rx, v = (y - cy) / ry; return Math.abs(u) < 1 ? Math.abs(v + Math.sqrt(1 - u * u)) * ry : 9; };
    const col = (p, n, o) => { const [x, y, z] = p, hd = H(p) < .03; let c = mix(SKIN, PEACH, cl(.5 + n[1] * .5)), s = 1; c = mix(c, CORAL, (1 - o) * .7); if (hatY(p) > 0 && Math.min(H(p), knot(p)) < .09 && y > .55) { const f = hatY(p); return { c: f < .12 ? mix(WHITE, ICE, .25) : knot(p) < .02 ? CORAL : [CORAL, WHITE, TEAL, WHITE, WHITE][Math.floor((f - .12) / .062) % 5], a: o, s: 1, w: 2 }; } if (hd) { const ck = cl(1 - hyp(x + .5, y - .5, Math.abs(z) - .27) / .2); c = mix(c, CORAL, ck * .55); if (x < -.2 && arc(x, y, z, -.44, .735, .12, .045) < .014 && Math.abs(z) > .15) { c = [.45, .1, .12]; s = 1; } if (x < -.45 && Math.abs(y - .455) < .011 && Math.abs(z) < .1) c = [.62, .15, .16]; } return { c, a: o, s, w: 2 }; };
    // the cord: two arteries wound round one vein, exactly as it is in life
    const mid = t => [-.12 - 1.28 * t + .32 * S(t * 5.2), -.2 - .5 * t - .95 * t * t + .22 * S(t * 7), .5 * S(t * 3) + .1], wind = k => t => { const m = mid(t), h = t * 34 + k, r = .062; return [m[0] + K(h) * r, m[1] + S(h) * r * .7, m[2] + S(h) * r]; };
    const cord = pick([[2, tube(wind(0), .062, mix(CORAL, RED, .5), .12, 1)], [1.4, tube(wind(2.3), .044, TEAL, .12, 1)], [1.4, tube(wind(4), .044, TEAL, .12, 1)]]);
    return pack(N, pick([[92, surface(sdf, [-.8, -1.15, -.75, 1.05, 1.5, .75], col)], [7, cord]]), 9.2);
  },
  cord(N) { // close up: the vein and two arteries, cells moving through
    const mid = t => [(t - .5) * 5.4, .42 * S((t - .5) * 4.2), .3 * K(t * 5)], w = (k, r) => t => { const m = mid(t), h = t * 15 + k; return [m[0], m[1] + K(h) * r, m[2] + S(h) * r]; };
    return pack(N, pick([[3.2, tube(w(0, .27), .3, t => mix(RED, CORAL, .4 + .3 * S(t * 40)))], [1.5, tube(w(2.35, .36), .17, TEAL)], [1.5, tube(w(3.95, .36), .17, mix(TEAL, NAVY, .35))]]), 17, (x) => x + (R() - .5) * .8);
  },
  map(N) { // the lower 48, with kits travelling to Somerset, New Jersey
    const U = [[-124.7, 48.4], [-123, 48.3], [-122.8, 49], [-95.2, 49], [-95.1, 49.4], [-94.6, 48.7], [-93, 48.6], [-91.4, 48.1], [-89.6, 48], [-92, 46.7], [-90.4, 46.6], [-88.4, 47.4], [-87.7, 46.5], [-85, 46.7], [-84.4, 46.5], [-84.7, 45.8], [-87, 45.7], [-87.9, 44.6], [-87.8, 42.4], [-87.4, 41.6], [-86.6, 41.8], [-86.2, 43], [-86.4, 44], [-85.5, 45], [-84.7, 45.7], [-83.4, 45.1], [-83.4, 44.1], [-82.5, 43.9], [-82.5, 42.7], [-83.2, 41.9], [-82.6, 41.4], [-81, 41.8], [-79, 42.7], [-79, 43.3], [-76.4, 43.5], [-76.2, 44.1], [-74.8, 45], [-71.4, 45], [-70.3, 45.9], [-69.2, 47.4], [-68.3, 47.3], [-67.8, 45.7], [-67, 44.8], [-69, 44], [-70.6, 43.1], [-70.8, 42.3], [-70, 41.7], [-71.4, 41.4], [-73.6, 40.9], [-72, 41], [-74, 40.5], [-74.1, 39.7], [-75, 38.9], [-75.5, 39.4], [-75.1, 38.3], [-76, 37], [-76.3, 38.9], [-76.4, 37], [-75.6, 35.3], [-77, 34.6], [-78.6, 33.8], [-79.3, 33.1], [-81, 32], [-81.4, 30.7], [-80.6, 28.4], [-80, 26.8], [-80.4, 25.2], [-81.2, 25.2], [-81.9, 26.6], [-82.8, 27.9], [-82.7, 29], [-84, 30.1], [-85.3, 29.7], [-86.5, 30.4], [-88.5, 30.4], [-89.6, 30.2], [-89.4, 29.1], [-91.3, 29.4], [-93.8, 29.7], [-95, 29.2], [-97.2, 27.7], [-97.2, 26], [-99.1, 26.4], [-100.3, 28.3], [-101.4, 29.8], [-102.7, 29.7], [-103.2, 29], [-104.5, 29.7], [-106.5, 31.8], [-108.2, 31.8], [-108.2, 31.3], [-111, 31.3], [-114.8, 32.5], [-117.1, 32.5], [-118.4, 33.8], [-120.6, 34.6], [-121.9, 36.6], [-122.5, 37.8], [-123.8, 39.3], [-124.3, 40.4], [-124.1, 41.8], [-124.5, 42.8], [-124, 44.7], [-124, 46.3]];
    const pr = (o, a) => [(o + 96) * K(38 * PI / 180) * .078, (a - 38) * .078 + .0011 * (o + 96) * (o + 96) * .5 - .12], V = U.map(q => pr(...q)), inside = (x, y) => { let c = false; for (let i = 0, j = V.length - 1; i < V.length; j = i++) if ((V[i][1] > y) !== (V[j][1] > y) && x < (V[j][0] - V[i][0]) * (y - V[i][1]) / (V[j][1] - V[i][1]) + V[i][0]) c = !c; return c; };
    const NJ = pr(-74.5, 40.5), from = [[-122.3, 47.5], [-118.2, 34.1], [-104.9, 39.7], [-97.7, 30.4], [-87.7, 41.9], [-80.3, 25.9], [-84.4, 33.8], [-93.2, 45], [-112, 33.5], [-71, 42.4], [-111.9, 40.7], [-90, 35.1]].map(q => pr(...q));
    const land = () => { const x = -2 + R() * 4, y = -1.4 + R() * 2.6; if (!inside(x, y)) return null; return { p: [x, y, 0], n: [0, 0, 1], c: mix(ICE, TEAL, .2 + .7 * R()), w: 2, a: .95 }; };
    const arcs = from.map((f, i) => { const L = hyp(f[0] - NJ[0], f[1] - NJ[1]); return [L * .9, tube(t => [f[0] + (NJ[0] - f[0]) * t, f[1] + (NJ[1] - f[1]) * t, .06 + S(t * PI) * L * .22], .017, CORAL, 0, 1, .85)]; });
    const pins = from.map(f => [.35, ball(f[0], f[1], .05, .05, CORAL, 0)]);
    return pack(N, pick([[34, land], ...arcs, ...pins, [2.4, ball(NJ[0], NJ[1], .1, .12, RED, 1)]]), 8.5, x => x + (R() - .5) * .6);
  },
  bag(N) { // Americord's own five-compartment storage bag, sealed across the top
    const rb = (cx, cy, w, h, d, r) => p => { const x = Math.abs(p[0] - cx) - w + r, y = Math.abs(p[1] - cy) - h + r, z = Math.abs(p[2]) - d + r; return Math.min(Math.max(x, y, z), 0) + hyp(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) - r; };
    const T = [-2, -1, 0, 1, 2].map(i => rb(i * .5, -.12, .2, .84, .17, .16)), film = [-2, -1, 0, 1].map(i => rb(i * .5 + .25, -.12, .1, .8, .02, .015)), caps = [-2, -1, 0, 1, 2].map(i => cap([i * .5, .7, 0], [i * .5, .93, 0], .06, .06)), pipe = [cap([-1, .96, 0], [1.05, .96, 0], .058, .058), cap([1.05, .96, 0], [1.3, .8, 0], .058, .058), cap([1.3, .8, 0], [1.3, .1, 0], .058, .05)];
    const m = l => p => { let d = 9; for (const f of l) d = Math.min(d, f(p)); return d; }, a = m(T), b = m(film), c = m(caps), e = m(pipe);
    return pack(N, surface(p => Math.min(a(p), b(p), c(p), e(p)), [-1.35, -1.05, -.22, 1.42, 1.08, .22], (p, n, o) => { const A = a(p); if (A < .015) { const i = Math.round(p[0] / .5), lab = n[2] > .8 && Math.abs(p[0] - i * .5) < .1 && p[1] > -.62 && p[1] < .38; if (lab) return { c: Math.abs(p[0] - i * .5) < .062 && S(p[1] * 95 + i) > .1 && p[1] < .2 ? NAVY : WHITE, a: 1, w: (i + 2) / 4 }; return { c: mix(RED, CORAL, cl(.45 + n[1] * .4 + n[0] * .2)), a: o, w: (i + 2) / 4 }; } return { c: e(p) < .02 || c(p) < .02 ? mix(CORAL, WHITE, .2) : mix(ICE, CORAL, .25), a: o, w: 2, s: .9 }; }, .04), 14);
  },
  tank(N) { // the vault: a nitrogen tank, cut open so you can see the racks
    const cut = h => h > .42 && h < 2.25, wall = r => () => { const h = R() * 2 * PI; if (cut(h)) return null; const y = -1.15 + R() * 1.95, n = [K(h), 0, S(h)]; return { p: [n[0] * r, y, n[2] * r], n: r > .95 ? n : [-n[0], 0, -n[2]], c: r > .95 ? mix(ICE, WHITE, .5 + .5 * S(y * 26) * .4) : mix(TEAL, NAVY, .45), a: r > .95 ? 1 : .7, w: 2 }; };
    const rim = y => () => { const h = R() * 2 * PI, q = .86 + R() * .18; if (cut(h) && y > .5) return null; return { p: [K(h) * q, y, S(h) * q], n: [0, y > 0 ? 1 : -1, 0], c: ICE, a: 1, w: 2 }; }, base = () => { const h = R() * 2 * PI, q = Math.sqrt(R()) * .98; return { p: [K(h) * q, -1.15, S(h) * q], n: [0, 1, 0], c: mix(NAVY, TEAL, .4), a: .8, w: 2 }; };
    const lid = pick([[3, () => { const h = R() * 2 * PI, q = Math.sqrt(R()) * 1.04; return { p: [K(h) * q, 1.42, S(h) * q], n: [0, 1, 0], c: ICE, a: 1, w: 2 }; }], [2, () => { const h = R() * 2 * PI; return { p: [K(h) * 1.04, 1.24 + R() * .18, S(h) * 1.04], n: [K(h), 0, S(h)], c: mix(ICE, TEAL, .3), a: 1, w: 2 }; }], [.6, tube(t => [K(t * PI) * .3, 1.42 + S(t * PI) * .2, 0], .045, TEAL)]]);
    const racks = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (i || j || 1) for (let k = 0; k < 7; k++) { const mine = i === 0 && j === 1 && k === 4, x = i * .46, z = j * .46, y = -.98 + k * .25; racks.push([mine ? 1.3 : 1, () => { const f = R() * 6 | 0, u = R() * 2 - 1, v = R() * 2 - 1, W = .185, H = .1, D = .185, n = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]][f], p = [f < 2 ? n[0] * W : u * W, f > 1 && f < 4 ? n[1] * H : (f < 2 ? u : v) * H, f > 3 ? n[2] * D : (f < 2 ? v : v) * D]; return { p: [x + p[0], y + p[1], z + p[2]], n, c: mine ? CORAL : mix(ICE, TEAL, .35 + .4 * ((i * 3 + j + k * 5 + 9) % 4) / 3), a: 1, w: mine ? 1 : 2 }; }]); }
    return pack(N, pick([[15, wall(1.02)], [9, wall(.9)], [2, rim(.8)], [3, base], [6, lid], ...racks.map(([w, g]) => [w * .62, g])]), 34);
  },
  rings(N) { // 78 rings, one for every year of lifetime storage
    return pack(N, () => { const y = 1 + (Math.sqrt(R()) * 78 | 0), r = .12 + y * .0205, h = R() * 2 * PI, wob = 1 + .018 * S(h * 3 + y * .12) + .012 * S(h * 5 - y * .07); return { p: [K(h) * r * wob, S(h) * r * wob, .12 * K(r * 3.1) + (R() - .5) * .006], n: [0, 0, 1], c: y < 2 ? RED : mix(ICE, TEAL, .3 + .5 * (y % 10 === 0)), w: y / 78, a: 1, s: y % 10 === 0 ? 1.25 : .92 }; }, 6.2, (x, y) => hyp(x, y) + (R() - .5) * .1);
  },
  blood(N) { // red cells, with one round stem cell among them
    const cells = [[0, 0, 0, .78, .5, .25], [-1.12, .62, -.5, .46, 1.1, .6], [1.05, .78, -.35, .5, .3, -.9], [1.15, -.62, .1, .52, 1.25, .5], [-1.05, -.72, .25, .5, .35, .9], [.12, 1.22, -.7, .4, .9, .1], [-.05, -1.22, -.4, .42, 1.2, -.4], [-1.75, -.02, -.9, .34, .7, 1.2], [1.85, .1, -.9, .32, .5, .2]];
    const G = cells.map(([x, y, z, s, ax, ay], i) => [s * s * 3, i === 0 ? ball(x, y, z, .62, null, 2) : () => { const h = R() * 2 * PI, q = Math.sqrt(R()), sg = R() < .5 ? 1 : -1, th = u => .5 * Math.sqrt(Math.max(0, 1 - u * u)) * (.24 + 1.0 * u * u - .56 * u ** 4) * 1.5, e = .01, y0 = th(q), dy = (th(Math.min(q + e, .999)) - th(Math.max(q - e, 0))) / (2 * e), n = spin(norm([-dy * K(h), sg, -dy * S(h)].map((v, k) => k === 1 ? v : v * 1)), ax, ay), p = spin([K(h) * q * s, sg * y0 * s, S(h) * q * s], ax, ay); return { p: [p[0] + x, p[1] + y, p[2] + z], n, c: mix(RED, CORAL, cl(q * 1.1 - .2)), w: 2, a: .55 + .45 * q }; }]);
    const b = G[0][1]; G[0] = [2.6, () => { const g = b(), n = g.n, bump = .03 * (S(n[0] * 14) * S(n[1] * 13) * S(n[2] * 15)); return { ...g, p: g.p.map((v, i) => v + n[i] * bump), c: mix(TEAL, ICE, cl(.4 + bump * 14)), a: .75 + bump * 8 }; }];
    return pack(N, pick(G), 15);
  },
  tissue(N) { // the cord cut across: one vein, two arteries, and the jelly around them
    const O = (x, y) => .98 + .05 * S(Math.atan2(y, x) * 3 + 1), hole = [[.02, .34, .3, RED], [-.4, -.28, .17, TEAL], [.42, -.26, .17, TEAL]], tilt = p => spin(p, .3, -.5), L = 1.7;
    const face = () => { const x = R() * 2.1 - 1.05, y = R() * 2.1 - 1.05, d = hyp(x, y); if (d > O(x, y)) return null; let near = 9, hc; for (const [a, b, r, c] of hole) { const e = hyp(x - a, y - b) - r; if (e < 0) return null; if (e < near) { near = e; hc = c; } } const grain = S(x * 13 + S(y * 9) * 2) * S(y * 12 + S(x * 8) * 2); return { p: tilt([x, y, .7 + grain * .018]), n: tilt([grain * .2, 0, 1]), c: near < .07 ? hc : d > O(x, y) - .07 ? SKIN : mix(PEACH, WHITE, .5 + grain * .4), a: .85 + grain * .15, w: 2 }; };
    const skin = () => { const h = R() * 2 * PI, z = .7 - R() * L, r = O(K(h), S(h)); return { p: tilt([K(h) * r, S(h) * r, z]), n: tilt([K(h), S(h), 0]), c: mix(SKIN, PEACH, .4 + .4 * S(h * 6 + z * 5)), w: 2 }; }, holes = hole.map(([a, b, r, c]) => [r * 6, () => { const h = R() * 2 * PI, z = .7 - R() * 1.1; return { p: tilt([a + K(h) * r, b + S(h) * r, z]), n: tilt([-K(h), -S(h), 0]), c, a: cl(1 - (.7 - z) * .6), w: 2 }; }]), out = hole.map(([a, b, r, c]) => [r * 3.4, () => { const h = R() * 2 * PI, z = .7 + R() * .5 * (r > .2 ? 1 : .8); return { p: tilt([a + K(h) * r, b + S(h) * r, z]), n: tilt([K(h), S(h), 0]), c: mix(c, WHITE, .15), w: 2 }; }]);
    return pack(N, pick([[5, face], [8, skin], ...holes, ...out]), 19);
  },
  placenta(N) { // a disc with its vessels branching like a tree
    const top = (x, y) => .2 * Math.sqrt(Math.max(0, 1 - (x * x + y * y) / 1.62)), br = []; const grow = (x, y, h, r, len, d) => { const s = 14, b = (R() - .5) * .9, x0 = x, y0 = y, pts = [[x, y]]; let a = h; for (let i = 0; i < s; i++) { a += b / s; x += K(a) * len / s; y += S(a) * len / s; if (hyp(x, y) > 1.17) break; pts.push([x, y]); } if (pts.length < 3) return; const q = d % 2; br.push([len * r * 14, tube(t => { const k = Math.min(t, .9999) * (pts.length - 1), i = Math.min(k | 0, pts.length - 2), f = k - i, X = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, Y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f; return [X, Y, top(X, Y) + r * .55]; }, t => r * (1 - .45 * t), (br.length + d) % 3 ? mix(RED, CORAL, .35) : TEAL, 0, .995)]); if (d < 4) { grow(x, y, a + .5 + R() * .3, r * .68, len * .74, d + 1); grow(x, y, a - .5 - R() * .3, r * .68, len * .74, d + 1); } };
    for (let i = 0; i < 7; i++) grow(0, 0, i / 7 * 2 * PI + .2, .062, .46, 0);
    const disc = () => { const h = R() * 2 * PI, q = Math.sqrt(R()) * 1.27, x = K(h) * q, y = S(h) * q, f = R() < .72; if (!f) return { p: [x, y, -.16 * Math.sqrt(Math.max(0, 1 - q * q / 1.62))], n: [x * .4, y * .4, -1], c: RED, w: 2 }; const lob = S(x * 6 + 1) * S(y * 6); return { p: [x, y, top(x, y) + lob * .02], n: norm([x * .35 + lob * .15, y * .35, 1]), c: mix(SKIN, [.86, .3, .28], .45 + lob * .25 + (q > 1.18 ? -.3 : 0)), a: .8 + lob * .2, w: 2 }; };
    const cord = pick([[2, tube(t => [K(t * 26) * .06 + .5 * t * t, S(t * 26) * .06 + .55 * S(t * 1.7), .2 + t * 1.15], .062, CORAL)], [1.4, tube(t => [K(t * 26 + 2.4) * .06 + .5 * t * t, S(t * 26 + 2.4) * .06 + .55 * S(t * 1.7), .2 + t * 1.15], .042, TEAL)]]);
    const g = pick([[17, disc], ...br.map(([w, f]) => [w * .85, f]), [1.6, cord]]), tl = p => spin(p, -.38, .32); return pack(N, () => { const q = g(); q && (q.p = tl(q.p), q.n = tl(q.n)); return q; }, 14);
  },
  exosome(N) { // a messenger bubble cut open, cargo inside, with others drifting by
    const main = () => { const g = ball(0, 0, 0, 1, TEAL, 2)(), n = g.n; if (n[0] * .62 + n[1] * .42 + n[2] * .66 > .5) return null; return { ...g, c: mix(TEAL, ICE, .5 + .5 * S(n[1] * 24) * S(Math.atan2(n[2], n[0]) * 12)), n: R() < .5 ? n : n }; }, inner = () => { const g = main(); return g && { ...g, p: g.p.map(v => v * .9), n: g.n.map(v => -v), c: mix(NAVY, TEAL, .5), a: .85 }; };
    const spikes = []; for (let i = 0; i < 46; i++) { const u = 1 - 2 * (i + .5) / 46, h = i * 2.39996, q = Math.sqrt(1 - u * u), d = [q * K(h), u, q * S(h)]; if (d[0] * .62 + d[1] * .42 + d[2] * .66 > .42) continue; spikes.push([.16, pick([[1, tube(t => d.map(v => v * (1 + t * .13)), .017, GOLD)], [2, ball(d[0] * 1.17, d[1] * 1.17, d[2] * 1.17, .05, CORAL, 2)]])]); }
    const cargo = [[.12, .1, .12, .2, CORAL], [-.3, -.22, .22, .16, GOLD], [.28, -.36, .02, .14, CORAL], [-.12, .42, .1, .13, GOLD], [.42, .22, -.12, .13, PEACH]].map(([x, y, z, r, c]) => [r * r * 26, ball(x, y, z, r, c, 2)]), rna = [[.9, tube(t => [-.5 + t, .1 * S(t * 16) - .02 + .25 * t, .36 + .1 * K(t * 16)], .032, RED)]], mini = [[-1.75, .9, -.4, .26], [1.7, -.85, -.2, .3], [-1.55, -1, .1, .2], [1.72, .75, -.9, .2], [.4, 1.52, -.6, .17]].map(([x, y, z, r]) => [r * r * 14, ball(x, y, z, r, mix(TEAL, ICE, .4), 2)]);
    return pack(N, pick([[9, main], [6, inner], ...spikes, ...cargo, ...rna, ...mini]), 25);
  },
  kit(N) { // the 4-in-1 collection kit, open
    const F = (o, u, v, n, c, a = 1) => () => { const s = R(), t = R(); return { p: o.map((x, i) => x + u[i] * s + v[i] * t), n, c: typeof c === 'function' ? c(s, t) : c, a, w: 2 }; }, W = 1.1, D = .75, H = .62, y = -.75, navy = mix(NAVY, TEAL, .12), print = (s, t) => hyp((s - .3) * 2.2, (t - .4) * 1.24) < .13 ? CORAL : hyp((s - .43) * 2.2, (t - .66) * 1.24) < .15 || hyp((s - .58) * 2.2, (t - .34) * 1.24) < .15 ? TEAL : WHITE;
    const L = 1.02, a = 1.92, lu = [0, S(a) * L * 1.45, K(a) * L * 1.45], jar = (x, z, r, h, c, lid) => [[r * h * 9, tube(t => [x, y + .1 + h * t, z], r, c)], [r * r * 6, () => { const g = R() * 2 * PI, q = Math.sqrt(R()) * r; return { p: [x + K(g) * q, y + .1 + h, z + S(g) * q], n: [0, 1, 0], c: lid, w: 2 }; }], [r * 1.6, tube(t => [x, y + .1 + h * (.86 + .15 * t), z], r * 1.08, lid)]];
    const g = pick([[2.6, F([-W, y, D], [2 * W, 0, 0], [0, H, 0], [0, 0, 1], print)], [1.4, F([-W, y, -D], [0, 0, 2 * D], [0, H, 0], [-1, 0, 0], mix(WHITE, TEAL, .25))], [1.4, F([W, y, -D], [0, 0, 2 * D], [0, H, 0], [1, 0, 0], mix(WHITE, TEAL, .25))], [2, F([-W, y, -D], [2 * W, 0, 0], [0, H, 0], [0, 0, 1], navy, .8)], [2.6, F([-W, y + .06, -D], [2 * W, 0, 0], [0, 0, 2 * D], [0, 1, 0], navy, .7)], [4, F([-W, y + H, -D], [2 * W, 0, 0], lu, [0, -K(a), S(a)], (s, t) => Math.abs(s - .5) > .47 || Math.abs(t - .5) > .46 ? TEAL : mix(WHITE, ICE, .5))], ...jar(-.72, .05, .27, .72, CORAL, WHITE), ...jar(-.08, -.12, .25, .86, SKIN, TEAL), ...jar(.5, .1, .21, .74, TEAL, WHITE), ...jar(.9, -.28, .13, .9, GOLD, CORAL)]);
    const tl = p => spin(p, .3, -.5); return pack(N, () => { const q = g(); q.p = tl(q.p); q.n = tl(q.n); return q; }, 21);
  },
  field(N) { // one cluster for every listed disease; w holds its number, so filters can light them
    const M = 77; return pack(N, () => { const i = R() * M | 0, h = i * 2.39996, r = .185 * Math.sqrt(i + .6), g = ball(K(h) * r, S(h) * r, .32 * K(r * 1.4) - .2, .115, WHITE)(); g.w = 10 + i; g.c = mix(TEAL, ICE, .4 + .3 * R()); return g; }, 13, (x, y) => hyp(x, y) + (R() - .5) * .3);
  }
};
// letters, from a black and white picture of the word drawn by the page
MAKE.word = (N, { w, h, bits }) => { const ink = []; for (let i = 0; i < bits.length; i++) if (bits[i]) ink.push(i); const s = 3.3 / w, k = Math.min(1, 1.15 / (h * s)) * s; return pack(N, () => { const i = ink[R() * ink.length | 0], x = i % w + R(), y = (i / w | 0) + R(), f = R(), z = f < .8 ? 1 : R() * 2 - 1; return { p: [(x - w / 2) * k, (h / 2 - y) * k, z * .09], n: norm([(R() - .5) * .5, (R() - .5) * .5, 1]), c: mix(mix(CORAL, PEACH, y / h), R() < .1 ? TEAL : CORAL, .3), w: x / w, a: 1 }; }, ink.length * k * k * 1.5, x => x + (R() - .5) * .8); };
onmessage = e => { const { id, name, N, arg } = e.data, t = performance.now(), o = MAKE[name](N, arg); postMessage({ id, name, ...o, ms: performance.now() - t }, [o.P.buffer, o.C.buffer, o.Q.buffer]); };
