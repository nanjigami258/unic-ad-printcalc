/* Downloads: PDF (1:1), DXF, SVG, CSV, quotation. */
(function (g) {
const PE = g.PE, num = PE.num;
PE.inr = (v, d = 2) => '₹' + Number(v).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
PE.rate = v => PE.inr(v, Math.abs(v * 100 - Math.round(v * 100)) > 1e-6 ? 4 : 2);
PE.day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
PE.showDay = s => { const [y, m, d] = String(s).split('-').map(Number); return y ? new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
const safe = s => (String(s || 'file').replace(/[^\w\-. ]+/g, '').trim() || 'file').replace(/\s+/g, '-').slice(0, 60);
PE.fileName = safe;
PE.save = async (filename, data, type) => {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  if (g.AndroidFiles) { const b = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); g.AndroidFiles.save(filename, type, btoa(s)); return 'Saved to Downloads.'; }
  if (g.claude?.use) { const d = await Promise.race([g.claude.use('downloads'), new Promise(r => setTimeout(r, 8000, null))]); if (!d) throw Error('Downloads are not available in this view. Open the page on claude.ai, or use the PC app.'); await d.save({ filename, data: blob }); return 'File ready.'; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return 'File downloaded.';
};
/* Large libraries load the first time they are needed. The one-file copy carries them inside the page. */
const libs = {}; PE.lib = (file, name) => g[name] ? Promise.resolve(g[name]) : libs[file] = libs[file] || new Promise((ok, no) => { const s = document.createElement('script'), own = document.getElementById('lib-' + file), fail = () => { delete libs[file]; no(Error('A part of the app could not be loaded. Check the connection and try again.')); }; if (own) { s.textContent = own.textContent; document.head.append(s); return g[name] ? ok(g[name]) : fail(); } s.src = `vendor/${file}.js`; s.onload = () => ok(g[name]); s.onerror = fail; document.head.append(s); });
const doc = (w, h) => new g.jspdf.jsPDF({ unit: 'mm', format: [w, h], orientation: w > h ? 'landscape' : 'portrait', compress: true });
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/* Built-in PDF fonts only cover Latin letters. Other scripts and ₹ are drawn as a sharp picture of the text. */
function text(d, s, x, y, o = {}) {
  s = String(s ?? ''); const size = o.size || 10, k = size * .3528; d.setFontSize(size); d.setFont('helvetica', o.bold ? 'bold' : 'normal'); d.setTextColor(...hex(o.color || '#15151a'));
  if (/^[\x20-\x7e\xa0-\xff–—×“”‘’•]*$/.test(s)) { s = s.replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/•/g, '-'); d.text(s, x, y, { align: o.align || 'left' }); return d.getTextWidth(s); }
  const c = document.createElement('canvas'), q = c.getContext('2d'), px = 64, font = `${o.bold ? 700 : 400} ${px}px Arial, "Noto Sans", sans-serif`; q.font = font; const w = Math.ceil(q.measureText(s).width) + 4; c.width = w; c.height = px * 1.5; q.font = font; q.fillStyle = o.color || '#15151a'; q.fillText(s, 0, px * 1.05);
  const mw = w / px * k, mh = k * 1.5; d.addImage(c.toDataURL('image/png'), 'PNG', o.align === 'right' ? x - mw : o.align === 'center' ? x - mw / 2 : x, y - k * 1.05, mw, mh); return mw;
}
const wrap = (d, s, w, size = 10) => { d.setFontSize(size); d.setFont('helvetica', 'normal'); return String(s || '').split('\n').flatMap(l => { const out = []; let cur = ''; for (const word of l.split(' ')) { const t = cur ? cur + ' ' + word : word; if (d.getTextWidth(t) > w && cur) { out.push(cur); cur = word; } else cur = t; } out.push(cur); return out; }); };

PE.pdfKit = { doc, text, wrap };
PE.dielinePDF = (part, o, title) => {
  const { ops, pad } = PE.ops(part, o), foot = 14, W = Math.max(part.w + 2 * pad, 130), H = part.h + 2 * pad + foot, d = doc(W, H);
  d.setLineCap('round');
  for (const p of ops) {
    const col = hex(PE.LAYERS[p.layer][1]);
    if (p.text) { d.setFontSize(p.size / .3528); d.setFont('helvetica', 'normal'); d.setTextColor(...col); const w = d.getTextWidth(p.text); if (p.rot) d.text(p.text, p.x + pad, p.y + pad + w / 2, { angle: 90 }); else d.text(p.text, p.x + pad - w / 2, p.y + pad); continue; }
    d.setDrawColor(...col); d.setLineWidth(p.layer === 'dim' ? .1 : .25); d.setLineDashPattern(p.layer === 'crease' ? [3, 1.5] : p.layer === 'perf' ? [.4, 1.2] : [], 0);
    const [a, ...r] = p.pts; let prev = a; if (p.fill) d.setFillColor(225, 225, 225); d.lines(r.map(q => { const v = [q[0] - prev[0], q[1] - prev[1]]; prev = q; return v; }), a[0] + pad, a[1] + pad, [1, 1], p.fill ? 'F' : 'S', !!p.fill);
  }
  d.setLineDashPattern([], 0); text(d, title, 6, H - 8, { size: 8 }); text(d, `Scale 1:1. Flat ${part.w.toFixed(1)} × ${part.h.toFixed(1)} mm. Print at 100%, not fit to page.`, 6, H - 4, { size: 7, color: '#555555' });
  return d.output('blob');
};
PE.dielineSVG = (part, o, screen) => {
  const { ops, pad } = PE.ops(part, o), W = part.w + 2 * pad, H = part.h + 2 * pad, r = v => Math.round(v * 1000) / 1000, by = {}, esc = PE.esc;
  for (const p of ops) (by[p.layer] = by[p.layer] || []).push(p.text ? `<text x="${r(p.x)}" y="${r(p.y)}" font-size="${r(p.size)}" text-anchor="middle"${p.rot ? ` transform="rotate(${p.rot} ${r(p.x)} ${r(p.y)})"` : ''}>${esc(p.text)}</text>` : `<path d="M${p.pts.map(q => r(q[0]) + ' ' + r(q[1])).join('L')}${p.fill ? 'Z' : ''}"${p.fill ? ' class="fill"' : ''}/>`);
  const dash = { crease: '3 1.5', perf: '.4 1.4' }, k = Math.max(1, Math.max(W, H) / 420);
  const layers = Object.entries(by).map(([l, a]) => `<g id="${PE.LAYERS[l][0]}" class="l-${l}" fill="none" stroke="${PE.LAYERS[l][1]}" stroke-width="${r((l === 'dim' ? .2 : l === 'cut' ? .55 : .45) * (screen ? k : .6))}"${dash[l] ? ` stroke-dasharray="${dash[l].split(' ').map(x => r(x * (screen ? k : 1))).join(' ')}"` : ''} stroke-linejoin="round">${l === 'glue' ? a.map(x => x.replace('class="fill"', 'fill="url(#hatch)" stroke="none"')).join('') : l === 'dim' ? a.map(x => x.replace('<text', `<text fill="${PE.LAYERS.dim[1]}" stroke="none" font-family="Archivo, Arial, sans-serif"`)).join('') : a.join('')}</g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" ${screen ? 'role="img" aria-label="Dieline of ' + esc(part.name) + '"' : `width="${r(W)}mm" height="${r(H)}mm"`} viewBox="${r(-pad)} ${r(-pad)} ${r(W)} ${r(H)}"><defs><pattern id="hatch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V3" stroke="#8a8a8a" stroke-width="1"/></pattern></defs>${layers}</svg>`;
};
PE.dielineDXF = (part, o) => {
  const { ops } = PE.ops(part, o), out = [], w = (...a) => { for (let i = 0; i < a.length; i += 2) out.push(a[i], a[i + 1]); }, n = v => (Math.round(v * 1e4) / 1e4).toFixed(4), Y = y => part.h - y;
  w(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 9, '$MEASUREMENT', 70, 1, 0, 'ENDSEC', 0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LTYPE', 70, 3);
  for (const [nm, desc, pat] of [['CONTINUOUS', 'Solid', []], ['DASHED', 'Dashed', [3, -1.5]], ['DOTTED', 'Dotted', [.4, -1.2]]]) { w(0, 'LTYPE', 2, nm, 70, 0, 3, desc, 72, 65, 73, pat.length, 40, pat.reduce((t, x) => t + Math.abs(x), 0)); pat.forEach(x => w(49, x)); }
  const L = Object.entries(PE.LAYERS); w(0, 'ENDTAB', 0, 'TABLE', 2, 'LAYER', 70, L.length); for (const [k, [nm, , c]] of L) w(0, 'LAYER', 2, nm, 70, 0, 62, c, 6, k === 'crease' ? 'DASHED' : k === 'perf' ? 'DOTTED' : 'CONTINUOUS');
  w(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  for (const p of ops) { const l = PE.LAYERS[p.layer][0]; if (p.text) { w(0, 'TEXT', 8, l, 10, n(p.x), 20, n(Y(p.y)), 30, '0.0', 40, n(p.size), 1, p.text, 50, p.rot ? 90 : 0, 72, 1, 11, n(p.x), 21, n(Y(p.y)), 31, '0.0'); continue; } w(0, 'POLYLINE', 8, l, 66, 1, 70, p.fill ? 1 : 0, 10, '0.0', 20, '0.0', 30, '0.0'); p.pts.forEach(q => w(0, 'VERTEX', 8, l, 10, n(q[0]), 20, n(Y(q[1])), 30, '0.0')); w(0, 'SEQEND', 8, l); }
  w(0, 'ENDSEC', 0, 'EOF'); return out.join('\r\n') + '\r\n';
};

const MIX = p => p.press ? p.press.name : 'Cut only, no print';
PE.layoutPDF = (job, q, no) => {
  const d = doc(297, 210); q.parts.forEach((p, i) => {
    if (i) d.addPage([297, 210], 'landscape'); text(d, `${job.name || 'Untitled job'}: ${p.name}`, 12, 15, { size: 15, bold: true }); text(d, [no, job.client, q.qty.toLocaleString('en-IN') + ' pcs'].filter(Boolean).join('  |  '), 12, 21, { size: 9, color: '#555555' });
    const k = Math.min(200 / p.SW, 165 / p.SH), X = 12, Y = 28; d.setDrawColor(20, 20, 26); d.setLineWidth(.3); d.rect(X, Y, p.SW * k, p.SH * k); if (p.grip) { d.setFillColor(255, 224, 0); d.rect(X, Y + (p.SH - p.grip) * k, p.SW * k, p.grip * k, 'F'); }
    p.lay.cells.forEach(c => { d.setDrawColor(255, 0, 255); d.setLineWidth(.1); d.rect(X + (p.side + c.x) * k, Y + (p.side + c.y) * k, c.w * k, c.h * k); d.setDrawColor(255, 0, 0); d.setLineWidth(.25); d.rect(X + (p.side + c.x + p.bleed) * k, Y + (p.side + c.y + p.bleed) * k, (c.w - 2 * p.bleed) * k, (c.h - 2 * p.bleed) * k); });
    const rows = [['Print sheet', `${(p.SW / 25.4).toFixed(2)} × ${(p.SH / 25.4).toFixed(2)} in`], ['Parent sheet', `${p.sheet.name} in, cut into ${p.cut}`], ['Paper', p.paperName], ['Machine', MIX(p)], [p.pages ? 'Pages up per side' : 'Ups', p.lay.ups + ' (' + p.lay.angle + ')'], ['Flat size', `${p.w.toFixed(1)} × ${p.h.toFixed(1)} mm`], ['Bleed', p.bleed + ' mm'], ['Gripper', p.grip ? p.grip + ' mm, bottom long edge (yellow)' : 'None'], ['Sheet waste', p.waste.toFixed(1) + '%'], ['Good sheets', p.net.toLocaleString('en-IN')], ['Print sheets with waste', p.gross.toLocaleString('en-IN')], ['Parent sheets to buy', p.parents.toLocaleString('en-IN')], ...(p.pages ? [['Pages', p.pages + ' in ' + p.forms + ' forms']] : [])];
    rows.forEach(([a, b], r) => { text(d, a, 220, 34 + r * 11, { size: 8, color: '#555555' }); text(d, b, 220, 38.5 + r * 11, { size: 10, bold: true }); });
    text(d, 'Approved by: ____________________   Date: ______________', 12, 203, { size: 9 });
  }); return d.output('blob');
};
/* Text of the job as the customer sees it. No costs. */
PE.specs = (j, M, q) => {
  const P = id => M.papers.find(p => p.id === id), pn = id => { const p = P(id); return !p ? '' : p.kind === 'board' || p.kind === 'paper' ? (p.name.includes(p.gsm) ? p.name : p.name + ' ' + p.gsm) + ' GSM' : p.name; }, u = v => { const f = { mm: 1, cm: 10, in: 25.4 }[j.unit]; return +(num(v) / f).toFixed(2); }, dim = (...a) => a.map(u).join(' × ') + ' ' + j.unit, out = [];
  const col = (f, b) => `${f || 0}+${b || 0} colours`, ink = [col(num(j.cf), num(j.cb)), num(j.spot) && `${j.spot} Pantone`, num(j.metal) && `${j.metal} metallic`].filter(Boolean).join(', ');
  out.push(['Product', PE.PRODUCTS[j.type]]);
  if (j.type === 'carton' || j.type === 'corrugated') { out.push(['Style', PE.STYLES[j.style]]); if (j.flatMode === 'manual') out.push(['Open size', dim(j.flatW, j.flatH)]); else out.push(['Size (L × W × H)', dim(j.L, j.W, j.H)]); }
  if (j.type === 'rigid') out.push(['Size (L × W × H)', dim(j.L, j.W, j.H)], ['Lid height', dim(j.lidH)], ['Board', pn(j.board)], ['Wrap paper', pn(j.paper)], ['Printing', ink]);
  if (j.type === 'carton') out.push(['Board', pn(j.paper)], ['Printing', ink]);
  if (j.type === 'corrugated') out.push(['Board', `${j.ply} ply, ${j.flutes} flute`], ['Papers', [...new Set([j.cprint === 'offset' ? j.paper : j.pTop, j.pFlute, j.pLiner])].map(pn).join(', ')], ['Printing', j.cprint === 'none' ? 'Plain' : j.cprint === 'flexo' ? `Flexo, ${j.flexC} colour` : 'Offset, ' + ink]);
  if (j.type === 'flat') out.push(['Size', dim(j.fw, j.fh)], ['Paper', pn(j.paper)], ['Printing', ink]);
  if (j.type === 'book') { out.push(['Finished size', dim(j.fw, j.fh)], ['Binding', PE.BINDINGS[j.bind]]); if (j.bind === 'fold') out.push(['Panels', j.panels], ['Paper', pn(j.paper)], ['Printing', ink]); else { out.push(['Inside', `${q.info.pages} pages, ${pn(j.textPaper)}, ${col(num(j.tcf), num(j.tcb))}`]); if (num(j.insPages)) out.push(['Inserts', `${j.insPages} pages, ${pn(j.insPaper)}`]); if (j.bind !== 'pad' || num(j.cf)) out.push(['Cover', `${pn(j.paper)}, ${ink}`]); } if (j.bind === 'wiro' && (j.hook || j.standee)) out.push(['Fitting', [j.hook && 'Hanger hook', j.standee && 'Table standee'].filter(Boolean).join(', ')]); }
  const f = Object.entries(j.fin).filter(([, x]) => x.on).map(([id]) => M.processes.find(p => p.id === id)?.name).filter(Boolean); if ((j.type === 'carton' || j.type === 'corrugated') && q && j.dl.window && PE.drawing(j, q)?.window) f.push('Window patching'); (j.extras || []).forEach(x => x.name && num(x.rate) && f.push(x.name)); if (f.length) out.push(['Finishing', f.join(', ')]);
  return out;
};
PE.quotePDF = (job, rs, M, co, no, date, pic) => {
  const d = doc(210, 297), R = 194, X = 16; let y = 20; const nl = n => { y += n; if (y > 278) { d.addPage(); y = 20; } };
  d.setFillColor(21, 21, 26); d.rect(0, 0, 210, 4, 'F'); [['#00a5dc', 0], ['#e6007a', 1], ['#ffe000', 2]].forEach(([c, i]) => { d.setFillColor(...hex(c)); d.rect(180 + i * 10, 0, 10, 4, 'F'); });
  text(d, co.name || 'Quotation', X, y, { size: 18, bold: true }); if (co.name) text(d, 'Quotation', R, y, { size: 14, align: 'right' }); nl(6);
  const left = [...wrap(d, co.address, 105, 9), [co.phone, co.email].filter(Boolean).join('  |  '), co.gstin && 'GSTIN: ' + co.gstin].filter(Boolean), right = [no && 'No. ' + no, 'Date: ' + PE.showDay(date), co.validity && `Valid for ${co.validity} days`].filter(Boolean), y0 = y;
  left.forEach((l, i) => text(d, l, X, y0 + i * 4.6, { size: 9, color: '#444444' })); right.forEach((l, i) => text(d, l, R, y0 + i * 4.6, { size: 9, color: '#444444', align: 'right' })); y = y0 + Math.max(left.length, right.length, 1) * 4.6 + 5;
  text(d, 'To: ' + (job.client || 'Customer'), X, y, { size: 11, bold: true }); if (job.phone) text(d, job.phone, R, y, { size: 9, align: 'right' }); nl(6); text(d, 'Job: ' + (job.name || 'Printing job'), X, y, { size: 11 }); nl(7);
  for (const [a, b] of PE.specs(job, M, rs[0])) { const ls = wrap(d, b, 125, 9.5); text(d, a, X, y, { size: 9.5, color: '#555555' }); ls.forEach((l, i) => { text(d, l, 60, y, { size: 9.5 }); if (i < ls.length - 1) nl(4.8); }); d.setDrawColor(225, 225, 225); d.setLineWidth(.15); d.line(X, y + 1.7, R, y + 1.7); nl(6.2); }
  nl(3); if (y > 225) { d.addPage(); y = 20; } const cols = [38, 68, 103, 129, 158, R - 3], tool = rs.some(r => r.toolCharge > 0); d.setFillColor(255, 224, 0); d.rect(X, y - 5, R - X, 8, 'F'); ['Quantity', 'Rate / pc', 'Amount', tool ? 'Tooling' : '', 'GST ' + rs[0].gstPct + '%', 'Total'].forEach((t, i) => text(d, t, cols[i], y, { size: 9, bold: true, align: 'right' })); nl(8);
  const m = (v, n = 2) => 'Rs ' + PE.inr(v, n).slice(1); for (const r of rs) { [r.qty.toLocaleString('en-IN'), 'Rs ' + PE.rate(r.unit).slice(1), m(r.goods), tool ? m(r.toolCharge) : '', m(r.gst), m(r.total)].forEach((t, i) => text(d, t, cols[i], y, { size: 9.5, bold: i === 1 || i === 5, align: 'right' })); d.line(X, y + 2.2, R, y + 2.2); nl(7.5); }
  if (tool) { text(d, 'Tooling (die, block, stereo) is a one-time charge.', X, y, { size: 8.5, color: '#555555' }); nl(5); } text(d, 'HSN ' + job.hsn, X, y, { size: 8.5, color: '#555555' }); nl(8);
  for (const [h, s] of [['Notes', job.note], ['Terms', job.terms || co.terms], ['Bank details', co.bank]]) if (s) { text(d, h, X, y, { size: 10, bold: true }); nl(5); wrap(d, s, 176, 9).forEach(l => { text(d, l, X, y, { size: 9 }); nl(4.6); }); nl(3); }
  nl(12); if (co.name) text(d, 'For ' + co.name, R, y, { size: 9.5, align: 'right' }); nl(14); text(d, 'Authorised signature', R, y, { size: 9, color: '#555555', align: 'right' });
  if (pic) { d.addPage(); text(d, 'How it will look', X, 22, { size: 16, bold: true }); const w = 178, h = w * pic.h / pic.w; d.addImage(pic.url, 'JPEG', X, 30, w, h); text(d, 'Computer picture for reference. Colours and finish can differ in print.', X, 38 + h, { size: 9, color: '#555555' }); }
  return d.output('blob');
};
const HI = { Product: 'सामान', Style: 'बॉक्स स्टाइल', 'Size (L × W × H)': 'साइज़ (ल × चौ × ऊ)', 'Open size': 'खुला साइज़', 'Lid height': 'ढक्कन की ऊंचाई', Board: 'बोर्ड', 'Wrap paper': 'ऊपर का पेपर', Printing: 'प्रिंटिंग', Papers: 'पेपर', Size: 'साइज़', Paper: 'पेपर', 'Finished size': 'तैयार साइज़', Binding: 'बाइंडिंग', Panels: 'पैनल', Inside: 'अंदर के पेज', Inserts: 'इन्सर्ट', Cover: 'कवर', Fitting: 'फिटिंग', Finishing: 'फिनिशिंग' };
PE.quoteText = (job, rs, M, co, no, hi) => { const w = (e, h) => hi ? h : e; return [`*${co.name || w('Quotation', 'कोटेशन')}*${no ? ' - ' + no : ''}`, job.client && w('For: ', 'ग्राहक: ') + job.client, job.name && w('Job: ', 'काम: ') + job.name, '', ...PE.specs(job, M, rs[0]).map(([a, b]) => `${w(a, HI[a] || a)}: ${b}`), '', ...rs.map(r => `${r.qty.toLocaleString('en-IN')} ${w('pcs', 'पीस')}: *${PE.rate(r.unit)} ${w('each', 'प्रति पीस')}* = ${PE.inr(r.goods)}${r.toolCharge ? ` + ${w('tooling', 'डाई/ब्लॉक (एक बार)')} ${PE.inr(r.toolCharge)}` : ''}`), rs[0].gstPct ? w(`GST ${rs[0].gstPct}% extra`, `GST ${rs[0].gstPct}% अलग से`) : '', co.validity && w(`Valid for ${co.validity} days`, `यह रेट ${co.validity} दिन तक मान्य है`)].filter(x => x !== undefined && x !== false && x !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim(); };

PE.csv = rows => { const q = v => { v = String(v ?? ''); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; return '\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n') + '\r\n'; };
PE.toCSV = t => { const c = PE.TABLES[t].cols; return rows => PE.csv([c.map(x => x[1]), ...rows.map(r => c.map(x => r[x[0]]))]); };
PE.parseCSV = s => { const rows = []; let r = [], v = '', q = false; s = s.replace(/^\ufeff/, ''); const sep = (s.split('\n')[0].match(/;/g) || []).length > (s.split('\n')[0].match(/,/g) || []).length ? ';' : s.split('\n')[0].includes('\t') ? '\t' : ','; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '"') { if (s[i + 1] === '"') { v += '"'; i++; } else q = false; } else v += c; } else if (c === '"' && v === '') q = true; else if (c === sep) { r.push(v); v = ''; } else if (c === '\n') { r.push(v.replace(/\r$/, '')); rows.push(r); r = []; v = ''; } else v += c; } if (v || r.length) { r.push(v.replace(/\r$/, '')); rows.push(r); } return rows.filter(x => x.some(y => y.trim())); };
/* Merge a CSV into a table: same code updates, new code adds, nothing is deleted. */
PE.mergeCSV = (t, rows, csv) => {
  const cols = PE.TABLES[t].cols, [head, ...body] = PE.parseCSV(csv), at = cols.map(([f, l]) => (head || []).findIndex(h => [f.toLowerCase(), l.toLowerCase()].includes(h.trim().toLowerCase()))); if (at[0] < 0) throw Error(`This file has no “${cols[0][1]}” column. Export the table first and edit that file.`);
  const out = rows.map(r => ({ ...r })), rep = { updated: 0, added: 0, skipped: [] };
  body.forEach((b, i) => {
    const id = (b[at[0]] || '').trim(); if (!id) { rep.skipped.push(`row ${i + 2}: no code`); return; } let r = out.find(x => x.id === id); const isNew = !r, was = r?.rate, set = {}; let bad = '';
    cols.forEach(([f, l, ty], k) => { if (!k || at[k] < 0) return; let v = (b[at[k]] ?? '').trim(); if (ty === 'num' && v !== '') { const n = Number(v.replace(/[₹,\s]/g, '')); if (!isFinite(n) || n < 0) bad = `${l} is “${v}”`; v = n; } if (ty === 'date') { const m = v.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/); if (m) v = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; else if (!/^\d{4}-\d\d-\d\d$/.test(v)) v = ''; if (!v) return; } if (ty.startsWith('sel:') && !ty.slice(4).split('|').includes(v)) { if (v || isNew) bad = `${l} is “${v}”`; } set[f] = v; });
    if (bad) { rep.skipped.push(`${id}: ${bad}`); return; } if (isNew) { r = { id }; cols.forEach(([f]) => f !== 'id' && (r[f] = '')); out.push(r); rep.added++; }
    const changed = isNew || Object.keys(set).some(f => String(set[f]) !== String(r[f])); Object.assign(r, set); if (changed) { if (!isNew) rep.updated++; if (cols.some(c => c[0] === 'updated') && String(was) !== String(r.rate)) r.updated = PE.day(); }
  });
  return { rows: out, ...rep };
};
PE.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
})(globalThis);
