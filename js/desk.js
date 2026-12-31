/* PC only: keeps a backup file on this computer up to date by itself. Chrome and Edge can do this, other browsers cannot. */
(function (g) {
const PE = g.PE, S = PE.store, D = PE.desk = { state: 'off', name: '', at: '', can: !g.claude?.use && !g.AndroidFiles && typeof g.showSaveFilePicker === 'function' && !!g.indexedDB };
let file = null, timer, busy = Promise.resolve();
const db = f => new Promise((ok, no) => { const r = indexedDB.open('unic-ad-desk', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('k', 'readwrite'), q = f(t.objectStore('k')); t.oncomplete = () => { r.result.close(); ok(q.result); }; t.onerror = () => { r.result.close(); no(t.error); }; }; });
const set = (s, e = '') => { D.state = s; D.error = e; S.onchange('desk'); };
D.data = () => JSON.stringify({ app: 'print-estimator', date: PE.day(), masters: S.masters, company: S.company, quotes: S.quotes, market: S.market });
const write = async () => { const w = await file.createWritable(); try { await w.write(D.data()); await w.close(); } catch (e) { try { await w.abort(); } catch { } throw e; } D.at = new Date().toTimeString().slice(0, 5); };
D.flush = () => { clearTimeout(timer); return busy = busy.then(async () => { if (D.state !== 'on') return; try { await write(); S.onchange('desk'); } catch (e) { set('wait', 'The backup file could not be written. Check that it is still in its folder.'); } }); };
D.touch = () => { if (D.state === 'on') { clearTimeout(timer); timer = setTimeout(D.flush, 1500); } };
/* A file that already holds quotes this app does not have is never overwritten without asking. */
D.pick = async ask => { let f; try { f = await g.showSaveFilePicker({ suggestedName: 'Unic-Ad-PrintCalc-backup.json', types: [{ description: 'PrintCalc backup', accept: { 'application/json': ['.json'] } }] }); } catch (e) { if (e.name === 'AbortError') return false; throw e; }
  const old = await (await f.getFile()).text(); if (old.trim()) { let b = null; try { b = JSON.parse(old); } catch { } if (b?.app !== 'print-estimator') throw Error('That file is not a backup from this app. Choose a new name.'); const n = Object.keys(b.quotes || {}).filter(k => !S.quotes[k]).length; if (n) { if (!await ask(n, b)) return false; await S.restore(b); } }
  file = f; await write(); await db(s => s.put(f, 'file')); D.name = f.name; set('on'); return true; };
D.resume = async () => { if (!file) return false; if (await file.requestPermission({ mode: 'readwrite' }) !== 'granted') return false; try { await write(); } catch { set('wait', 'The backup file could not be written. Check that it is still in its folder.'); return false; } set('on'); return true; };
D.stop = async () => { clearTimeout(timer); await db(s => s.delete('file')); file = null; D.name = ''; set('off'); };
D.start = async () => { if (!D.can) return; try { file = await db(s => s.get('file')); if (!file) return; D.name = file.name; if (await file.queryPermission({ mode: 'readwrite' }) === 'granted') { set('on'); D.flush(); } else set('wait'); } catch { file = null; } };
/* Installed from the Claude desktop app, this page is an app of its own with an icon and a window. app: '' unknown, 'unavailable' (a browser or phone), 'available', 'installed', 'in' (this is the app). */
let api = null; D.app = '';
D.link = async () => { if (!g.claude?.use) return; try { api = await g.claude.use('desktop'); } catch { } if (!api) { D.app = 'unavailable'; return S.onchange('desk'); }
  if (!api.window) { try { D.app = await api.install.state(); } catch { D.app = 'unavailable'; } return S.onchange('desk'); }
  D.app = 'in'; S.onchange('desk');
  try { const b = await (await fetch('icons/512.png')).blob(), url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); }); await api.app.dock.setIcon(url); } catch (e) { console.warn('icon', e.message); }
  try { await api.window.setOptions({ width: 1440, height: 900, minWidth: 420, minHeight: 560 }); } catch (e) { console.warn('window', e.message); } };
/* Must be called straight from a click. */
D.install = async () => { if (offer) { const e = offer; offer = null; await e.prompt(); const ok = (await e.userChoice).outcome === 'accepted'; D.app = ''; S.onchange('desk'); return ok ? 'installed' : 'cancelled'; } const open = D.app === 'installed' && api.install.open; return (open ? api.install.open() : api.install.request()).then(r => { if (r === 'installed' || r === 'unavailable') D.app = r; S.onchange('desk'); return r; }); };
/* On its own website the browser itself installs it. Chrome and Edge say when that is possible. */
let offer = null;
if (!g.claude && !g.AndroidFiles) { g.addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; D.app = 'available'; S.onchange('desk'); }); g.addEventListener('appinstalled', () => { offer = null; D.app = ''; S.onchange('desk'); }); }
const w0 = S.write; S.write = async (...a) => { const r = await w0(...a); D.touch(); return r; };
g.addEventListener('pagehide', () => { if (D.state === 'on') D.flush(); });
})(globalThis);
