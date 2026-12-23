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
  const api = { D, kauf, maxKauf, rest, miete, vergleich };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else g.ImmoRechner = api;
})(typeof window !== 'undefined' ? window : globalThis);
