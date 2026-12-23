// Prüft den Rechenkern: node tools/test_rechner.js
const R = require('../rechner.js'), a = require('assert'), nah = (x, y, e = 1) => a(Math.abs(x - y) <= e, `${x} statt ${y}`);
const b = { preis: 1e6, pp: 0, hart: 200000, pk: 0, eink: 180000, zins: 2, kalk: 5, nk: 1, ks: 0, aj: 15 };
// Lehrbuchbeispiel: 1 Mio., 80 % Hypothek, 5 % Zins, 1 % Unterhalt, 2. Hypothek in 15 Jahren
let r = R.kauf(b); nah(r.hypo, 800000); nah(r.h1, 666666.67); nah(r.h2, 133333.33); nah(r.amort, 8888.89); nah(r.kalk, 58888.89); nah(r.brauchtEink, 176666.67); a(r.ekOk && r.hartOk && r.tragOk);
nah(r.monat, (16000 + 8888.89 + 10000) / 12);
// zu wenig hartes Eigenkapital
r = R.kauf({ ...b, hart: 90000, pk: 110000 }); a(r.ekOk && !r.hartOk);
// Kaufnebenkosten kommen zu den 20 % dazu
r = R.kauf({ ...b, ks: 2 }); a(!r.ekOk); nah(r.brauchtEk, 220000);
// Höchstpreis hält alle drei Regeln ein, ein Prozent mehr nicht
for (const x of [{}, { hart: 100000, pk: 300000 }, { eink: 90000 }, { hart: 900000 }, { ks: 2 }]) { const i = { ...b, ...x }, m = R.maxKauf(i), g = R.kauf({ ...i, preis: m.preis }), h = R.kauf({ ...i, preis: m.preis * 1.01 }); a(g.ekOk && g.hartOk && g.tragOk, JSON.stringify(x)); a(!(h.ekOk && h.hartOk && h.tragOk), JSON.stringify(x)); }
a.strictEqual(R.maxKauf({ ...b, eink: 0 }), null);
nah(R.rest(R.kauf(b), b, 15), 666666.67); nah(R.rest(R.kauf(b), b, 30), 666666.67);
let m = R.miete({ miete: 2500, mnk: 300, mpp: 0, eink: 120000 }); nah(m.brauchtEink, 100800); nah(m.quote, 0.28, 0.001); nah(m.kaution, 8400);
// ohne Rendite und Preisänderung: Kaufvermögen minus Mietvermögen = Differenz der verlorenen Kosten
const v = R.vergleich({ ...b, miete: 2500, mnk: 0, mpp: 0, jahre: 10, rend: 0, wert: 0, mst: 0 }); nah(v.ende.kauf - v.ende.miete, v.sumM - (v.zinsSumme + 10 * v.r.unterhalt), 2);
// jede Seite gibt gleich viel aus
console.log('Rechner: alle Prüfungen bestanden');
