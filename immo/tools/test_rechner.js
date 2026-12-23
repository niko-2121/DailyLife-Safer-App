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
// Kaufen und vermieten: 500'000, davon 125'000 eigenes Geld
const w0 = { preis: 5e5, pp: 0, ks: 0, ek: 125000, miv: 1500, ls: 0, uh: 0, vw: 0, zins: 3, zb: 10, zan: 3, lz: 25, sx: 0, ue: 0, gst: 0, verm: 0, jahre: 10, wert: 0, mst: 0, vkp: 0, rend: 3, kalk: 5, zh: true, ggs: 25 };
nah(R.rate(375000, 0.03 / 12, 300), 1778.29, 0.02); nah(R.rate(1200, 0, 12), 100);
let p = R.vermieten(w0); nah(p.b.hypo, 375000); nah(p.fertig, 300, 0); nah(p.zinsSumme, 1778.2924 * 300 - 375000, 5); nah(p.b.minAm * 120, 375000 - 333333.33);
// Restschuld nach 10 Jahren wie in der Formel
nah(p.Z[9].schuld, 375000 * 1.0025 ** 120 - 1778.2924 * (1.0025 ** 120 - 1) / 0.0025, 5);
// Extra-Zahlung verkürzt und spart Zins, gleich wie die geschlossene Formel
let x = R.vermieten({ ...w0, sx: 500 }); nah(x.fertig, Math.ceil(-Math.log(1 - 375000 * 0.0025 / 2278.2924) / Math.log(1.0025)), 0); a(x.zinsSumme < p.zinsSumme && x.ohne.zinsSumme === p.zinsSumme);
// Anlagerendite gleich Zins, keine Steuern: alle drei Wege enden gleich
x = R.vermieten({ ...w0, sx: 500, rend: (1.0025 ** 12 - 1) * 100 }); x.wege.forEach(q => nah(q.Z[14].wohlstand, x.wege[0].Z[14].wohlstand, 1));
let hoch = R.vermieten({ ...w0, sx: 500, rend: 5 }), tief = R.vermieten({ ...w0, sx: 500, rend: 1 }); a(hoch.wege[2].Z[14].wohlstand > hoch.wege[0].Z[14].wohlstand); a(tief.wege[2].Z[14].wohlstand < tief.wege[0].Z[14].wohlstand);
// mit Steuern liegt die Schwelle beim Zins nach Steuern
x = R.vermieten({ ...w0, sx: 500, gst: 25 }); nah(x.zNetto, 2.25, 1e-9); const gl = R.vermieten({ ...w0, sx: 500, gst: 25, rend: ((1 + 0.0225 / 12) ** 12 - 1) * 100 }); nah(gl.wege[0].Z[14].wohlstand, gl.wege[2].Z[14].wohlstand, 5);
// Rendite: ohne Kredit, ohne Kosten ist sie die Mietrendite
x = R.vermieten({ ...w0, ek: 5e5 }); nah(x.irr, 0.036, 1e-6); nah(x.brutto, 0.036, 1e-9); a.strictEqual(x.fertig, 0); a.strictEqual(x.deck, null);
nah(R.irr([-100, 0, 121]), 0.1, 1e-9);
// Gewinnsteuer Zürich: Tarif, Zuschlag und Ermässigung
nah(R.gewinnsteuerZH(1e5, 4), 400 + 900 + 1600 + 3000 + 6000 + 17500, 0.01); nah(R.gewinnsteuerZH(2e5, 8), 69400 * 0.86, 0.01); nah(R.gewinnsteuerZH(1e5, 0.5), 29400 * 1.5, 0.01); nah(R.gewinnsteuerZH(1e5, 1), 29400 * 1.25, 0.01); nah(R.gewinnsteuerZH(1e5, 30), 14700, 0.01); a.strictEqual(R.gewinnsteuerZH(4999, 3), 0);
// Bankregel wie im Beispiel von UBS: 3 Mio., 70 % Hypothek, 200'000 Miete, bleibt 44'000
x = R.vermieten({ ...w0, preis: 3e6, ek: 9e5, miv: 200000 / 12 }); nah(x.bank, 44000); nah(x.bankAm, 21000);
// nötiges Eigenkapital und kostendeckende Miete halten, was sie sagen
p = R.vermieten(w0); nah(R.vermieten({ ...w0, ek: p.bankEk }).bank, 0, 2); nah(R.vermieten({ ...w0, miv: p.mieteDeck }).monat, 0, 0.1); a(R.vermieten({ ...w0, lz: p.deck }).monat >= 0 && R.vermieten({ ...w0, lz: p.deck - 1 }).monat < 0);
nah(R.vermieten({ ...w0, wert: p.wertNoetig }).irr, 0.03, 1e-4);
// übriges Vermögen kürzt den Zinsabzug: 40 % Anteil
nah(R.vermieten({ ...w0, verm: 750000 }).b.anteil, 0.4, 1e-9);
// Laufzeit 0: nur das Nötige, zwei Drittel bleiben stehen
x = R.vermieten({ ...w0, lz: 0 }); a.strictEqual(x.fertig, null); nah(x.Z[20].schuld, 333333.33);
// höherer Zins nach der Zinsbindung: Laufzeit bleibt, Rate steigt
x = R.vermieten({ ...w0, zan: 5 }); nah(x.fertig, 300, 0); a(x.Z[10].rate > x.Z[9].rate);
console.log('Rechner: alle Prüfungen bestanden');
