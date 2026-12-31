/* Saved data. Uses the page's shared database on claude.ai (same data on phone and PC),
   otherwise this device's storage (PC app, Android app, own website). */
(function (g) {
const PE = g.PE, KEY = 'print-estimator:', get = (k, d) => { try { const v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)); return true; } catch { return false; } };
// An offline copy downloaded from the website carries the data of that moment. It is used once, on a device with nothing saved.
if (g.PE_START && !get('masters') && !get('quotes') && !get('company')) for (const k of ['masters', 'company', 'quotes', 'market']) if (g.PE_START[k]) put(k, g.PE_START[k]);
const OWN = { name: 'Unic Ad' };
const clean = m => { const d = PE.defaultMasters(); for (const t in d) if (Array.isArray(m?.[t]) && m[t].length) d[t] = m[t]; return d; };
const S = PE.store = {
  masters: clean(get('masters')), quotes: get('quotes', {}), company: get('company', { ...OWN }), market: get('market', {}), db: null, mode: 'device', get, put, onchange() { },
  loading: !!g.claude?.use,
  connect() { setTimeout(() => { if (S.loading && !S.error) { S.error = 'Your saved data is taking long to load. You can price jobs now. To save, reload the page and check that you are signed in to Claude.'; S.onchange('error'); } }, 15000); return S.pending = S.link().catch(e => { S.error = 'Could not load saved data: ' + (e?.message || e); S.onchange('error'); }); },
  async link() {
    if (!S.loading) return; let db = null; try { db = await g.claude.use('db'); } catch { } if (!db) { S.loading = false; return S.onchange('masters'); }
    const read = d => { try { return JSON.parse(d.data().body); } catch { return null; } };
    // the shared copy is the truth here, so start from it and not from what this browser held
    S.quotes = {}; S.market = {}; S.masters = PE.defaultMasters(); S.company = { ...OWN }; S.db = db; S.mode = 'cloud';
    const fresh = {}, listen = (col, take) => new Promise((ok, no) => db.collection(col).onSnapshot(s => { take(s.docs); if (!s.metadata?.fromCache) { fresh[col] = 1; if (fresh.masters && fresh.quotes) S.loading = false; if (!S.loading) S.error = ''; ok(); } S.onchange(col); }, e => { no(e); if (fresh[col]) { S.error = 'Live updates stopped. Reload the page.'; S.onchange('error'); } }));
    await Promise.all([
      listen('masters', docs => docs.forEach(d => { const v = read(d); if (d.id === 'company') S.company = v || {}; else if (d.id === 'market') S.market = v || {}; else if (PE.TABLES[d.id] && v?.length) S.masters[d.id] = v; })),
      listen('quotes', docs => { const q = {}; docs.forEach(d => { const v = read(d); if (v?.id) q[v.id] = v; }); S.quotes = q; })]);
  },
  // nothing is written until the saved copy has been read, so sample rates can never replace real ones
  check() { if (S.loading) throw Error(S.error || 'Your saved data is still loading. Try again in a moment.'); },
  async write(col, id, v) { S.check(); if (S.db) { const r = S.db.doc(col + '/' + id); return v === null ? r.delete() : r.set({ body: JSON.stringify(v) }); } const ok = col === 'quotes' ? put('quotes', S.quotes) : id === 'company' ? put('company', S.company) : id === 'market' ? put('market', S.market) : put('masters', S.masters); if (!ok) throw Error('This device is out of storage or blocks saving.'); },
  saveTable(t) { return S.write('masters', t, S.masters[t]); },
  saveCompany() { return S.write('masters', 'company', S.company); },
  saveMarket() { return S.write('masters', 'market', S.market); },
  async saveQuote(q) { S.check(); S.quotes[q.id] = q; return S.write('quotes', q.id, q); },
  async dropQuote(id) { S.check(); delete S.quotes[id]; return S.write('quotes', id, null); },
  async restore(b) { S.check(); if (b?.app !== 'print-estimator') throw Error('This is not a backup file from this app.'); S.masters = clean(b.masters); S.company = b.company || {}; if (b.market) S.market = b.market; Object.assign(S.quotes, b.quotes || {}); for (const t in PE.TABLES) await S.saveTable(t); await S.saveCompany(); if (b.market) await S.saveMarket(); for (const q of Object.values(b.quotes || {})) await S.saveQuote(q); },
  nextNo() { const y = String(new Date().getFullYear()).slice(2), p = `Q${y}-`; return p + String(1 + Math.max(0, ...Object.values(S.quotes).map(q => q.no?.startsWith(p) ? +q.no.slice(p.length) || 0 : 0))).padStart(4, '0'); }
};
})(globalThis);
