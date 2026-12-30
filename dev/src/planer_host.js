/* Reiseplaner in der App: Daten der angemeldeten Person aus Supabase (Tabelle docs).
   planer/plan  = { rev, state }  gemeinsamer Plan (auch das Claude-Artefakt liest und schreibt ihn)
   planer/sync  = { links, last } welche Planer-Reise zu welchem Eintrag trips/<id> gehört */
(function () {
  var C = window.DLS_CONFIG || {}, SB = null, UID = null;
  function da() { return window.supabase ? Promise.resolve() : new Promise(function (r) { window.addEventListener('sb-ready', r, { once: true }); setTimeout(r, 12000); }); }
  function ok(r) { if (r.error) throw r.error; return r.data; }
  function docs() { return SB.from('docs'); }
  async function lies(p) { var d = ok(await docs().select('data').eq('user_id', UID).eq('path', p).limit(1)); return d && d[0] ? d[0].data : null; }
  function jetzt() { return new Date().toISOString(); }
  var plan = {
    head: async function () { var d = ok(await docs().select('rev:data->>rev').eq('user_id', UID).eq('path', 'planer/plan').limit(1)); return d && d[0] && d[0].rev || ''; },
    get: function () { return lies('planer/plan'); },
    put: async function (j, alt) {
      var rev = Date.now().toString(36) + Math.random().toString(36).slice(2, 10), zeile = { data: { rev: rev, state: j }, updated_at: jetzt() }, r;
      if (alt) r = await docs().update(zeile).eq('user_id', UID).eq('path', 'planer/plan').eq('data->>rev', alt).select('path');
      else { r = await docs().insert(Object.assign({ user_id: UID, path: 'planer/plan' }, zeile)).select('path'); if (r.error && r.error.code === '23505') return ''; }
      return ok(r).length ? rev : '';
    }
  };
  async function orte() {
    var out = [];
    for (var i = 0; ; i += 500) {
      var d = ok(await docs().select('path,name:data->>name,kind:data->>kind,cuisine:data->>cuisine,city:data->>city,url:data->>mapsUrl,rating:data->>rating,mine:data->>myRating,price:data->>price,note:data->>note').eq('user_id', UID).like('path', 'places/%').order('path').range(i, i + 499));
      out = out.concat(d); if (d.length < 500) break;
    }
    return { items: JSON.stringify(out.map(function (o) { return { id: o.path.slice(7), n: o.name || '', k: o.kind === 'bar' ? 'bar' : 'rest', c: o.cuisine || '', s: o.city || '', m: o.url || '', r: o.rating || '', mr: o.mine || '', p: o.price || '', t: o.note || '' }; })), at: Date.now() };
  }
  async function liste() {
    return ok(await docs().select('path,name:data->>name,f:data->>from,wish:data->>wish').eq('user_id', UID).like('path', 'trips/%').order('path').limit(1000)).map(function (t) { return { path: t.path, name: t.name, f: t.f, wish: t.wish === 'true' }; });
  }
  /* Nur eigene Planer-Felder ändern; selbst eingetragene Vorhaben, Notizen, Bilder und Sticker bleiben. */
  async function schreib(up, neu) {
    var fertig = [];
    if (up.length) {
      var alt = {}; ok(await docs().select('path,data').eq('user_id', UID).in('path', up.map(function (u) { return u.path; }))).forEach(function (z) { alt[z.path] = z.data; });
      for (var i = 0; i < up.length; i++) {
        var u = up[i], d = alt[u.path]; if (!d || !/^trips\//.test(u.path)) continue;
        d = Object.assign({}, d, u.patch);
        if (u.acts) d.acts = (Array.isArray(d.acts) ? d.acts : []).filter(function (a) { return !/^rp-/.test(a && a.id || ''); }).concat(u.acts);
        if (ok(await docs().update({ data: d, updated_at: jetzt() }).eq('user_id', UID).eq('path', u.path).select('path')).length) fertig.push(u.path);
      }
    }
    if (neu.length) { ok(await docs().upsert(neu.map(function (n) { return { user_id: UID, path: n.path, data: n.data, updated_at: jetzt() }; }), { onConflict: 'user_id,path', ignoreDuplicates: true })); neu.forEach(function (n) { fertig.push(n.path); }); }
    return fertig;
  }
  var ref = {
    get: async function () { var d = await lies('planer/sync'); return { exists: !!d, data: function () { return d; } }; },
    set: async function (d) { ok(await docs().upsert({ user_id: UID, path: 'planer/sync', data: d, updated_at: jetzt() }, { onConflict: 'user_id,path' })); }
  };
  async function sichern(o) {
    var f = new File([o.data], o.filename, { type: 'application/pdf' });
    if (navigator.maxTouchPoints && navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return { status: 'saved' }; } catch (e) { if (e && e.name === 'AbortError') throw { code: 'declined' }; }
    }
    var u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = o.filename; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
    return { status: 'saved' };
  }
  /* Anderes Konto: nur auf diesem Gerät abmelden, nach der Anmeldung geht es zurück in den Planer (siehe supa.js) */
  async function wechseln() {
    try { await SB.auth.signOut({ scope: 'local' }); } catch (e) {}
    try { localStorage.removeItem('planer-' + UID); sessionStorage.setItem('dls_ziel', 'planer'); } catch (e) {}
    location.href = './';
  }
  window.PLANER_HOST = {
    zurueck: './#reisen', sichern: sichern,
    start: async function () {
      await da(); if (!window.supabase) throw new Error('offline');
      SB = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
      var s = await SB.auth.getSession(), u = s && s.data && s.data.session && s.data.session.user; if (!u) return null;
      UID = u.id; return { uid: UID, mail: u.email || '', wechseln: wechseln, plan: plan, orte: orte, liste: liste, schreib: schreib, ref: ref };
    }
  };
})();
