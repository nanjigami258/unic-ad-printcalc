/* Folds any dieline into 3D. Every face keeps its flat dieline outline (f), so artwork placed on
   the flat sheet lands on the right panel. A frame maps flat x,y to space; N is the printed side. */
(function (g) {
const PE = g.PE, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp = x => Math.max(0, Math.min(1, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); }, span = (t, a, b) => ease((t - a) / (b - a));
const at = (F, [x, y]) => add(add(F.o, F.X, x), F.Y, y);
const spin = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), d = dot(k, v) * (1 - c), w = cross(k, v); return [0, 1, 2].map(i => v[i] * c + w[i] * s + k[i] * d); };
/* Fold the part on the `dir` side of flat point A back by `deg`, then sink it `lift` mm behind the face. */
const hinge = (F, A, dir, deg, lift = 0) => { const d = add(F.X.map(v => v * dir[0]), F.Y, dir[1]), k = cross(d, F.N.map(v => -v)), a = deg * Math.PI / 180, P = at(F, A), R = v => spin(v, k, a), N = R(F.N); return { o: add(add(P, R(add(F.o, P, -1))), N, -lift), X: R(F.X), Y: R(F.Y), N }; };
const UP = { o: [0, 0, 0], X: [1, 0, 0], Y: [0, -1, 0], N: [0, 0, 1] }, DOWN = { o: [0, 0, 0], X: [1, 0, 0], Y: [0, 0, -1], N: [0, -1, 0] }, LID = { o: [0, 0, 0], X: [1, 0, 0], Y: [0, 0, 1], N: [0, 1, 0] }, MAIL = { o: [0, 0, 0], X: [-1, 0, 0], Y: [0, 0, 1], N: [0, -1, 0] };
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const open = a => { const l = a.length - 1; return Math.hypot(a[0][0] - a[l][0], a[0][1] - a[l][1]) < .01 ? a.slice(0, l) : a; };

PE.canFold = p => !!(p && (p.tube || p.tray || p.mail || p.sheet));
PE.foldFaces = (p, t, T = .4, root) => {
  const out = [], face = (F, f, o = {}) => { const h = (o.holes || []).map(open); out.push({ f, p: f.map(q => at(F, q)), n: F.N, F, holes: h, ...o, holes: h }); return F; }, g1 = T + .25;
  if (p.tray) {
    const { L, W, H, t: tab } = p.tray, B = root || DOWN, a = 90 * span(t, 0, .6), x0 = H, x1 = H + L, y0 = H, y1 = H + W; face(B, box(x0, y0, x1, y1));
    for (const [A, d, poly, x] of [[[x0, y0], [0, -1], box(x0, 0, x1, y0), 1], [[x0, y1], [0, 1], box(x0, y1, x1, y1 + H), 1], [[x0, y0], [-1, 0], box(0, y0, x0, y1)], [[x1, y0], [1, 0], box(x1, y0, x1 + H, y1)]]) {
      const F = face(hinge(B, A, d, a), poly); if (!x || !tab) continue; const lo = poly[0][1], hi = poly[2][1];
      face(hinge(F, [x0, lo], [-1, 0], a, g1 * a / 90), [[x0, lo + 1], [x0 - tab, lo + 4], [x0 - tab, hi - 4], [x0, hi - 1]]); face(hinge(F, [x1, lo], [1, 0], a, g1 * a / 90), [[x1, lo + 1], [x1 + tab, lo + 4], [x1 + tab, hi - 4], [x1, hi - 1]]);
    }
    return out;
  }
  if (p.mail) {
    const { X0, X1, ys: [y0, y1, y2, y3, y4, y5, y6], side, H, T: D, e, ear, W } = p.mail, B = face(root || MAIL, box(X0, y3, X1, y4)), a = 90 * span(t, 0, .35), b = 90 * span(t, .3, .55), c = 90 * span(t, .55, 1), dn = [0, 1], up = [0, -1], lf = [-1, 0], rt = [1, 0];
    const back = face(hinge(B, [X0, y3], up, a), box(X0, y2, X1, y3)), front = face(hinge(B, [X0, y4], dn, a), box(X0, y4, X1, y5));
    for (const [x, d, s] of [[X0, lf, -1], [X1, rt, 1]]) {
      face(hinge(back, [x, y2], d, b, g1), [[x, y2 + 3], [x + s * e, y2 + 3], [x + s * e, y3 - 3], [x, y3 - 1]]); face(hinge(front, [x, y4], d, b, g1), [[x, y4 + 3], [x + s * e, y4 + 3], [x + s * e, y5 - 3], [x, y5 - 1]]);
      const w1 = face(hinge(B, [x, y3], d, a), box(x, y3 + 1, x + s * H, y4 - 1)), m = face(hinge(w1, [x + s * H, y3], d, b), box(x + s * H, y3 + 1.5, x + s * (H + 2 * D), y4 - 1.5)); face(hinge(m, [x + s * (H + 2 * D), y3], d, b), box(x + s * (H + 2 * D), y3 + 2, x + s * (side - D), y4 - 2));
    }
    const f2 = face(hinge(front, [X0, y5], dn, b), box(X0 + D, y5, X1 - D, y5 + 2 * D)); face(hinge(f2, [X0, y5 + 2 * D], dn, b), box(X0 + D, y5 + 2 * D, X1 - D, y6 - D));
    const lid = face(hinge(back, [X0, y2], up, c), box(X0, y1, X1, y2), { holes: p.hole ? [p.hole] : [] }); face(hinge(lid, [X0, y1], up, 90 * span(t, .5, .85), D + g1), box(X0 + 1, y0, X1 - 1, y1));
    for (const [x, d, s] of [[X0, lf, -1], [X1, rt, 1]]) face(hinge(lid, [x, y1], d, 90 * span(t, .45, .8), D + g1), [[x, y1 + 2], [x + s * ear * .5, y1 + 2], [x + s * ear, y1 + ear * .5], [x + s * ear, y2 - W * .12], [x + s * ear * .3, y2 - 2], [x, y2 - 2]]);
    return out;
  }
  if (p.sheet) {
    const { kind, xs, spine, fw, fh, leaves, short } = p.sheet, R = root || UP, W = p.w, H = p.h, block = (F, x0, y0, x1, y1, d, o = {}) => out.push({ block: 1, F, x0, y0, x1, y1, z0: -T, d: Math.max(1, d), ...o });
    if (kind === 'flat') { face(R, box(0, 0, W, H)); block(R, .2, .2, W - .2, H - .2, 4); return out; }
    if (kind === 'fold') { const cuts = [0, ...xs, W]; let F = R; cuts.slice(1).forEach((x, i) => { if (i) F = hinge(F, [cuts[i], 0], [1, 0], (i % 2 ? 1 : -1) * 150 * ease(t)); face(F, box(cuts[i], 0, x, H)); }); return out; }
    if (kind === 'wiro' || kind === 'pad') { face(R, box(0, 0, W, H)); block(R, .4, .4, W - .4, H - .4, Math.max(spine - T, leaves, 3), { board: 1 }); if (kind === 'wiro') out.push({ rings: 1, F: R, W, H, d: Math.max(spine, leaves, 3) + T, left: short ? W > H : H >= W }); return out; }
    const hard = kind === 'hard', trim = hard ? 18 : 0, y0 = trim, y1 = H - trim, S = Math.max(spine, 1.6), mid = W / 2, a = 90 * span(t, 0, 1), c = [trim, mid - S / 2 - (hard ? 8 : 0), mid - S / 2, mid + S / 2, mid + S / 2 + (hard ? 8 : 0), W - trim];
    const F = R; if (hard) face(F, box(c[3], y0, c[4], y1)); face(F, box(c[4], y0, c[5], y1)); const sp = face(hinge(F, [c[3], 0], [-1, 0], a), box(c[2], y0, c[3], y1)), bk = hinge(sp, [c[2], 0], [-1, 0], a); if (hard) face(bk, box(c[1], y0, c[2], y1)); face(bk, box(c[0], y0, c[1], y1));
    const m = hard ? 3 : 0; block(F, c[3] + .5, y0 + m, c[3] + fw, y1 - m, S - 2 * T); return out;
  }
  const U = p.tube, { tops, bots, P } = U, y0 = p.y0, y1 = p.y1, xs = p.xs || [0], body = 90 * (P.length === 2 ? 2 : 1) * span(t, 0, .5), dust = span(t, .48, .7), close = span(t, .66, 1), over = f => Math.max(0, ...f.map(q => q[1])); let F = root || UP;
  if (U.pillow) {
    const w = P[0], N = 36, h = U.pillow / 2 * span(t, .1, 1), d = Math.max(0, -Math.min(0, ...bots[0].crease[0].map(q => q[1]))), z = a => h * (1 - (2 * a / w - 1) ** 2), c = a => d * Math.sqrt(Math.max(0, 1 - (2 * a / w - 1) ** 2)) * span(t, .1, 1);
    for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) { const a = w * i / N, b = w * (i + 1) / N, X = s ? w : 0, k = s ? -1 : 1, pt = (u, y) => [X + k * u, y1 - y, k * z(u)], q = [[a, y1 - c(a)], [b, y1 - c(b)], [b, y0 + c(b)], [a, y0 + c(a)]], f = q.map(([u, y]) => [xs[s] + u, y]); out.push({ f, p: q.map(v => pt(...v)), nn: [a, b, b, a].map(u => { const e = 1e-3, m = (z(u + e) - z(u - e)) / (2 * e), l = Math.hypot(m, 1); return [-m / l * 1, 0, k / l].map((v, j) => j ? v : v); }), n: [0, 0, k], F, holes: [], soft: 1 });
      if (!s) for (const [y, sg] of [[c, 1], [c, -1]]) { const Y = u => sg > 0 ? y1 - (y0 + y(u)) : y1 - (y1 - y(u)), A = [a, Y(a)], B = [b, Y(b)]; out.push({ f: [[a, 0], [b, 0], [b, 1], [a, 1]].map(([u, e]) => [xs[0] + u, sg > 0 ? y0 + y(u) - e * 2 * z(u) : y1 - y(u) + e * 2 * z(u)]), p: [[...A, z(a)], [...B, z(b)], [...B, -z(b)], [...A, -z(a)]], n: [0, sg, 0], F, holes: [], soft: 1 }); } }
    return out;
  }
  const lap = f => over(f[0].out) + over(f[2].out) > P[1] + 1, near = [lap(tops), lap(bots)];
  P.forEach((w, i) => {
    const X = xs[i]; if (i) F = hinge(F, [X, 0], [1, 0], body); face(F, box(X, y0, X + w, y1), { holes: !i && p.hole ? [p.hole] : [], main: 1 });
    if (!i && X > 0) { const ch = Math.min(X * .6, (y1 - y0) * .15); face(hinge(F, [X, 0], [-1, 0], body, g1 * body / 90), [[X, y0 + .5], [0, y0 + ch], [0, y1 - ch], [X, y1 - .5]]); }
    for (const [f, s, k] of [[tops[i], 1, 0], [bots[i], -1, 1]]) {
      if (f.out.length < 3) continue; const Y = s > 0 ? y0 : y1, d = [0, -s], M = ([u, v]) => [X + u, Y - s * v], sd = i % 2, holes = (f.holes || []).map(h => h.map(M));
      if (f.stay) { face(F, f.out.map(M), { holes }); continue; }
      if (U.gable && !k) { const a = 53.75 * span(t, .5, 1), D = U.gable * .62, R = hinge(F, [X, Y], d, a); if (sd) { const ap = [w / 2, D]; face(R, [[0, 0], [w, 0], ap].map(M)); U.apex = U.apex || []; U.apex[i] = at(R, M(ap)); } else { face(R, box(X, Y - D, X + w, Y)); U.edge = U.edge || []; U.edge[i] = [[0, D], [w, D]].map(q => at(R, M(q))); U.edge[i].N = R.N; face(hinge(R, [X, Y - D], d, -a, 0), f.out.filter(q => q[1] >= D - .01).map(M), { holes }); } continue; }
      const layer = sd ? (near[k] ? 2 : 1) + (i > 1 ? .02 : 0) : near[k] && !i ? 1 : 0, pr = sd ? dust : close, a = 90 * pr, R = hinge(F, [X, Y], d, a, layer * g1 * pr);
      if (f.fold) { const D = f.fold; face(R, box(X, Math.min(Y, Y - s * D), X + w, Math.max(Y, Y - s * D))); face(hinge(R, [X, Y - s * D], d, 90 * span(t, .58, .9), g1 * pr), f.out.filter(q => q[1] >= D - .01).map(M), { holes }); } else face(R, f.out.map(M), { holes });
    }
  });
  if (U.gable) for (const i of [1, 3]) { // the corner folds between the roof and the pushed-in gable
    const X = xs[i], w = P[i], D = U.gable * .62, A = U.apex[i], before = U.edge[i - 1][1], after = U.edge[(i + 1) % 4][0], b = out.filter(q => q.main)[i].p;
    for (const [c, e, f, k] of [[b[0], before, [[X, y0], [X, y0 - D], [X + w / 2, y0 - D]], i - 1], [b[1], after, [[X + w, y0], [X + w, y0 - D], [X + w / 2, y0 - D]], (i + 1) % 4]]) out.push({ f, p: [c, e, A].map(q => add(q, U.edge[k].N, -g1)), n: U.edge[k].N, F, holes: [], soft: 1 });
  }
  return out;
};
/* All pieces of the product, put together. t runs from flat (0) to closed (1). */
PE.assemble = (d, t, T) => {
  const P = d.parts, two = P.length === 2 && P[1].tray, one = (i, q, root) => ({ i, faces: PE.foldFaces(P[i], q, T, root), move: [0, 0, 0] });
  if (!two) return [one(0, t)];
  const lim = s => { const v = s.faces.flatMap(f => f.p); return [0, 1, 2].map(k => [Math.min(...v.map(q => q[k])), Math.max(...v.map(q => q[k]))]); }, c = r => (r[0] + r[1]) / 2, put = (s, x, y, z) => { const b = lim(s); s.move = [x - c(b[0]), y - b[1][0], z - c(b[2])]; return b; };
  if (P[0].tube) { const a = one(0, clamp(t / .5), LID), b = one(1, clamp(t / .5), DOWN), k = span(t, .5, 1); put(a, 0, 0, 0); const q = lim(a), z = q[2][1] - q[2][0]; if (t < .5) put(b, 0, 0, z * 1.25); else put(b, 0, T + .4, z * (1.25 - .95 * k)); return [a, b]; }
  const a = one(0, clamp(t / .5), DOWN), b = one(1, clamp(t / .5), LID), k = span(t, .5, 1), A = put(a, 0, 0, 0), h = A[1][1] - A[1][0], B = lim(b), w = A[0][1] - A[0][0], hb = B[1][1] - B[1][0], top = Math.max(h + T + .4 - hb, 0);
  put(b, (1 - span(t, .3, .55)) * w * 1.15, top + (t < .5 ? 0 : 0) + (1 - k) * (h * .9 + hb * .3) * (t > .3 ? 1 : 0), 0); return [a, b];
};
/* Panels that can carry a picture, in flat dieline mm. rot turns the picture so it stands upright on the made-up box. */
PE.zones = d => d.parts.flatMap((p, i) => {
  const z = [], many = d.parts.length > 1, put = (id, name, x, y, w, h, rot = 0) => w > 0 && h > 0 && z.push({ key: i + ':' + id, part: i, id, name: many ? `${p.name.replace(' board', '')}, ${name.toLowerCase()}` : name, x, y, w, h, rot });
  if (p.sheet) { const s = p.sheet; if (s.kind === 'flat' || s.kind === 'wiro' || s.kind === 'pad') put('front', 'Front', 0, 0, p.w, p.h); else if (s.kind === 'fold') [0, ...s.xs].forEach((x, k, a) => put('p' + k, 'Panel ' + (k + 1), x, 0, (a[k + 1] || p.w) - x, p.h)); else { const t = s.kind === 'hard' ? 18 : 0, S = s.spine, m = p.w / 2; put('front', 'Front cover', m + S / 2, t, m - S / 2 - t, p.h - 2 * t); put('back', 'Back cover', t, t, m - S / 2 - t, p.h - 2 * t); if (S > 2) put('spine', 'Spine', m - S / 2, t, S, p.h - 2 * t, -90); } }
  else if (p.tray) { const { L, W, H } = p.tray, lid = i > 0 && !d.parts[0].tube, r = lid ? 0 : 180; put('top', lid ? 'Top' : 'Bottom', H, H, L, W); put('front', 'Front', ...(lid ? [H, H + W] : [H, 0]), L, H, 0); put('back', 'Back', ...(lid ? [H, 0] : [H, H + W]), L, H, 180); put('left', 'Left', 0, H, H, W, 90 + r); put('right', 'Right', H + L, H, H, W, -90 + r); }
  else if (p.mail) { const { X0, ys, H, L, W } = p.mail; put('top', 'Lid', X0, ys[1], L, W, 180); put('front', 'Front', X0, ys[4], L, H, 180); put('back', 'Back', X0, ys[2], L, H); put('left', 'Right side', X0 - H, ys[3], H, W, -90); put('right', 'Left side', X0 + L, ys[3], H, W, 90); }
  else { const h = p.y1 - p.y0, n = P => P.length === 2 ? ['Front', 'Back'] : p.name === 'Sleeve' ? ['Top', 'Right side', 'Bottom', 'Left side'] : ['Front', 'Right side', 'Back', 'Left side'], N = n(p.P); p.P.forEach((w, k) => put('b' + k, N[k], p.xs[k], p.y0, w, h)); p.P.forEach((w, k) => { for (const [f, s, nm] of [[p.tube.tops[k], 1, 'Top'], [p.tube.bots[k], -1, 'Bottom']]) { if (f.fold) put((s > 0 ? 't' : 'u') + k, nm, p.xs[k], s > 0 ? p.y0 - f.fold : p.y1, w, f.fold, s > 0 ? 0 : 0); else if (p.tube.gable && s > 0 && !(k % 2)) put('r' + k, k ? 'Roof, back' : 'Roof, front', p.xs[k], p.y0 - p.tube.gable * .62, w, p.tube.gable * .62); } }); }
  return z;
});
/* The panel a single picture goes to first. */
PE.mainZone = d => { const z = PE.zones(d); return z.find(q => q.part === (d.parts.length > 1 && !d.parts[0].tube ? 1 : 0) && ['top', 'front', 'b0', 'p0'].includes(q.id)) || z[0]; };
})(globalThis);
