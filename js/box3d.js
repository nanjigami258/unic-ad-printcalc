/* Realistic 3D sample with the customer's own design on it. Geometry comes from fold.js,
   drawing from three.js (vendor/three.js, loaded the first time it is needed). */
(function (g) {
const PE = g.PE, num = PE.num, doc = g.document;
/* ---------- design pictures: kept on this device, the job holds only their ids ---------- */
const mem = new Map(); let dbp;
const idb = (mode, f) => (dbp = dbp || new Promise((ok, no) => { const r = indexedDB.open('unic-ad-designs', 1); r.onupgradeneeded = () => r.result.createObjectStore('art'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })).then(d => new Promise((ok, no) => { const q = f(d.transaction('art', mode).objectStore('art')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }));
const image = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('This picture could not be read.')); i.src = url; });
const canvas = (w, h) => { const c = doc.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const Art = PE.art = {
  accept: 'image/*,.pdf,.ai,.svg', get: id => mem.get(id),
  async load(ids) { let missing = 0; for (const id of ids) if (!mem.has(id)) { let u = null; try { u = await idb('readonly', s => s.get(id)); } catch { } if (u) { try { mem.set(id, await image(u)); } catch { missing++; } } else missing++; } return missing; },
  async keep(src) { const s = Math.min(1, 2600 / Math.max(src.width, src.height)), c = canvas(src.width * s, src.height * s), q = c.getContext('2d'); q.drawImage(src, 0, 0, c.width, c.height); let clear = false; try { const t = canvas(24, 24), k = t.getContext('2d'); k.drawImage(c, 0, 0, 24, 24); const p = k.getImageData(0, 0, 24, 24).data; for (let i = 3; i < p.length; i += 4) if (p[i] < 250) clear = true; } catch { } const url = c.toDataURL(clear ? 'image/png' : 'image/jpeg', .9), id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); mem.set(id, await image(url)); try { await idb('readwrite', s => s.put(url, id)); } catch { } return id; },
  /* A picture, or up to six pages of a PDF. */
  async read(file) {
    if (/\.(cdr|psd|eps|indd|tiff?)$/i.test(file.name)) throw Error(`${file.name} cannot be opened here. Export it as PDF, PNG or JPG and upload that.`);
    if (/pdf|illustrator|postscript/.test(file.type) || /\.(pdf|ai)$/i.test(file.name)) {
      const P = await PE.lib('pdf', 'PDFJS'); let d; try { d = await P.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise; } catch { throw Error(`${file.name} could not be read. Save it again as a normal PDF, without a password.`); }
      const out = []; for (let n = 1; n <= Math.min(6, d.numPages); n++) { const p = await d.getPage(n), v = p.getViewport({ scale: 1 }), s = p.getViewport({ scale: Math.min(6, 2400 / Math.max(v.width, v.height)) }), c = canvas(s.width, s.height), q = c.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, c.width, c.height); await p.render({ canvasContext: q, viewport: s }).promise; out.push(await Art.keep(c)); } d.destroy(); return out;
    }
    const u = URL.createObjectURL(file); try { const i = await image(u).catch(() => { throw Error(`${file.name} is not a picture this app can read. Use PNG, JPG or PDF.`); }); if (!i.width) { i.width = 1600; i.height = 1600; } return [await Art.keep(i)]; } finally { URL.revokeObjectURL(u); }
  },
  edge(id) { const i = mem.get(id), c = canvas(16, 16), q = c.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, 16, 16); q.drawImage(i, 0, 0, 16, 16); const p = q.getImageData(0, 0, 16, 16).data, s = [0, 0, 0]; let n = 0; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (!x || !y || x > 14 || y > 14) { for (let k = 0; k < 3; k++) s[k] += p[(y * 16 + x) * 4 + k]; n++; } return '#' + s.map(v => Math.round(v / n).toString(16).padStart(2, '0')).join(''); },
  /* Puts new pictures where they belong: a whole flat design on the sheet, single pictures on the front, back, sides, top. */
  place(job, d, ids) {
    const a = job.art = job.art || {}, Z = PE.zones(d), main = PE.mainZone(d); a.z = a.z || {}; a.full = a.full || {}; a.sample = false; let how = '';
    const order = [main, ...Z.filter(z => z !== main && z.part === main.part)].filter(z => z.name !== 'Bottom'), rank = z => /back/i.test(z.name) ? 1 : /side|left|right|spine/i.test(z.name) ? 2 : 3; order.splice(1, order.length, ...order.slice(1).sort((x, y) => rank(x) - rank(y)));
    let k = 0; for (const id of ids) { const i = mem.get(id), r = i.width / i.height, near = (w, h) => Math.abs(Math.log(r * h / w)), b = num(job.bleed) * 2, best = d.parts.map((p, n) => ({ n, e: Math.min(near(p.w, p.h), near(p.w + b, p.h + b)) })).sort((x, y) => x.e - y.e)[0], q = main.rot % 180 ? [main.h, main.w] : [main.w, main.h];
      if (best.e < .035 && best.e < near(...q) && order.length > 1) { a.full[best.n] = id; for (const z of Z) if (z.part === best.n) delete a.z[z.key]; how = 'full'; }
      else { const z = order[k++]; if (!z) break; a.z[z.key] = { id, fit: 'fill', rot: 0 }; if (z === main) { delete a.full[z.part]; a.bg = Art.edge(id); } how = how || 'front'; } }
    return how;
  },
  ids: job => { const a = job.art || {}; return [...Object.values(a.full || {}), ...Object.values(a.z || {}).map(z => z.id)]; },
  any: job => !!(job.art && (job.art.sample || Art.ids(job).length))
};
/* A built-in design, drawn for any panel size. */
const sample = (q, x, y, w, h, z, name, kraft) => {
  const C = kraft ? { base: '#ffffff', a: '#26201c', b: '#c8321f', c: '#26201c', text: '#26201c' } : { base: '#d4005f', a: '#ffe000', b: '#00a5dc', c: '#131318', text: '#ffffff' };
  const s = Math.min(w, h), main = /^(front|top|lid|base|panel 1)/i.test(z.name.split(', ').pop()); q.fillStyle = C.base; q.fillRect(x, y, w, h); q.save(); q.beginPath(); q.rect(x, y, w, h); q.clip();
  const disc = (cx, cy, r, c) => { q.fillStyle = c; q.beginPath(); q.arc(cx, cy, r, 0, 7); q.fill(); }; disc(x + w * .98, y + h * .98, s * .78, C.a); disc(x + w * .02, y + h * .86, s * .42, C.b); disc(x + w * .62, y + h * .8, s * .2, kraft ? '#ffffff' : C.c);
  if (main && w > 6) { q.fillStyle = C.text; const t = name || 'Unic Ad'; let f = s * .3; q.font = `800 ${f}px Archivo, Arial, sans-serif`; f *= Math.min(1.4, w * .8 / q.measureText(t).width); q.font = `800 ${f}px Archivo, Arial, sans-serif`; q.textBaseline = 'top'; q.fillText(t, x + w * .1, y + h * .1); q.fillRect(x + w * .1, y + h * .1 + f * 1.25, w * .22, Math.max(.6, s * .025)); }
  q.restore();
};
const drawIn = (q, i, w, h, fit) => { const r = i.width / i.height, big = fit === 'fit' ? r > w / h : r < w / h, W = big ? w : h * r, H = big ? w / r : h; q.drawImage(i, -W / 2, -H / 2, W, H); };
/* The printed side of one flat part, as a picture. */
const sheet = (d, pi, job, look) => {
  const p = d.parts[pi], a = job.art || {}, k = Math.min(2048 / Math.max(p.w, p.h), 14), c = canvas(p.w * k, p.h * k), q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.scale(k, k); q.fillStyle = look.out; q.fillRect(0, 0, p.w, p.h);
  if (look.kraft) { for (let i = 0; i < 2600; i++) { q.fillStyle = i % 2 ? 'rgba(80,45,10,.05)' : 'rgba(255,230,190,.06)'; q.fillRect(Math.random() * p.w, Math.random() * p.h, p.w * .02 * Math.random(), Math.max(.15, p.w * .0015)); } q.globalCompositeOperation = 'multiply'; }
  const Z = PE.zones(d).filter(z => z.part === pi), glue = p.xs?.[0] || 0, art = Art.any(job); if (art && a.bg && !a.sample) { q.fillStyle = a.bg; q.fillRect(glue, 0, p.w, p.h); } if (a.sample && !look.kraft) { q.fillStyle = '#d4005f'; q.fillRect(glue, 0, p.w, p.h); }
  const full = mem.get(a.full?.[pi]); if (full) { const b = num(job.bleed), r = full.width / full.height, bl = Math.abs(r - (p.w + 2 * b) / (p.h + 2 * b)) < Math.abs(r - p.w / p.h) - 1e-4 ? b : 0; q.drawImage(full, -bl, -bl, p.w + 2 * bl, p.h + 2 * bl); }
  for (const z of Z) { if (a.sample) { q.save(); q.translate(z.x + z.w / 2, z.y + z.h / 2); q.rotate(z.rot * Math.PI / 180); const [w, h] = z.rot % 180 ? [z.h, z.w] : [z.w, z.h]; sample(q, -w / 2, -h / 2, w, h, z, look.name, look.kraft); q.restore(); continue; }
    const s = a.z?.[z.key], i = s && mem.get(s.id); if (!i) continue; q.save(); q.beginPath(); q.rect(z.x, z.y, z.w, z.h); q.clip(); q.translate(z.x + z.w / 2, z.y + z.h / 2); const rot = z.rot + (s.rot || 0); q.rotate(rot * Math.PI / 180); drawIn(q, i, ...(rot % 180 ? [z.h, z.w] : [z.w, z.h]), s.fit); q.restore(); }
  return c;
};
/* ---------- material look from the job ---------- */
const lookOf = (job, M, co) => { const P = id => M.papers.find(x => x.id === id) || {}, c = job.type === 'corrugated', f = k => job.fin[k]?.on, face = P(c && job.cprint !== 'offset' ? job.pTop : job.paper), n = face.name || '', kraft = /kraft/i.test(n), wave = c, cream = /cream/i.test(n);
  return { name: co?.name, kraft, wave, out: kraft ? '#c39a66' : cream ? '#f3e8cf' : '#f8f7f4', in: c || kraft ? '#c39a66' : /grey/i.test(n) || job.type === 'rigid' ? '#b7b4ad' : /FBB|white back/i.test(n) ? '#efe8d8' : '#f6f4ef', edge: c || kraft ? '#a97f4c' : job.type === 'rigid' ? '#a9a69f' : '#e6e0d2', shine: f('floodUV') || f('glossLam') ? 2 : f('aqueous') || f('spotUV') ? 1 : f('velvetLam') ? -1 : 0 }; };
/* ---------- three.js scene ---------- */
let T3, R, scene, cam, group, cv, host, opt = null, t = .999, yaw = -34, pitch = 17, zoom = 1, spinOn = false, slow = 0, raf = 0, last = 0, radius = 1, centre, light, ground, shade, shadeTex, flute, pages, dead = '', texKey = '', texs = [];
const calm = () => g.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const init = async () => {
  T3 = await PE.lib('three', 'THREE'); const X = T3; if (R) return; cv = doc.createElement('canvas'); cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '3D sample. Drag, or use the arrow keys, to turn it.');
  try { R = new X.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { dead = 'This device cannot show 3D.'; return; }
  R.toneMapping = X.NeutralToneMapping; R.toneMappingExposure = 1; R.shadowMap.enabled = true; R.shadowMap.type = X.PCFShadowMap; R.shadowMap.autoUpdate = false; R.setClearColor(0, 0);
  scene = new X.Scene(); cam = new X.PerspectiveCamera(21, 1, 1, 20000); group = new X.Group(); scene.add(group);
  // a small photo studio, used only for reflections and soft light
  const st = new X.Scene(), wall = new X.Mesh(new X.BoxGeometry(20, 12, 20), new X.MeshBasicMaterial({ color: '#a9abb0', side: X.BackSide })); st.add(wall); const lamp = (x, y, z, w, h, d, v) => { const m = new X.Mesh(new X.BoxGeometry(w, h, d), new X.MeshBasicMaterial({ color: new X.Color(v, v, v) })); m.position.set(x, y, z); st.add(m); }; lamp(0, 5.8, 0, 9, .1, 9, 3.2); lamp(-9.8, 1.5, 3, .1, 7, 5, 4); lamp(9.8, 1, 4, .1, 6, 2.5, 2.4); lamp(3, 1.5, 9.8, 6, 5, .1, 1.5); lamp(0, -5.9, 0, 20, .1, 20, .75);
  const pm = new X.PMREMGenerator(R); scene.environment = pm.fromScene(st, .03).texture; scene.environmentIntensity = 1.02; pm.dispose();
  // several lamps close together give the shadow a soft edge
  light = [0, 1, 2, 3, 4].map(() => { const l = new X.DirectionalLight('#fffaf2', .34); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.radius = 6; l.shadow.bias = -.0008; l.shadow.normalBias = .3; scene.add(l, l.target); return l; });
  shade = canvas(512, 512); shadeTex = new X.CanvasTexture(shade); ground = new X.Mesh(new X.PlaneGeometry(1, 1), new X.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false, toneMapped: false })); ground.rotation.x = -Math.PI / 2; ground.renderOrder = -1; scene.add(ground);
  const fc = canvas(64, 32), q = fc.getContext('2d'); q.fillStyle = '#6f4f2a'; q.fillRect(0, 0, 64, 32); q.strokeStyle = '#d2a870'; q.lineWidth = 6; q.beginPath(); for (let x = -2; x <= 66; x++) q.lineTo(x, 16 + 11 * Math.sin(x / 64 * 2 * Math.PI)); q.stroke(); q.fillStyle = '#c39a66'; q.fillRect(0, 0, 64, 4); q.fillRect(0, 28, 64, 4); flute = new X.CanvasTexture(fc); flute.wrapS = X.RepeatWrapping; flute.colorSpace = X.SRGBColorSpace;
  const pc = canvas(4, 128), k = pc.getContext('2d'); for (let i = 0; i < 128; i++) { const v = 226 + (i % 2 ? 18 : -14) + Math.random() * 10; k.fillStyle = `rgb(${v},${v - 2},${v - 8})`; k.fillRect(0, i, 4, 1); } pages = new X.CanvasTexture(pc); pages.colorSpace = X.SRGBColorSpace;
  let at = null; cv.onpointerdown = e => { at = [e.clientX, e.clientY]; spinOn = false; try { cv.setPointerCapture(e.pointerId); } catch { } }; cv.onpointermove = e => { if (!at) return; yaw += (e.clientX - at[0]) * .5; pitch = Math.max(-40, Math.min(88, pitch + (e.clientY - at[1]) * .4)); at = [e.clientX, e.clientY]; paint(); }; cv.onpointerup = cv.onpointercancel = () => at = null;
  cv.onwheel = e => { if (!e.ctrlKey) return; e.preventDefault(); zoom = Math.max(.6, Math.min(3, zoom * Math.exp(-e.deltaY * .01))); paint(); };
  cv.onkeydown = e => { const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[e.key]; if (d) { e.preventDefault(); spinOn = false; yaw += d[0]; pitch = Math.max(-40, Math.min(88, pitch + d[1])); paint(); } };
  cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { texKey = ''; build(); }); if (g.ResizeObserver) new ResizeObserver(() => paint()).observe(cv);
};
/* One mesh per part: outside (design), inside (board) and cut edge. */
const mesh = (faces, part, thick, mats, look) => {
  const X = T3, out = { p: [], n: [], u: [] }, ins = { p: [], n: [], u: [] }, ed = { p: [], n: [], u: [] }, holes = [], add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], pitchF = 2.2 * Math.max(thick, 2);
  for (const f of faces) {
    if (f.block || f.rings) continue; const rings = [f.f, ...f.holes], n0 = X.ShapeUtils.area(f.f.map(q => new X.Vector2(...q))) > 0 ? 1 : -1, V = rings.map(r => r.map(q => new X.Vector2(...q))), flat = rings.flat(), pos = [...f.p, ...f.holes.flatMap(h => h.map(q => add(add(f.F.o, f.F.X, q[0]), f.F.Y, q[1])))], nor = i => f.nn?.[i] || f.n, tri = X.ShapeUtils.triangulateShape(V[0], V.slice(1));
    for (const [a, b, c] of tri) { const e1 = add(pos[b], pos[a], -1), e2 = add(pos[c], pos[a], -1), w = (e1[1] * e2[2] - e1[2] * e2[1]) * f.n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * f.n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * f.n[2] > 0, o = w ? [a, b, c] : [a, c, b]; for (const i of o) { out.p.push(...pos[i]); out.n.push(...nor(i)); out.u.push(flat[i][0] / part.w, 1 - flat[i][1] / part.h); } for (const i of o.slice().reverse()) { ins.p.push(...add(pos[i], nor(i), -thick)); ins.n.push(...nor(i).map(v => -v)); ins.u.push(0, 0); } }
    if (f.soft) continue; let base = 0; rings.forEach((r, ri) => { let run = 0; r.forEach((q, i) => { const j = (i + 1) % r.length, A = pos[base + i], B = pos[base + j], l = Math.hypot(...add(B, A, -1)); if (l < 1e-3) return; const d = add(B, A, -1).map(v => v / l), s = (ri ? -1 : 1) * n0, n = [d[1] * f.n[2] - d[2] * f.n[1], d[2] * f.n[0] - d[0] * f.n[2], d[0] * f.n[1] - d[1] * f.n[0]].map(v => v * -s), A2 = add(A, f.n, -thick), B2 = add(B, f.n, -thick), u0 = run / pitchF, u1 = (run + l) / pitchF; for (const [P, u, v] of [[A, u0, 1], [B, u1, 1], [B2, u1, 0], [A, u0, 1], [B2, u1, 0], [A2, u0, 0]]) { ed.p.push(...P); ed.n.push(...n); ed.u.push(u, v); } run += l; }); base += r.length; });
    f.holes.forEach(h => holes.push({ f, h }));
  }
  const gp = new X.Group(), mk = (o, m) => { if (!o.p.length) return; const b = new X.BufferGeometry(); b.setAttribute('position', new X.Float32BufferAttribute(o.p, 3)); b.setAttribute('normal', new X.Float32BufferAttribute(o.n, 3)); b.setAttribute('uv', new X.Float32BufferAttribute(o.u, 2)); const s = new X.Mesh(b, m); s.castShadow = s.receiveShadow = true; gp.add(s); return s; };
  mk(out, mats.out); mk(ins, mats.in); mk(ed, mats.edge);
  if (part.hole) for (const { f, h } of holes) { const film = { p: [], n: [], u: [] }, P = h.map(q => add(add(add(f.F.o, f.F.X, q[0]), f.F.Y, q[1]), f.n, -thick - .15)); for (const tr of X.ShapeUtils.triangulateShape(h.map(q => new X.Vector2(...q)), [])) for (const i of tr) { film.p.push(...P[i]); film.n.push(...f.n); film.u.push(0, 0); } const s = mk(film, mats.film); if (s) { s.castShadow = false; s.renderOrder = 2; } }
  for (const b of faces.filter(f => f.block)) { const F = b.F, w = b.x1 - b.x0, h = b.y1 - b.y0, s = new X.Mesh(new X.BoxGeometry(w, h, b.d), [mats.pagesV, mats.pagesV, mats.pages, mats.pages, mats.paper, b.board ? mats.back : mats.paper]); const c = add(add(add(F.o, F.X, (b.x0 + b.x1) / 2), F.Y, (b.y0 + b.y1) / 2), F.N, b.z0 - b.d / 2 - .05); s.position.set(...c); s.castShadow = s.receiveShadow = true; gp.add(s); }
  for (const r of faces.filter(f => f.rings)) { const L = r.left ? r.H : r.W, n = Math.max(4, Math.round(L / 9)), rad = r.d / 2 + 3; for (let i = 0; i < n; i++) { const s = new X.Mesh(new X.TorusGeometry(rad, .55, 8, 28), mats.wire), a = L * (i + .5) / n, c = add(add(add(r.F.o, r.F.X, r.left ? 1.5 : a), r.F.Y, r.left ? a : 1.5), r.F.N, -r.d / 2); s.position.set(...c); s.rotation[r.left ? 'x' : 'y'] = Math.PI / 2; gp.add(s); } }
  return gp;
};
let mats = null;
const looks = () => { // rebuild pictures and materials only when the design or the board changes
  const { job, d, M, co } = opt, X = T3, lk = lookOf(job, M, co), key = JSON.stringify([lk, job.art, job.bleed, d.parts.map(p => [p.name, p.w, p.h]), PE.zones(d).length, Art.ids(job).map(i => mem.has(i))]); if (key === texKey) return; texKey = key; texs.forEach(x => x.dispose()); mats?.all.forEach(m => m.dispose()); texs = [];
  const rough = { 2: .34, 1: .48, 0: .72, [-1]: .92 }[lk.shine], aniso = R.capabilities.getMaxAnisotropy(), maps = d.parts.map((_, i) => { const x = new X.CanvasTexture(sheet(d, i, job, lk)); x.colorSpace = X.SRGBColorSpace; x.anisotropy = aniso; texs.push(x); return x; }), P = o => new X.MeshPhysicalMaterial({ metalness: 0, ...o });
  mats = { outs: maps.map(map => P({ map, roughness: rough, clearcoat: lk.shine === 2 ? .85 : lk.shine === 1 ? .35 : 0, clearcoatRoughness: lk.shine === 2 ? .09 : .3, sheen: lk.shine < 0 ? .5 : 0, sheenRoughness: .6 })), in: P({ color: lk.in, roughness: .9 }), edge: lk.wave ? P({ map: flute, roughness: .95 }) : P({ color: lk.edge, roughness: .9 }), film: P({ color: '#ffffff', transparent: true, opacity: .16, roughness: .04, clearcoat: 1, side: X.DoubleSide, depthWrite: false }), pages: P({ map: pages, roughness: .9 }), paper: P({ color: '#f7f4ec', roughness: .9 }), back: P({ color: '#b7b4ad', roughness: .9 }), wire: P({ color: '#c9ccd2', metalness: 1, roughness: .22 }) };
  const pv = pages.clone(); pv.center.set(.5, .5); pv.rotation = Math.PI / 2; pv.needsUpdate = true; texs.push(pv); mats.pagesV = P({ map: pv, roughness: .9 }); mats.all = [...mats.outs, mats.in, mats.edge, mats.film, mats.pages, mats.pagesV, mats.paper, mats.back, mats.wire];
};
/* Soft shadow on the table: the box is projected from many points of a large lamp and of the ceiling, and the results are averaged. */
const RAYS = [...Array(22)].map((_, i) => { const a = i * 2.39996, r = Math.sqrt((i + .5) / 22) * .3; return [-.34 + r * Math.cos(a), .46 + r * Math.sin(a), .021]; }).concat([...Array(26)].map((_, i) => { const a = i * 2.39996, r = Math.sqrt((i + .5) / 26) * 1.5; return [r * Math.cos(a), r * Math.sin(a), .015]; }));
const cast = y0 => {
  const S = 512, half = radius * 3.2, k = S / 2 / half, tri = [], v = new T3.Vector3(), q = shade.getContext('2d'), tmp = cast.c = cast.c || canvas(S, S), u = tmp.getContext('2d');
  group.traverse(o => { const P = o.geometry?.attributes.position; if (!P || !o.castShadow) return; const I = o.geometry.index, n = I ? I.count : P.count; for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(o.matrixWorld); tri.push(v.x - centre.x, v.y - y0, v.z - centre.z); } });
  q.clearRect(0, 0, S, S); u.fillStyle = '#15171d'; for (const [dx, dz, w] of RAYS) { u.clearRect(0, 0, S, S); u.beginPath(); for (let i = 0; i < tri.length; i += 9) { const a = []; for (let j = 0; j < 9; j += 3) a.push(S / 2 + (tri[i + j] - tri[i + j + 1] * dx) * k, S / 2 + (tri[i + j + 2] - tri[i + j + 1] * dz) * k); const f = (a[2] - a[0]) * (a[5] - a[1]) - (a[4] - a[0]) * (a[3] - a[1]) > 0; u.moveTo(a[0], a[1]); f ? (u.lineTo(a[2], a[3]), u.lineTo(a[4], a[5])) : (u.lineTo(a[4], a[5]), u.lineTo(a[2], a[3])); u.closePath(); } u.fill(); q.globalAlpha = w; q.drawImage(tmp, 0, 0); } q.globalAlpha = 1; const m = cast.m = cast.m || canvas(110, 110), z = m.getContext('2d'); z.clearRect(0, 0, 110, 110); z.imageSmoothingQuality = 'high'; z.drawImage(shade, 0, 0, 110, 110); q.clearRect(0, 0, S, S); q.imageSmoothingQuality = 'high'; q.drawImage(m, 0, 0, S, S); shadeTex.needsUpdate = true; ground.scale.setScalar(half * 2);
};
const build = () => {
  if (!R || !opt) return; const X = T3, { d } = opt; looks(); group.traverse(o => o.geometry?.dispose()); group.clear(); const thick = Math.max(.35, d.T || opt.T || .35);
  for (const s of PE.assemble(d, t, thick)) { const m = mesh(s.faces, d.parts[s.i], thick, { ...mats, out: mats.outs[s.i] }); m.position.set(...s.move); group.add(m); }
  group.position.set(0, 0, 0); group.updateMatrixWorld(true); const b = new X.Box3().setFromObject(group); centre = b.getCenter(new X.Vector3()); const size = b.getSize(new X.Vector3()); radius = size.length() / 2 || 1; ground.position.set(centre.x, b.min.y - .1, centre.z); cast(b.min.y);
  light.forEach((l, i) => { const a = i / 5 * 2 * Math.PI, c = l.shadow.camera; l.position.set(centre.x + radius * (-1.15 + .75 * Math.cos(a)), centre.y + radius * 3.6, centre.z + radius * (1.7 + .75 * Math.sin(a))); l.target.position.copy(centre); c.left = c.bottom = -radius * 1.7; c.right = c.top = radius * 1.7; c.near = radius * .1; c.far = radius * 9; c.updateProjectionMatrix(); }); R.shadowMap.needsUpdate = true; paint();
};
const view = (w, h) => { const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180, f = Math.tan(cam.fov * Math.PI / 360), D = radius / Math.sin(Math.atan(f * Math.min(1, w / h))) * 1.0 / zoom; cam.aspect = w / h; cam.near = D * .02; cam.far = D + radius * 20; cam.position.set(centre.x + D * Math.cos(b) * Math.sin(-a), centre.y + D * Math.sin(b), centre.z + D * Math.cos(b) * Math.cos(a)); cam.lookAt(centre); cam.updateProjectionMatrix(); ground.visible = pitch > 0; };
const paint = () => { if (!R || !opt || !centre || !cv.isConnected) return; const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const k = Math.min(2, g.devicePixelRatio || 1); if (cv.width !== Math.floor(w * k) || cv.height !== Math.floor(h * k)) { R.setPixelRatio(k); R.setSize(w, h, false); } view(w, h); R.render(scene, cam); };
const tick = now => { raf = 0; if (!spinOn || !cv?.isConnected || doc.hidden) return; if (now - last > 90 && ++slow > 5) { spinOn = false; return; } if (now - last > 30) { yaw += Math.min(60, now - last) * .012; last = now; paint(); } raf = requestAnimationFrame(tick); };
const go = () => { if (spinOn && !raf && !calm()) { last = performance.now(); raf = requestAnimationFrame(tick); } };
PE.box3d = {
  /* o: {job, d, T, M, co}. Shows the sample inside `h`, keeping the turn and the fold. */
  async mount(h, o, spin) { if (!h) return; host = h; const job = o.job; try { await init(); } catch (e) { h.textContent = e.message; return; } if (dead) { h.textContent = dead; return; } const lost = await Art.load(Art.ids(job)); if (host !== h || !h.isConnected) return; if (doc.fonts?.load && job.art?.sample) await doc.fonts.load('800 40px Archivo').catch(() => { }); opt = o; h.querySelector('p')?.remove(); h.append(cv); if (spin !== undefined) spinOn = spin; build(); go(); return lost; },
  fold(v) { t = Math.max(0, Math.min(1, v)); build(); }, get t() { return t; },
  look(v) { spinOn = v === 'spin' ? !spinOn : false; if (v !== 'spin') [yaw, pitch] = { front: [-34, 17], back: [146, 17], top: [-20, 62], flat: [0, 6] }[v]; if (v !== 'spin') zoom = 1; slow = 0; paint(); go(); return spinOn; },
  async shot(w = 1800, h = 1350, bg = '#eceef1') { if (!R || !opt) return null; const k = R.getPixelRatio(), s = [cv.clientWidth || 300, cv.clientHeight || 300]; R.setPixelRatio(1); R.setSize(w, h, false); view(w, h); R.render(scene, cam); const c = canvas(w, h), q = c.getContext('2d'), gr = q.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, bg); q.fillStyle = gr; q.fillRect(0, 0, w, h); q.drawImage(cv, 0, 0); R.setPixelRatio(k); R.setSize(...s, false); paint(); return c; }
};
doc?.addEventListener?.('visibilitychange', go);
})(globalThis);
