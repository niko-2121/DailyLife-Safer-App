/* Immo-Atlas – Rechenkern des Kostenrechners. Reine Funktionen ohne Oberfläche, testbar mit tools/test_rechner.js.
   Regeln: Schweizerische Bankiervereinigung, Mindestanforderungen bei Hypothekarfinanzierungen (in Kraft seit 1.1.2025).
   Tragbarkeit (kalkulatorischer Zins, 1 % Unterhalt, ein Drittel des Einkommens) ist Praxis der Banken, kein Gesetz. */
(function (g) {
  'use strict';
  const D = { zins: 2, kalk: 5, nk: 1, aj: 15, bel: 2 / 3, minEk: 0.2, minHart: 0.1, grenze: 1 / 3 };
  /* i: preis, pp (Parkplatz), hart (Eigenmittel ohne Pensionskasse), pk, eink (brutto im Jahr), zins, kalk, nk, ks in Prozent, aj Jahre */
  function kauf(i) {
    const T = (i.preis || 0) + (i.pp || 0), neben = T * i.ks / 100, ek = (i.hart || 0) + (i.pk || 0);
    const hypo = Math.max(0, T + neben - ek), h1 = Math.min(hypo, T * D.bel), h2 = hypo - h1;
    const amort = i.aj > 0 ? h2 / i.aj : 0, unterhalt = T * i.nk / 100, zins = hypo * i.zins / 100, kalkZins = hypo * i.kalk / 100;
    const kalk = kalkZins + amort + unterhalt, jahr = zins + amort + unterhalt;
    const brauchtEk = T * D.minEk + neben, brauchtHart = T * D.minHart + neben;
    return {
      T, neben, ek, hypo, h1, h2, belehnung: T ? hypo / T : 0, amort, unterhalt, zins, kalkZins, jahr, monat: jahr / 12, kalk,
      quote: i.eink ? kalk / i.eink : null, brauchtEink: kalk / D.grenze, brauchtEk, brauchtHart,
      ekOk: ek >= brauchtEk - 0.5, hartOk: (i.hart || 0) >= brauchtHart - 0.5, tragOk: i.eink ? kalk / i.eink <= D.grenze + 1e-9 : null
    };
  }
  /* höchster Kaufpreis, bei dem Eigenmittel und Tragbarkeit reichen */
  function maxKauf(i) {
    if (!i.eink || !((i.hart || 0) + (i.pk || 0))) return null;
    const ok = T => { const r = kauf({ ...i, preis: T, pp: 0 }); return r.ekOk && r.hartOk && r.tragOk; };
    let a = 0, b = 1e8; if (!ok(1)) return 0;
    for (let n = 0; n < 60; n++) { const m = (a + b) / 2; if (ok(m)) a = m; else b = m; }
    const r = kauf({ ...i, preis: a, pp: 0 });
    return { preis: a, grund: Math.abs(r.quote - D.grenze) < 1e-4 ? 'eink' : Math.abs(r.ek - r.brauchtEk) < 5 ? 'ek' : 'hart' };
  }
  /* Schuld nach n Jahren: nur die 2. Hypothek wird abbezahlt */
  const rest = (r, i, n) => r.hypo - r.amort * Math.min(n, i.aj);
  function miete(i) {
    const monat = (i.miete || 0) + (i.mnk || 0) + (i.mpp || 0);
    return { monat, jahr: monat * 12, brauchtEink: monat * 12 / D.grenze, quote: i.eink ? monat * 12 / i.eink : null, tragOk: i.eink ? monat * 12 / i.eink <= D.grenze + 1e-9 : null, kaution: 3 * ((i.miete || 0) + (i.mnk || 0)), max: i.eink ? i.eink * D.grenze / 12 : null };
  }
  /* Kaufen oder mieten: beide geben gleich viel aus, wer im Monat weniger zahlt, legt den Rest an. Ohne Steuern und Verkaufskosten. */
  function vergleich(i) {
    const r = kauf(i), q = Math.pow(1 + i.rend / 100, 1 / 12) - 1, J = Math.max(1, Math.round(i.jahre));
    let kaufGeld = 0, mietGeld = r.ek, sumK = 0, sumM = 0, zinsSumme = 0, dreh = null; const Z = [];
    for (let j = 1; j <= J; j++) {
      const m = (i.miete || 0) * Math.pow(1 + i.mst / 100, j - 1) + (i.mnk || 0) + (i.mpp || 0), am = j <= i.aj ? r.amort : 0, zi = rest(r, i, j - 1) * i.zins / 100, k = (zi + am + r.unterhalt) / 12;
      for (let n = 0; n < 12; n++) { kaufGeld = kaufGeld * (1 + q) + Math.max(0, m - k); mietGeld = mietGeld * (1 + q) + Math.max(0, k - m); }
      sumK += k * 12; sumM += m * 12; zinsSumme += zi;
      const wert = r.T * Math.pow(1 + i.wert / 100, j), vk = wert - rest(r, i, j) + kaufGeld;
      if (dreh == null && vk >= mietGeld) dreh = j;
      Z.push({ j, kauf: vk, miete: mietGeld, schuld: rest(r, i, j), wert });
    }
    return { r, Z, sumK, sumM, zinsSumme, dreh, ende: Z[Z.length - 1] };
  }
  /* ---------- Kaufen und vermieten ---------- */
  /* gleiche Rate, die eine Schuld in n Monaten samt Zins tilgt */
  const rate = (s, q, n) => n <= 0 ? s : q ? s * q / (1 - Math.pow(1 + q, -n)) : s / n;
  /* Grundstückgewinnsteuer Kanton Zürich, § 225 Steuergesetz */
  function gewinnsteuerZH(g, j) {
    if (g < 5000) return 0; let t = 0, r = g;
    for (const [b, p] of [[4000, 10], [6000, 15], [8000, 20], [12000, 25], [20000, 30], [50000, 35], [Infinity, 40]]) { const x = Math.min(r, b); t += x * p / 100; r -= x; if (r <= 0) break; }
    return t * (j < 1 ? 1.5 : j < 2 ? 1.25 : j < 5 ? 1 : 1 - Math.min(50, 5 + 3 * (Math.floor(j) - 5)) / 100);
  }
  /* i: preis, pp, ks, ek, miv (Nettomiete im Monat), ls, uh, vw, zins, zb (Jahre Zinsbindung), zan (Zins danach), lz (Jahre bis schuldenfrei), sx (extra im Monat),
     ue (Überschuss abzahlen), gst (Grenzsteuersatz), verm (übriges Vermögen), jahre, wert, mst, vkp, rend, kalk, zh, ggs */
  function basis(i) {
    const T = (i.preis || 0) + (i.pp || 0), neben = T * i.ks / 100, hypo = Math.max(0, T + neben - i.ek);
    return { T, neben, hypo, ek: Math.min(i.ek, T + neben), minAm: Math.max(0, hypo - T * D.bel) / 120, anteil: T + (i.verm || 0) > 0 ? T / (T + (i.verm || 0)) : 1 };
  }
  const zinsJ = (i, j) => (j <= i.zb ? i.zins : i.zan) / 100;
  function ertragJ(i, b, j) {
    const f = Math.pow(1 + i.mst / 100, j - 1), soll = i.miv * 12 * f, leer = soll * i.ls / 100, verw = (soll - leer) * i.vw / 100, unter = b.T * i.uh / 100 * f;
    return { soll, leer, verw, unter, netto: soll - leer - verw - unter };
  }
  const steuerM = (i, b, netto, zi) => (netto / 12 - zi * b.anteil) * i.gst / 100;
  /* der gewählte Plan, Monat für Monat; eigen > 0 heisst: aus der eigenen Tasche dazu */
  function plan(i, J = 60) {
    const b = basis(i), n = Math.round(i.lz * 12), Z = [], monate = []; let schuld = b.hypo, soll0 = b.hypo, r = 0, fertig = b.hypo ? null : 0, zinsSumme = 0;
    for (let j = 1; j <= J; j++) {
      const e = ertragJ(i, b, j), q = zinsJ(i, j) / 12, y = { j, ...e, zins: 0, tilg: 0, steuer: 0, bar: 0, rate: 0 };
      if (j === 1 || j === i.zb + 1) r = rate(soll0, q, n - (j - 1) * 12);
      for (let m = 1; m <= 12; m++) {
        const t = (j - 1) * 12 + m, zi = schuld * q, st = steuerM(i, b, e.netto, zi), min = zi + (t <= 120 ? b.minAm : 0);
        let zahl = Math.max(t <= n ? r : 0, min) + (i.sx || 0); if (i.ue) zahl += Math.max(0, e.netto / 12 - st - zahl);
        zahl = schuld > 0 ? Math.min(schuld + zi, zahl) : 0; soll0 = Math.max(0, soll0 * (1 + q) - Math.max(t <= n ? r : 0, soll0 * q + (t <= 120 ? b.minAm : 0)));
        schuld = schuld + zi - zahl; if (schuld < 0.005) { schuld = 0; if (fertig == null) fertig = t; }
        const bar = e.netto / 12 - st - zahl; monate.push(bar); y.zins += zi; y.tilg += zahl - zi; y.steuer += st; y.bar += bar; if (m === 1) y.rate = zahl;
      }
      zinsSumme += y.zins; Z.push({ ...y, schuld });
    }
    return { b, Z, monate, fertig, zinsSumme };
  }
  /* Rendite pro Jahr aus Zahlungen am Jahresende */
  function irr(F) {
    const w = r => F.reduce((s, x, k) => s + x / Math.pow(1 + r, k), 0); let a = -0.99, b = 1; if (!(w(a) > 0 && w(b) < 0)) return null;
    for (let n = 0; n < 80; n++) { const m = (a + b) / 2; if (w(m) > 0) a = m; else b = m; } return (a + b) / 2;
  }
  /* gleiches Geld jeden Monat, aber der Anteil a des freien Geldes geht in den Kredit, der Rest wird angelegt */
  function weg(i, p, a) {
    const b = p.b, g = Math.pow(1 + i.rend / 100, 1 / 12) - 1, Z = []; let schuld = b.hypo, topf = 0, zinsSumme = 0, fertig = b.hypo ? null : 0;
    for (let j = 1; j <= p.Z.length; j++) {
      const e = ertragJ(i, b, j), q = zinsJ(i, j) / 12;
      for (let m = 1; m <= 12; m++) {
        const t = (j - 1) * 12 + m, zi = schuld * q, da = e.netto / 12 - steuerM(i, b, e.netto, zi) + Math.max(0, -p.monate[t - 1]), min = zi + (t <= 120 ? b.minAm : 0);
        const zahl = Math.min(schuld + zi, min + a * Math.max(0, da - min)); schuld += zi - zahl; if (schuld < 0.005) { schuld = 0; if (fertig == null) fertig = t; }
        topf = topf * (1 + g) + da - zahl; zinsSumme += zi;
      }
      Z.push({ j, schuld, topf, wohlstand: b.T * Math.pow(1 + i.wert / 100, j) - schuld + topf });
    }
    return { Z, zinsSumme, fertig };
  }
  function vermieten(i) {
    const p = plan(i), b = p.b, J = Math.max(1, Math.min(40, Math.round(i.jahre))), y1 = p.Z[0], inv = b.T + b.neben;
    const ende = wert => {
      const verkauf = b.T * Math.pow(1 + wert / 100, J), vk = verkauf * i.vkp / 100, gewinn = verkauf - vk - inv, ggs = i.zh ? gewinnsteuerZH(gewinn, J) : Math.max(0, gewinn) * i.ggs / 100;
      const erloes = verkauf - vk - ggs - p.Z[J - 1].schuld, F = [-b.ek, ...p.Z.slice(0, J).map(z => z.bar)]; F[J] += erloes; return { verkauf, vk, gewinn, ggs, erloes, F };
    }, { verkauf, vk, gewinn, ggs, erloes, F } = ende(i.wert);
    /* Wertänderung pro Jahr, ab der die Wohnung so viel bringt wie die andere Anlage */
    const mehr = w => ende(w).F.reduce((s, x, k) => s + x / Math.pow(1 + i.rend / 100, k), 0) >= 0;
    let wa = -10, wb = 20; if (mehr(wa) || !mehr(wb)) wb = null; else for (let n = 0; n < 40; n++) { const m = (wa + wb) / 2; if (mehr(m)) wb = m; else wa = m; }
    const erst = o => { const x = plan({ ...i, sx: 0, ue: 0, ...o }, 1); return x.Z[0].bar / 12; };
    /* kürzeste Laufzeit, bei der die Miete im ersten Jahr alles deckt */
    let deck = null; if (b.hypo) for (let n = 1; n <= 60; n++) if (erst({ lz: n }) >= 0) { deck = n; break; }
    /* Miete, bei der im ersten Jahr nichts draufzulegen ist */
    let lo = 0, hi = 1e5; for (let n = 0; n < 50; n++) { const m = (lo + hi) / 2; if (erst({ miv: m }) >= 0) hi = m; else lo = m; }
    /* Bankregel: Miete deckt kalkulatorischen Zins, Abzahlung und 1 % Nebenkosten */
    const bankAm = Math.max(b.minAm * 12, b.hypo * 0.01), bank = i.miv * 12 - b.hypo * i.kalk / 100 - bankAm - b.T * 0.01;
    const okH = h => i.miv * 12 - h * i.kalk / 100 - Math.max(Math.max(0, h - b.T * D.bel) / 10, h * 0.01) - b.T * 0.01 >= 0;
    let ha = 0, hb = inv; if (!okH(0)) hb = 0; else for (let n = 0; n < 50; n++) { const m = (ha + hb) / 2; if (okH(m)) ha = m; else hb = m; }
    const ohne = i.sx || i.ue ? plan({ ...i, sx: 0, ue: 0 }) : p;
    return {
      ...p, J, y1, inv, verkauf, vk, gewinn, ggs, erloes, irr: irr(F), plus: F.reduce((s, x) => s + x, 0), monat: y1.bar / 12, deck, mieteDeck: hi, wertNoetig: wb,
      brutto: b.T ? i.miv * 12 / b.T : 0, netto: inv ? y1.netto / inv : 0, ekr: b.ek ? (y1.netto - y1.zins - y1.steuer) / b.ek : null,
      zNetto: i.zins * (1 - i.gst / 100 * b.anteil), belehnung: b.T ? b.hypo / b.T : 0, brauchtEk: b.T * 0.25 + b.neben, bank, bankAm, bankEk: Math.max(0, inv - ha),
      stress: erst({ zins: i.zins + 2, zan: i.zan + 2, ls: Math.max(i.ls, 25) }), ohne,
      wege: [1, 0.5, 0].map(a => weg(i, p, a)), laufzeiten: [10, 15, 20, 25, 30].map(n => { const x = plan({ ...i, lz: n, sx: 0, ue: 0 }); return { n, rate: x.Z[0].rate, zins: x.zinsSumme, bar: x.Z[0].bar / 12 }; })
    };
  }
  const api = { D, kauf, maxKauf, rest, miete, vergleich, rate, gewinnsteuerZH, plan, irr, weg, vermieten };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else g.ImmoRechner = api;
})(typeof window !== 'undefined' ? window : globalThis);
