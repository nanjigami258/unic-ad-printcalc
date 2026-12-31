/* Parametric dielines. Every part is polylines in mm (y down), so preview, PDF, DXF, SVG and
   blade length all come from the same geometry. part: {name,w,h,cut,crease,perf,glue,outline,dims,labels,blade} */
(function (g) {
const PE = g.PE = g.PE || {}, num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const arc = (cx, cy, r, a0, a1, ry = r, n = 0) => { n = n || Math.max(8, Math.ceil(Math.abs(a1 - a0) / 7.5)); return Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + ry * Math.sin(a)]; }); };
const len = p => p.reduce((t, q, i) => i ? t + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0);
PE.polyLen = len;

/* Flap outlines: u runs along the panel (0..w), v runs outward. Return {out:[[u,v]], crease:[[[u,v],[u,v]]], glue, holes, cuts} */
const flap = {
  none: w => ({ out: [[0, 0], [w, 0]] }),
  tuck: (w, D, t, o) => {
    const r = Math.min(t * .6, w / 4, 12), nr = o.thumb ? Math.min(o.thumbR, t * .8, w / 3) : 0;
    const edge = nr ? arc(w / 2, D + t, nr, 180, 360) : [];
    return { out: [[0, 0], [0, D], [.8, D + 1], ...arc(r + .8, D + t - r, r, 180, 90), ...edge, ...arc(w - r - .8, D + t - r, r, 90, 0), [w - .8, D + 1], [w, D], [w, 0]], crease: [[[0, 0], [w, 0]], [[0, D], [w, D]]], fold: D };
  },
  dust: (w, D, c) => { c = Math.min(c, w / 3, D * .7); return { out: [[0, 0], [1, 0], [2, D * .15], [2, D - c], [2 + c * .5, D], [w - 2 - c, D], [w - 2, D - c], [w - 2, D * .15], [w - 1, 0], [w, 0]], crease: [[[1, 0], [w - 1, 0]]] }; },
  flange: (w, D, s) => ({ out: [[0, 0], [s, 0], [s, D], [w - s, D], [w - s, 0], [w, 0]], crease: [[[s, 0], [w - s, 0]]] }),
  crashL: (w, W) => { const D = W / 2 + Math.min(15, W * .25); return { out: [[0, 0], [1, 0], [2, D], [w * .55, D], [w * .6, W * .45], [w - 2, W * .45], [w - 1, 0], [w, 0]], crease: [[[1, 0], [w - 1, 0]]] }; },
  crashW: (w, W) => { const D = W / 2, k = Math.min(D, w * .9); return { out: [[0, 0], [1, 0], [2, D], [k + Math.min(12, w * .1), D], [w - 2, D * .55], [w - 1, 0], [w, 0]], crease: [[[1, 0], [w - 1, 0]], [[1, 0], [k, D]]], glue: [[1.5, D * .2], [2, D], [k - 2, D]] }; },
  snapA: (w, W) => { const D = W * .7, a = W * .42; return { out: [[0, 0], [1, 0], [2, D], [w * .24, D], [w * .27, a], [w * .73, a], [w * .76, D], [w - 2, D], [w - 1, 0], [w, 0]], crease: [[[1, 0], [w - 1, 0]]] }; },
  snapB: (w, W) => { const a = W * .5, D = W * .72; return { out: [[0, 0], [1, 0], [w * .06, a], [w * .29, a], [w * .29, D - 3], [w * .32, D], [w * .68, D], [w * .71, D - 3], [w * .71, a], [w * .94, a], [w - 1, 0], [w, 0]], crease: [[[1, 0], [w - 1, 0]]] }; },
  snapW: (w, W) => { const D = W * .55; return { out: [[0, 0], [1, 0], [2, D * .35], [w * .25, D], [w * .7, D], [w - 2, D * .35], [w - 1, 0], [w, 0]], crease: [[[1, 0], [w - 1, 0]]] }; },
  hang: (w, h) => { const r = Math.min(6, h / 4); return { out: [[0, 0], [0, h - r], ...arc(r, h - r, r, 180, 90), ...arc(w - r, h - r, r, 90, 0), [w, 0]], stay: true, holes: [euro(w / 2, h * .5, Math.min(1, (w - 16) / 32))] }; },
  roof: (w, W, o) => { const D = W * .62, k = 38, sw = Math.min(80, w * .5); return { out: [[0, 0], [0, D], [0, D + k - 6], ...arc(6, D + k - 6, 6, 180, 90), ...arc(w - 6, D + k - 6, 6, 90, 0), [w, D], [w, 0]], crease: [[[0, 0], [w, 0]], [[0, D], [w, D]]], holes: [slot(w / 2, D + k * .5, sw, 22)] }; },
  gusset: (w, W) => { const D = W * .62; return { out: [[0, 0], [1, 0], [2, D - 3], [5, D], [w - 5, D], [w - 2, D - 3], [w - 1, 0], [w, 0]], crease: [[[1, 0], [w - 1, 0]], [[1, 0], [w / 2, D]], [[w - 1, 0], [w / 2, D]]] }; },
  pillow: (w, d) => { const bow = s => arc(w / 2, 0, w / 2, 180, 0, d * s, 24); return { out: bow(1), crease: [bow(-1)] }; }
};
const slot = (cx, cy, w, h) => { const r = h / 2; return [...arc(cx - w / 2 + r, cy, r, 90, 270), ...arc(cx + w / 2 - r, cy, r, -90, 90), [cx - w / 2 + r, cy + r]]; };
const euro = (cx, cy, k = 1) => { const a = [[-16, -4], [-6, -4], [-6, -4], [-4.5, -7.5], [0, -9], [4.5, -7.5], [6, -4], [16, -4], [16, 3], [6, 3], [4, 5], [-4, 5], [-6, 3], [-16, 3], [-16, -4]]; return a.map(([x, y]) => [cx + x * k, cy + y * k]); };

/* Tube cartons: glue flap + 4 panels, each with a top and bottom flap. */
function tube(name, P, H, glueW, tops, bots, lab) {
  const cut = [], crease = [], glue = [], labels = [], dims = [], top = [], bot = [], xs = [glueW]; P.forEach(p => xs.push(xs[xs.length - 1] + p));
  const ext = a => Math.max(0, ...a.flatMap(f => f.out.map(q => q[1]))), T = ext(tops), B = ext(bots), y0 = T, y1 = T + H;
  P.forEach((w, i) => {
    for (const [f, map, dst] of [[tops[i], q => [xs[i] + q[0], y0 - q[1]], top], [bots[i], q => [xs[i] + q[0], y1 + q[1]], bot]]) {
      const o = f.out.map(map); cut.push(o); dst.push(...o); (f.crease || []).forEach(c => crease.push(c.map(map))); (f.holes || []).forEach(h => cut.push(h.map(map))); if (f.glue) glue.push(f.glue.map(map));
    }
    labels.push({ x: xs[i] + w / 2, y: y0 + H * .25, t: lab[i] }); if (i || glueW) crease.push([[xs[i], y0], [xs[i], y1]]);
    dims.push({ a: [xs[i], y1], b: [xs[i] + w, y1], off: -Math.min(14, H * .12), v: w });
  });
  const end = xs[P.length], ch = Math.min(glueW * .6, H * .15), gl = [[glueW, y0], [0, y0 + ch], [0, y1 - ch], [glueW, y1]];
  if (glueW) { cut.push(gl); glue.push([[glueW - 1, y0 + 2], [1.5, y0 + ch + 1], [1.5, y1 - ch - 1], [glueW - 1, y1 - 2]]); }
  cut.push([[end, y0], [end, y1]]); dims.push({ a: [end, y0], b: [end, y1], off: -Math.min(12, P[P.length - 1] * .25), v: H });
  return { name, w: end, h: T + H + B, cut, crease, perf: [], glue, labels, dims, outline: [...gl.slice().reverse().filter(() => glueW), ...top, ...bot.slice().reverse()], xs, y0, y1, P, tube: { P, tops, bots } };
}
/* Folded tray: base with four walls and glued corner tabs. */
function tray(name, L, W, H, T) {
  const x0 = H, x1 = H + L, y0 = H, y1 = H + W, t = Math.min(H - 1, 18), c = Math.min(4, H * .15), cut = [], crease = [], glue = [];
  // tabs extend from the top and bottom walls beside the end walls
  const o = [[x0 + 0, 0], [x1, 0], [x1, c / 2], [x1 + t, c + 1], [x1 + t, y0 - c - 1], [x1, y0 - .5], [x1 + H, y0], [x1 + H, y1], [x1, y1 + .5], [x1 + t, y1 + c + 1], [x1 + t, y1 + H - c - 1], [x1, y1 + H - c / 2], [x1, y1 + H], [x0, y1 + H], [x0, y1 + H - c / 2], [x0 - t, y1 + H - c - 1], [x0 - t, y1 + c + 1], [x0, y1 + .5], [0, y1], [0, y0], [x0, y0 - .5], [x0 - t, y0 - c - 1], [x0 - t, c + 1], [x0, c / 2], [x0, 0]];
  cut.push(o); crease.push([[x0, y0], [x1, y0]], [[x0, y1], [x1, y1]], [[x0, y0], [x0, y1]], [[x1, y0], [x1, y1]]);
  for (const [x, s] of [[x0, -1], [x1, 1]]) for (const y of [0, y1]) { crease.push([[x, y + c / 2], [x, y + H - c / 2]]); glue.push([[x + s, y + c + 1], [x + s * (t - 1), y + c + 2], [x + s * (t - 1), y + H - c - 2], [x + s, y + H - c - 1]]); }
  return { name, w: L + 2 * H, h: W + 2 * H, cut, crease, perf: [], glue, outline: o.slice(0, -1), labels: [{ x: x0 + L / 2, y: y0 + W / 2, t: name }], dims: [{ a: [x0, y1], b: [x1, y1], off: -8, v: L }, { a: [x1, y0], b: [x1, y1], off: -8, v: W }, { a: [x0, 0], b: [x0, y0], off: 10, v: H }], tray: { L, W, H, t } };
}
/* Roll-end tuck-front mailer, one piece. */
function mailer(L, W, H, T, o) {
  const side = 2 * H + 2 * T, front = 2 * H + 2 * T, lf = Math.max(8, H - T), xa = side, xb = side + L, ys = [0, lf, lf + W, lf + W + H, lf + 2 * W + H, lf + 2 * W + 2 * H, lf + 2 * W + H + front];
  const [, y1, y2, y3, y4, y5, y6] = ys, e = Math.min(H - 2, W * .4), ear = Math.min(H * .9, 60), tab = Math.max(5, T * 2), r = Math.min(8, lf / 2), cr = [], g = 1;
  // right-hand outline from the lid flap down, mirrored for the left
  const R = [[L - r, 0], ...arc(L - r, r, r, -90, 0).slice(1), [L, y1 - .5], [L + ear * .5, y1 + 1], [L + ear, y1 + ear * .5], [L + ear, y2 - W * .12], [L + ear * .3, y2 - g], [L, y2], [L + g, y2 + g], [L + e, y2 + 3], [L + e, y3 - 3], [L + g, y3 - g], [L + side, y3 + 1.5], [L + side, y3 + W * .28], [L + side + tab, y3 + W * .28], [L + side + tab, y3 + W * .42], [L + side, y3 + W * .42], [L + side, y4 - W * .42], [L + side + tab, y4 - W * .42], [L + side + tab, y4 - W * .28], [L + side, y4 - W * .28], [L + side, y4 - 1.5], [L + g, y4 + g], [L + e, y4 + 3], [L + e, y5 - 3], [L + g, y5 - g], [L - T, y5 + T], [L - T, y6 - 2], [L - T - 2, y6]];
  const off = side + tab, right = R.map(([x, y]) => [x + off, y]), left = R.map(([x, y]) => [off + L - x, y]).reverse(), ring = [...right, ...left]; const X0 = off, X1 = off + L;
  cr.push([[X0, y1], [X1, y1]], [[X0, y2], [X1, y2]], [[X0, y3], [X1, y3]], [[X0, y4], [X1, y4]], [[X0, y5], [X1, y5]], [[X0 + T, y5 + 2 * T], [X1 - T, y5 + 2 * T]]);
  for (const [x, s] of [[X0, -1], [X1, 1]]) cr.push([[x, y1], [x, y2]], [[x, y2 + 2], [x, y3 - 2]], [[x, y3], [x, y4]], [[x, y4 + 2], [x, y5 - 2]], [[x + s * H, y3 + 1.5], [x + s * H, y4 - 1.5]], [[x + s * (H + 2 * T), y3 + 1.5], [x + s * (H + 2 * T), y4 - 1.5]]);
  const slits = []; for (const x of [X0 + T, X1 - T]) for (const y of [y3 + W * .28, y4 - W * .42]) slits.push([[x, y - 1], [x, y + W * .14 + 1]]);
  return { name: 'Mailer', w: 2 * off + L, h: y6, cut: [[...ring, ring[0]], ...slits], crease: cr, perf: [], glue: [], outline: ring, labels: [{ x: X0 + L / 2, y: (y1 + y2) / 2, t: 'Lid' }, { x: X0 + L / 2, y: (y2 + y3) / 2, t: 'Back' }, { x: X0 + L / 2, y: (y3 + y4) / 2, t: 'Base' }, { x: X0 + L / 2, y: (y4 + y5) / 2, t: 'Front' }], dims: [{ a: [X0, y4], b: [X1, y4], off: -8, v: L }, { a: [X1, y3], b: [X1, y4], off: -8, v: W }, { a: [X0, y2], b: [X0, y3], off: 10, v: H }], win: [X0 + L / 2, (y1 + y2) / 2, L, W], mail: { X0, X1, ys, side, H, T, L, W, e, ear } };
}

PE.dieline = (j, Tin) => {
  const o = j.dl, L0 = num(j.L), W0 = num(j.W), H0 = num(j.H), T = num(Tin), a = o.allow ? T : 0, G = num(o.glue);
  const L = L0 + a, W = W0 + a, H = H0 + (o.allow ? 2 * T : 0), P = [L, W, L, W - (o.allow ? Math.max(T, .5) : 0)], tuck = num(o.tuck), dD = W0 * num(o.dust), ch = num(o.chamfer), op = { thumb: o.thumb, thumbR: num(o.thumbR) };
  const F = flap, lab = ['Front', 'Side', 'Back', 'Side'], du = w => F.dust(w, dD, ch), tk = () => F.tuck(L, W, tuck, op), no = () => F.none(L); let parts, note = '';
  const hang = () => o.hang || j.style === 'hang' ? F.hang(L, 35) : no();
  const crash = () => [F.crashL(P[0], W), F.crashW(P[1], W), F.crashL(P[2], W), F.crashW(P[3], W)], snap = () => [F.snapB(P[0], W), F.snapW(P[1], W), F.snapA(P[2], W), F.snapW(P[3], W)];
  const top = () => [tk(), du(P[1]), hang(), du(P[3])];
  switch (j.style) {
    case 'ste': parts = [tube('Box', P, H, G, top(), [tk(), du(P[1]), no(), du(P[3])], lab)]; break;
    case 'crash': parts = [tube('Box', P, H, G, top(), crash(), lab)]; note = 'Ask your die-maker to check the lock-bottom flaps with a sample cut before making the die.'; break;
    case 'snap': parts = [tube('Box', P, H, G, top(), snap(), lab)]; note = 'Ask your die-maker to check the snap-lock flaps with a sample cut before making the die.'; break;
    case 'rsc': { const s = Math.max(2, T * .8), D = (W0 + a) / 2; parts = [tube('Box', P, H, G, P.map(w => F.flange(w, D, s)), P.map(w => F.flange(w, D, s)), lab)]; break; }
    case 'gable': parts = [tube('Box', P, H, G, [F.roof(P[0], W, op), F.gusset(P[1], W), F.roof(P[2], W, op), F.gusset(P[3], W)], snap(), lab)]; note = 'Ask your die-maker to check the gable and base flaps with a sample cut before making the die.'; break;
    case 'pillow': { const d = Math.min(H0, W0 * .6) / 2; parts = [tube('Box', [W, W], L0, G, [F.pillow(W, d), F.pillow(W, d)], [F.pillow(W, d), F.pillow(W, d)], ['Front', 'Back'])]; break; }
    case 'topbottom': { const lh = num(j.lidH) || H0; parts = [tray('Base', L, W, H0 + T, T), tray('Lid', L0 + 4 * T + 1.5, W0 + 4 * T + 1.5, lh, T)]; break; }
    case 'sleeve': { const s = [L0 + 3 * T + 1, H0 + 3 * T + 1, L0 + 3 * T + 1, H0 + 2.5 * T + .5]; parts = [tube('Sleeve', s, W0, G, s.map(w => F.none(w)), s.map(w => F.none(w)), ['Top', 'Side', 'Bottom', 'Side']), tray('Tray', L, W, H0, T)]; break; }
    case 'mailer': parts = [mailer(L, W, H, Math.max(T, .3), op)]; note = 'Ask your die-maker to check the locking tabs with a sample cut before making the die.'; break;
    default: parts = [tube('Box', P, H, G, top(), [no(), du(P[1]), tk(), du(P[3])], lab)];
  }
  if (j.style === 'gable') parts[0].tube.gable = W; if (j.style === 'pillow') parts[0].tube.pillow = Math.min(H0, W0 * .6);
  const p = parts[0]; let win = false;
  if (o.window) {
    const [cx, cy, pw, ph] = p.win || [p.xs ? p.xs[0] + p.P[0] / 2 : p.w / 2, p.xs ? p.y0 + (p.y1 - p.y0) / 2 : p.h / 2, p.xs ? p.P[0] : L, p.xs ? p.y1 - p.y0 : W], w = num(o.winW), h = num(o.winH), x = cx + num(o.winX), y = cy + num(o.winY);
    if (w > 0 && h > 0 && Math.abs(num(o.winX)) + w / 2 <= pw / 2 - 3 && Math.abs(num(o.winY)) + h / 2 <= ph / 2 - 3) {
      win = true; const r = o.winShape === 'round' ? Math.min(8, w / 4, h / 4) : 0;
      p.cut.push(o.winShape === 'oval' ? arc(x, y, w / 2, 0, 360, h / 2, 48) : r ? [...arc(x + w / 2 - r, y - h / 2 + r, r, -90, 0), ...arc(x + w / 2 - r, y + h / 2 - r, r, 0, 90), ...arc(x - w / 2 + r, y + h / 2 - r, r, 90, 180), ...arc(x - w / 2 + r, y - h / 2 + r, r, 180, 270), [x + w / 2 - r, y - h / 2]] : [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2], [x - w / 2, y - h / 2]]); p.hole = p.cut[p.cut.length - 1];
    } else note = 'The window does not fit inside the front panel with a 3 mm margin, so it was left out.';
  }
  if (o.perf && p.xs) { const y = p.y0 + num(o.perfAt); if (y > p.y0 + 2 && y < p.y1 - 2) p.perf.push([[p.xs[0], y], [p.w, y]]); }
  for (const q of parts) q.blade = [...q.cut, ...q.crease, ...q.perf].reduce((t, x) => t + len(x), 0);
  return { parts, window: win, note, T };
};
/* The drawing for any product: box dieline, rigid board blanks, or open cover with spine folds. */
PE.drawing = (j, q) => {
  if (j.type === 'carton' || j.type === 'corrugated') return j.flatMode === 'manual' ? null : PE.dieline(j, q.info.T);
  const mk = (name, w, h, cut, crease, outline, labels, dims) => ({ name, w, h, cut, crease, perf: [], glue: [], outline, labels, dims, blade: [...cut, ...crease].reduce((t, x) => t + len(x), 0) });
  const rect = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]];
  if (j.type === 'rigid') {
    const cross = (name, w, h, d) => { const o = [[d, 0], [w - d, 0], [w - d, d], [w, d], [w, h - d], [w - d, h - d], [w - d, h], [d, h], [d, h - d], [0, h - d], [0, d], [d, d]]; return mk(name, w, h, [[...o, o[0]]], [[[d, d], [w - d, d]], [[d, h - d], [w - d, h - d]], [[d, d], [d, h - d]], [[w - d, d], [w - d, h - d]]], o, [{ x: w / 2, y: h / 2, t: name }], [{ a: [d, h - d], b: [w - d, h - d], off: -8, v: w - 2 * d }, { a: [w - d, d], b: [w - d, h - d], off: -8, v: h - 2 * d }]); }, box = (q, d) => { q.tray = { L: q.w - 2 * d, W: q.h - 2 * d, H: d, t: 0 }; return q; };
    const [a, b] = q.parts; return { parts: [box(cross('Base board', a.w, a.h, num(j.H)), num(j.H)), box(cross('Lid board', b.w, b.h, num(j.lidH)), num(j.lidH))], note: 'Greyboard blanks. Wrap paper is 20 mm larger on every side.' };
  }
  const flat = j.type === 'flat' ? [num(j.fw), num(j.fh)] : q.info.open || [num(j.fw), num(j.fh)], [w, h] = flat, sp = q.info.spine || 0, xs = [], fw = num(j.fw);
  if (j.type === 'book') { if (j.bind === 'fold') for (let i = 1; i < num(j.panels); i++) xs.push(fw * i); else if (j.bind === 'saddle') xs.push(w / 2); else if (j.bind === 'perfect') xs.push(w / 2 - sp / 2, w / 2 + sp / 2); else if (j.bind === 'hard') xs.push(w / 2 - sp / 2 - 8, w / 2 - sp / 2, w / 2 + sp / 2, w / 2 + sp / 2 + 8); const f = num(j.flap); if (f && (j.bind === 'perfect' || j.bind === 'saddle')) xs.push(f, w - f); }
  const o = rect(w, h), nm = j.type === 'flat' ? 'Print' : j.bind === 'fold' ? 'Open leaflet' : 'Cover, open size';
  const m = mk(nm, w, h, [[...o, o[0]]], xs.map(x => [[x, 0], [x, h]]), o, [{ x: w * .25, y: h / 2, t: nm }], sp > 0 && xs.length > 1 ? [{ a: [w / 2 - sp / 2, h], b: [w / 2 + sp / 2, h], off: -10, v: sp }] : []); m.sheet = { kind: j.type === 'flat' ? 'flat' : j.bind, xs, spine: sp, fw, fh: num(j.fh), leaves: num(j.pages) / 2 * .1 + 1, short: j.bindEdge === 'short' };
  return { parts: [m], note: '' };
};
/* One list of drawing steps shared by the SVG preview, PDF and DXF. */
PE.LAYERS = { cut: ['CUT', '#FF0000', 1], crease: ['CREASE', '#0000FF', 5], perf: ['PERFORATION', '#00AA00', 3], bleed: ['BLEED', '#FF00FF', 6], glue: ['GLUE', '#8a8a8a', 8], dim: ['DIMENSIONS', '#555555', 9] };
PE.ops = (p, o) => {
  const ops = [], s = Math.max(2.6, Math.min(9, Math.max(p.w, p.h) / 48)), f = v => (Math.round(v * 10) / 10) + '', L = (layer, pts) => ops.push({ layer, pts });
  p.glue.forEach(pts => ops.push({ layer: 'glue', pts, fill: true })); if (o.bleed) PE.bleedPath(p, o.bleed).forEach(x => L('bleed', x));
  p.cut.forEach(x => L('cut', x)); p.crease.forEach(x => L('crease', x)); p.perf.forEach(x => L('perf', x));
  if (o.dims) {
    const dim = (a, b, off, v) => {
      const vert = Math.abs(a[0] - b[0]) < .01, A = vert ? [a[0] + off, a[1]] : [a[0], a[1] + off], B = vert ? [b[0] + off, b[1]] : [b[0], b[1] + off], h = s * .55, d = vert ? [0, Math.sign(B[1] - A[1])] : [Math.sign(B[0] - A[0]), 0], n = [d[1], d[0]];
      L('dim', [A, B]); for (const [q, k] of [[A, 1], [B, -1]]) L('dim', [[q[0] + d[0] * h * k + n[0] * h * .5, q[1] + d[1] * h * k + n[1] * h * .5], q, [q[0] + d[0] * h * k - n[0] * h * .5, q[1] + d[1] * h * k - n[1] * h * .5]]);
      ops.push({ layer: 'dim', text: f(v), x: (A[0] + B[0]) / 2 + (vert ? -s * .45 : 0), y: (A[1] + B[1]) / 2 - (vert ? 0 : s * .45), size: s, rot: vert ? -90 : 0 });
    };
    p.dims.forEach(d => dim(d.a, d.b, d.off, d.v)); const m = num(o.bleed) + s * 2; dim([0, p.h], [p.w, p.h], m, p.w); dim([0, 0], [0, p.h], -m, p.h);
    p.labels.forEach(l => ops.push({ layer: 'dim', text: l.t, x: l.x, y: l.y, size: s * 1.15, rot: 0 }));
    if (o.grain) { const x = p.w + m, y = p.h / 2, k = Math.min(p.h * .3, 40); L('dim', [[x, y - k], [x, y + k]]); for (const t of [-1, 1]) L('dim', [[x - s * .5, y + t * (k - s)], [x, y + t * k], [x + s * .5, y + t * (k - s)]]); ops.push({ layer: 'dim', text: 'Grain', x: x + s * 1.2, y, size: s, rot: -90 }); }
  }
  return { ops, pad: o.dims ? num(o.bleed) + s * 4 : num(o.bleed) + 3, size: s };
};
/* Bleed: outline grown by d mm (uses clipper-lib when present). */
PE.bleedPath = (part, d) => {
  const C = g.ClipperLib; if (!C || !(d > 0)) return [];
  const S = 1000, sol = new C.Paths(), co = new C.ClipperOffset(2, 50); let path = [part.outline.map(([x, y]) => ({ X: Math.round(x * S), Y: Math.round(y * S) }))];
  path = C.Clipper.SimplifyPolygons(path, C.PolyFillType.pftNonZero); co.AddPaths(path, C.JoinType.jtMiter, C.EndType.etClosedPolygon); co.Execute(sol, d * S);
  return sol.filter(p => C.Clipper.Orientation(p) === C.Clipper.Orientation(sol[0])).map(p => [...p, p[0]].map(q => [q.X / S, q.Y / S]));
};
})(globalThis);
