/* Pricing engine. Pure functions, no screen code. All lengths are mm, converted on entry. */
(function (g) {
const PE = g.PE = g.PE || {}, IN = 25.4;
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const ceil = v => Math.ceil(v - 1e-9), SQIN = IN * IN;
PE.num = num;
PE.sizes = s => String(s || '').split(/[;,]/).map(x => x.toLowerCase().split(/[x×*]/).map(num)).filter(a => a[0] > 0 && a[1] > 0).map(([a, b]) => ({ a: Math.max(a, b), b: Math.min(a, b), name: a + '×' + b }));

/* Best way to place w×h cells in UW×UH: 0°, 90°, and a grid with a turned strip. */
PE.fit = (w, h, UW, UH, grain = 'any') => {
  const out = [];
  if (!(w > 0 && h > 0 && UW > 0 && UH > 0)) return { ups: 0, cells: [], angle: '0°' };
  const n = (a, b) => Math.min(400, Math.floor((a + 1e-6) / b));
  const grid = (cw, ch, X, Y, W, H, rot) => { const c = n(W, cw), r = n(H, ch), a = []; for (let y = 0; y < r; y++) for (let x = 0; x < c; x++) a.push({ x: X + x * cw, y: Y + y * ch, w: cw, h: ch, rot }); return a; };
  const A = grid(w, h, 0, 0, UW, UH, false), B = grid(h, w, 0, 0, UW, UH, true);
  if (grain !== '90') out.push({ cells: A, angle: '0°' });
  if (grain !== '0') out.push({ cells: B, angle: '90°' });
  if (grain === 'any') for (const [cw, ch, rot] of [[w, h, false], [h, w, true]]) {
    for (let r = 1; r <= Math.min(40, n(UH, ch)); r++) out.push({ cells: grid(cw, ch, 0, 0, UW, r * ch + 1e-5, rot).concat(grid(ch, cw, 0, r * ch, UW, UH - r * ch, !rot)), angle: 'mixed' });
    for (let c = 1; c <= Math.min(40, n(UW, cw)); c++) out.push({ cells: grid(cw, ch, 0, 0, c * cw + 1e-5, UH, rot).concat(grid(ch, cw, c * cw, 0, UW - c * cw, UH, !rot)), angle: 'mixed' });
  }
  let best = out[0]; for (const o of out) if (o.cells.length > best.cells.length) best = o;
  return { ups: best.cells.length, cells: best.cells, angle: best.angle, ups0: A.length, ups90: B.length };
};

function Ctx(job, masters) {
  const idx = {}; for (const t in masters) { idx[t] = {}; for (const r of masters[t]) idx[t][r.id] = r; }
  const c = {
    job, masters, row: (t, id) => idx[t]?.[id], warn: [],
    r(t, id, f = 'rate') { const k = t + '/' + id + '/' + f, o = job.overrides?.[k]; return o !== undefined && o !== '' ? num(o) : num(idx[t]?.[id]?.[f]); }
  };
  return c;
}
const need = (c, t, id) => { const r = c.row(t, id); if (!r) throw Error(`“${id || '?'}” is not in the ${PE.TABLES[t].title} table. Choose another.`); return r; };

/* One line of cost: amount = MAX(quantity × rate, minimum) */
const line = (c, o) => {
  const [t, id, f = 'rate'] = o.key; const rate = c.r(t, id, f), min = o.minKey ? c.r(...o.minKey) * (o.minTimes || 1) : 0;
  const raw = o.qty * rate, amount = o.qty > 0 ? Math.max(raw, min) : 0;
  return { group: o.group, label: o.label, qty: o.qty, unit: o.unit, rate, rateKey: t + '/' + id + '/' + f, minKey: o.minKey && o.minKey.join('/'), min, minHit: amount > raw + 1e-9, amount, tooling: !!o.tooling };
};
/* A row of the Processes table; "basis" decides what the rate is multiplied by. */
const proc = (c, id, m, n = 1, label) => {
  const p = need(c, 'processes', id); n = num(n) || 0; let qty = 0, unit = '';
  if (/sheet/.test(p.basis) && !(m.sheets > 0)) { m = { ...m, sheets: 0, sheetArea: 0 }; const w = `${p.name} is charged per sheet on the Rates screen, but there is no sheet to count here. It is not in this price. Charge it per piece or per 1,000 pcs.`; if (!c.warn.includes(w)) c.warn.push(w); }
  switch (p.basis) {
    case '100 sq in of sheet': qty = m.sheetArea / SQIN / 100 * m.sheets * n; unit = '100 sq in'; break;
    case 'sq in per piece': qty = m.pcs * n; unit = 'sq in'; break;
    case '1,000 sheets': qty = m.sheets / 1000 * n; unit = '1,000 sheets'; break;
    case '1,000 pcs': qty = m.pcs / 1000 * n; unit = '1,000 pcs'; break;
    case 'piece': qty = m.pcs * n; unit = 'pc'; break;
    case 'section': qty = m.pcs * n; unit = 'section'; break;
    case 'inch per piece': qty = m.pcs * n; unit = 'inch'; break;
    default: qty = n; unit = 'job';
  }
  return line(c, { group: p.group === 'Finish' ? 'Finishing' : p.group === 'Add-on' ? 'Add-ons' : p.group === 'Binding' ? 'Making & binding' : 'Post-press', label: label || p.name, qty, unit, key: ['processes', id], minKey: ['processes', id, 'min'] });
};

/* Price one sheet-fed part (carton blank, cover, text pages, wrap, unprinted board).
   part: name,w,h (trim mm), paper, cf,cb,spot,metal, fin:[[id,n]], per (pieces per unit), text:{pages,folded} */
function sheetPart(c, part, qty) {
  const j = c.job, P = need(c, 'papers', part.paper), printed = (part.cf + part.cb + part.spot + part.metal) > 0;
  const bleed = part.bleed ?? num(j.bleed), cw = part.w + 2 * bleed, ch = part.h + 2 * bleed;
  let sizes = PE.sizes(P.sizes); if (!sizes.length) throw Error(`${P.name} has no sheet sizes. Add them on the Rates screen.`);
  if (j.sheet !== 'auto' && !part.free) { const s = PE.sizes(j.sheet)[0]; if (s) sizes = [s]; }
  const CF = part.cf + part.spot + part.metal, CB = part.cb;
  const presses = !printed ? [null] : c.masters.presses.filter(p => (part.free || j.press === 'auto' || p.id === j.press) && !(num(p.plate) === 0 && part.spot + part.metal > 0));
  const cand = [];
  for (const s of sizes) for (const cut of (j.cuts || part.free ? [1, 2, 3, 4] : [1])) {
    let a = s.a, b = s.b; if (cut === 2 || cut === 4) a /= 2; if (cut === 3) a /= 3; if (cut === 4) b /= 2; if (a < b) [a, b] = [b, a];
    for (const pr of presses) {
      if (pr && (a > num(pr.maxW) + .01 || b > num(pr.maxH) + .01 || a < num(pr.minW) - .01 || b < num(pr.minH) - .01)) continue;
      const SW = a * IN, SH = b * IN, side = printed ? num(j.side) : 0, grip = printed ? num(j.gripper) : 0;
      const lay = PE.fit(cw, ch, SW - 2 * side, SH - grip - side, part.free ? 'any' : j.grain);
      if (!lay.ups) continue;
      // press forms: how many different sheets, and how many copies of each piece per sheet
      let runs = [{ n: 1, ups: lay.ups }], sections = 0, ppf = 0;
      if (part.text) {
        ppf = 2 * lay.ups; if (part.text.folded) { ppf = [64, 32, 16, 8, 4].find(x => x <= ppf); if (!ppf) continue; }
        let rem = part.text.pages % ppf; const full = Math.floor(part.text.pages / ppf); runs = full ? [{ n: full, ups: 1, pages: ppf }] : [];
        while (rem > 0) { const s2 = part.text.folded ? [32, 16, 8, 4].find(x => x <= rem) || rem : rem; runs.push({ n: 1, ups: Math.max(1, Math.floor(ppf / s2)), pages: s2 }); rem -= s2; }
        sections = runs.reduce((t, r) => t + r.n, 0);
      }
      const unitN = pr ? Math.max(1, num(pr.units)) : 1, pf = ceil(CF / unitN), pb = ceil(CB / unitN), passes = pf + pb;
      const setup = pr ? num(pr.setup) * passes : 0, wastePct = pr ? num(pr.waste) : c.r('general', 'cutWaste');
      let net = 0, gross = 0, impr = 0; const forms = runs.reduce((t, r) => t + r.n, 0);
      for (const r of runs) { r.net = ceil(qty * (part.per || 1) / r.ups); r.gross = r.net + setup + ceil(r.net * wastePct / 100); net += r.net * r.n; gross += r.gross * r.n; }
      const parents = ceil(gross / cut), kgSheet = s.a * IN * s.b * IN * num(P.gsm) / 1e9, kg = parents * kgSheet, L = [];
      L.push(line(c, { group: 'Paper & board', label: `${part.name}: ${P.name}, ${s.name} in`, qty: kg, unit: 'kg', key: ['papers', P.id] }));
      if (pr) {
        const wt = j.workTurn && CB > 0 && CF === CB && lay.ups % 2 === 0 && !part.text, plates = (wt ? CF : CF + CB) * forms;
        if (num(pr.plate) || c.r('presses', pr.id, 'plate')) L.push(line(c, { group: 'Printing', label: `${part.name}: plates${wt ? ' (work & turn)' : ''}`, qty: plates, unit: 'plate', key: ['presses', pr.id, 'plate'] }));
        if (c.r('presses', pr.id, 'makeready')) L.push(line(c, { group: 'Printing', label: `${part.name}: make-ready`, qty: passes * forms, unit: 'pass', key: ['presses', pr.id, 'makeready'] }));
        // minimum applies to every pass of every form
        const rate = c.r('presses', pr.id), min = c.r('presses', pr.id, 'min'); let amt = 0, hit = false;
        for (const r of runs) { const one = r.gross / 1000 * rate; if (min > one) hit = true; amt += Math.max(one, min) * passes * r.n; impr += r.gross * passes * r.n; }
        L.push({ group: 'Printing', label: `${part.name}: ${pr.name}`, qty: impr / 1000, unit: '1,000 impr.', rate, rateKey: `presses/${pr.id}/rate`, minKey: `presses/${pr.id}/min`, min, minHit: hit, amount: amt });
        if (part.spot) L.push(line(c, { group: 'Printing', label: 'Pantone / spot ink', qty: part.spot * forms, unit: 'plate', key: ['inks', 'spot'] }));
        if (part.metal) L.push(line(c, { group: 'Printing', label: 'Metallic ink', qty: part.metal * forms, unit: 'plate', key: ['inks', 'metal'] }));
      }
      const m = { sheetArea: SW * SH, sheets: gross, pcs: qty * (part.per || 1) };
      for (const [id, n] of part.fin || []) L.push(proc(c, id, m, n));
      // Costs that follow from the sheet count when the cheapest one is chosen: areaCost is what is pasted behind it (waste too), sectionCost is folding, gathering and sewing
      cand.push({ name: part.name, paperName: P.name, lines: L, total: L.reduce((t, x) => t + x.amount, 0) + (part.areaCost || 0) * gross * SW * SH + (part.sectionCost || 0) * sections * qty, sheet: s, cut, press: pr, SW, SH, side, grip, lay, cw, ch, w: part.w, h: part.h, bleed, net, gross, parents, kg, kgSheet, forms, sections, ppf, plates: CF + CB, passes,
        waste: 100 * (1 - lay.ups * part.w * part.h / (SW * SH)), pages: part.text?.pages });
    }
  }
  if (!cand.length) throw Error(`${part.name} (${part.w.toFixed(0)} × ${part.h.toFixed(0)} mm flat) does not fit any available sheet and press. Add a bigger sheet or press, or change the size.`);
  cand.sort((x, y) => x.total - y.total); const best = cand[0], seen = {};
  best.options = cand.filter(x => { const k = x.sheet.name + '/' + x.cut; return seen[k] ? 0 : seen[k] = 1; }).slice(0, 6).map(x => ({ sheet: x.sheet.name, cut: x.cut, press: x.press?.name || 'Cut only', ups: x.lay.ups, waste: x.waste, total: x.total }));
  return best;
}
const die = (c, bladeMm, ups, area) => [
  line(c, { group: 'Tooling', label: 'Die blade and rule', qty: bladeMm / IN * ups, unit: 'inch', key: ['tooling', 'blade'], minKey: ['tooling', 'blade', 'min'], tooling: true }),
  line(c, { group: 'Tooling', label: 'Wooden die base', qty: area / SQIN, unit: 'sq in', key: ['tooling', 'base'], minKey: ['tooling', 'base', 'min'], tooling: true })];
const block = (c, name, sqin, ups) => line(c, { group: 'Tooling', label: name + ' block', qty: sqin * ups, unit: 'sq in', key: ['tooling', 'block'], minKey: ['tooling', 'block', 'min'], tooling: true });

PE.spine = (pages, leafMm) => pages / 2 * leafMm;

PE.quote = (job, masters, qty) => {
  const c = Ctx(job, masters), j = job, lines = [], parts = [], warn = c.warn; let kg = 0, info = {};
  qty = Math.round(num(qty)); if (!(qty > 0)) throw Error('Enter a quantity above zero.');
  const colors = { cf: num(j.cf), cb: num(j.cb), spot: num(j.spot), metal: num(j.metal) }, blank = { cf: 0, cb: 0, spot: 0, metal: 0 };
  const add = p => { parts.push(p); lines.push(...p.lines); kg += p.net * p.SW * p.SH * num(c.row('papers', p.paperId)?.gsm) / 1e9; return p; };
  const sheet = p => { const r = sheetPart(c, p, qty); r.paperId = p.paper; return add(r); };
  const active = Object.entries(j.fin || {}).filter(([id, f]) => f.on && c.row('processes', id));
  const grp = id => c.row('processes', id).group, bas = id => c.row('processes', id).basis;
  const areaOf = f => num(f.area) || 0;
  const finArg = ([id, f]) => [id, bas(id) === 'sq in per piece' ? areaOf(f) : num(f.n) || 1];
  const onSheet = active.filter(([id]) => grp(id) === 'Finish' || /sheet/.test(bas(id))).map(finArg);
  const onPiece = active.filter(([id]) => !(grp(id) === 'Finish' || /sheet/.test(bas(id))));
  const pieceLines = (n = 1) => onPiece.forEach(x => lines.push(proc(c, x[0], { pcs: qty * n, sheets: 0, sheetArea: 0 }, finArg(x)[1])));
  const blocks = ups => { for (const id of ['foil', 'emboss']) if (j.fin[id]?.on && c.row('processes', id)) { const a = areaOf(j.fin[id]); if (a) lines.push(block(c, c.row('processes', id).name, a, ups)); else warn.push(`${c.row('processes', id).name}: enter the area in sq in, otherwise the block is not costed.`); } };
  const windowLines = d => { if (j.dl.window && d?.window) { const m = { pcs: qty, sheets: 0, sheetArea: 0 }; lines.push(proc(c, 'film', m, (num(j.dl.winW) + 20) * (num(j.dl.winH) + 20) / SQIN), proc(c, 'window', m, 1)); } };
  const caliper = num(c.row('papers', j.paper)?.caliper);
  const dl = () => { if (!(num(j.L) > 0 && num(j.W) > 0 && num(j.H) > 0)) throw Error('Enter length, width and height above zero.'); return PE.dieline(j, info.T); };
  const manual = () => { if (!(num(j.flatW) > 0 && num(j.flatH) > 0)) throw Error('Enter the open size above zero.'); return { parts: [{ name: 'Box', w: num(j.flatW), h: num(j.flatH), blade: num(j.bladeIn) * IN || 4 * (num(j.flatW) + num(j.flatH)) }] }; };

  if (j.type === 'carton') {
    info.T = caliper; const d = j.flatMode === 'manual' ? manual() : dl(), dcut = j.fin.diecut?.on;
    if (j.flatMode === 'manual' && !num(j.bladeIn)) warn.push('Open size was typed in, so the die blade length is a rough estimate. Enter the real length if you know it.');
    d.parts.forEach((p, i) => { const r = sheet({ name: d.parts.length > 1 ? p.name : 'Box', w: p.w, h: p.h, paper: j.paper, ...colors, fin: onSheet }); if (dcut) lines.push(...die(c, p.blade, r.lay.ups, r.SW * r.SH)); if (!i) blocks(r.lay.ups); });
    windowLines(d); pieceLines();
  } else if (j.type === 'flat') {
    if (!(num(j.fw) > 0 && num(j.fh) > 0)) throw Error('Enter width and height above zero.');
    const r = sheet({ name: 'Print', w: num(j.fw), h: num(j.fh), paper: j.paper, ...colors, fin: onSheet }); if (j.fin.diecut?.on) lines.push(...die(c, 2 * (num(j.fw) + num(j.fh)), r.lay.ups, r.SW * r.SH)); blocks(r.lay.ups); pieceLines();
  } else if (j.type === 'rigid') {
    const B = need(c, 'papers', j.board), t = num(B.caliper), L = num(j.L), W = num(j.W), H = num(j.H), h2 = num(j.lidH); info.T = t;
    if (!(L > 0 && W > 0 && H > 0 && h2 > 0)) throw Error('Enter length, width, height and lid height above zero.');
    const base = [L + 2 * t + 2 * H, W + 2 * t + 2 * H], lid = [L + 4 * t + 2 + 2 * h2, W + 4 * t + 2 + 2 * h2];
    sheet({ name: 'Base board', w: base[0], h: base[1], paper: j.board, ...blank, bleed: 0, free: true }); sheet({ name: 'Lid board', w: lid[0], h: lid[1], paper: j.board, ...blank, bleed: 0, free: true });
    const a = sheet({ name: 'Base wrap', w: base[0] + 40, h: base[1] + 40, paper: j.paper, ...colors, fin: onSheet.filter(x => !['foil', 'emboss'].includes(x[0])) }), b = sheet({ name: 'Lid wrap', w: lid[0] + 40, h: lid[1] + 40, paper: j.paper, ...colors, fin: onSheet });
    if (j.fin.diecut?.on) for (const [p, r] of [[base, a], [lid, b]]) lines.push(...die(c, 2 * (p[0] + p[1] + 80), r.lay.ups, r.SW * r.SH));
    blocks(b.lay.ups); lines.push(proc(c, 'rigidMake', { pcs: qty }, 1)); pieceLines();
  } else if (j.type === 'corrugated') {
    const n = (num(j.ply) - 1) / 2, F = String(j.flutes).split('').slice(0, n); if (F.length !== n) throw Error(`${j.ply} ply needs ${n} flute letter${n > 1 ? 's' : ''}.`);
    const fl = F.map(f => need(c, 'flutes', f)); info.T = fl.reduce((t, f) => t + num(f.height), 0);
    const d = j.flatMode === 'manual' ? manual() : dl(), waste = 1 + c.r('general', 'corrWaste') / 100, tot = {}; let boardKg = 0;
    const layer = (id, area, k) => { const p = need(c, 'papers', id), w = area / 1e6 * num(p.gsm) / 1000 * k; tot[id] = (tot[id] || 0) + w; boardKg += w; };
    const litho = j.cprint === 'offset';
    const perKg = c.r('general', 'corrMake') + c.r('general', 'gum'), mm2 = (id, k) => num(need(c, 'papers', id).gsm) / 1e9 * k * (c.r('papers', id) + perKg), areaCost = fl.reduce((t, f) => t + mm2(j.pFlute, num(f.takeup)) + mm2(j.pLiner, 1), 0);
    d.parts.forEach((p, i) => {
      let area;
      const nm = d.parts.length > 1 ? p.name : 'Box';
      if (litho) { const r = sheet({ name: nm + ' printed top', w: p.w, h: p.h, paper: j.paper, ...colors, fin: onSheet, areaCost }); area = r.gross * r.SW * r.SH; if (j.fin.diecut?.on) lines.push(...die(c, p.blade, r.lay.ups, r.SW * r.SH)); if (!i) blocks(r.lay.ups); }
      else {
        // flutes run up the box, so the reel deckle covers the flat height
        const best = String(j.reels || '').split(/[;,]/).map(num).filter(x => x > 0).map(x => ({ reel: x, out: Math.floor((x * IN - 20) / p.h) })).filter(x => x.out > 0).map(x => ({ ...x, use: x.reel * IN / x.out })).sort((x, y) => x.use - y.use)[0];
        if (!best) throw Error(`The flat height of ${p.h.toFixed(0)} mm is wider than every reel. Add a wider reel.`);
        area = p.w * best.use * qty * waste; (info.reels = info.reels || []).push({ name: nm, w: p.w, h: p.h, ...best, trim: 100 * (1 - p.h / best.use) });
        layer(j.pTop, area, 1);
        const m = { pcs: qty, sheets: qty * waste / best.out, sheetArea: p.w * best.use * best.out }; onSheet.forEach(([id, k]) => lines.push(proc(c, id, m, k)));
        if (j.fin.diecut?.on) lines.push(...die(c, p.blade, best.out, p.w * best.use * best.out));
      }
      fl.forEach(f => { layer(j.pFlute, area, num(f.takeup)); layer(j.pLiner, area, 1); });
    });
    for (const id in tot) lines.push(line(c, { group: 'Paper & board', label: c.row('papers', id).name, qty: tot[id], unit: 'kg', key: ['papers', id] }));
    lines.push(line(c, { group: 'Corrugation', label: 'Corrugation making', qty: boardKg, unit: 'kg', key: ['general', 'corrMake'] }), line(c, { group: 'Corrugation', label: 'Gum / adhesive', qty: boardKg, unit: 'kg', key: ['general', 'gum'] }));
    kg += boardKg / (litho ? 1 : waste);
    if (litho && !j.fin.fluteLam?.on) warn.push('Printed top sheet: turn on “Litho sheet to flute pasting” if you pay for it separately.');
    if (j.cprint === 'flexo' && num(j.flexC)) { lines.push(proc(c, 'flexo', { pcs: qty }, num(j.flexC))); lines.push(line(c, { group: 'Tooling', label: 'Flexo stereo', qty: num(j.flexArea) * num(j.flexC), unit: 'sq in', key: ['tooling', 'stereo'], minKey: ['tooling', 'stereo', 'min'], tooling: true })); }
    windowLines(d); pieceLines();
  } else if (j.type === 'book') {
    const w = num(j.fw), h = num(j.fh), bt = j.bind, m = { pcs: qty, sheets: 0, sheetArea: 0 }, P = x => lines.push(x); if (!(w > 0 && h > 0)) throw Error('Enter page width and height above zero.');
    if (bt === 'fold') {
      const n = Math.max(1, num(j.panels)); const r = sheet({ name: 'Leaflet', w: w * n, h, paper: j.paper, ...colors, fin: onSheet }); blocks(r.lay.ups); if (num(j.folds)) P(proc(c, 'fold', m, num(j.folds), 'Folding, per fold')); info.open = [w * n, h];
    } else {
      const folded = ['saddle', 'perfect', 'hard'].includes(bt), step = folded ? 4 : 2; let pages = Math.max(step, Math.round(num(j.pages))), ins = Math.max(0, Math.round(num(j.insPages)));
      if (pages % step) { const p2 = Math.ceil(pages / step) * step; warn.push(`${pages} inside pages is not a multiple of ${step}. Priced as ${p2} pages.`); pages = p2; }
      if (ins % step) { const p2 = Math.ceil(ins / step) * step; warn.push(`${ins} insert pages priced as ${p2}.`); ins = p2; }
      const tp = need(c, 'papers', j.textPaper), sp = PE.spine(pages, num(tp.caliper)) + (ins ? PE.spine(ins, num(need(c, 'papers', j.insPaper).caliper)) : 0); info.pages = pages;
      const per = id => { const b = c.row('processes', id)?.basis, r = c.r('processes', id); return b === '1,000 pcs' ? r / 1000 : ['piece', 'section'].includes(b) ? r : 0; }, sectionCost = (folded ? per('fold') : 0) + (bt === 'perfect' || bt === 'hard' ? per('gather') : 0) + (bt === 'hard' ? per('sew') : 0);
      const text = (name, pg, paper, cf, cb) => sheet({ name, w, h, paper, cf: num(cf), cb: num(cb), spot: 0, metal: 0, text: { pages: pg, folded }, free: true, sectionCost });
      let sec = text('Inside pages', pages, j.textPaper, j.tcf, j.tcb).sections; if (ins) sec += text('Inserts', ins, j.insPaper, j.icf, j.icb).sections;
      let cover, thick = sp;
      if (bt === 'hard') {
        const kb = need(c, 'papers', j.board), t = num(kb.caliper); thick = sp + 2 * t; info.spine = sp + 2 * t; info.open = [2 * (w + 3) + info.spine + 2 * 8 + 36, h + 6 + 36];
        sheet({ name: 'Cover boards', w: w, h: h + 6, per: 2, paper: j.board, ...blank, bleed: 0, free: true });
        if (info.spine > 3) sheet({ name: 'Spine board', w: info.spine, h: h + 6, paper: j.board, ...blank, bleed: 0, free: true });
        sheet({ name: 'Endpapers', w: 2 * w, h, per: 2, paper: j.endPaper, ...blank, free: true });
        cover = sheet({ name: 'Cover wrap', w: info.open[0], h: info.open[1], paper: j.paper, ...colors, fin: onSheet });
      } else if (bt === 'pad') {
        info.spine = sp; const cv = num(j.cf) + num(j.cb) > 0; if (cv) cover = sheet({ name: 'Cover', w, h, paper: j.paper, ...colors, fin: onSheet });
        sheet({ name: 'Backing board', w, h, paper: j.board, ...blank, bleed: 0, free: true });
      } else if (bt === 'wiro') {
        thick = sp + 2 * caliper; info.spine = thick; cover = sheet({ name: 'Cover leaves', w, h, per: 2, paper: j.paper, ...colors, fin: onSheet });
      } else {
        info.spine = bt === 'perfect' ? sp + 2 * caliper : 0; info.open = [2 * w + info.spine + 2 * num(j.flap), h]; cover = sheet({ name: 'Cover', w: info.open[0], h, paper: j.paper, ...colors, fin: onSheet });
      }
      if (cover) blocks(cover.lay.ups);
      if (folded) P(proc(c, 'fold', m, sec));
      if (bt === 'saddle') { P(proc(c, 'saddle', m)); if (sp * 1 > 5) warn.push(`The book is about ${sp.toFixed(1)} mm thick, which is a lot for center pin. Consider perfect binding.`); }
      if (bt === 'perfect') { P(proc(c, 'gather', m, sec)); P(proc(c, 'perfect', m)); if (sp < 3) warn.push(`The spine is only ${info.spine.toFixed(1)} mm. Perfect binding usually needs at least 3 mm.`); }
      if (bt === 'hard') { P(proc(c, 'gather', m, sec)); P(proc(c, 'sew', m, sec)); P(proc(c, 'case', m)); }
      if (bt === 'wiro') {
        const ws = [...c.masters.wires].sort((a, b) => num(a.max) - num(b.max)), wr = ws.find(x => num(x.max) >= thick); if (!wr) throw Error(`The book is ${thick.toFixed(1)} mm thick, more than the largest wire. Add a bigger wire on the Rates screen.`);
        const edge = (j.bindEdge === 'long' ? Math.max(w, h) : Math.min(w, h)) / IN; info.wire = wr.id;
        P(line(c, { group: 'Making & binding', label: `Wiro ${wr.id}, ${edge.toFixed(1)} in edge`, qty: edge * qty, unit: 'inch', key: ['wires', wr.id] })); P(proc(c, 'wiroPunch', m));
        if (j.hook) P(proc(c, 'hook', m)); if (j.standee) { sheet({ name: 'Standee board', w: Math.max(w, h), h: 2 * Math.min(w, h) + 60, paper: j.board, ...blank, bleed: 0, free: true }); P(proc(c, 'standee', m)); }
      }
      if (bt === 'pad') P(proc(c, 'pad', m));
      info.sections = sec;
    }
    if (caliper && num(c.row('papers', j.paper).gsm) > 170 && !j.fin.crease?.on && bt !== 'hard' && bt !== 'wiro' && bt !== 'pad') warn.push('Cover is above 170 GSM. Turn on creasing so the fold does not crack.');
    pieceLines();
  }
  for (const x of j.extras || []) { const r = num(x.rate); if (r) lines.push({ group: 'Add-ons', label: x.name || 'Extra', qty: x.per === 'pc' ? qty : 1, unit: x.per === 'pc' ? 'pc' : 'job', rate: r, amount: r * (x.per === 'pc' ? qty : 1) }); }
  if (num(j.perCarton)) lines.push(line(c, { group: 'Packing & delivery', label: 'Master cartons', qty: ceil(qty / num(j.perCarton)), unit: 'carton', key: ['general', 'cartonBox'] }));
  if (c.r('general', 'freightKg')) lines.push(line(c, { group: 'Packing & delivery', label: 'Freight by weight', qty: kg, unit: 'kg', key: ['general', 'freightKg'] }));
  if (num(j.freight)) lines.push({ group: 'Packing & delivery', label: 'Freight, fixed', qty: 1, unit: 'job', rate: num(j.freight), amount: num(j.freight) });
  const sum = f => lines.filter(f).reduce((t, x) => t + x.amount, 0), tooling = sum(x => x.tooling), direct = sum(x => !x.tooling), sep = j.tooling === 'separate';
  const baseCost = direct + (sep ? 0 : tooling), pct = id => c.r('general', id) / 100;
  const handling = baseCost * pct('handling'), overhead = baseCost * pct('overhead'), cost = baseCost + handling + overhead, mg = pct('margin');
  if (j.marginMode === 'margin' && mg >= 1) throw Error('Profit as a share of price must be below 100%.');
  const price = j.marginMode === 'margin' ? cost / (1 - mg) : cost * (1 + mg), dp = price / qty < 2 ? 1e4 : 100, unit = Math.round(price / qty * dp) / dp, goods = Math.round(unit * qty * 100) / 100, profit = goods - cost;
  const toolCharge = sep ? Math.round(tooling * 100) / 100 : 0, taxable = goods + toolCharge, gstPct = c.r('gst', j.hsn), gst = Math.round(taxable * gstPct) / 100;
  return { qty, lines, parts, info, warn, kg, direct, tooling, handling, overhead, cost, profit, netMargin: goods ? 100 * profit / goods : 0, unit, goods, toolCharge, taxable, gstPct, gst, total: taxable + gst, group: lines.reduce((o, x) => (o[x.group] = (o[x.group] || 0) + x.amount, o), {}) };
};
if (typeof module !== 'undefined') module.exports = PE;
})(globalThis);
