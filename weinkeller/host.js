/* Weinkeller in der App DailyLife: Daten der angemeldeten Person aus Supabase (Tabelle docs).
   keller/<id>      Wein, gemeinsam mit dem Claude-Artefakt „Mein Weinkeller“ (gelöscht = {weg:true})
   kellerbild/<id>  freigestellte Originalflasche als data:-Bild
   kellerset/app    abgehakte Rebsorten
   wines/<id>       Kurzfassung für die Kachel „Weine“ und zum Teilen
   Stellt dieselbe Schnittstelle bereit wie im Claude-Artefakt (window.claude.use). */
(function () {
  var C = window.DLS_CONFIG || {}, SB = null, UID = null, W = {}, SET = null, csubs = [], ssubs = [], URLS = {}, MINI = {}, DB = null;
  function da() { return window.supabase ? Promise.resolve() : new Promise(function (r) { window.addEventListener('sb-ready', r, { once: true }); setTimeout(r, 12000); }); }
  function ok(r) { if (r.error) throw r.error; return r.data; }
  function docs() { return SB.from('docs'); }
  function jetzt() { return new Date().toISOString(); }
  function put(path, data) { return docs().upsert({ user_id: UID, path: path, data: data, updated_at: jetzt() }, { onConflict: 'user_id,path' }).then(ok); }
  function fehler(e) { console.error(e); return { message: navigator.onLine === false ? 'Du bist offline. Bitte versuch es mit Internet noch einmal.' : 'Speichern hat nicht geklappt. Bitte versuch es noch einmal.' }; }

  /* Bilder: im Gerät zwischengespeichert, damit der Keller beim nächsten Mal sofort voll ist */
  function idb() { return DB || (DB = new Promise(function (r) { try { var q = indexedDB.open('keller-bilder', 1); q.onupgradeneeded = function () { q.result.createObjectStore('b'); }; q.onsuccess = function () { r(q.result); }; q.onerror = function () { r(null); }; } catch (e) { r(null); } })); }
  async function ausGeraet(id) { var d = await idb(); if (!d) return null; return new Promise(function (r) { var q = d.transaction('b').objectStore('b').get(id); q.onsuccess = function () { r(q.result || null); }; q.onerror = function () { r(null); }; }); }
  async function insGeraet(id, b) { var d = await idb(); if (d) try { d.transaction('b', 'readwrite').objectStore('b').put(b, id); } catch (e) {} }
  function blobVon(u) { var p = u.split(','), a = atob(p[1]), n = new Uint8Array(a.length); for (var i = 0; i < a.length; i++) n[i] = a.charCodeAt(i); return new Blob([n], { type: /:(.*?);/.exec(p[0])[1] }); }
  async function ladeBild(id) {
    if (URLS[id]) return true; var b = await ausGeraet(id);
    if (!b) { var d = ok(await docs().select('img:data->>img').eq('user_id', UID).eq('path', 'kellerbild/' + id).limit(1)); if (!d[0] || !/^data:image\//.test(d[0].img || '')) return false; b = blobVon(d[0].img); insGeraet(id, b); }
    URLS[id] = URL.createObjectURL(b); return true;
  }
  async function ladeBilder() { var L = Object.keys(W).map(function (k) { return W[k].bild; }).filter(function (x) { return x && !URLS[x]; }), neu = 0; for (var i = 0; i < L.length; i += 4) { var r = await Promise.all(L.slice(i, i + 4).map(function (x) { return ladeBild(x).catch(function () { return false; }); })); if (r.some(Boolean)) { neu++; feuer(); } } return neu; }

  /* Weine */
  function lokal(id) { var d = W[id], o = Object.assign({}, d); if (d.bild && URLS[d.bild]) o[d.bildArt === 'label' ? 'labelId' : 'bottleId'] = d.bild; return o; }
  function snapC() { return { metadata: { fromCache: false }, docs: Object.keys(W).map(function (id) { var o = Object.freeze(lokal(id)); return { id: id, exists: true, data: function () { return o; } }; }) }; }
  function snapS() { return { exists: !!SET, metadata: { fromCache: false }, data: function () { return SET || undefined; } }; }
  function feuer() { csubs.forEach(function (f) { f(snapC()); }); }
  async function zettel(id) {
    var N = window.NETZ._, w = Object.assign({}, lokal(id), { id: id }), z = N.zettel(w), b = w.bottleId;
    if (b) { if (!MINI[b]) MINI[b] = await N.klein(URLS[b]); Object.assign(z, MINI[b]); } else Object.assign(z, { img: '', w: 0, h: 0 });
    return put('wines/' + N.dlId(w), z);
  }
  async function setWein(id, body) {
    var N = window.NETZ._, alt = W[id], d = N.teilen(body), b = body.bottleId || body.labelId || null; delete d.bildZu;
    if (b) { d.bild = b; d.bildArt = body.bottleId ? 'bottle' : 'label'; } else if (!(d.bild && !URLS[d.bild])) { delete d.bild; delete d.bildArt; }
    W[id] = d; feuer(); try { await put('keller/' + id, d); } catch (e) { if (alt) W[id] = alt; else delete W[id]; feuer(); throw fehler(e); } zettel(id).catch(function (e) { console.warn(e); });
  }
  async function wegWein(id) {
    var alt = W[id]; if (!alt) return; delete W[id]; feuer();
    try { await put('keller/' + id, { weg: true, updated: Date.now() }); await put('wines/' + window.NETZ._.dlId(Object.assign({ id: id }, alt)), { weg: true }); } catch (e) { W[id] = alt; feuer(); throw fehler(e); }
  }
  /* bisherige Einträge der Kategorie „Weine“, die noch nicht im Keller liegen, einmalig übernehmen */
  async function uebernehmen() {
    var L = ok(await docs().select('path,data').eq('user_id', UID).like('path', 'wines/%').is('data->>keller', null).not('data->>name', 'is', null).limit(300));
    for (var i = 0; i < L.length; i++) {
      var v = L[i].data, dl = L[i].path.slice(6), id = 'dl' + dl.replace(/[^\w-]/g, ''), t = Date.now() + i, o = { dl: dl, name: String(v.name), area: v.list === 'fav' ? 'getrunken' : 'wunsch', type: { rot: 'rot', weiss: 'weiss', rose: 'rose' }[v.type] || (v.type === 'schaum' || v.type === 'suess' ? 'weiss' : 'rot'), created: v.createdAt || t, updated: t, stock: 0 };
      if (W[id]) continue; [['winery', 'winery'], ['country', 'country'], ['region', 'region'], ['grape', 'grape'], ['url', 'shopUrl'], ['note', 'about'], ['price', 'price'], ['currency', 'currency'], ['year', 'vintage']].forEach(function (f) { if (v[f[0]] != null && v[f[0]] !== '') o[f[1]] = v[f[0]]; });
      if (/^data:image\//.test(v.img || '')) { var p = 'alt-' + id; await put('kellerbild/' + p, { img: v.img }); URLS[p] = URL.createObjectURL(blobVon(v.img)); o.bild = p; o.bildArt = 'bottle'; }
      await put('keller/' + id, o); await put(L[i].path, Object.assign({}, v, { keller: id, kstand: t })); W[id] = o;
    }
    return L.length;
  }
  async function laden() {
    var all = {}, set = null;
    for (var i = 0; ; i += 500) { var d = ok(await docs().select('path,data').eq('user_id', UID).or('path.like.keller/%,path.eq.kellerset/app').order('path').range(i, i + 499)); d.forEach(function (r) { if (r.path === 'kellerset/app') set = r.data; else if (r.data && !r.data.weg) all[r.path.slice(7)] = r.data; }); if (d.length < 500) break; }
    W = all; SET = set; try { localStorage.setItem('keller-' + UID, JSON.stringify({ W: W, SET: SET })); } catch (e) {}
  }
  var db = {
    collection: function () { return { onSnapshot: function (f) { csubs.push(f); setTimeout(function () { f(snapC()); }, 0); return function () {}; } }; },
    doc: function (p) {
      var id = p.split('/')[1];
      if (p.indexOf('wines/') === 0) return { set: function (b) { return setWein(id, b); }, delete: function () { return wegWein(id); } };
      if (p === 'settings/app') return { get: function () { return Promise.resolve(snapS()); }, onSnapshot: function (f) { ssubs.push(f); setTimeout(function () { f(snapS()); }, 0); return function () {}; }, set: async function (o) { SET = o; try { await put('kellerset/app', o); } catch (e) { throw fehler(e); } } };
      return { get: function () { return Promise.resolve({ exists: false, data: function () {} }); }, set: function () { return Promise.resolve(); } };
    }
  };
  var assets = {
    upload: async function (b) { var id = 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), u = await new Promise(function (r, j) { var f = new FileReader(); f.onload = function () { r(f.result); }; f.onerror = j; f.readAsDataURL(b); }); try { await put('kellerbild/' + id, { img: u }); } catch (e) { throw fehler(e); } insGeraet(id, b); URLS[id] = URL.createObjectURL(b); return { id: id }; },
    delete: async function (id) { await put('kellerbild/' + id, { weg: true }); }
  };
  async function sichern(o) {
    var f = new File([o.data], o.filename, { type: 'application/json' });
    if (navigator.maxTouchPoints && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return { status: 'saved' }; } catch (e) { if (e && e.name === 'AbortError') throw { code: 'declined' }; } }
    var u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = o.filename; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); return { status: 'saved' };
  }

  /* Supabase-Funktionen */
  async function rufe(name, body, signal) {
    var s = await SB.auth.getSession(), tok = s && s.data && s.data.session && s.data.session.access_token; if (!tok) throw { code: 'not_signed_in' };
    var r; try { r = await fetch(C.supabaseUrl.replace(/\/$/, '') + '/functions/v1/' + name, { method: 'POST', signal: signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok, apikey: C.supabaseKey }, body: JSON.stringify(body) }); } catch (e) { throw { code: signal && signal.aborted ? 'aborted' : 'missing' }; }
    if (r.status === 404) throw { code: 'missing' }; return r;
  }
  async function hole(url, art) { var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 30000); try { return await (await rufe('linkinfo', { url: url, kind: art }, ac.signal)).json(); } finally { clearTimeout(t); } }
  /* Claude in der App: nur wenn die Funktion „claude“ mit eigenem Schlüssel eingerichtet ist */
  function b64(b) { return new Promise(function (r, j) { var f = new FileReader(); f.onload = function () { r(String(f.result).split(',')[1] || ''); }; f.onerror = j; f.readAsDataURL(b); }); }
  async function frage(input, o) { o = o || {}; var im = []; for (var i = 0; i < (o.images || []).length; i++) im.push({ media_type: o.images[i].type || 'image/jpeg', data: await b64(o.images[i]) }); var r = await rufe('claude', { messages: typeof input === 'string' ? [{ role: 'user', content: input }] : input, images: im, tier: 'default' }, o.signal); if (!r.ok) throw { code: r.status === 429 ? 'rate_limited' : 'failed' }; var j = await r.json(); return { text: String(j && j.text || ''), truncated: !!(j && j.truncated), sources: [] }; }
  async function mitClaude() {
    try { var r = await Promise.race([rufe('claude', { ping: true }), new Promise(function (q) { setTimeout(q, 6000); })]); if (!r || !r.ok || !(await r.json()).ok) return null; } catch (e) { return null; }
    var f = function (i, o) { return frage(i, o); }; f.json = async function (i, o) { var t = (await frage(i, o)).text, a = t.indexOf('{'), b = t.lastIndexOf('}'), c = t.indexOf('['), d = t.lastIndexOf(']'); if (c >= 0 && (a < 0 || c < a) && d > c) return JSON.parse(t.slice(c, d + 1)); return JSON.parse(t.slice(a, b + 1)); }; f.limits = async function () { return { images: { maxCount: 4 }, webSearch: null }; }; return f;
  }

  function hinweis(text) {
    var d = document.createElement('div'); d.setAttribute('role', 'alert'); d.style.cssText = 'position:fixed;inset:0;z-index:90;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:32px;text-align:center;background:#121212;color:#f5f3ef;font-size:18px';
    var p = document.createElement('p'), a = document.createElement('a'); p.textContent = text; p.style.margin = 0; a.textContent = 'Zurück zu DailyLife'; a.href = '../'; a.className = 'btn'; d.append(p, a); document.body.append(d);
  }
  var start = (async function () {
    await da(); if (!window.supabase) throw { code: 'offline' };
    SB = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
    var s = await SB.auth.getSession(), u = s && s.data && s.data.session && s.data.session.user; if (!u) throw { code: 'not_signed_in' };
    UID = u.id; try { var c = JSON.parse(localStorage.getItem('keller-' + UID) || 'null'); if (c && c.W) { W = c.W; SET = c.SET; } } catch (e) {}
    try { await laden(); try { if (await uebernehmen()) await laden(); } catch (e) { console.warn('Übernahme', e); } }
    catch (e) { if (!Object.keys(W).length) throw e; } /* offline: letzter Stand vom Gerät */
    await Promise.race([ladeBilder(), new Promise(function (r) { setTimeout(r, 3500); })]);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') laden().then(function () { feuer(); ssubs.forEach(function (f) { f(snapS()); }); return ladeBilder(); }).catch(function () {}); });
    return true;
  })();
  window.KELLER_HOST = { zurueck: '../', bild: function (id) { return URLS[id] || null; }, hole: hole };
  window.claude = { use: function (n) {
    return start.then(function () { return n === 'db' ? db : n === 'assets' ? assets : n === 'downloads' ? { save: sichern } : n === 'sample' ? mitClaude() : null; }, function (e) {
      if (n !== 'db') return null;
      if (e && e.code === 'not_signed_in') location.replace('../'); else hinweis('Keine Verbindung zu deinen Weinen. Bitte versuch es mit Internet noch einmal.');
      return new Promise(function () {});
    });
  } };
})();
