/* Immo-Atlas – Immobilien- und Standortanalyse Luzern / Zürich
   Reines Browser-Skript, keine Build-Stufe. Daten liegen in ./data (siehe tools/). */
{
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => (n == null || !isFinite(n)) ? '–' : Math.round(n).toLocaleString('de-CH');
const chf = n => (n == null || !isFinite(n)) ? '–' : 'CHF ' + fmt(n);
const pct = (x, d = 1) => (x == null || !isFinite(x)) ? '–' : (x > 0 ? '+' : x < 0 ? '−' : '±') + Math.abs(x * 100).toFixed(d).replace('.', ',') + '\u00a0%';
const BASE = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
const TODAY = new Date();
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const quant = (a, q) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), p = (s.length - 1) * q, i = Math.floor(p); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (p - i); };
// gewichtetes Quantil: v Werte, w Gewichte
const wquant = (v, w, q) => { if (!v.length) return null; const z = v.map((x, i) => [x, w[i]]).sort((a, b) => a[0] - b[0]), t = z.reduce((s, x) => s + x[1], 0); let c = 0, pv = z[0][0], pc = 0; for (const [x, g] of z) { const m = (c + g / 2) / t; if (m >= q) return m === pc ? x : pv + (x - pv) * Math.max(0, (q - pc) / (m - pc)); pv = x; pc = m; c += g; } return z[z.length - 1][0]; };
const wmean = (v, w) => { let a = 0, b = 0; v.forEach((x, i) => { a += x * w[i]; b += w[i]; }); return b ? a / b : null; };
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const zi = z => z == null ? '–' : String(z).replace('.', ',');
const yearsAgo = d => (TODAY - new Date(d + 'T12:00:00')) / 31557600000;

/* ---------- Konstanten ---------- */
const TYP = { ETW: 'Eigentumswohnung', EFH: 'Einfamilienhaus', MFH: 'Mehrfamilienhaus' };
const TYPCOL = { ETW: '#1f6fb2', EFH: '#a8551b', MFH: '#6b3fa0' };
const AUSST = { 1: 'einfach', 2: 'Standard', 3: 'gehoben', 4: 'exklusiv' };
const BAUCOL = { 1: '#f5c26b', 2: '#e07b1a', 3: '#96400c' };
const BAUST = { 1: 'projektiert', 2: 'bewilligt', 3: 'im Bau' };
const FCOL = '#6a4fa3'; // fertig gebaute Mehrfamilienhäuser
const GCOL = '#1666c5'; // Baugesuche aus dem Amtsblatt
const PSTAT = { geplant: 'Geplant', baugesuch: 'Baugesuch eingereicht', bewilligt: 'Baubewilligung erteilt', in_bau: 'Im Bau', kurz_vor: 'Kurz vor Fertigstellung', verkauf: 'Im Verkauf', miete: 'In Vermietung', vergeben: 'Verkauft oder vermietet', offen: 'Stand unklar', fertig: 'Fertig' };
const POIG = [
  ['bahn', 'Bahnhöfe', '#13242e'], ['oev', 'ÖV-Haltestellen', '#0b7285'], ['einkauf', 'Einkauf', '#e67700'],
  ['schule', 'Schulen', '#5f3dc4'], ['kita', 'Kitas / Kindergärten', '#9c36b5'], ['gastro', 'Gastronomie', '#d9480f'],
  ['freizeit', 'Freizeit & Sport', '#1971c2'], ['gruen', 'Parks & Plätze', '#2b8a3e'], ['gesundheit', 'Gesundheit', '#c92a2a'], ['apotheke', 'Apotheken', '#e64980']];
const POICOL = Object.fromEntries(POIG.map(g => [g[0], g[2]]));
const ONLINE = [
  ['on_lk', 'Landeskarte', 'ch.swisstopo.pixelkarte-farbe', 'jpeg'],
  ['on_luft', 'Luftbild', 'ch.swisstopo.swissimage', 'jpeg'],
  ['on_parz', 'Parzellen (amtl. Vermessung)', 'ch.kantone.cadastralwebmap-farbe', 'png'],
  ['on_laerm', 'Strassenlärm Tag', 'ch.bafu.laerm-strassenlaerm_tag', 'png'],
  ['on_bauz', 'Bauzonen', 'ch.are.bauzonen', 'png']];
// Mikrolage: Gruppe, Bezeichnung, volle Punkte bis (m), null Punkte ab (m), Gewicht
const MICRO = [
  ['oevx', 'ÖV-Haltestelle', 150, 800, 20], ['bahn', 'Bahnhof', 400, 2500, 12], ['einkauf', 'Einkauf', 250, 1200, 15],
  ['schule', 'Schule', 300, 1500, 10], ['kita', 'Kita / Kindergarten', 300, 1500, 6], ['freizeit', 'Freizeit & Sport', 300, 1500, 7],
  ['gruenx', 'Grünfläche / Park', 150, 900, 10], ['gesundheit', 'Arzt / Gesundheit', 400, 2000, 5]];
const W_GASTRO = 8, W_ROAD = 7;
const WALK = 80 / 1.25; // m Luftlinie pro Minute (80 m/min, Umwegfaktor 1.25)

const DIMS = [['lage', 'Lage', 5], ['jahr', 'Baujahr', 3], ['zust', 'Zustand', 3], ['gross', 'Grösse', 3], ['ausst', 'Ausstattung', 2], ['neu', 'Neubau / Bestand', 3], ['zeit', 'Aktualität', 1]];
const W0 = Object.fromEntries(DIMS.map(d => [d[0], d[2]]));

/* ---------- Zustand ---------- */
const S = { q: { art: '', ort: '', p0: '', p1: '', z: [], ohne: false }, merk: [], nurMerk: false, lsort: 'preis', ln: 40, ptab: 'whg', back: null, rk: {}, pick: null, ls: { q: '' }, reg: 'zh', meta: null, R: {}, view: 'karte', cmp: [], imports: [], sel: null, mode: null, box: null, circle: null, boxA: null, poly: null, polyDraft: [], W: { ...W0 }, heat: 'aus', heatAdj: true, kaufj: 2025, layers: {}, onlineErr: false };
const L = { lst: true, hist: true, prj: true, bauv: false, ges: false, fert: false, sites: false, infra: false, parz: true, res: false, bld: true, b3d: false, gem: true, kreis: true, lbl: true, bahn: true };
// Gruppen der Tabelle: 1 geplant, 2 bewilligt, 3 im Bau, 4 im Verkauf, 5 fertig
const STG = { 1: 'Geplant / Baugesuch', 2: 'Bewilligt', 3: 'Im Bau', 4: 'Im Verkauf oder in Vermietung', 5: 'Fertig seit 2020', 6: 'Vergeben oder Stand unklar' };
const PGR = { geplant: 1, baugesuch: 1, bewilligt: 2, in_bau: 3, kurz_vor: 3, verkauf: 4, miete: 4, fertig: 5, vergeben: 6, offen: 6 };
const LS0 = { tab: 'kauf', q: '', st: [1, 2, 3, 4, 5, 6], sv: 3, herk: '', min: '3', jahr: '', sort: '', dir: 1, typ: '', neu: '', wtyp: '', mab: '', kst: '', n: 50 };
// gespeicherte Filter aus der Fassung mit nur 5 Gruppen ergänzen
const lsOf = o => ({ ...LS0, ...o, ...(!o.sv && o.st?.length === 5 ? { st: LS0.st } : {}), ...((o.sv || 0) < 3 ? { tab: 'kauf' } : {}), sv: 3 });
const LCOL = '#1f6fb2', PCOL = '#1e6b4a', SCOL = '#c2470f';

/* ---------- Laden mit Fortschritt ---------- */
let loadBytes = 0;
function prog(t, sub) { $('loadt').textContent = t; if (sub != null) $('loadh').textContent = sub; }
async function getJSON(path, label) {
  const r = await fetch(BASE + path);
  if (!r.ok) throw new Error(path + ': ' + r.status);
  if (!r.body || !r.body.getReader) return r.json();
  const rd = r.body.getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value); n += value.length; loadBytes += value.length;
    prog(label, (loadBytes / 1e6).toFixed(1).replace('.', ',') + ' MB geladen');
  }
  return JSON.parse(await new Blob(parts).text());
}

/* ---------- Geometrie ---------- */
function decLine(c, o) { const out = []; let x = 0, y = 0; for (let i = 0; i < c.length; i += 2) { x += c[i]; y += c[i + 1]; out.push([o[0] + x / 1e5, o[1] + y / 1e5]); } return out; }
const decLine6 = (c, o) => decLine(c, [0, 0]).map(q => [o[0] + q[0] / 10, o[1] + q[1] / 10]);
function decGeom(t, c, o) {
  if (t === 'p') return { type: 'Point', coordinates: [o[0] + c[0] / 1e5, o[1] + c[1] / 1e5] };
  if (t === 'l') return { type: 'MultiLineString', coordinates: c.map(l => decLine(l, o)) };
  return { type: 'MultiPolygon', coordinates: c.map(p => p.map(r => decLine(r, o))) };
}
const FC = f => ({ type: 'FeatureCollection', features: f });
// metrische Näherung um 47° N
const MX = 75900, MY = 111320;
function toXY(R, lon, lat) { return [(lon - R.origin[0]) * MX, (lat - R.origin[1]) * MY]; }
function distM(a, b, c, d) { return Math.hypot((c - a) * MX, (d - b) * MY); }
function inPoly(pt, ring) { let ins = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) ins = !ins; } return ins; }
function inMulti(pt, mp) { return mp.some(p => inPoly(pt, p[0]) && !p.slice(1).some(h => inPoly(pt, h))); }

/* Raster-Index für Punkte (Meter) */
class Grid {
  constructor(cell = 300) { this.c = cell; this.m = new Map(); }
  add(x, y, v) { const k = Math.floor(x / this.c) + ',' + Math.floor(y / this.c); let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push([x, y, v]); }
  near(x, y, max = 3000) {
    const c = this.c, gx = Math.floor(x / c), gy = Math.floor(y / c); let best = null, bd = Infinity;
    for (let r = 0; r * c <= max + c; r++) {
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const a = this.m.get((gx + i) + ',' + (gy + j)); if (!a) continue;
        for (const p of a) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = p; } }
      }
      if (best && bd <= r * c) break;
    }
    return best && bd <= max ? { d: bd, v: best[2] } : null;
  }
  within(x, y, rad) {
    const c = this.c, r = Math.ceil(rad / c), gx = Math.floor(x / c), gy = Math.floor(y / c), out = [];
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const a = this.m.get((gx + i) + ',' + (gy + j)); if (a) for (const p of a) { const d = Math.hypot(p[0] - x, p[1] - y); if (d <= rad) out.push([d, p[2]]); } }
    return out.sort((a, b) => a[0] - b[0]);
  }
}

/* ---------- Region laden ---------- */
async function loadRegion(rk) {
  if (S.R[rk]) return S.R[rk];
  const M = S.meta.regions[rk];
  const R = { ...M, key: rk };
  $('load').hidden = false; $('loadp').removeAttribute('value');
  const [base, poi, fert, sites, bau, kauf, ges, paid] = await Promise.all([
    getJSON(`data/${rk}_base.json`, 'Grundkarte ' + M.name + ' wird geladen'),
    getJSON(`data/${rk}_poi.json`, 'Infrastruktur wird geladen'),
    getJSON(`data/${rk}_fertig.json`, 'Neubauten werden geladen'),
    getJSON(`data/${rk}_sites.json`, 'Baustellen werden geladen'),
    getJSON(`data/${rk}_bau.json`, 'Bauvorhaben werden geladen'),
    rk === 'zh' ? getJSON('data/zh_kauf.json', 'Kaufpreise werden geladen') : null,
    rk === 'zh' ? getJSON('data/zh_gesuche.json', 'Baugesuche werden geladen') : null,
    rk === 'zh' ? getJSON('data/zh_bezahlt.json', 'Bezahlte Preise werden geladen') : null]);
  const o = M.origin;
  prog('Karte wird aufbereitet');
  const feat = (arr, props) => arr.map(r => ({ type: 'Feature', geometry: decGeom(r.t, r.c, o), properties: props(r) }));
  R.fc = {
    water: FC(feat(base.water, r => ({ n: r.n }))),
    river: FC(feat(base.river, r => ({ n: r.n }))),
    green: FC(feat(base.green, r => ({ n: r.n, k: r.k }))),
    road: FC(feat(base.road, r => ({ n: r.n, r: r.r }))),
    rail: FC(feat(base.rail, r => ({ k: r.k }))),
    gem: FC(feat(base.bnd.gem, r => ({ n: r.n }))),
    kreis: FC(feat(base.bnd.kreis, r => ({ n: r.n }))),
  };
  // Beschriftungspunkte für Gemeinden/Kreise
  const lblPts = [];
  for (const [k, fc] of [['gem', R.fc.gem], ['kreis', R.fc.kreis]]) for (const f of fc.features) {
    let best = null, ba = 0;
    for (const p of f.geometry.coordinates) { const r = p[0]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const a = (x1 - x0) * (y1 - y0); if (a > ba) { ba = a; best = [(x0 + x1) / 2, (y0 + y1) / 2, p]; } }
    if (!best) continue;
    let c = [best[0], best[1]];
    if (!inMulti(c, [best[2]])) { const r = best[2][0]; c = r[Math.floor(r.length / 3)]; }
    lblPts.push({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: { n: f.properties.n, k } });
    f.properties.cx = c[0]; f.properties.cy = c[1];
  }
  R.fc.lbl = FC(lblPts);
  R.gemInfo = Object.fromEntries(M.gemeinden.map(g => [g.n, g]));
  // Polygone für Ortszuordnung (Importe)
  R.areas = { gem: R.fc.gem.features.map(f => [f.properties.n, f.geometry.coordinates]), kreis: R.fc.kreis.features.map(f => [f.properties.n, f.geometry.coordinates]) };

  // POIs
  R.poi = poi.rows.map((r, i) => ({ i, g: r[0], n: r[1], cat: r[2], lon: o[0] + r[3] / 1e5, lat: o[1] + r[4] / 1e5 }));
  R.grid = {};
  const G = k => R.grid[k] || (R.grid[k] = new Grid(300));
  for (const p of R.poi) {
    const [x, y] = toXY(R, p.lon, p.lat);
    G(p.g).add(x, y, p);
    if (p.g === 'oev' || p.g === 'bahn') G('oevx').add(x, y, p);
    if (p.g === 'gruen') G('gruenx').add(x, y, p);
  }
  // Grünflächen-Ränder und Seeufer verdichtet in Raster
  const densify = (line, step, fn) => { for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1], [c, d] = line[i]; const L2 = distM(a, b, c, d), n = Math.max(1, Math.ceil(L2 / step)); for (let k = 0; k < n; k++) fn(a + (c - a) * k / n, b + (d - b) * k / n); } };
  for (const f of R.fc.green.features) { if (f.properties.k === 'gras' && !f.properties.n) continue; for (const p of f.geometry.coordinates) densify(p[0], 40, (lon, lat) => { const [x, y] = toXY(R, lon, lat); G('gruenx').add(x, y, { n: f.properties.n || 'Grünfläche', g: 'gruen' }); }); }
  for (const f of R.fc.water.features) for (const p of f.geometry.coordinates) { const r = p[0]; let x0 = 1e9, x1 = -1e9; for (const [x] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } if ((x1 - x0) * MX < 1500) continue; densify(r, 60, (lon, lat) => { const [x, y] = toXY(R, lon, lat); G('see').add(x, y, { n: f.properties.n || 'See' }); }); }
  for (const m of base.major) densify(decLine(m, o), 25, (lon, lat) => { const [x, y] = toXY(R, lon, lat); G('major').add(x, y, 1); });

  R.listings = []; // nur eigene Importe, es gibt keine mitgelieferten Inserate
  R.sites = sites; R.infra = S.infra.filter(p => p.region === rk);
  R.fc.sites = FC(sites.map((q, i) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [decLine(q.c, o)] }, properties: { i, k: q.k } })));
  R.fc.infra = FC(R.infra.flatMap(p => p.pts.map(c => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: { id: p.id, n: p.name + ' (' + p.jahr + ')' } }))));
  R.bau = bau.rows.map(r => Object.fromEntries(bau.cols.map((c, i) => [c, r[i]]))); R.ref = bau.ref; R.done = fert.rows.map(r => Object.fromEntries(fert.cols.map((c, i) => [c, r[i]]))); R.fert = bau.fert; R.abbr = bau.abbr; R.bestand = bau.bestand;
  // Baugesuche: was schon im Bundesregister steht, hängt am Bauvorhaben, der Rest wird eigener Eintrag
  R.gesStand = ges?.stand; R.gesAll = ges ? ges.rows.map(r => Object.fromEntries(ges.cols.map((c, i) => [c, r[i]]))) : [];
  R.ges = R.gesAll.filter(q => !q.reg); R.gesReg = {}; for (const q of R.gesAll) if (q.reg) (R.gesReg[q.reg[1]] ||= []).push(q);
  R.paid = paid; R.kauf = kauf; if (kauf) for (const q of kauf.quart) q.g = q.c.map(c => [decLine6(c, o)]);
  R.projects = S.projects.filter(p => p.region === rk);
  for (const imp of S.imports) if (imp.region === rk) (imp.kind === 'projekt' ? R.projects : R.listings).push(imp);
  prepListings(R);
  S.R[rk] = R;
  $('load').hidden = true;
  // besiedelte 200-m-Felder für die Preis-Raster
  R.settle = new Set(); let z = 0; for (const d of base.settle || []) { z += d; R.settle.add((Math.floor(z / 1000) - 5) + ',' + (z % 1000 - 5)); }
  return R;
}

/* ---------- Mikrolage ---------- */
function micro(R, lon, lat) {
  const [x, y] = toXY(R, lon, lat), out = { parts: [], d: {} };
  let sc = 0;
  for (const [g, label, d0, d1, w] of MICRO) {
    const hit = R.grid[g] ? R.grid[g].near(x, y, 4000) : null;
    const d = hit ? hit.d : null;
    const s = d == null ? 0 : d <= d0 ? 1 : d >= d1 ? 0 : 1 - (d - d0) / (d1 - d0);
    sc += s * w;
    out.d[g] = d; out.parts.push({ g, label, d, name: hit && hit.v && hit.v.n, s, w, min: d == null ? null : Math.max(1, Math.round(d / WALK)) });
  }
  const gastro = R.grid.gastro ? R.grid.gastro.within(x, y, 500).length : 0;
  const gs = Math.min(1, gastro / 15); sc += gs * W_GASTRO;
  out.parts.push({ g: 'gastro', label: 'Gastronomie (500 m)', cnt: gastro, s: gs, w: W_GASTRO });
  const mj = R.grid.major ? R.grid.major.near(x, y, 600) : null;
  const dr = mj ? mj.d : 600;
  const rs = dr <= 30 ? 0 : dr >= 200 ? 1 : (dr - 30) / 170; sc += rs * W_ROAD;
  out.d.major = dr;
  out.parts.push({ g: 'major', label: 'Abstand Hauptverkehrsachse', d: dr, s: rs, w: W_ROAD, est: true });
  const see = R.grid.see ? R.grid.see.near(x, y, 3000) : null;
  out.d.see = see ? see.d : null;
  out.score = Math.round(sc);
  out.laerm = dr < 30 ? 'hoch' : dr < 80 ? 'erhöht' : dr < 200 ? 'mässig' : 'gering';
  return out;
}

/* ---------- Inserate vorbereiten: Kennzahlen, Dubletten, Ausreisser ---------- */
function prepListings(R) {
  const L2 = R.listings;
  for (const x of L2) {
    x.ppm = x.preis && x.flaeche ? x.preis / x.flaeche : null;
    if (!x.mic) x.mic = micro(R, x.lon, x.lat);
    x.quart = x.kreis || x.gem || '';
    x.dupOf = null; x.dups = []; x.out = false;
  }
  // Dubletten: <40 m, gleiche Art und Zimmer, Fläche ±3 %, Preis ±3 %
  const g = new Grid(60);
  L2.forEach((x, i) => { const [a, b] = toXY(R, x.lon, x.lat); x._x = a; x._y = b; });
  const order = [...L2].sort((a, b) => (a.datum || '').localeCompare(b.datum || ''));
  for (const x of order) {
    let hit = null;
    for (const [d, y] of g.within(x._x, x._y, 40)) {
      if (y.typ === x.typ && y.zimmer === x.zimmer && y.status === x.status && Math.abs(y.flaeche - x.flaeche) <= Math.max(2, 0.03 * x.flaeche) && Math.abs(y.preis - x.preis) <= 0.03 * x.preis) { hit = y; break; }
    }
    if (hit) { x.dupOf = hit.id; hit.dups.push(x.id); } else g.add(x._x, x._y, x);
  }
  // Ausreisser: robuster z-Wert von ln(CHF/m²) je Objektart
  for (const t of Object.keys(TYP)) {
    const v = L2.filter(x => x.typ === t && x.ppm).map(x => Math.log(x.ppm));
    const m = median(v), mad = median(v.map(z => Math.abs(z - m))) || 0.1;
    for (const x of L2) if (x.typ === t && x.ppm) x.out = Math.abs(Math.log(x.ppm) - m) / (1.4826 * mad) > 3.5;
  }
  for (const x of L2) {
    x.issues = [];
    if (x.baujahr == null) x.issues.push('Baujahr fehlt');
    if (x.typ === 'ETW' && x.etage == null) x.issues.push('Etage fehlt');
    if (!x.flaeche) x.issues.push('Fläche fehlt');
    if (!x.preis) x.issues.push('Preis fehlt');
    if (!x.ausst) x.issues.push('Ausstattung fehlt');
    if (x.out) x.issues.push('Preis/m² unplausibel (Ausreisser)');
    if (x.dupOf) x.issues.push('Dublette');
  }
  R.byId = new Map(L2.map(x => [x.id, x]));
  // Lageniveau je Quartier (für Modell)
  fitModels(R);
}

/* ---------- Hedonisches Modell (Ridge-Regression auf ln CHF/m²) ---------- */
const FEAT = [
  ['lage', 'Lageniveau Quartier/Gemeinde'], ['mic', 'Mikrolage-Punkte'], ['see', 'Seenähe (< 500 m)'], ['road', 'Hauptstrasse (< 50 m)'],
  ['neu', 'Neubau'], ['a10', 'Baujahr jünger als 10 J.'], ['a3060', 'Baujahr 30–60 J.'], ['a60', 'Baujahr älter als 60 J.'],
  ['c_ren', 'Zustand renoviert'], ['c_teil', 'Zustand teilsaniert'], ['c_uns', 'Zustand unsaniert'],
  ['au', 'Ausstattung'], ['lnA', 'Wohnfläche'], ['et', 'Etage'], ['mfh', 'Mehrfamilienhaus'], ['t', 'Marktzeitpunkt']];
function grpOf(t) { return t === 'ETW' ? 'w' : 'h'; }
function xvec(R, x, lageMap) {
  const age = x.baujahr ? 2026 - x.baujahr : 25;
  const q = lageMap.get(x.quart);
  return {
    lage: q != null ? q : 0, mic: ((x.mic?.score ?? 60) - 60) / 10, see: x.mic?.d.see != null && x.mic.d.see < 500 ? 1 : 0, road: x.mic?.d.major < 50 ? 1 : 0,
    neu: x.neubau ? 1 : 0, a10: !x.neubau && age < 10 ? 1 : 0, a3060: age >= 30 && age < 60 ? 1 : 0, a60: age >= 60 ? 1 : 0,
    c_ren: x.zustand === 'renoviert' ? 1 : 0, c_teil: x.zustand === 'teilsaniert' ? 1 : 0, c_uns: x.zustand === 'unsaniert' ? 1 : 0,
    au: (x.ausst ?? 2) - 2, lnA: Math.log((x.flaeche || 100) / 100), et: x.typ === 'ETW' ? Math.min(x.etage ?? 1, 6) : 0, mfh: x.typ === 'MFH' ? 1 : 0,
    t: x.datum ? -yearsAgo(x.datum) : 0
  };
}
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]];
    const d = M[i][i] || 1e-9;
    for (let k = i; k <= n; k++) M[i][k] /= d;
    for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i]; if (f) for (let k = i; k <= n; k++) M[r][k] -= f * M[i][k]; }
  }
  return M.map(r => r[n]);
}
function fitModels(R) {
  R.model = {};
  for (const gk of ['w', 'h']) {
    const rows = R.listings.filter(x => grpOf(x.typ) === gk && x.ppm && !x.out && !x.dupOf);
    if (rows.length < 25) { R.model[gk] = null; continue; }
    // Lageniveau = Mittel ln(ppm) im Quartier minus Gesamtmittel (geschrumpft Richtung 0)
    const all = mean(rows.map(x => Math.log(x.ppm))), sums = new Map();
    for (const x of rows) { const s = sums.get(x.quart) || [0, 0]; s[0] += Math.log(x.ppm) - all; s[1]++; sums.set(x.quart, s); }
    const lage = new Map([...sums].map(([k, [s, n]]) => [k, s / (n + 3)]));
    const keys = FEAT.map(f => f[0]).filter(k => !(gk === 'w' && k === 'mfh') && !(gk === 'h' && k === 'et'));
    const X = rows.map(x => { const v = xvec(R, x, lage); return [1, ...keys.map(k => v[k])]; });
    const y = rows.map(x => Math.log(x.ppm));
    const p = keys.length + 1, A = Array.from({ length: p }, () => Array(p).fill(0)), b = Array(p).fill(0);
    for (let i = 0; i < X.length; i++) for (let j = 0; j < p; j++) { b[j] += X[i][j] * y[i]; for (let k = 0; k < p; k++) A[j][k] += X[i][j] * X[i][k]; }
    for (let j = 1; j < p; j++) A[j][j] += 2; // Ridge
    const beta = solve(A, b);
    let ss = 0, st = 0; const ym = mean(y);
    X.forEach((r, i) => { const yh = r.reduce((s, v, j) => s + v * beta[j], 0); ss += (y[i] - yh) ** 2; st += (y[i] - ym) ** 2; });
    R.model[gk] = { keys, beta, lage, r2: 1 - ss / st, n: rows.length, se: Math.sqrt(ss / Math.max(1, rows.length - p)) };
  }
}
function predict(R, x) {
  const m = R.model[grpOf(x.typ)]; if (!m) return null;
  const v = xvec(R, x, m.lage);
  return Math.exp(m.beta[0] + m.keys.reduce((s, k, j) => s + m.beta[j + 1] * v[k], 0));
}

/* ---------- Gewichtetes Vergleichsmodell ----------
   Für jede Dimension wird ein Abstand gebildet (1 = deutlich verschieden, gekappt bei 3).
   Ähnlichkeit = exp(-1.4 * gewichtetes Mittel der quadrierten Abstände).
   Median/Bandbreite sind nach Ähnlichkeit gewichtet; der Vergleichswert rechnet jedes
   Vergleichsobjekt über das Preismodell auf die Merkmale des Zielobjekts um. */
const ZR = { neuwertig: 0, renoviert: 1, teilsaniert: 2, unsaniert: 3 };
const UNK = 0.7; // Abstand, wenn eine Angabe fehlt
function dimDist(R, o, x, m) {
  const dk = distM(o.lon, o.lat, x.lon, x.lat) / 1000;
  const lv = m ? (m.lage.get(x.quart) ?? 0) - (m.lage.get(o.quart) ?? 0) : 0;
  const age = z => Math.sqrt(Math.max(0, 2027 - z)); // 5 Jahre zählen bei jungen Bauten mehr als bei alten
  const d = {
    lage: Math.sqrt((dk / 2) ** 2 + (lv / 0.15) ** 2 + (((x.mic?.score ?? 60) - (o.mic?.score ?? 60)) / 25) ** 2 + (x.quart && x.quart === o.quart ? 0 : 0.15)),
    jahr: o.baujahr && x.baujahr ? Math.abs(age(o.baujahr) - age(x.baujahr)) / 2.5 : UNK,
    zust: o.zustand && x.zustand ? Math.abs((ZR[x.zustand] ?? 1.5) - (ZR[o.zustand] ?? 1.5)) / 1.3 : UNK,
    gross: Math.sqrt((Math.log((x.flaeche || 100) / (o.flaeche || 100)) / 0.3) ** 2 + (o.zimmer && x.zimmer ? ((x.zimmer - o.zimmer) / 1.5) ** 2 : 0.2)),
    ausst: o.ausst && x.ausst ? Math.abs(x.ausst - o.ausst) / 1.2 : UNK,
    neu: !!x.neubau === !!o.neubau ? 0 : 1.2,
    zeit: x.datum ? Math.max(0, yearsAgo(x.datum)) / 1.5 : UNK
  };
  for (const k in d) d[k] = Math.min(3, d[k]);
  return { d, dk };
}
function comps(R, o, k = 15, W = S.W) {
  const m = R.model[grpOf(o.typ)], tot = DIMS.reduce((s, q) => s + W[q[0]], 0) || 1;
  const pool = R.listings.filter(x => x.id !== o.id && x.typ === o.typ && !x.dupOf && !x.out && x.ppm && !(o.dups || []).includes(x.id) && x.id !== o.dupOf);
  return pool.map(x => {
    const { d, dk } = dimDist(R, o, x, m);
    return { x, dk, d, sim: Math.exp(-1.4 * DIMS.reduce((s, q) => s + W[q[0]] * d[q[0]] ** 2, 0) / tot) };
  }).sort((a, b) => b.sim - a.sim).slice(0, k);
}
function areaMedian(R, o, key) {
  const v = R.listings.filter(x => !x.dupOf && !x.out && x.ppm && x.status === 'aktiv' && x.typ === o.typ && (key === 'reg' || x[key] === o[key])).map(x => x.ppm);
  return { m: median(v), n: v.length };
}
/* Vergleichswert: gewichtetes Mittel der auf das Zielobjekt umgerechneten Preise */
function estimate(R, o, cs) {
  const m = R.model[grpOf(o.typ)], w = cs.map(c => c.sim);
  if (!cs.length) return null;
  if (!m) return { v: wquant(cs.map(c => c.x.ppm), w, 0.5), adj: null };
  const xo = xvec(R, o, m.lage);
  const parts = m.keys.map((k, j) => ({ k, c: 0, b: m.beta[j + 1] }));
  const xs = cs.map(c => xvec(R, c.x, m.lage));
  for (const p of parts) p.c = p.b * (xo[p.k] - wmean(xs.map(z => z[p.k]), w));
  const base = wmean(cs.map(c => Math.log(c.x.ppm)), w), expl = parts.reduce((s, p) => s + p.c, 0);
  return { v: Math.exp(base + expl), base, expl, parts };
}
function valuate(R, o) {
  if (!o.ppm) return null;
  const cs = comps(R, o); if (cs.length < 3) return null;
  const v = cs.map(c => c.x.ppm), w = cs.map(c => c.sim), med = wquant(v, w, 0.5), m = R.model[grpOf(o.typ)];
  const e = estimate(R, o, cs), sw = w.reduce((a, b) => a + b, 0), neff = sw ** 2 / w.reduce((a, b) => a + b * b, 0), msim = sw / w.length;
  const contrib = (e.parts || []).filter(p => Math.abs(p.c) > 0.003).map(p => ({ k: p.k, label: FEAT.find(f => f[0] === p.k)[1], c: p.c })).sort((a, b) => Math.abs(b.c) - Math.abs(a.c));
  const p10 = wquant(v, w, 0.1), p90 = wquant(v, w, 0.9), iqr = (wquant(v, w, 0.75) - wquant(v, w, 0.25)) / med, dk = wmean(cs.map(c => c.dk), w);
  const r = o.ppm / e.v - 1; let pts = 0;
  if (neff >= 8) pts++; if (msim > 0.55) pts++; if (iqr < 0.2) pts++; if (dk < 2) pts++;
  const conf = pts >= 4 ? 'hoch' : pts >= 2 ? 'mittel' : 'tief';
  const verdict = Math.abs(r) < 0.05 ? ['eq', 'Marktgerecht', 'Der Preis liegt im Rahmen dessen, was Lage und Objekt erwarten lassen.']
    : r > 0 ? ['up', r > 0.1 ? 'Deutlich über dem Vergleichswert' : 'Leicht über dem Vergleichswert', 'Ein Teil des Aufpreises lässt sich nicht durch die erfassten Merkmale erklären.']
      : ['dn', r < -0.1 ? 'Deutlich unter dem Vergleichswert' : 'Leicht unter dem Vergleichswert', 'Günstiger als vergleichbare Objekte. Zustand, Rechte und Lasten prüfen.'];
  return { cs, med, avg: wmean(v, w), p10, p90, min: Math.min(...v), max: Math.max(...v), dev: o.ppm / med - 1, contrib, explained: e.expl ?? 0, unexpl: Math.log(o.ppm / e.v), est: e.v, conf, neff, msim, iqr, dk, verdict,
    quart: areaMedian(R, o, 'quart'), gem: areaMedian(R, o, 'gem'), reg: areaMedian(R, o, 'reg'), model: m };
}
/* Rückwärtstest: jedes Testobjekt aus den übrigen schätzen, Fehler gegen den Angebotspreis */
function backtest(R, n = 160) {
  const pool = R.listings.filter(x => x.typ === 'ETW' && !x.dupOf && !x.out && x.ppm), step = Math.max(1, Math.floor(pool.length / n)), a = [], b = [], c = [];
  for (let i = 0; i < pool.length; i += step) {
    const o = pool[i], near = pool.filter(x => x !== o && distM(o.lon, o.lat, x.lon, x.lat) < 1000).map(x => x.ppm);
    const cs = comps(R, o); if (!cs.length || !near.length) continue;
    const err = v => Math.abs(v / o.ppm - 1);
    a.push(err(median(near))); b.push(err(wquant(cs.map(q => q.x.ppm), cs.map(q => q.sim), 0.5))); c.push(err(estimate(R, o, cs).v));
  }
  return { n: a.length, radius: median(a), sim: median(b), adj: median(c) };
}

/* ---------- Filter ---------- */
const FIELDS = ['f_gem', 'f_kreis', 'f_plz', 'f_view', 'f_radius', 'f_doev', 'f_dschule', 'f_deink', 'f_dbahn', 'f_neu', 'f_bj0', 'f_bj1', 'f_m0', 'f_m1', 'f_z0', 'f_z1', 'f_g0', 'f_g1', 'f_p0', 'f_p1', 'f_q0', 'f_q1', 'f_dup', 'f_out', 'f_mfh', 'f_w0', 'f_fj'];
const num = id => { const v = $(id).value.trim(); return v === '' ? null : +v; };
const checked = id => [...$(id).querySelectorAll('input:checked')].map(i => i.value);
function readF() {
  return {
    gem: $('f_gem').value, kreis: $('f_kreis').value, plz: $('f_plz').value.trim(), view: $('f_view').checked, rad: num('f_radius') || 1000,
    doev: num('f_doev'), dschule: num('f_dschule'), deink: num('f_deink'), dbahn: num('f_dbahn'), neu: $('f_neu').value,
    bj0: num('f_bj0'), bj1: num('f_bj1'), m0: num('f_m0'), m1: num('f_m1'), z0: num('f_z0'), z1: num('f_z1'), g0: num('f_g0'), g1: num('f_g1'),
    p0: num('f_p0'), p1: num('f_p1'), q0: num('f_q0'), q1: num('f_q1'), typ: checked('f_typ'), zust: checked('f_zust'), stat: checked('f_stat'),
    dup: $('f_dup').checked, out: $('f_out').checked, pst: checked('f_pst'), mfh: $('f_mfh').checked, w0: num('f_w0'), fj: num('f_fj') || 2020
  };
}
const rng = (v, a, b) => (a == null || (v != null && v >= a)) && (b == null || (v != null && v <= b));
// Projekte ohne bekannte Adresse zählen nur über Ort und Kreis, nicht über Ausschnitt, Umkreis oder Wege
/* Kartentext nur mit Zeichen aus glyphs/ (0-511, 8192-8447): fehlt ein Zeichen, lädt MapLibre die ganze Kachel nicht */
const kartT = t => String(t || '').normalize('NFC').replace(/\u2219/g, '·').replace(/[^\u0000-\u01ff\u2000-\u20ff]/g, '').replace(/\s+/g, ' ').trim();
function prjGeo(R, F, p) { return p.ohneLage ? !(F.view || S.box || S.circle || S.poly || F.doev != null || F.dschule != null || F.deink != null || F.dbahn != null || F.plz) && (!F.gem || p.gem === F.gem) && (!F.kreis || p.kreis === F.kreis) : geoOK(F, p.lon, p.lat, p.gem, p.kreis, p.plz) && reachOK(R, F, p); }
function geoOK(F, lon, lat, gem, kreis, plz) {
  if (F.gem && gem !== F.gem) return false;
  if (F.kreis && kreis !== F.kreis) return false;
  if (F.plz && !(plz || '').startsWith(F.plz)) return false;
  if (!inGeo(lon, lat)) return false;
  if (F.view && map) { const b = map.getBounds(); if (!b.contains([lon, lat])) return false; }
  return true;
}
/* Erreichbarkeit: Distanzen je Punkt nur rechnen, wenn ein Filter gesetzt ist */
function reachOK(R, F, o) {
  if (F.doev == null && F.dschule == null && F.deink == null && F.dbahn == null) return true;
  const d = (o.mic ||= micro(R, o.lon, o.lat)).d, ok = (m, v) => m == null || (v != null && v <= m);
  return ok(F.doev, d.oevx) && ok(F.dschule, d.schule) && ok(F.deink, d.einkauf) && ok(F.dbahn, d.bahn);
}
const pw = p => p.wohnungen || p.reg?.w || null; // Wohnungszahl, sonst die aus dem Register
function filterListings(R, F, ignoreStatus) {
  return R.listings.filter(x => {
    if (F.dup && x.dupOf) return false;
    if (F.out && x.out) return false;
    if (!ignoreStatus && !F.stat.includes(x.status)) return false;
    if (!F.typ.includes(x.typ)) return false;
    if (F.neu === '1' && !x.neubau) return false;
    if (F.neu === '0' && x.neubau) return false;
    if ((F.bj0 != null || F.bj1 != null) && !rng(x.baujahr, F.bj0, F.bj1)) return false;
    if (!rng(x.flaeche, F.m0, F.m1) || !rng(x.zimmer, F.z0, F.z1) || !rng(x.preis, F.p0, F.p1) || !rng(x.ppm, F.q0, F.q1)) return false;
    if ((F.g0 != null || F.g1 != null) && !rng(x.grund, F.g0, F.g1)) return false;
    if (x.zustand && !F.zust.includes(x.zustand)) return false;
    return reachOK(R, F, x) && geoOK(F, x.lon, x.lat, x.gem, x.kreis, x.plz);
  });
}
let FM = []; // passen vielleicht, die Angabe zu Preis oder Zimmern fehlt
function filterProjects(R, F) {
  const A = R.projects.filter(p => F.pst.includes(p.status) && (F.w0 == null || (pw(p) || 0) >= F.w0) && prjGeo(R, F, p)), f = new Map(A.map(p => [p, qFit(p)]));
  FM = A.filter(p => f.get(p) === 1);
  return A.filter(p => f.get(p) === 2 || (S.q.ohne && f.get(p) === 1));
}
const doneF = (R, F) => R.done.filter(q => q.j >= F.fj && (F.w0 == null || q.w >= F.w0) && geoOK(F, q.lon, q.lat, q.gem, q.kreis, q.ort) && reachOK(R, F, q));

let FL = [], FP = [];
function applyFilters() {
  const R = S.R[S.reg]; if (!R) return;
  const F = readF();
  FL = filterListings(R, F); FP = filterProjects(R, F);
  const B = bauF(R, F), D = doneF(R, F), GE = gesF(R, F), ins = R.listings.length > 0;
  const ohne = FP.filter(p => p.ohneLage).length;
  $('fcount').innerHTML = `<b>${fmt(FP.length)}</b> Neubauprojekte${ohne ? ` (${fmt(ohne)} ohne Adresse, nur in der Tabelle)` : ''}, <b>${fmt(B.length)}</b> laufende Bauvorhaben, ${R.gesStand ? `<b>${fmt(GE.length)}</b> weitere Baugesuche, ` : ''}<b>${fmt(D.length)}</b> fertige Überbauungen seit ${F.fj}${ins ? `, <b>${fmt(FL.length)}</b> eigene Inserate` : ''}`;
  $('insf').hidden = !ins; for (const b of document.querySelectorAll('[data-ins]')) b.hidden = !ins;
  if (!ins && (S.heat === 'gebiet' || S.heat === 'raster')) S.heat = 'aus';
  if (map && map.getSource('lst')) {
    map.getSource('lst').setData(FC((S.pick ? FL0(R).filter(x => S.pick.lst.has(x.id)) : FL).map(x => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [x.lon, x.lat] }, properties: { id: x.id, typ: x.typ, neu: x.neubau ? 1 : 0, hist: x.status === 'historisch' ? 1 : 0, imp: x.src === 'import' ? 1 : 0, pl: (x.neubau ? 'Neu ' : '') + (x.preis >= 1e6 ? (x.preis / 1e6).toFixed(1).replace('.', ',') + ' Mio' : Math.round(x.preis / 1000) + 'k') } }))));
    map.getSource('bauv').setData(FC((S.pick ? R.bau.filter((q, i) => S.pick.bau.has(i)) : B).map(q => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [q.lon, q.lat] }, properties: { i: R.bau.indexOf(q), s: q.s, w: q.w } }))));
    map.getSource('fert').setData(FC((S.pick ? R.done.filter((q, i) => S.pick.fert.has(i)) : D).map(q => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [q.lon, q.lat] }, properties: { i: R.done.indexOf(q), w: q.w, j: q.j } }))));
    map.getSource('ges').setData(FC((S.pick ? R.ges.filter((q, i) => S.pick.ges.has(i)) : GE).map(q => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [q.lon, q.lat] }, properties: { i: R.ges.indexOf(q), w: q.w || 0 } }))));
    map.getSource('prj').setData(FC((S.pick ? R.projects.filter(p => S.pick.prj.has(p.id)) : FP).filter(p => !p.ohneLage).map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { id: p.id, n: kartT(p.name), st: p.status, pl: pillT(p), w: abP(p) || 0 } }))));
  }
  if (map?.getLayer('fert-pt')) { const z = S.pick && S.pick.fert.size < 250 ? 9 : 13.2; map.setLayerZoomRange('fert-pt', z, 24); map.setLayerZoomRange('fert-dot', 0, z); }
  updateHeat(); layerBar(); renderFbar(); renderLp();
  R.actRef = R.potA = null;
  if (S.view === 'dashboard') renderDash();
  if (S.view === 'pipeline') renderPipe(); if (S.view === 'verkauft') renderSold();
  if (S.view === 'liste') listUpd();
  if (S.view === 'daten') renderData();
  saveHot();
}

/* ---------- Heatmap der Quadratmeterpreise ---------- */
const HEATS = { aus: 'Aus', gebiet: 'Kreis / Gemeinde', raster: 'Raster (fein)' };
const heatRamp = () => dark() ? ['#2b2450', '#44378a', '#6152bd', '#8478dd', '#aca3f0', '#dcd8fb'] : ['#e4e0fa', '#c4bbf4', '#a091ea', '#7a66dc', '#5640bf', '#35237f'];
const STDTXT = 'Standardwohnung: 100 m², 3,5 Zimmer, rund 20 Jahre alt, renoviert, Ausstattung Standard, 2. OG';
const LOCF = new Set(['lage', 'mic', 'see', 'road']);
/* Preis eines Inserats, umgerechnet auf die Standardwohnung: nur die Lage bleibt übrig */
function stdPpm(R, x) {
  const m = R.model[grpOf(x.typ)]; if (!m) return x.ppm;
  const v = xvec(R, x, m.lage); let d = 0;
  m.keys.forEach((k, j) => { if (!LOCF.has(k)) d += m.beta[j + 1] * (v[k] - (k === 'c_ren' ? 1 : k === 'et' ? 2 : 0)); });
  return x.ppm * Math.exp(-d);
}
function heatRows() {
  const g = FL.filter(x => x.ppm && x.typ === 'ETW');
  return (g.length ? g : FL.filter(x => x.ppm && x.typ === 'EFH')).map(x => ({ x, v: S.heatAdj ? stdPpm(S.R[S.reg], x) : x.ppm }));
}
function buildHeat(R) {
  const rows = heatRows(), f = [];
  if (S.heat === 'gebiet') {
    const by = new Map(); for (const r of rows) { const k = r.x.kreis || r.x.gem; (by.get(k) || by.set(k, []).get(k)).push(r.v); }
    for (const [k, fc] of [['gem', R.fc.gem], ['kreis', R.fc.kreis]]) for (const a of fc.features) {
      if (k === 'gem' && a.properties.n === 'Zürich') continue;
      const v = by.get(a.properties.n) || [];
      f.push({ type: 'Feature', geometry: a.geometry, properties: { n: a.properties.n, c: v.length, v: v.length >= 3 ? Math.round(median(v)) : -1 } });
    }
  } else if (S.heat === 'raster' && rows.length) {
    // Sechsecke (200 m Kantenlänge), Gauss-Glättung 600 m auf ln(Preis); nur wo gewohnt wird und genug Angebote liegen
    const P = rows.map(r => { const [x, y] = toXY(R, r.x.lon, r.x.lat); return [x, y, Math.log(r.v)]; }), a = 200, bw = 600;
    const W = (R.box[2] - R.box[0]) * MX, H = (R.box[3] - R.box[1]) * MY, dx = a * 1.5, dy = a * Math.sqrt(3);
    const G = new Grid(1500); for (const p of P) G.add(p[0], p[1], p[2]);
    for (let i = 0, cx = 0; cx < W; i++, cx = i * dx) for (let cy = (i % 2) * dy / 2; cy < H; cy += dy) {
      if (R.settle && !R.settle.has(Math.floor(cx / 200) + ',' + Math.floor(cy / 200))) continue;
      let sw = 0, sv = 0, n = 0; for (const [d, v] of G.within(cx, cy, 1500)) { const w = Math.exp(-d * d / (2 * bw * bw)); sw += w; sv += w * v; n++; }
      if (n < 3 || sw < 0.8) continue;
      const ring = []; for (let k = 0; k <= 6; k++) { const t = k * Math.PI / 3; ring.push([R.origin[0] + (cx + a * Math.cos(t)) / MX, R.origin[1] + (cy + a * Math.sin(t)) / MY]); }
      f.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: { n: 'Rasterzelle', c: n, v: Math.round(Math.exp(sv / sw)) } });
    }
  }
  if (S.heat === 'kauf' && R.kauf) {
    for (const q of R.kauf.quart) { const e = q.p.find(z => z[0] === S.kaufj); f.push({ type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: q.g }, properties: { n: q.n, c: e ? String(e[1]) : '0', v: e?.[2] || -1 } }); }
    const br = [12000, 14000, 16000, 18000, 20000]; // feste Stufen, damit Jahre vergleichbar bleiben
    for (const q of f) q.properties.k = q.properties.v < 0 ? -1 : br.filter(b => q.properties.v >= b).length;
    return { fc: FC(f), br, vals: [] };
  }
  const vals = f.map(q => q.properties.v).filter(v => v > 0), br = [];
  if (vals.length >= 3) for (const q of [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6]) { const b = Math.round(quant(vals, q) / 100) * 100; if (!br.length || b > br[br.length - 1]) br.push(b); }
  for (const q of f) q.properties.k = q.properties.v < 0 ? -1 : br.filter(b => q.properties.v >= b).length;
  return { fc: FC(f), br, vals };
}
function updateHeat() {
  const R = S.R[S.reg]; if (!R || !map?.getSource('heat')) return;
  const h = S.heat === 'aus' ? { fc: FC([]), br: [], vals: [] } : buildHeat(R); S.heatRes = h;
  map.getSource('heat').setData(h.fc);
  const col = heatRamp();
  map.setPaintProperty('heat-f', 'fill-color', ['match', ['get', 'k'], ...col.flatMap((c, i) => [i, c]), 'rgba(128,128,128,0.25)']);
  for (const b of document.querySelectorAll('[data-heat]')) b.setAttribute('aria-pressed', b.dataset.heat === S.heat);
  $('heatadj').checked = S.heatAdj; $('heatadjl').hidden = S.heat === 'aus' || S.heat === 'kauf'; $('kaufl').hidden = S.heat !== 'kauf' || !R.kauf; $('kaufj').value = S.kaufj; $('kaufo').textContent = S.kaufj;
  const el = $('heatleg'); el.hidden = S.heat === 'aus';
  if (S.heat === 'aus') return;
  if (S.heat === 'kauf') {
    if (!R.kauf) { el.innerHTML = '<b>Echte Kaufpreise</b><p class="hint">Nur für die Stadt Zürich frei verfügbar. Für Luzern habe ich keine offene Quelle gefunden.</p>'; return; }
    const st = R.kauf.stadt.find(z => z[0] === S.kaufj);
    el.innerHTML = `<b>Bezahlte Preise ${S.kaufj}, CHF/m²</b><div class="hl">${[...h.br, null].map((b, i) => `<span><i style="background:${col[i]}"></i>${i === 0 ? '&lt; ' + fmt(h.br[0]) : i === h.br.length ? '≥ ' + fmt(h.br[i - 1]) : fmt(h.br[i - 1]) + '–' + fmt(b)}</span>`).join('')}</div><small>Median ganze Stadt: ${fmt(st?.[2])}. Quelle: Stadt Zürich, Kauf von Stockwerkeigentum.</small>`;
    return;
  }
  el.innerHTML = `<b>CHF/m²${S.heatAdj ? ', gleiche Wohnung überall' : ', Angebotspreise'}</b>` + (h.br.length ? '<div class="hl">' + [...h.br, null].map((b, i) => `<span><i style="background:${col[i]}"></i>${i === 0 ? '&lt; ' + fmt(h.br[0]) : i === h.br.length ? '≥ ' + fmt(h.br[i - 1]) : fmt(h.br[i - 1]) + '–' + fmt(b)}</span>`).join('') + '</div>' : '<p class="hint">Zu wenige Angebote im Filter.</p>')
    + `<small>${S.heatAdj ? STDTXT + '. ' : ''}Grau oder leer: weniger als 3 Angebote. Grundlage: deine Importe.</small>`;
}
/* Auswertung eines frei gewählten Gebiets */
function inGeo(lon, lat) {
  if (S.box && !(lon >= S.box[0] && lon <= S.box[2] && lat >= S.box[1] && lat <= S.box[3])) return false;
  if (S.circle && distM(S.circle[0], S.circle[1], lon, lat) > (num('f_radius') || 1000)) return false;
  if (S.poly && !inPoly([lon, lat], S.poly)) return false;
  return true;
}
function areaHtml(R, rows, opt = {}) {
  if (!R.listings.length) return '';
  const act = rows.filter(x => x.ppm && x.status === 'aktiv'), etw = act.filter(x => x.typ === 'ETW'), v = etw.map(x => x.ppm), std = etw.map(x => stdPpm(R, x));
  const all = R.listings.filter(x => !x.dupOf && !x.out && x.ppm && x.status === 'aktiv' && x.typ === 'ETW'), mr = median(all.map(x => x.ppm)), sr = median(all.map(x => stdPpm(R, x)));
  const neu = etw.filter(x => x.neubau).map(x => x.ppm), bes = etw.filter(x => !x.neubau).map(x => x.ppm), m = median(v), ms = median(std);
  if (v.length < 3) return `<p class="note">Nur ${v.length} Wohnungsangebote in diesem Gebiet. Das reicht nicht für eine Aussage.</p>`;
  return `<div class="row"><div><div class="hint" style="margin:0">Median Angebote</div><div class="big">${fmt(m)}</div><div class="hint" style="margin:0">CHF/m², ${v.length} Wohnungen</div></div><div><div class="hint" style="margin:0">Gleiche Wohnung</div><div class="big">${fmt(ms)}</div><div class="hint" style="margin:0">${pct(ms / sr - 1)} zur Region</div></div></div>
  ${kv([['Bandbreite (10–90 %)', `${fmt(quant(v, 0.1))} – ${fmt(quant(v, 0.9))} CHF/m²`, 'calc'], ['Median Region ' + R.name, `${chf(mr)}/m² (Gebiet ${pct(m / mr - 1)})`, 'calc'],
    ['Neubau', neu.length ? `${chf(median(neu))}/m² (${neu.length})` : '–', 'calc'], ['Bestand', bes.length ? `${chf(median(bes))}/m² (${bes.length})` : '–', 'calc'], ['Häuser im Angebot', String(act.length - etw.length), null]])}
  <p class="hint">„Gleiche Wohnung“ rechnet Unterschiede bei Alter, Zustand, Ausstattung und Grösse heraus. ${STDTXT}. Grundlage sind deine Importe.</p>`;
}
const quartOf = (R, lon, lat) => R.kauf?.quart.find(q => inMulti([lon, lat], q.g)) || null;
const kaufLast = q => [...q.p].reverse().find(z => z[2]);
/* Preis der letzten drei Jahre gemittelt, weil einzelne Jahre im Quartier auf wenigen Käufen beruhen */
function kaufInfo(q) { const v = q.p.filter(z => z[2]).slice(-3), v0 = q.p.filter(z => z[2] && z[0] >= 2014 && z[0] <= 2016); return { m: mean(v.map(z => z[2])), y0: v[0]?.[0], y1: v[v.length - 1]?.[0], last: kaufLast(q), m0: v0.length ? mean(v0.map(z => z[2])) : null }; }
function kaufHtml(R, q) {
  const k = kaufInfo(q), mx = Math.max(...q.p.map(z => z[2] || 0), ...R.kauf.stadt.map(z => z[2])), W = 340, H = 130, x = y => 8 + (y - 2009) / 16 * (W - 16), y = v => H - 18 - v / mx * (H - 34);
  const line = a => a.filter(z => z[2]).map((z, i) => (i ? 'L' : 'M') + x(z[0]).toFixed(1) + ' ' + y(z[2]).toFixed(1)).join('');
  return `<section class="blk"><h3>Bezahlte Preise im Quartier ${esc(q.n)}</h3><div class="row"><div><div class="hint" style="margin:0">Median ${k.last[0]}</div><div class="big">${fmt(k.last[2])}</div><div class="hint" style="margin:0">CHF/m², ${k.last[1]} Käufe</div></div><div><div class="hint" style="margin:0">Schnitt ${k.y0} bis ${k.y1}</div><div class="big">${fmt(k.m)}</div><div class="hint" style="margin:0">${k.m0 ? pct(k.m / k.m0 - 1, 0) + ' seit 2014–16' : ''}</div></div></div>
  <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Kaufpreise ${esc(q.n)} 2009 bis 2025"><path d="${line(R.kauf.stadt)}" fill="none" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="4 3"/><path d="${line(q.p)}" fill="none" stroke="var(--s1)" stroke-width="2"/>${q.p.filter(z => z[2]).map(z => `<circle cx="${x(z[0])}" cy="${y(z[2])}" r="8" fill="transparent"><title>${z[0]}: ${fmt(z[2])} CHF/m², ${z[1]} Käufe</title></circle><circle cx="${x(z[0])}" cy="${y(z[2])}" r="2.5" fill="var(--s1)" pointer-events="none"/>`).join('')}<text x="8" y="${H - 3}" font-size="11" fill="var(--mute)">2009</text><text x="${W - 8}" y="${H - 3}" font-size="11" text-anchor="end" fill="var(--mute)">2025</text></svg>
  <div class="lgd"><span><i class="s1"></i>${esc(q.n)}</span><span><i style="background:var(--mute)"></i>ganze Stadt</span></div>
  <p class="hint">Echte Käufe von Stockwerkeigentum, keine Angebote. Quelle: <a href="https://data.stadt-zuerich.ch/dataset/bau_hae_preis_stockwerkeigentum_stadtquartier_od5157" target="_blank" rel="noopener">Stadt Zürich, offene Daten</a>. In kleinen Quartieren schwankt der Wert stark.</p></section>`;
}
function openQuart(q) {
  const R = S.R[S.reg]; S.sel = { t: 'area' }; const t = p => inMulti([p.lon, p.lat], q.g);
  openPanel('Quartier ' + q.n, esc(q.k), kaufHtml(R, q) + pipeAreaHtml(R, t));
}
function openArea() {
  const R = S.R[S.reg]; S.sel = { t: 'area' };
  openPanel('Gewähltes Gebiet', 'Auswertung mit den aktiven Filtern', areaHtml(R, FL) + (typeof pipeAreaHtml === 'function' ? pipeAreaHtml(R, p => inGeo(p.lon, p.lat)) : ''));
}

/* ---------- Karte ---------- */
let map = null;
function dark() { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; }
function pal() {
  return dark() ? { land: '#121d18', water: '#1c4152', green: '#1c3327', sport: '#20382c', road: '#33443b', roadMaj: '#4d6156', case: '#121d18', rail: '#5b6f64', bld: '#26352d', bldR: '#3a372c', bldC: '#2a3840', bldO: '#4f6156', txt: '#c9d6ce', halo: '#121d18', bnd: '#5f7a6b', kreis: '#5f7a6b', lbl: '#e6efe9', lbl2: '#a9bbb0' }
    : { land: '#eef2ec', water: '#a9cfe0', green: '#d7e5cf', sport: '#cde0c5', road: '#ffffff', roadMaj: '#ffffff', case: '#cbd5cc', rail: '#aebbb1', bld: '#dde3dc', bldR: '#e8dfd1', bldC: '#dae1e6', bldO: '#bcc5b8', txt: '#3c4a42', halo: '#f4f7f2', bnd: '#93a99b', kreis: '#a3b5a9', lbl: '#24332a', lbl2: '#4e5f55' };
}
/* Symbole: Pin = Neubauprojekt mit Namen, Quadrat = amtliches Bauvorhaben, Preisschild = Inserat, Dreieck = Infrastruktur, violettes Haus = fertig gebaut */
function crane(g, x, y, k, col) {
  g.save(); g.translate(x, y); g.scale(k, k); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1.7; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
  g.moveTo(5, 1.5); g.lineTo(5, 14); g.moveTo(1, 4.6); g.lineTo(15, 4.6); g.moveTo(1, 4.6); g.lineTo(5, 1.5); g.lineTo(13, 4.6); g.moveTo(12, 4.6); g.lineTo(12, 8); g.moveTo(2, 14.5); g.lineTo(8, 14.5); g.stroke(); g.fillRect(10, 8, 4, 3.4); g.restore();
}
const ICONS = {
  pill: [44, 30, g => { g.fillStyle = '#ffffff'; g.strokeStyle = '#1e6b4a'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(2, 2, 40, 26, 13); g.fill(); g.stroke(); }, { stretchX: [[30, 58]], stretchY: [[29, 31]], content: [20, 12, 68, 48] }],
  pilld: [44, 30, g => { g.fillStyle = '#16241d'; g.strokeStyle = '#5fc091'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(2, 2, 40, 26, 13); g.fill(); g.stroke(); }, { stretchX: [[30, 58]], stretchY: [[29, 31]], content: [20, 12, 68, 48] }],
  pills: [44, 30, g => { g.fillStyle = '#c2470f'; g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(2, 2, 40, 26, 13); g.fill(); g.stroke(); }, { stretchX: [[30, 58]], stretchY: [[29, 31]], content: [20, 12, 68, 48] }],
  prj: [34, 42, g => pin(g, PCOL, '#fff', '#fff')], prjo: [34, 42, g => pin(g, '#fff', PCOL, PCOL)],
  bau1: [26, 26, g => sq(g, BAUCOL[1], '#4a2600')], bau2: [26, 26, g => sq(g, BAUCOL[2], '#fff')], bau3: [26, 26, g => sq(g, BAUCOL[3], '#fff')],
  fert: [24, 24, g => { g.fillStyle = FCOL; g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); g.moveTo(12, 2); g.lineTo(22, 10); g.lineTo(22, 22); g.lineTo(2, 22); g.lineTo(2, 10); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff'; for (const [x, y] of [[7, 11], [13.5, 11], [7, 16], [13.5, 16]]) g.fillRect(x, y, 3.5, 3); }],
  ges: [22, 26, g => { g.fillStyle = GCOL; g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); g.moveTo(2, 2); g.lineTo(14, 2); g.lineTo(20, 8); g.lineTo(20, 24); g.lineTo(2, 24); g.closePath(); g.fill(); g.stroke(); g.lineWidth = 1.8; g.beginPath(); for (const [y, x] of [[10, 15.5], [14.5, 15.5], [19, 11.5]]) { g.moveTo(6, y); g.lineTo(x, y); } g.stroke(); }],
  infra: [26, 24, g => { g.fillStyle = '#0b6b57'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); g.moveTo(13, 2); g.lineTo(24.5, 22); g.lineTo(1.5, 22); g.closePath(); g.fill(); g.stroke(); }],
  tag: [30, 22, g => { g.fillStyle = LCOL; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(1, 1, 28, 20, 5); g.fill(); g.stroke(); }, { stretchX: [[16, 44]], stretchY: [[14, 30]], content: [10, 6, 50, 38] }]
};
function pin(g, fill, line, ink) { g.fillStyle = fill; g.strokeStyle = line; g.lineWidth = 2; g.beginPath(); g.arc(17, 16, 14.5, Math.PI * 0.86, Math.PI * 0.14); g.lineTo(17, 40.5); g.closePath(); g.fill(); g.stroke(); crane(g, 8.6, 7.4, 1.06, ink); }
function sq(g, fill, ink) { g.fillStyle = fill; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.roundRect(1.5, 1.5, 23, 23, 4); g.fill(); g.stroke(); crane(g, 5.2, 5, 0.98, ink); }
function iconCanvas(id) { const [w, h, f] = ICONS[id], c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); f(g); return c; }
const iconUrl = id => (iconUrl.c ||= {})[id] ||= iconCanvas(id).toDataURL();
const icoImg = (id, h = 18) => `<img src="${iconUrl(id)}" alt="" style="height:${h}px;width:auto">`;
function addIcon(id) { if (!ICONS[id] || map.hasImage(id)) return; const c = iconCanvas(id); map.addImage(id, c.getContext('2d').getImageData(0, 0, c.width, c.height), { pixelRatio: 2, ...(ICONS[id][3] || {}) }); }
function styleFor(R) {
  const P = pal();
  return {
    version: 8, glyphs: BASE + 'glyphs/{fontstack}/{range}.pbf',
    sources: {
      water: { type: 'geojson', data: R.fc.water }, river: { type: 'geojson', data: R.fc.river }, green: { type: 'geojson', data: R.fc.green },
      road: { type: 'geojson', data: R.fc.road, tolerance: 0.5 }, rail: { type: 'geojson', data: R.fc.rail }, gem: { type: 'geojson', data: R.fc.gem },
      kreis: { type: 'geojson', data: R.fc.kreis }, lbl: { type: 'geojson', data: R.fc.lbl }, bld: { type: 'geojson', data: FC([]), tolerance: 0.6 }, roadf: { type: 'geojson', data: FC([]), tolerance: 0.5 }, greenf: { type: 'geojson', data: FC([]) },
      poi: { type: 'geojson', data: FC(R.poi.map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { g: p.g, n: kartT(p.n), i: p.i } }))) },
      lst: { type: 'geojson', data: FC([]), cluster: true, clusterRadius: 55, clusterMaxZoom: 15 },
      prj: { type: 'geojson', data: FC([]) }, sites: { type: 'geojson', data: R.fc.sites }, parz: { type: 'geojson', data: FC([]) }, parzhl: { type: 'geojson', data: FC([]) }, bauv: { type: 'geojson', data: FC([]) }, fert: { type: 'geojson', data: FC([]) }, ges: { type: 'geojson', data: FC([]) }, infra: { type: 'geojson', data: R.fc.infra }, sel: { type: 'geojson', data: FC([]) }, heat: { type: 'geojson', data: FC([]) }, draw: { type: 'geojson', data: FC([]) }
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': P.land } },
      { id: 'green-f', type: 'fill', source: 'green', paint: { 'fill-color': ['match', ['get', 'k'], 'sport', P.sport, P.green], 'fill-opacity': 0.9 } },
      { id: 'green-ff', type: 'fill', source: 'greenf', minzoom: 12.7, paint: { 'fill-color': ['match', ['get', 'k'], 'sport', P.sport, P.green], 'fill-opacity': 0.9 } },
      { id: 'heat-f', type: 'fill', source: 'heat', paint: { 'fill-color': '#888', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.78, 16, 0.4], 'fill-antialias': false } },
      { id: 'water-f', type: 'fill', source: 'water', paint: { 'fill-color': P.water } },
      { id: 'river-l', type: 'line', source: 'river', paint: { 'line-color': P.water, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1, 16, 6] } },
      { id: 'road-fcase', type: 'line', source: 'roadf', minzoom: 12.7, filter: ['<=', ['get', 'r'], ['step', ['zoom'], 5, 13.5, 6]], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': P.case, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 10, ['match', ['get', 'r'], 1, 3, 2, 2.4, 3, 1.8, 1], 17, ['match', ['get', 'r'], 1, 26, 2, 22, 3, 18, 4, 15, 5, 12, 8]] } },
      { id: 'road-case', type: 'line', source: 'road', filter: ['<=', ['get', 'r'], ['step', ['zoom'], 2, 12, 4, 13.5, 6]], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': P.case, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 10, ['match', ['get', 'r'], 1, 3, 2, 2.4, 3, 1.8, 1], 17, ['match', ['get', 'r'], 1, 26, 2, 22, 3, 18, 4, 15, 5, 12, 8]] } },
      { id: 'road-fl', type: 'line', source: 'roadf', minzoom: 12.7, filter: ['<=', ['get', 'r'], ['step', ['zoom'], 5, 13.5, 6]], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['match', ['get', 'r'], 1, P.roadMaj, 2, P.roadMaj, P.road], 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 10, ['match', ['get', 'r'], 1, 2, 2, 1.6, 3, 1, 0.5], 17, ['match', ['get', 'r'], 1, 22, 2, 18, 3, 15, 4, 12, 5, 10, 6]] } },
      { id: 'road-l', type: 'line', source: 'road', filter: ['<=', ['get', 'r'], ['step', ['zoom'], 2, 12, 4, 13.5, 6]], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['match', ['get', 'r'], 1, P.roadMaj, 2, P.roadMaj, P.road], 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 10, ['match', ['get', 'r'], 1, 2, 2, 1.6, 3, 1, 0.5], 17, ['match', ['get', 'r'], 1, 22, 2, 18, 3, 15, 4, 12, 5, 10, 6]] } },
      { id: 'rail-l', type: 'line', source: 'rail', filter: ['==', ['get', 'k'], 'bahn'], paint: { 'line-color': P.rail, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 16, 3], 'line-dasharray': [3, 2] } },
      { id: 'tram-l', type: 'line', source: 'rail', filter: ['==', ['get', 'k'], 'tram'], minzoom: 12, paint: { 'line-color': '#0b7285', 'line-width': 1.2, 'line-opacity': 0.7 } },
      { id: 'bld-f', type: 'fill', source: 'bld', minzoom: 13, paint: { 'fill-color': ['match', ['get', 'cl'], ['apartments', 'house', 'detached', 'residential', 'terrace', 'semidetached_house'], P.bldR, ['commercial', 'office', 'retail', 'industrial', 'school', 'service'], P.bldC, P.bld], 'fill-outline-color': P.bldO, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.4, 15, 1] } },
      { id: 'bld-hl', type: 'line', source: 'bld', minzoom: 14, filter: ['==', ['id'], -1], paint: { 'line-color': SCOL, 'line-width': 3 } },
      { id: 'bld-3d', type: 'fill-extrusion', source: 'bld', minzoom: 14, layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': P.bldR, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.85 } },
      { id: 'kreis-l', type: 'line', source: 'kreis', paint: { 'line-color': P.kreis, 'line-width': 1.2, 'line-dasharray': [2, 2] } },
      { id: 'gem-l', type: 'line', source: 'gem', paint: { 'line-color': P.bnd, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.2, 14, 2.5], 'line-opacity': 0.8 } },
      { id: 'draw-f', type: 'fill', source: 'draw', paint: { 'fill-color': SCOL, 'fill-opacity': 0.08 } },
      { id: 'draw-l', type: 'line', source: 'draw', paint: { 'line-color': SCOL, 'line-width': 2 } },
      { id: 'parz-f', type: 'fill', source: 'parz', minzoom: 14.5, filter: ['has', 'r'], paint: { 'fill-color': ['step', ['get', 'r'], '#00755e', 0.01, '#18a383', 0.4, '#8fd6c3', 0.7, 'rgba(0,0,0,0)'], 'fill-opacity': 0.55 } },
      { id: 'parz-l', type: 'line', source: 'parz', minzoom: 14.5, paint: { 'line-color': dark() ? '#c9b48a' : '#7a5c2e', 'line-width': ['interpolate', ['linear'], ['zoom'], 14.5, 0.4, 18, 1.4], 'line-opacity': 0.8 } },
      { id: 'parz-hl', type: 'line', source: 'parzhl', paint: { 'line-color': SCOL, 'line-width': 3 } },
      { id: 'sites-f', type: 'fill', source: 'sites', paint: { 'fill-color': ['match', ['get', 'k'], 'bau', '#e8a317', 'brache', '#8d6e4c', '#9aa3a8'], 'fill-opacity': 0.6 } },
      { id: 'sites-l', type: 'line', source: 'sites', paint: { 'line-color': ['match', ['get', 'k'], 'bau', '#a56d00', 'brache', '#5f472c', '#6b757a'], 'line-width': 1.2 } },
      { id: 'road-flbl', type: 'symbol', source: 'roadf', minzoom: 14, filter: ['all', ['!=', ['get', 'n'], ''], ['<=', ['get', 'r'], 5]], layout: { 'symbol-placement': 'line', 'text-field': ['get', 'n'], 'text-font': ['noto'], 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 10, 18, 14], 'text-max-angle': 30, 'symbol-spacing': 300 }, paint: { 'text-color': P.txt, 'text-halo-color': P.halo, 'text-halo-width': 1.5 } },
      { id: 'road-lbl', type: 'symbol', source: 'road', minzoom: 14, filter: ['all', ['!=', ['get', 'n'], ''], ['<=', ['get', 'r'], 5]], layout: { 'symbol-placement': 'line', 'text-field': ['get', 'n'], 'text-font': ['noto'], 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 10, 18, 14], 'text-max-angle': 30, 'symbol-spacing': 300 }, paint: { 'text-color': P.txt, 'text-halo-color': P.halo, 'text-halo-width': 1.5 } },
      ...POIG.map(([g]) => ({ id: 'poi-' + g, type: 'circle', source: 'poi', filter: ['==', ['get', 'g'], g], minzoom: g === 'bahn' ? 10 : g === 'oev' ? 13 : 14, layout: { visibility: L[g] ? 'visible' : 'none' }, paint: { 'circle-color': POICOL[g], 'circle-opacity': 0.75, 'circle-radius': g === 'bahn' ? ['interpolate', ['linear'], ['zoom'], 10, 1.5, 15, 4] : ['interpolate', ['linear'], ['zoom'], 13, 1.5, 17, 3.5], 'circle-stroke-color': '#fff', 'circle-stroke-width': 0.8 } })),
      { id: 'poi-lbl', type: 'symbol', source: 'poi', minzoom: 15.5, filter: ['in', ['get', 'g'], ['literal', POIG.filter(([g]) => L[g]).map(g => g[0])]], layout: { 'text-field': ['get', 'n'], 'text-font': ['noto'], 'text-size': 10, 'text-offset': [0, 0.7], 'text-anchor': 'top', 'text-optional': true }, paint: { 'text-color': P.lbl2, 'text-halo-color': P.halo, 'text-halo-width': 1.4 } },
      { id: 'bahn-lbl', type: 'symbol', source: 'poi', minzoom: 12, maxzoom: 15, filter: ['==', ['get', 'g'], 'bahn'], layout: { 'text-field': ['get', 'n'], 'text-font': ['notom'], 'text-size': 11, 'text-offset': [0, 1], 'text-anchor': 'top', 'text-optional': true }, paint: { 'text-color': P.txt, 'text-halo-color': P.halo, 'text-halo-width': 1.6 } },
      { id: 'gem-lbl', type: 'symbol', source: 'lbl', layout: { 'text-field': ['get', 'n'], 'text-font': ['notom'], 'text-size': ['interpolate', ['linear'], ['zoom'], 9, ['match', ['get', 'k'], 'gem', 11, 9], 14, ['match', ['get', 'k'], 'gem', 16, 13]], 'text-allow-overlap': false }, paint: { 'text-color': ['match', ['get', 'k'], 'gem', P.lbl, P.lbl2], 'text-halo-color': P.halo, 'text-halo-width': 2 } },
      { id: 'lst-hist', type: 'circle', source: 'lst', filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'hist'], 1]], paint: { 'circle-color': '#8a979d', 'circle-radius': 5, 'circle-opacity': 0.7, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1 } },
      { id: 'lst-cl', type: 'circle', source: 'lst', filter: ['has', 'point_count'], paint: { 'circle-color': LCOL, 'circle-opacity': 0.92, 'circle-radius': ['step', ['get', 'point_count'], 13, 10, 16, 40, 20, 120, 25], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } },
      { id: 'lst-cnt', type: 'symbol', source: 'lst', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['notom'], 'text-size': 12, 'text-allow-overlap': true }, paint: { 'text-color': '#fff' } },
      { id: 'lst-pt', type: 'symbol', source: 'lst', filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'hist'], 0]], layout: { 'icon-image': 'tag', 'icon-text-fit': 'both', 'icon-text-fit-padding': [1, 2, 0, 2], 'icon-allow-overlap': true, 'text-allow-overlap': true, 'text-field': ['get', 'pl'], 'text-font': ['notom'], 'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10, 15, 12] }, paint: { 'text-color': '#ffffff' } },
      { id: 'fert-dot', type: 'circle', source: 'fert', maxzoom: 13.2, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9.5, ['interpolate', ['linear'], ['get', 'w'], 3, 1, 200, 3.6], 12, ['interpolate', ['linear'], ['get', 'w'], 3, 2, 200, 6.5]], 'circle-color': FCOL, 'circle-opacity': 0.75 } },
      { id: 'fert-pt', type: 'symbol', source: 'fert', minzoom: 13.2, layout: { 'icon-image': 'fert', 'icon-size': ['interpolate', ['linear'], ['get', 'w'], 3, 0.6, 150, 1.05], 'icon-padding': 1, 'symbol-sort-key': ['-', 0, ['get', 'w']], 'text-field': ['step', ['zoom'], '', 14.2, ['concat', ['to-string', ['get', 'w']], ' Whg., ', ['to-string', ['get', 'j']]]], 'text-font': ['noto'], 'text-size': 11, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-optional': true }, paint: { 'text-color': dark() ? '#c9b8f2' : '#4c3483', 'text-halo-color': P.halo, 'text-halo-width': 2 } },
      { id: 'ges-dot', type: 'circle', source: 'ges', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9.5, 1.8, 12, ['interpolate', ['linear'], ['get', 'w'], 0, 3, 200, 7], 13.5, 4], 'circle-color': GCOL, 'circle-stroke-color': '#fff', 'circle-stroke-width': 0.6 } },
      { id: 'ges-pt', type: 'symbol', source: 'ges', minzoom: 12.6, layout: { 'icon-image': 'ges', 'icon-size': ['interpolate', ['linear'], ['get', 'w'], 0, 0.75, 150, 1.15], 'icon-padding': 1, 'symbol-sort-key': ['-', 0, ['get', 'w']], 'text-field': ['step', ['zoom'], '', 13.6, ['case', ['>', ['get', 'w'], 0], ['concat', ['to-string', ['get', 'w']], ' Whg.'], '']], 'text-font': ['notom'], 'text-size': 11, 'text-offset': [0, 1.25], 'text-anchor': 'top', 'text-optional': true }, paint: { 'text-color': dark() ? '#9cc8ff' : '#0f4a92', 'text-halo-color': P.halo, 'text-halo-width': 2 } },
      { id: 'bauv-dot', type: 'circle', source: 'bauv', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9.5, ['interpolate', ['linear'], ['get', 'w'], 1, 1.6, 200, 5], 12, ['interpolate', ['linear'], ['get', 'w'], 1, 2.6, 200, 8], 14, 5], 'circle-color': ['match', ['get', 's'], 1, BAUCOL[1], 2, BAUCOL[2], BAUCOL[3]], 'circle-stroke-color': '#fff', 'circle-stroke-width': 0.8 } },
      { id: 'bauv-pt', type: 'symbol', source: 'bauv', minzoom: 11.8, layout: { 'icon-image': ['concat', 'bau', ['to-string', ['get', 's']]], 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, ['interpolate', ['linear'], ['get', 'w'], 1, 0.5, 150, 0.8], 14, ['interpolate', ['linear'], ['get', 'w'], 1, 0.75, 150, 1.2]], 'icon-padding': 1, 'symbol-sort-key': ['-', 0, ['get', 'w']], 'text-field': ['step', ['zoom'], '', 13, ['concat', ['to-string', ['get', 'w']], ' Whg.']], 'text-font': ['notom'], 'text-size': 11, 'text-offset': [0, 1.25], 'text-anchor': 'top', 'text-optional': true }, paint: { 'text-color': dark() ? '#ffc27a' : '#7a3208', 'text-halo-color': P.halo, 'text-halo-width': 2 } },
      { id: 'infra-pt', type: 'symbol', source: 'infra', layout: { 'icon-image': 'infra', 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, 0.7, 14, 1], 'icon-allow-overlap': true, 'text-field': ['step', ['zoom'], '', 11.5, ['get', 'n']], 'text-font': ['notom'], 'text-size': 12, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-optional': true }, paint: { 'text-color': dark() ? '#7fdcc4' : '#0b6b57', 'text-halo-color': P.halo, 'text-halo-width': 2 } },
      { id: 'prj-dot', type: 'circle', source: 'prj', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9.5, 3, 12, 5, 15, 8], 'circle-color': ['match', ['get', 'st'], ['vergeben', 'offen'], '#8b988f', ['geplant', 'baugesuch'], dark() ? '#16241d' : '#ffffff', dark() ? '#5fc091' : PCOL], 'circle-stroke-color': ['match', ['get', 'st'], ['geplant', 'baugesuch'], dark() ? '#5fc091' : PCOL, dark() ? '#121d18' : '#ffffff'], 'circle-stroke-width': ['match', ['get', 'st'], ['geplant', 'baugesuch'], 2, 1.4] } },
      { id: 'prj-nm', type: 'symbol', source: 'prj', minzoom: 13, layout: { 'text-field': ['get', 'n'], 'text-font': ['notom'], 'text-size': 12, 'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-optional': true, 'text-max-width': 11 }, paint: { 'text-color': dark() ? '#9fe0bf' : '#17523a', 'text-halo-color': P.halo, 'text-halo-width': 2 } },
      { id: 'prj-pt', type: 'symbol', source: 'prj', filter: ['!=', ['get', 'pl'], ''], layout: { 'icon-image': dark() ? 'pilld' : 'pill', 'icon-text-fit': 'both', 'icon-text-fit-padding': [0, 0, 0, 0], 'text-field': ['get', 'pl'], 'text-font': ['notom'], 'text-size': 13, 'symbol-sort-key': ['get', 'w'], 'icon-padding': 1, 'text-padding': 1, 'icon-allow-overlap': ['step', ['zoom'], false, 14, true], 'text-allow-overlap': ['step', ['zoom'], false, 14, true] }, paint: { 'text-color': P.lbl } },
      { id: 'prj-sel', type: 'symbol', source: 'prj', filter: ['==', ['get', 'id'], S.sel?.t === 'prj' ? S.sel.id : ''], layout: { 'icon-image': 'pills', 'icon-text-fit': 'both', 'text-field': ['case', ['==', ['get', 'pl'], ''], ' • ', ['get', 'pl']], 'text-font': ['notom'], 'text-size': 15, 'icon-allow-overlap': true, 'text-allow-overlap': true }, paint: { 'text-color': '#ffffff' } },
      { id: 'sel-pt', type: 'circle', source: 'sel', paint: { 'circle-radius': 14, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': SCOL, 'circle-stroke-width': 3 } }
    ]
  };
}
function initMap(R) {
  if (map) { map.remove(); map = null; }
  map = new maplibregl.Map({ container: 'map', style: styleFor(R), bounds: R.start ? [R.start.slice(0, 2), R.start.slice(2)] : [[R.box[0], R.box[1]], [R.box[2], R.box[3]]], fitBoundsOptions: { padding: mobil() ? { top: 118, bottom: 76, left: 6, right: 6 } : { top: 140, bottom: 70, left: 392, right: 20 } }, maxBounds: [[R.box[0] - 0.08, R.box[1] - 0.06], [R.box[2] + 0.08, R.box[3] + 0.06]], attributionControl: false, dragRotate: true, pitchWithRotate: true });
  window.immoAtlas = { S, map };
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
  map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: '© OpenStreetMap-Mitwirkende, Overture Maps (ODbL / CDLA), Amtliche Vermessung Kanton Zürich, BFS GWR, Stadt Zürich' }));
  map.once('load', () => { const a = document.querySelector('.maplibregl-ctrl-attrib'); a?.classList.remove('maplibregl-compact-show'); a?.removeAttribute('open'); });
  map.on('moveend', loadParz); map.on('moveend', loadFein);
  map.on('styleimagemissing', e => addIcon(e.id));
  map.on('load', () => {
    applyFilters(); applyLayerVis(); mapPad();
    loadFein();
    if (S.pendingSel && S.view === 'karte') { const p = S.pendingSel; S.pendingSel = null; openById(p); }
  });
  map.on('error', e => {
    const id = e.sourceId || '';
    if (!id.startsWith('on_')) console.warn('Karte:', e.error?.message || e);
    if (id.startsWith('on_') && !S.onlineErr) { S.onlineErr = true; $('onlhint').innerHTML = '<b>Online-Ebene konnte nicht geladen werden.</b> In der Claude-Vorschau blockiert der Browser fremde Kartenserver. In der GitHub-Version (eigene Webseite) funktionieren diese Ebenen.'; }
  });
  map.on('moveend', () => { if ($('f_view').checked) applyFilters(); });
  map.on('click', onMapClick);
  for (const l of ['lst-pt', 'lst-hist', 'lst-cl', 'prj-pt', 'prj-dot', 'prj-sel', 'infra-pt', 'bauv-pt', 'bauv-dot', 'ges-pt', 'ges-dot', 'fert-pt', 'fert-dot', 'sites-f']) {
    map.on('mouseenter', l, () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', l, () => { map.getCanvas().style.cursor = ''; });
  }
}
let popup = null;
async function onMapClick(e) {
  const R = S.R[S.reg];
  if (S.mode) return modeClick(e);
  const f = map.queryRenderedFeatures([[e.point.x - 7, e.point.y - 7], [e.point.x + 7, e.point.y + 7]], { layers: ['prj-sel', 'prj-pt', 'prj-dot', 'infra-pt', 'bauv-pt', 'bauv-dot', 'lst-pt', 'lst-cl', 'lst-hist', 'ges-pt', 'ges-dot', 'fert-pt', 'fert-dot'].filter(l => map.getLayer(l)) });
  if (f.length) {
    // Neubau vor Inserat, wenn beides unter dem Finger liegt
    const t = f.find(q => q.layer.id.startsWith('prj-')) || f[0];
    if (t.layer.id === 'lst-cl') { const z = await map.getSource('lst').getClusterExpansionZoom(t.properties.cluster_id); map.easeTo({ center: t.geometry.coordinates, zoom: z + 0.3 }); return; }
    if (t.layer.id.startsWith('bauv-')) return openBauv(R.bau[t.properties.i]);
    if (t.layer.id.startsWith('ges-')) return openGes(R.ges[t.properties.i]);
    if (t.layer.id.startsWith('fert-')) return openDone(R.done[t.properties.i]);
    if (t.layer.id === 'infra-pt') return openInfra(R.infra.find(p => p.id === t.properties.id));
    if (t.layer.id.startsWith('prj-')) return openProject(R.projects.find(p => p.id === t.properties.id));
    return openListing(R.byId.get(t.properties.id));
  }
  // Haltestellen, Läden usw. sind bewusst nicht antippbar
  const sf = L.sites ? map.queryRenderedFeatures(e.point, { layers: ['sites-f'] }) : [];
  if (sf.length) return openConstr(R.sites[sf[0].properties.i], e.lngLat);
  const hf = S.heat !== 'aus' && map.getZoom() < 14.5 ? map.queryRenderedFeatures(e.point, { layers: ['heat-f'] }) : [];
  if (hf.length) {
    const h = hf[0].properties;
    if (S.heat === 'kauf') return openQuart(R.kauf.quart.find(q => q.n === h.n));
    if (S.heat === 'gebiet') { const rows = FL.filter(x => (x.kreis || x.gem) === h.n); S.sel = { t: 'area' }; return openPanel(h.n, 'Mit den aktiven Filtern', areaHtml(R, rows) + (typeof pipeAreaHtml === 'function' ? pipeAreaHtml(R, p => (p.kreis || p.gem) === h.n) : '')); }
    if (popup) popup.remove();
    popup = new maplibregl.Popup({ offset: 6 }).setLngLat(e.lngLat).setHTML(`<b>${fmt(h.v)} CHF/m²</b><br>aus ${h.c} Angeboten im Umkreis von 1,5 km`).addTo(map);
    return;
  }
  if (map.getZoom() >= 14.5 && R.parzellen && L.parz) return openSite(e.lngLat.lng, e.lngLat.lat, 'Parzelle');
  const bf = map.getLayer('bld-f') ? map.queryRenderedFeatures(e.point, { layers: ['bld-f'] }) : [];
  if (bf.length) return openBuilding(bf[0], e.lngLat);
  openSite(e.lngLat.lng, e.lngLat.lat, 'Standort');
}
// erst nach dem Öffnen des Fensters fliegen: setPadding bricht eine laufende Bewegung ab
const fly = (center, zoom) => setTimeout(() => map.flyTo({ center, zoom }), 0);
function setSel(lon, lat) {
  if (!map) return; const prj = S.sel?.t === 'prj';
  if (lon != null) setTimeout(() => { if (!map.isMoving() && !map.getBounds().contains([lon, lat])) map.easeTo({ center: [lon, lat] }); }, 0);
  map.getSource('sel')?.setData(FC(lon == null || prj ? [] : [{ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: {} }]));
}
function applyLayerVis() {
  if (!map || !map.getLayer('bg')) return;
  const vis = (id, on) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  vis('lst-pt', L.lst); vis('lst-cl', L.lst || L.hist); vis('lst-cnt', L.lst || L.hist); vis('lst-hist', L.hist);
  for (const l of ['prj-pt', 'prj-dot', 'prj-nm', 'prj-sel']) vis(l, L.prj); vis('bauv-pt', L.bauv); vis('bauv-dot', L.bauv); vis('ges-pt', L.ges); vis('ges-dot', L.ges); vis('fert-pt', L.fert); vis('fert-dot', L.fert); vis('parz-l', L.parz); vis('parz-f', L.res); if (L.parz || L.res) loadParz(); vis('sites-f', L.sites); vis('sites-l', L.sites); vis('infra-pt', L.infra); vis('bld-f', L.bld && !L.b3d); vis('bld-3d', L.b3d); vis('gem-l', L.gem); vis('kreis-l', L.kreis); vis('gem-lbl', L.gem || L.kreis);
  vis('road-lbl', L.lbl); vis('road-flbl', L.lbl); vis('green-f', L.green !== false); vis('green-ff', L.green !== false); vis('rail-l', L.rail !== false); vis('tram-l', L.rail !== false);
  for (const [g] of POIG) vis('poi-' + g, L[g]);
  map.setFilter('poi-lbl', ['in', ['get', 'g'], ['literal', POIG.filter(([g]) => L[g]).map(g => g[0])]]);
  if (L.b3d && map.getPitch() < 20) map.easeTo({ pitch: 50 }); if (!L.b3d && map.getPitch() > 0) map.easeTo({ pitch: 0 });
  for (const [id, , layer, ext] of ONLINE) {
    if (L[id] && !map.getSource(id)) {
      map.addSource(id, { type: 'raster', tiles: [`https://wmts.geo.admin.ch/1.0.0/${layer}/default/current/3857/{z}/{x}/{y}.${ext}`], tileSize: 256, attribution: '© swisstopo / geo.admin.ch' });
      map.addLayer({ id, type: 'raster', source: id, paint: { 'raster-opacity': id === 'on_lk' || id === 'on_luft' ? 1 : 0.7 } }, id === 'on_lk' || id === 'on_luft' ? 'green-f' : 'road-lbl');
    }
    vis(id, !!L[id]);
  }
  const lg = [];
  if (L.prj) lg.push(`<div><span class="pmini">1,16</span>${S.q.art === 'miete' ? 'Projekt mit Miete ab, CHF im Monat' : 'Projekt mit Kaufpreis ab, in Mio. CHF'}</div><div><i style="background:${PCOL}"></i>Projekt ohne Preisangabe</div><div><i style="background:var(--panel);border-color:${PCOL}"></i>erst geplant</div><div><i style="background:#8b988f"></i>vergeben oder Stand unklar</div>`);
  if (L.bauv) lg.push([3, 2, 1].map(k => `<div>${icoImg('bau' + k)}Bauvorhaben ${BAUST[k]}</div>`).join(''));
  if (L.ges && S.R[S.reg]?.ges.length) lg.push(`<div>${icoImg('ges')}Baugesuch, noch nicht im Register</div>`);
  if (L.fert) lg.push(`<div>${icoImg('fert')}Fertiges Mehrfamilienhaus seit 2020</div>`);
  const ins = S.R[S.reg]?.listings.length > 0;
  if (L.lst && ins) lg.push(`<div><span class="ptag">1,2 Mio</span>Inserat mit Preis</div><div><i style="background:${LCOL}"></i>mehrere Inserate</div>`);
  if (L.hist && ins && checked('f_stat').includes('historisch')) lg.push(`<div><i style="background:#8a979d"></i>Früheres Angebot</div>`);
  if (L.bld) lg.push(`<div><i style="background:${pal().bldR};border:1px solid ${pal().bldO};border-radius:2px"></i>Wohngebäude (Bestand)</div><div><i style="background:${pal().bldC};border:1px solid ${pal().bldO};border-radius:2px"></i>andere oder ohne Angabe</div>`);
  $('resleg').hidden = !(L.res && S.meta.regions[S.reg].parzellen);
  $('resleg').innerHTML = '<b>Dichte gegenüber gleicher Zone</b><div><i style="background:#00755e;border-radius:2px"></i>unbebaut</div><div><i style="background:#18a383;border-radius:2px"></i>unter 40 %</div><div><i style="background:#8fd6c3;border-radius:2px"></i>40 bis 70 %</div><small>Ab Zoomstufe 15 sichtbar. Schätzung.</small>';
  if (L.sites) lg.push('<div><i style="background:#e8a317"></i>Baustelle (OpenStreetMap)</div>');
  if (L.infra) lg.push(`<div>${icoImg('infra', 16)}Bahn- oder Strassenprojekt</div>`);
  $('legend').innerHTML = lg.join(''); layerBar();
}

/* Bereich / Radius */
function setMode(m) {
  S.mode = m; S.boxA = null;
  $('modebar').style.display = m ? 'block' : 'none';
  $('modet').textContent = m === 'box' ? 'Erste Ecke des Bereichs antippen' : m === 'rad' ? 'Mittelpunkt des Radius antippen' : m === 'poly' ? 'Eckpunkte der Fläche antippen' : '';
  S.polyDraft = []; $('modeok').hidden = true; if (!m) drawGeo();
  if (m) $('side').classList.remove('open');
}
function modeClick(e) {
  const p = [e.lngLat.lng, e.lngLat.lat];
  if (S.mode === 'poly') { S.polyDraft.push(p); $('modeok').hidden = S.polyDraft.length < 3; $('modet').textContent = S.polyDraft.length < 3 ? `${S.polyDraft.length} von mindestens 3 Punkten` : `${S.polyDraft.length} Punkte`; drawGeo(); return; }
  if (S.mode === 'box') {
    if (!S.boxA) { S.boxA = p; $('modet').textContent = 'Gegenüberliegende Ecke antippen'; return; }
    const a = S.boxA; S.box = [Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.max(a[0], p[0]), Math.max(a[1], p[1])];
  } else S.circle = p;
  setMode(null); applyFilters(); openArea();
}
function drawGeo() {
  const f = [];
  if (S.box) { const [a, b, c, d] = S.box; f.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[a, b], [c, b], [c, d], [a, d], [a, b]]] }, properties: {} }); }
  if (S.circle) { const r = readF().rad, ring = []; for (let i = 0; i <= 64; i++) { const t = i / 64 * 2 * Math.PI; ring.push([S.circle[0] + Math.cos(t) * r / MX, S.circle[1] + Math.sin(t) * r / MY]); } f.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: {} }); }
  const pg = S.polyDraft.length ? S.polyDraft : S.poly;
  if (pg) { const ring = [...pg, pg[0]]; f.push({ type: 'Feature', geometry: pg.length < 3 ? { type: 'LineString', coordinates: ring } : { type: 'Polygon', coordinates: [ring] }, properties: {} }); }
  map?.getSource('draw')?.setData(FC(f));
  const t = [];
  if (S.box) t.push('Bereich aktiv <button class="btn ghost sm" data-clr="box">entfernen</button>');
  if (S.circle) t.push('Radius aktiv <button class="btn ghost sm" data-clr="rad">entfernen</button>');
  if (S.poly) t.push('Eigene Fläche aktiv <button class="btn ghost sm" data-clr="poly">entfernen</button>');
  if (t.length) t.push('<button class="btn sm" id="b_area">Gebiet auswerten</button>');
  $('geoinfo').innerHTML = t.join('<br>');
}

/* ---------- Detailfenster ---------- */
const mobil = () => innerWidth <= 820;
const mapPad = () => map?.setPadding(mobil() ? { top: 110, bottom: $('detail').classList.contains('open') ? Math.round(innerHeight * 0.42) : 0, left: 0, right: 0 } : { top: 70, bottom: 0, left: 384, right: $('detail').classList.contains('open') ? 420 : 0 });
function openPanel(title, sub, html, foot = '', peek = false) {
  map?.getSource('parzhl')?.setData(FC([])); const d = $('detail');
  $('dtitle').textContent = title; $('dsub').innerHTML = sub; $('dbody').innerHTML = html; $('dfoot').innerHTML = foot; $('dfoot').hidden = !foot;
  d.classList.add('open'); d.classList.toggle('peek', peek && mobil()); d.classList.toggle('full', !!S.back && mobil()); $('dbody').scrollTop = 0; $('dgrip').setAttribute('aria-label', d.classList.contains('full') ? 'Kleiner' : 'Grösser');
  mapPad(); $('side').classList.remove('open'); markSel();
}
function markSel() { if (map?.getLayer('prj-sel')) map.setFilter('prj-sel', ['==', ['get', 'id'], S.sel?.t === 'prj' ? S.sel.id : '']); for (const e of document.querySelectorAll('#lprows .lr')) e.classList.toggle('on', S.sel?.t === 'prj' && e.dataset.prj === S.sel.id); }
function closePanel(e) {
  const back = S.back; S.back = null; $('detail').classList.remove('open', 'peek', 'full'); if (map) mapPad(); setSel(null); map?.getSource('parzhl')?.setData(FC([])); S.sel = null; markSel(); if (map?.getLayer('bld-hl')) map.setFilter('bld-hl', ['==', ['id'], -1]); saveHot();
  if (e && back) location.hash = back;
}
const prov = (kind) => kind === 'ver' ? '<span class="tag t-ver">Quelle</span>' : kind === 'est' ? '<span class="tag t-est">geschätzt</span>' : kind === 'calc' ? '<span class="tag t-est">berechnet</span>' : '<span class="tag t-miss">fehlt</span>';
function kv(rows) { return '<dl class="kv">' + rows.filter(Boolean).map(([k, v, p]) => `<dt>${esc(k)}</dt><dd>${v}${p ? ' ' + prov(p) : ''}</dd>`).join('') + '</dl>'; }
function microHtml(m) {
  const rows = m.parts.map(p => {
    const w = Math.round(p.s * 100);
    const val = p.cnt != null ? `${p.cnt} Lokale` : p.d == null ? 'keine in 4 km' : p.g === 'major' ? `${fmt(p.d)} m` : `${fmt(p.d)} m · ${p.min} Min.`;
    return `<div class="bar" title="${esc(p.name || '')}"><span>${esc(p.label)}</span><span><b style="width:${w}%;background:${w > 66 ? 'var(--ok)' : w > 33 ? 'var(--brown)' : 'var(--bad)'}"></b></span><em>${val}</em></div>`;
  }).join('');
  return `<section class="blk"><h3>Mikrolage</h3><div class="row" style="align-items:center;gap:12px"><span class="score" style="flex:none;background:${m.score >= 70 ? 'var(--ok)' : m.score >= 50 ? 'var(--brown)' : 'var(--bad)'}">${m.score}</span><div class="hint" style="margin:0">von 100 Punkten. Distanzen Luftlinie, Fusswege geschätzt (80 m/Min., Umwegfaktor 1,25). Lärmindikator: <b>${m.laerm}</b> ${prov('est')}${m.d.see != null && m.d.see < 1500 ? ` · Seeufer in ${fmt(m.d.see)} m` : ''}</div></div><div class="bars">${rows}</div><p class="hint">Quelle Infrastruktur: Overture Places / OSM. Haltestellen-Abdeckung lückenhaft; amtliche Haltestellenliste (DiDok) und Lärmkataster als nächste Importe vorgesehen.</p></section>`;
}
function macroHtml(R, gem) {
  const g = R.gemInfo[gem]; if (!g) return '';
  const bv = R.bau.filter(q => q.gem === gem), dn = R.done.filter(q => q.gem === gem);
  const prj = R.projects.filter(p => p.gem === gem);
  const c = R.center, cf = R.fc.gem.features.find(f => f.properties.n === gem);
  const dz = cf ? distM(cf.properties.cx, cf.properties.cy, c[0], c[1]) / 1000 : null;
  return `<section class="blk"><h3>Makrostandort: ${esc(gem)}</h3>${kv([
    ['Einwohner', g.pop ? fmt(g.pop) : 'nicht verfügbar', g.pop ? 'ver' : null],
    ['Fläche', g.km2 ? g.km2.toFixed(1).replace('.', ',') + ' km²' : '–', 'calc'],
    ['Dichte', g.pop && g.km2 ? fmt(g.pop / g.km2) + ' Einw./km²' : '–', 'calc'],
    ['Distanz Zentrum ' + R.name, dz != null ? dz.toFixed(1).replace('.', ',') + ' km Luftlinie' : '–', 'calc'],
    ['Neubauprojekte mit Quelle', String(prj.length), 'ver'],
    ['Wohnungen im Bau / bewilligt', `${fmt(wsum(bv, 3))} / ${fmt(wsum(bv, 2))}`, 'ver'],
    ['Fertig seit 2020', `${fmt(wsum(dn))} Wohnungen in Mehrfamilienhäusern`, 'ver'],
    R.paid?.gem[gem]?.w ? ['Bezahlt für eine Wohnung, Mitte', `${mio(R.paid.gem[gem].w.m)} (${zr(R.paid.gem[gem].w.t)})`, 'ver'] : null,
    ['Bevölkerung seit 2015', g.grow != null ? `${pct(g.grow)} (${g.pop - g.pop15 >= 0 ? '+' : '−'}${fmt(Math.abs(g.pop - g.pop15))} Personen)` : '–', g.grow != null ? 'ver' : null],
    ['Einkommen, Beschäftigung, Arbeitsplätze', 'noch nicht angebunden', null],
    ['Leerstandsquote', 'noch nicht angebunden', null]])}<p class="hint">Einwohner: BFS, ständige Wohnbevölkerung Ende 2025.</p></section>`;
}
function nearbyHtml(R, lon, lat, exceptId) {
  const prj = R.projects.filter(p => !p.ohneLage).map(p => ({ p, d: distM(lon, lat, p.lon, p.lat) })).filter(a => a.d < 2500 && a.p.id !== exceptId).sort((a, b) => a.d - b.d).slice(0, 6);
  const in1 = a => a.filter(q => distM(lon, lat, q.lon, q.lat) < 1000), bv = in1(R.bau), dn = in1(R.done), gs = in1(R.ges);
  return `<section class="blk"><h3>Neubau in der Nähe</h3>${prj.length ? '<table><tbody>' + prj.map(a => `<tr class="clk" data-prj="${esc(a.p.id)}"><td><b>${esc(a.p.name)}</b><br><small>${esc(PSTAT[a.p.status] || a.p.status)} · ${esc(a.p.fertig || '')}</small></td><td class="n">${fmt(a.d)} m</td></tr>`).join('') + '</tbody></table>' : '<p class="hint">Keine recherchierten Projekte im Umkreis von 2,5 km.</p>'}
  ${kv([['Im Bau (1 km)', fmt(wsum(bv, 3)) + ' Wohnungen', 'ver'], ['Bewilligt oder projektiert (1 km)', fmt(wsum(bv, 1) + wsum(bv, 2)) + ' Wohnungen', 'ver'], gs.length ? ['Weitere Baugesuche (1 km)', `${gs.length}, davon ${gs.filter(q => q.w).length} mit Zahl: ${fmt(wsum(gs))} Wohnungen`, 'ver'] : null, ['Fertig seit 2020 (1 km)', `${fmt(wsum(dn))} Wohnungen in ${dn.length} Überbauungen`, 'ver']])}</section>`;
}
function rangeHtml(v, o) {
  const lo = Math.min(v.min, o.ppm) * 0.97, hi = Math.max(v.max, o.ppm) * 1.03, X = z => ((z - lo) / (hi - lo) * 100).toFixed(1) + '%';
  return `<div class="range" aria-label="Preisband"><div class="ln"></div><div class="bd2" style="left:${X(v.p10)};width:calc(${X(v.p90)} - ${X(v.p10)})"></div>
  <div class="mk" style="left:${X(v.med)}"></div><div class="lb" style="left:${X(v.med)}">Median ${fmt(v.med / 1000)}k</div>
  <div class="mk o" style="left:${X(o.ppm)}"></div><div class="lb o" style="left:${X(o.ppm)}">Objekt ${fmt(o.ppm / 1000)}k</div></div>`;
}
function valHtml(R, o) { S.valObj = o; return `<section class="blk" id="valbox">${valInner(R, o)}</section>`; }
function weightsHtml() {
  return `<details id="wbox" ${S.wOpen ? 'open' : ''}><summary>Gewichtung anpassen</summary><div class="wgrid">${DIMS.map(([k, l]) => `<label for="w_${k}">${l}</label><input type="range" id="w_${k}" data-w="${k}" min="0" max="5" step="1" value="${S.W[k]}"><output>${S.W[k]}</output>`).join('')}</div><button class="btn ghost sm" id="wreset">Standard wiederherstellen</button></details>`;
}
function valInner(R, o) {
  const v = valuate(R, o);
  if (!v) {
    const q = quartOf(R, o.lon, o.lat); if (!q || !o.ppm || o.typ !== 'ETW') return '<h3>Preisvergleich</h3><p class="hint">Hier fehlen Vergleichspreise. Bezahlte Preise gibt es offen nur für Wohnungen in der Stadt Zürich. Für andere Orte brauchst du mindestens drei eigene Vergleichsobjekte, siehe „Daten“.</p>';
    const k = kaufInfo(q), a = o.ppm / k.m - 1;
    return `<h3>Vergleich mit bezahlten Preisen</h3><div class="row"><div><div class="hint" style="margin:0">Dein Objekt</div><div class="big">${fmt(o.ppm)}</div><div class="hint" style="margin:0">CHF/m²</div></div><div><div class="hint" style="margin:0">Quartier ${esc(q.n)}</div><div class="big">${fmt(k.m)}</div><div class="hint" style="margin:0">bezahlt ${k.y0} bis ${k.y1}</div></div><div><div class="hint" style="margin:0">Unterschied</div><div class="big">${pct(a, 0)}</div></div></div><p class="note">Der Quartierwert mischt alle Baujahre und Grössen. Neubau liegt meist darüber. Quelle: Stadt Zürich, Käufe von Stockwerkeigentum.</p>`;
  }
  const maxc = Math.max(0.05, ...v.contrib.map(c => Math.abs(c.c)), Math.abs(v.unexpl || 0));
  const cRow = (label, c) => `<span>${esc(label)}</span><span class="z"><i class="${c < 0 ? 'n' : ''}" style="${c >= 0 ? 'left:50%' : 'right:50%'};width:${Math.abs(c) / maxc * 50}%"></i></span><em>${pct(Math.exp(c) - 1)}</em>`;
  const why = c => DIMS.map(([k, l]) => [l, c.d[k]]).filter(z => z[1] > 0.8).sort((a, b) => b[1] - a[1]).slice(0, 2).map(z => z[0]).join(', ');
  return `<h3>Ist der Preis marktgerecht?</h3>
  <div class="verdict ${v.verdict[0]}"><b>${v.verdict[1]}</b> (${pct(o.ppm / v.est - 1)})<br><span class="hint" style="margin:0">${v.verdict[2]}</span></div>
  <div class="row"><div><div class="hint" style="margin:0">Angebotspreis</div><div class="big">${fmt(o.ppm)}</div><div class="hint" style="margin:0">CHF/m²</div></div>
  <div><div class="hint" style="margin:0">Vergleichswert</div><div class="big">${fmt(v.est)}</div><div class="hint" style="margin:0">auf dieses Objekt umgerechnet</div></div>
  <div><div class="hint" style="margin:0">Median ähnlicher</div><div class="big">${fmt(v.med)}</div><div class="hint" style="margin:0">${pct(v.dev)} Abweichung</div></div></div>
  ${rangeHtml(v, o)}
  ${(q => { if (!q || o.typ !== 'ETW') return ''; const k = kaufInfo(q); return `<p class="note">Zur Einordnung: Im Quartier ${esc(q.n)} wurden ${k.y0} bis ${k.y1} im Mittel <b>${fmt(k.m)} CHF/m²</b> bezahlt (echte Käufe, alle Baujahre). Dein Objekt: ${pct(o.ppm / k.m - 1)}.</p>`; })(quartOf(R, o.lon, o.lat))}
  ${kv([['Vergleichswert gesamt', o.flaeche ? chf(v.est * o.flaeche) : '–', 'est'], ['Durchschnitt (gewichtet)', chf(v.avg) + '/m²', 'calc'], ['Bandbreite (10–90 %)', `${fmt(v.p10)} – ${fmt(v.p90)} CHF/m²`, 'calc'],
    [o.kreis ? 'Niveau ' + o.kreis : 'Niveau Quartier', v.quart.m ? `${chf(v.quart.m)}/m² (${v.quart.n})` : '–', 'calc'], ['Niveau Gemeinde ' + (o.gem || ''), v.gem.m ? `${chf(v.gem.m)}/m² (${v.gem.n})` : '–', 'calc'], ['Niveau Region ' + R.name, `${chf(v.reg.m)}/m² (${v.reg.n})`, 'calc'],
    ['Aussagekraft', `${v.conf}<br><small>${v.cs.length} Objekte, Ø Ähnlichkeit ${Math.round(v.msim * 100)} %, Ø ${v.dk.toFixed(1).replace('.', ',')} km</small>`, null]])}
  ${weightsHtml()}
  ${v.model ? `<h3 style="margin-top:14px">Woher kommt die Abweichung?</h3><p class="hint">Unterschied zu den ähnlichsten Objekten, zerlegt mit einem Preismodell aus ${v.model.n} Angeboten.</p>
  <div class="contrib">${v.contrib.slice(0, 7).map(c => cRow(c.label, c.c)).join('')}<span><b>Durch Merkmale erklärt</b></span><span></span><em>${pct(Math.exp(v.explained) - 1)}</em>${cRow('Nicht erklärt', v.unexpl)}</div>` : ''}
  <p class="note">Angebotspreise sind keine Verkaufspreise. Grundlage sind deine importierten Inserate.</p>
  <h3>Ähnlichste Objekte</h3><table class="cmpt"><thead><tr><th>Objekt</th><th class="n">CHF/m²</th><th class="n">Ähnlich</th></tr></thead><tbody>
  ${v.cs.map(c => `<tr class="clk" data-lst="${esc(c.x.id)}"><td>${zi(c.x.zimmer)} Zi., ${fmt(c.x.flaeche)} m², Bj. ${esc(c.x.baujahr ?? '–')}${c.x.neubau ? ', Neubau' : ''}<br><small>${esc(c.x.adresse)}, ${c.dk.toFixed(1).replace('.', ',')} km, ${esc(c.x.zustand || 'Zustand unbekannt')}, ${esc(AUSST[c.x.ausst] || 'Ausstattung unbekannt')}${c.x.status === 'historisch' ? ', von ' + esc((c.x.datum || '').slice(0, 7)) : ''}${why(c) ? `<br>Weicht ab bei: ${why(c)}` : ''}</small></td><td class="n">${fmt(c.x.ppm)}</td><td class="n"><b>${Math.round(c.sim * 100)} %</b></td></tr>`).join('')}</tbody></table>`;
}
function openListing(x) {
  if (!x) return;
  const R = S.R[S.reg]; S.sel = { t: 'lst', id: x.id };
  setSel(x.lon, x.lat);
  const dupTxt = x.dupOf ? `Dublette von ${esc(x.dupOf)}` : x.dups.length ? `Auch inseriert als ${x.dups.map(esc).join(', ')} (zusammengeführt)` : null;
  const dp = 'ver';
  const html = `${`<p class="note">Importiert aus <b>${esc(x.quelle)}</b> am ${esc(x.importiert)} · Zuverlässigkeit: ${esc(x.zuverl)}</p>`}
  <div class="row" style="gap:8px;margin:6px 0"><div><div class="big">${chf(x.preis)}</div><div class="hint" style="margin:0">${fmt(x.ppm)} CHF/m²</div></div></div>
  <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn acc sm" data-cmp="${esc(x.id)}">${S.cmp.includes(x.id) ? 'Im Vergleich ✓' : 'Zum Vergleich'}</button><button class="btn ghost sm" data-zoom="${x.lon},${x.lat}">Auf Karte zeigen</button>${x.url ? `<a class="btn ghost sm" href="${esc(x.url)}" target="_blank" rel="noopener">Originalinserat</a>` : ''}</div>
  ${valHtml(R, x)}
  <section class="blk"><h3>Objektdaten</h3>${kv([
    ['Objektart', esc(TYP[x.typ] || x.typ) + (x.neubau ? ' · Neubau' : ' · Bestand'), dp], ['Wohnfläche', x.flaeche ? fmt(x.flaeche) + ' m²' : '–', x.flaeche ? dp : null], ['Zimmer', zi(x.zimmer), dp],
    ['Baujahr', esc(x.baujahr ?? 'fehlt'), x.baujahr ? dp : null], ['Zustand', esc(x.zustand ?? '–'), x.zustand ? dp : null], ['Ausstattung', (AUSST[x.ausst] || 'fehlt') + (x.merk?.length ? ' (' + esc(x.merk.join(', ')) + ')' : ''), x.ausst ? dp : null], ['Etage', x.etage == null ? (x.typ === 'ETW' ? 'fehlt' : '–') : x.etage === 0 ? 'EG' : x.etage + '. OG', x.etage != null ? dp : null],
    x.grund ? ['Grundstück', fmt(x.grund) + ' m²', dp] : null, ['Verfügbar', esc(x.verfuegbar || '–'), dp], ['Inseriert', esc(x.datum || '–') + (x.status === 'historisch' ? ' (nicht mehr aktiv)' : ''), dp],
    ['Anbieter', esc(x.anbieter || '–'), dp], ['Portal', esc(x.portal || '–'), dp], ['Gemeinde', esc(x.gem || '–'), 'ver'], x.kreis ? ['Stadtkreis', esc(x.kreis), 'ver'] : null,
    dupTxt ? ['Dubletten', dupTxt, 'calc'] : null, x.issues.length ? ['Datenprüfung', '<span style="color:var(--warn)">' + x.issues.map(esc).join(', ') + '</span>', null] : null])}</section>
  ${microHtml(x.mic)}${nearbyHtml(R, x.lon, x.lat)}${macroHtml(R, x.gem)}`;
  openPanel(`${zi(x.zimmer)}-Zimmer-${TYP[x.typ] || x.typ}`, `${esc(x.adresse)}, ${esc(x.plz)} ${esc(x.ort)} <span class="tag t-ver">Import</span>`, html);
  saveHot();
}
/* ---------- Wohnungen mit Kaufpreis ---------- */
const WTYP = ['Etage', 'Garten', 'Attika oder Dach', 'Maisonette', 'Atelier'];
const zh = z => z == null ? '–' : (Math.floor(z) || '') + (z % 1 ? '½' : ''); // 3.5 -> 3½
const qm = m => m == null ? '–' : (m % 1 ? m.toFixed(1).replace('.', ',') : fmt(m));
const wppm = w => w.p && w.m ? w.p / w.m : null;
const wArt = w => [w.typ && w.typ !== 'Etage' ? w.typ : '', w.lage, w.mk].filter(Boolean).join(', ') || (w.typ === 'Etage' ? 'Etagenwohnung' : 'Lage im Haus nicht genannt');
const stTag = s => s ? ` <span class="tag ${s === 'frei' ? 't-ver' : s === 'reserviert' ? 't-est' : 't-miss'}">${esc(s)}</span>` : '';
const spanT = (a, f) => !a ? '' : a[0] === a[1] ? f(a[0]) : `${f(a[0])} bis ${f(a[1])}`;
const istKauf = p => /eigentum/i.test(p.art || ''), istMiete = p => /miete/i.test(p.art || '');
const anfBtn = (p, c = 'btn acc sm') => `<button class="${c}" data-anf="${esc(p.id)}">Anfrage stellen</button>`;
const anfLog = id => { const g = AN.get().log?.[id]; return g ? `<p class="hint">Anfrage vorbereitet am ${dCH(g)}. Ob sie gesendet wurde, weiss diese Seite nicht.</p>` : ''; };
const mio = v => (v / 1e6).toFixed(2).replace('.', ',') + ' Mio.';
const weg = w => w.st === 'verkauft' || w.st === 'vermietet';
const mietT = w => fmt(w.r) + (w.rn ? ' netto' : '');
const whgZ = w => w.z == null ? 'Wohnung' : zh(w.z) + ' Zimmer';
/* Zusammenfassung nach Zimmerzahl, für grosse Projekte und schon vergebene Wohnungen */
function whgGruppen(W) {
  const g = new Map(); for (const w of W) { const k = w.z ?? 0; (g.get(k) || g.set(k, []).get(k)).push(w); }
  const sp = (L, k, f) => { const v = L.map(w => w[k]).filter(Boolean).sort((a, b) => a - b); return v.length ? spanT([v[0], v[v.length - 1]], f).replace(' Mio. bis', ' bis') : '–'; };
  return [...g].sort((a, b) => a[0] - b[0]).map(([z, L]) => ({ z: z || null, n: L.length, m: sp(L, 'm', qm), p: sp(L, 'p', mio), r: sp(L, 'r', fmt) }));
}
function whgHtml(R, p) {
  const W = [...(p.whg || [])].sort((x, y) => (x.z || 99) - (y.z || 99) || (x.p || x.r || 9e9) - (y.p || y.r || 9e9)), q = p.ohneLage ? null : quartOf(R, p.lon, p.lat), k = q && kaufInfo(q).m, gr = [p.zi && spanT(p.zi, zh) + ' Zimmer', p.m2 && spanT(p.m2, qm) + ' m²'].filter(Boolean).join(', ');
  const O = W.filter(w => !weg(w)), G = W.filter(weg), miet = W.some(w => w.r) || (istMiete(p) && !istKauf(p) && !W.some(w => w.p));
  const head = `<section class="blk"><h3>${miet ? 'Wohnungen und Mieten' : istKauf(p) || W.length ? 'Wohnungen und Kaufpreise' : 'Wohnungen'}</h3>${gr ? `<p style="margin:0 0 6px">Im Projekt: <b>${gr}</b></p>` : ''}`;
  if (!W.length) return head + `<p class="hint">${p.preisVon ? `Kaufpreise ${priceT(p)}. Preise einzelner Wohnungen habe ich nicht gefunden, darum fehlt der Quadratmeterpreis.` : istMiete(p) && !istKauf(p) ? 'Mietprojekt, es gibt keinen Kaufpreis.' : 'Keine Grössen und Preise einzelner Wohnungen gefunden.'} Du kannst sie direkt anfragen.</p>${anfLog(p.id)}</section>`;
  const fehlt = O.some(w => !(w.p || w.r) || !w.m), qu = w => w.u ? `<small>${srcA({ t: 'Quelle', u: w.u })}</small>` : '';
  const zeile = w => `<tr><td><b>${whgZ(w)}</b>${stTag(w.st)}<small>${esc(wArt(w))}</small>${qu(w)}</td><td class="n">${qm(w.m)}</td><td class="n">${(miet ? w.r : w.p) ? weg(w) ? miet ? mietT(w) : fmt(w.p) : `<button class="lnk calc" data-calc="${esc(p.id)}|${p.whg.indexOf(w)}" title="Kosten berechnen">${miet ? mietT(w) : fmt(w.p)}</button>` : '–'}</td>${miet ? '' : `<td class="n"><b>${wppm(w) ? fmt(wppm(w)) : '–'}</b></td>`}</tr>`;
  const kopf = `<thead><tr><th>Zimmer</th><th class="n">m²</th><th class="n">${miet ? 'Miete im Monat' : 'Kaufpreis'}</th>${miet ? '' : '<th class="n">CHF/m²</th>'}</tr></thead>`;
  const gTab = L => { const X = whgGruppen(L), pr = miet ? 'r' : 'p', hat = X.some(x => x[pr] !== '–'); return `<div class="ltab wt gt"><table><thead><tr><th>Zimmer</th><th class="n">Anzahl</th><th class="n">m²</th>${hat ? `<th class="n">${miet ? 'Miete im Monat' : 'Kaufpreis'}</th>` : ''}</tr></thead><tbody>${X.map(x => `<tr><td><b style="white-space:nowrap">${x.z ? zh(x.z) + ' Zimmer' : 'ohne Angabe'}</b></td><td class="n">${x.n}</td><td class="n">${x.m}</td>${hat ? `<td class="n">${x[pr]}</td>` : ''}</tr>`).join('')}</tbody></table></div>`; };
  const quelle = p.ab && p.ab.st === 'geprüft' && W.some(w => !w.u);
  return head + (O.length > 14 ? gTab(O) + `<details class="mehrw"><summary>Alle ${O.length} Wohnungen einzeln</summary><div class="ltab wt"><table>${kopf}<tbody>${O.map(zeile).join('')}</tbody></table></div></details>` : O.length ? `<div class="ltab wt"><table>${kopf}<tbody>${O.map(zeile).join('')}</tbody></table></div>` : '<p style="margin:0 0 8px">Auf der Projektseite sind alle aufgeführten Wohnungen vergeben.</p>')
    + (p.ppmMed && W.filter(wppm).length > 1 ? `<p style="margin:0 0 8px">Mitte aller Kaufpreise: <b>${fmt(p.ppmMed)} CHF/m²</b>${k ? `. Bezahlt im Quartier ${esc(q.n)}: ${fmt(k)}` : ''}</p>` : '')
    + (G.length ? `<details class="mehrw"><summary>${G.length} schon ${G.every(w => w.st === 'vermietet') ? 'vermietet' : 'verkauft'}</summary>${gTab(G)}</details>` : '')
    + `<p class="hint">${quelle ? `Aus der ${srcA({ t: 'Projektseite', u: p.ab.u })}, Stand ${dCH(p.ab.stand)}. ` : ''}${miet ? 'Mieten wie angegeben, brutto, falls nicht „netto“ dabeisteht.' : 'Angebotspreise, keine bezahlten Preise.'} Inzwischen kann sich einiges geändert haben. Preis antippen, um die monatlichen Kosten zu rechnen.${p.preisBis && !miet ? ` Ganzes Projekt: ${priceT(p)}.` : ''}</p>${W.length < (p.wohnungen || 0) ? `<p style="margin:0 0 8px">Gefunden sind ${W.length} von ${fmt(p.wohnungen)} Wohnungen.</p>` : fehlt ? '<p style="margin:0 0 8px">Bei einzelnen Wohnungen fehlen Angaben.</p>' : ''}${anfLog(p.id)}</section>`;
}
/* Vergleich mit der Projektseite des Anbieters */
const abWert = v => v == null ? 'keine Angabe' : Array.isArray(v) ? v[1] == null || v[0] === v[1] ? fmtZ(v[0]) : `${fmtZ(v[0])} bis ${fmtZ(v[1])}` : PSTAT[v] || (typeof v === 'number' ? fmt(v) : v);
const fmtZ = v => v == null ? '–' : v < 1000 ? String(v).replace('.', ',') : fmt(v);
function abHtml(p) {
  const a = p.ab; if (!a) return '';
  const l = srcA({ t: 'Projektseite', u: a.u }), T = t => `<section class="blk"><h3>Abgleich mit der Projektseite</h3>${t}</section>`;
  if (a.st === 'nicht erreichbar' || a.st === 'nicht lesbar') return T(`<p class="hint">Die ${l} war am ${dCH(a.stand)} ${a.st === 'nicht lesbar' ? 'nicht automatisch lesbar' : 'nicht erreichbar'}. Die Angaben sind darum ungeprüft.</p>`);
  if (a.st !== 'geprüft') return T(`<p class="hint">Die ${l} nennt keine Zahlen, die sich vergleichen lassen (${dCH(a.stand)}).</p>`);
  const K = a.korr || [], z = (t, b) => b ? `<p style="margin:0 0 6px"><b>${t}:</b> ${b}</p>` : '';
  return T(`${z('Bestätigt', esc((a.ok || []).join(', ')))}${z('Berichtigt', K.map(x => `${esc(x[0])} ${esc(abWert(x[2]))} (vorher ${esc(abWert(x[1]))})`).join('; '))}${z('Ergänzt', esc((a.neu || []).join(', ')))}<p class="hint">Verglichen am ${dCH(a.stand)} mit der ${l}. Automatisch gelesen, im Zweifel gilt die Projektseite.</p>`);
}
const vergabe = p => p.frei == null ? null : ['Noch frei', `${fmt(p.frei)}${p.wohnungen ? ' von ' + fmt(p.wohnungen) : ''} Wohnungen${p.freiStand || p.stand ? ', Stand ' + dCH(p.freiStand || p.stand) : ''}`, 'ver'];
const priceT = p => p.preisBis ? `CHF ${fmt(p.preisVon)} bis ${fmt(p.preisBis)}` : `ab ${chf(p.preisVon)}`;
function openProject(p) {
  if (!p) return;
  const R = S.R[S.reg]; S.sel = { t: 'prj', id: p.id };
  if (p.ohneLage) setSel(null); else setSel(p.lon, p.lat);
  const mic = p.ohneLage ? null : micro(R, p.lon, p.lat);
  const q = p.ohneLage ? null : quartOf(R, p.lon, p.lat), k = q && kaufInfo(q), src = [...(p.quellen || []), ...(p.reg ? [{ t: 'Amtlicher Registereintrag', u: egidLink(p.reg.egid) }] : [])];
  const mi = S.q.art === 'miete' && istMiete(p) || (!istKauf(p) && istMiete(p)), ab = abP(p, mi ? 'r' : 'p'), off = offers(p, mi ? 'r' : 'p'), med = mi ? median(off.filter(w => w.m).map(w => w.r / w.m)) : p.ppmMed;
  const fakt = (t, v) => `<div><span>${t}</span><b>${v}</b></div>`, T = [['whg', 'Wohnungen'], ['lage', 'Lage'], ['preis', mi ? 'Mieten' : 'Preise'], ['quelle', 'Quellen']];
  const html = `<div class="psum">${fakt(mi ? 'Miete im Monat' : 'Kaufpreis', ab ? (mi ? 'ab ' + chf(ab) : p.preisBis && p.preisBis !== p.preisVon ? `${mio(p.preisVon).replace(' Mio.', '')} bis ${mio(p.preisBis)}` : 'ab ' + mio(ab)) : 'keine Angabe')}${fakt('Preis pro m², Mitte', med ? 'CHF ' + fmt(med) + (mi ? ' im Monat' : '') : '–')}${fakt('Bezug', esc(p.fertig && p.fertig !== 'offen' ? p.fertig : 'offen'))}${fakt('Verfügbar', p.frei != null ? `${fmt(p.frei)}${p.wohnungen ? ' von ' + fmt(p.wohnungen) : ''}` : p.status === 'vergeben' ? 'vergeben' : 'nicht bekannt')}</div>
  <button class="btn ghost" id="dmore">Details ansehen</button>
  <div class="prest"><div class="ltabs ptabs" role="tablist">${T.map(([k2, t]) => `<button role="tab" data-ptab="${k2}" aria-selected="${S.ptab === k2}">${t}</button>`).join('')}</div>
  <div data-pp="whg" ${S.ptab === 'whg' ? '' : 'hidden'}>${p.ohneLage || p.lageUngefaehr || p.unsicher ? '<p class="note">' + `${p.unsicher ? '<b>Nur schwach belegt.</b> ' : ''}${p.ohneLage ? '<b>Die Quelle nennt keine Adresse</b>, darum steht das Projekt nicht auf der Karte.' : p.lageUngefaehr ? '<b>Lage nur ungefähr</b> (' + esc(p.lageText) + ').' : ''}` + '</p>' : ''}${whgHtml(R, p)}
  ${kv([['Status', esc(PSTAT[p.status] || p.status) + (p.umbau ? ', Umbau oder Sanierung' : ''), 'ver'], p.vm ? ['Vermarktung laut novanest', esc(p.vm) + (p.vmStand ? ', Stand ' + dCH(p.vmStand) : ''), 'ver'] : null, vergabe(p), p.reg ? ['Stand im Bundesregister', p.reg.j ? 'fertig, Baujahr ' + p.reg.j : BAUST[p.reg.s], 'ver'] : null, ['Fertigstellung', esc(p.fertig || 'offen'), p.fertig && p.fertig !== 'offen' ? 'ver' : null], ['Bauherrschaft', esc(p.bauherr || (p.nn ? 'nicht genannt' : 'nicht recherchiert')), p.bauherr ? 'ver' : null],
    ['Architektur / GU', esc(p.architekt || (p.nn ? 'nicht genannt' : 'nicht recherchiert')), p.architekt ? 'ver' : null], ['Wohnungen', p.wohnungen ? fmt(p.wohnungen) + (p.zusaetzlich != null && p.zusaetzlich !== p.wohnungen ? `, davon ${fmt(p.zusaetzlich)} zusätzlich` : '') : p.reg ? fmt(p.reg.w) + ' laut Register' : 'nicht bekannt', pw(p) ? 'ver' : null], p.reg && p.wohnungen && p.reg.w !== p.wohnungen ? ['Wohnungen im Register', `${fmt(p.reg.w)} in ${p.reg.n} ${p.reg.n === 1 ? 'Gebäude' : 'Gebäuden'}`, 'ver'] : null, ['Eigentum / Miete', esc(p.art || '–'), 'ver'],
    ['Preise', p.preisVon ? priceT(p) : 'nicht veröffentlicht oder nicht gefunden', p.preisVon ? 'ver' : null], p.groessen ? ['Wohnungsgrössen / Flächen', esc(p.groessen), 'ver'] : null, p.ppmVon ? ['Preis pro m² im Angebot', p.ppmBis > p.ppmVon ? `${fmt(p.ppmVon)} bis ${fmt(p.ppmBis)} CHF` : 'rund ' + chf(p.ppmVon), 'calc'] : null,
    ['Gemeinde', esc(p.gem || '–'), 'ver'], p.kreis ? ['Stadtkreis', esc(p.kreis), 'ver'] : null, p.hinweis ? ['Hinweis', esc(p.hinweis), null] : null])}</div>
  <div data-pp="lage" ${S.ptab === 'lage' ? '' : 'hidden'}>${p.ohneLage ? macroHtml(R, p.gem) : `${gesBlk(p.reg && R.gesReg[p.reg.egid] || (p.lageUngefaehr ? [] : R.gesAll.filter(g => distM(p.lon, p.lat, g.lon, g.lat) < 80).slice(0, 2)), 'Mögliches Baugesuch dazu')}${potHtml(R, p.lon, p.lat, p)}${microHtml(mic)}${nearbyHtml(R, p.lon, p.lat, p.id)}${macroHtml(R, p.gem)}`}</div>
  <div data-pp="preis" ${S.ptab === 'preis' ? '' : 'hidden'}>${umfeldHtml(R, p, mi)}
  ${k ? `<section class="blk"><h3>Preisumfeld</h3>${kv([['Bezahlt im Quartier ' + esc(q.n), `${chf(k.m)}/m² (${k.y0} bis ${k.y1})`, 'ver'], p.ppmMed ? ['Projekt gegenüber Quartier', pct(p.ppmMed / k.m - 1, 0), 'calc'] : null])}<p class="hint">Echte Käufe von Wohnungen aller Baujahre. Neubau liegt meist darüber.</p></section>` : ''}${paidHtml(R, p.gem, q?.n, null, p.kreis)}</div>
  <div data-pp="quelle" ${S.ptab === 'quelle' ? '' : 'hidden'}>${srcBox(src)}<p class="note">${p.src === 'import' ? 'Eigener Import vom' : p.nn ? p.ab?.st === 'geprüft' ? 'Angaben laut novanest und Projektseite vom' : 'Angaben laut novanest vom' : 'Stand der Websuche:'} ${esc((p.erhoben || '').split('-').reverse().join('.'))}. Nicht amtlich geprüft.${p.unsicher ? ' <b>Nur schwach belegt.</b>' : ''}${p.ohneLage ? ' <b>Die Quelle nennt keine Adresse</b>, darum steht das Projekt nur in der Tabelle und nicht auf der Karte.' : p.lageUngefaehr ? ' <b>Lage nur ungefähr</b> (' + esc(p.lageText) + ').' : ''}</p>${abHtml(p)}</div></div>`;
  const foot = `${anfBtn(p, 'btn acc')}${ab ? `<button class="btn ghost" data-calc="${esc(p.id)}">Kosten</button>` : ''}${p.ohneLage ? '' : `<button class="btn ghost" data-cmp="${esc(p.id)}">${S.cmp.includes(p.id) ? 'Verglichen ✓' : 'Vergleichen'}</button>`}${merkBtn(p)}`;
  openPanel(p.name, `${esc(p.kreis || p.gem || '')} · ${esc(PSTAT[p.status] || p.status)}${p.src === 'import' ? ' <span class="tag t-ver">Import</span>' : ''}`, html, foot, !S.back);
  saveHot();
}
function customForm(lon, lat, pre = {}) {
  return `<section class="blk"><h3>Eigenes Objekt hier bewerten</h3><p class="hint">Daten einer Wohnung oder eines Hauses an diesem Standort eingeben – der Preis wird mit bezahlten Preisen im Quartier und deinen Importen verglichen.</p>
  <form id="cform" data-lon="${lon}" data-lat="${lat}">
  <div class="row"><div><label for="c_typ">Objektart</label><select id="c_typ"><option value="ETW">Eigentumswohnung</option><option value="EFH">Einfamilienhaus</option><option value="MFH">Mehrfamilienhaus</option></select></div><div><label for="c_preis">Preis CHF</label><input id="c_preis" type="number" step="10000" value="${pre.preis || 1200000}"></div></div>
  <div class="row"><div><label for="c_fl">Fläche m²</label><input id="c_fl" type="number" value="${pre.flaeche || 100}"></div><div><label for="c_zi">Zimmer</label><input id="c_zi" type="number" step="0.5" value="3.5"></div></div>
  <div class="row"><div><label for="c_bj">Baujahr</label><input id="c_bj" type="number" value="${pre.baujahr || 2012}"></div><div><label for="c_et">Etage</label><input id="c_et" type="number" value="2"></div></div>
  <div class="row"><div><label for="c_zu">Zustand</label><select id="c_zu"><option>neuwertig</option><option selected>renoviert</option><option>teilsaniert</option><option>unsaniert</option></select></div><div><label for="c_au">Ausstattung</label><select id="c_au"><option value="1">einfach</option><option value="2" selected>Standard</option><option value="3">gehoben</option><option value="4">exklusiv</option></select></div><div><label for="c_neu">Neubau</label><select id="c_neu"><option value="0">Nein</option><option value="1">Ja</option></select></div></div>
  <div class="row" style="margin-top:10px"><button class="btn acc" type="submit">Preis prüfen</button></div></form><div id="cres"></div></section>`;
}
function locate(R, lon, lat) {
  const res = {}; const pt = [lon, lat];
  for (const k of ['gem', 'kreis']) for (const [n, mp] of R.areas[k]) if (inMulti(pt, mp)) { res[k] = n; break; }
  return res;
}
function nearestAddr(R, lon, lat) {
  if (!R.adr) return null;
  const [x, y] = toXY(R, lon, lat), h = R.adrGrid.near(x, y, 120);
  return h ? h.v : null;
}
function openSite(lon, lat, title, extraTop = '') {
  const R = S.R[S.reg]; S.sel = { t: 'site', lon, lat };
  setSel(lon, lat);
  const loc = locate(R, lon, lat), mic = micro(R, lon, lat);
  const ad = nearestAddr(R, lon, lat);
  const here = R.listings.filter(x => !x.dupOf && distM(lon, lat, x.lon, x.lat) < 30);
  const html = `${extraTop}<div id="parzbox"></div>${kv([['Nächste Adresse', ad ? esc(ad.s) : 'Adressindex lädt bei der ersten Suche', ad ? 'ver' : null], ['Gemeinde', esc(loc.gem || '–'), 'ver'], loc.kreis ? ['Stadtkreis', esc(loc.kreis), 'ver'] : null, ['Koordinaten', `${lat.toFixed(5)}, ${lon.toFixed(5)}`, null]])}
  ${here.length ? `<section class="blk"><h3>Angebote an diesem Ort</h3><table><tbody>${here.map(x => `<tr class="clk" data-lst="${esc(x.id)}"><td>${esc(x.zimmer)} Zi. ${esc(TYP[x.typ])}</td><td class="n">${chf(x.preis)}</td></tr>`).join('')}</tbody></table></section>` : ''}
  ${((q => q ? kaufHtml(R, q) : ''))(quartOf(R, lon, lat))}${potHtml(R, lon, lat, loc)}${quartOf(R, lon, lat) || R.listings.length ? customForm(lon, lat) : ''}${microHtml(mic)}${nearbyHtml(R, lon, lat)}${loc.gem ? macroHtml(R, loc.gem) : ''}`;
  openPanel(title, ad ? esc(ad.s) : `${esc(loc.gem || '')}`, html);
  parzBox(R, lon, lat);
  saveHot();
}
function openBuilding(f, ll) {
  const R = S.R[S.reg], p = f.properties;
  map.setFilter('bld-hl', ['==', ['id'], f.id]);
  const top = `<section><h3 style="font-size:16px;color:var(--brown)">Gebäude</h3>${kv([['Nutzung (OSM)', esc(p.cl || 'nicht angegeben'), p.cl ? 'ver' : null], ['Grundfläche', fmt(p.m2) + ' m²', 'calc'],
    ['Höhe', p.hs ? fmt(p.h) + ' m' : (p.fl ? '≈ ' + fmt(p.fl * 3) + ' m' : 'unbekannt'), p.hs ? 'ver' : p.fl ? 'est' : null], ['Geschosse', p.fl ? fmt(p.fl) : 'unbekannt', p.fl ? 'ver' : null],
    ['Geschossfläche', p.fl ? '≈ ' + fmt(p.m2 * p.fl) + ' m²' : '–', p.fl ? 'est' : null], ['Sanierung, Eigentum', 'nicht öffentlich verfügbar', null]])}</section>`;
  openSite(ll.lng, ll.lat, 'Gebäude', top);
  S.sel = { t: 'site', lon: ll.lng, lat: ll.lat };
}
function openById(sel) {
  const R = S.R[S.reg]; if (!R || !sel) return;
  if (sel.t === 'lst') openListing(R.byId.get(sel.id));
  else if (sel.t === 'prj') openProject(R.projects.find(p => p.id === sel.id));
  else if (sel.t === 'site') openSite(sel.lon, sel.lat, 'Standort');
}

/* ---------- Neubau-Pipeline ---------- */
const FIX = new Set(['bewilligt', 'in_bau', 'kurz_vor', 'verkauf', 'miete', 'vergeben', 'fertig']); // Bau gesichert
const units = a => a.reduce((s, p) => s + (p.wohnungen || 0), 0);
const ha = m2 => (m2 / 1e4).toFixed(1).replace('.', ',') + ' ha';
const bauF = (R, F) => R.bau.filter(q => (!F.mfh || q.mfh) && (F.w0 == null || q.w >= F.w0) && geoOK(F, q.lon, q.lat, q.gem, q.kreis, q.ort) && reachOK(R, F, q));
const gesF = (R, F) => F.pst.includes('baugesuch') ? R.ges.filter(q => (F.w0 == null || (q.w || 0) >= F.w0) && geoOK(F, q.lon, q.lat, q.gem, q.kreis, q.plz) && reachOK(R, F, q)) : [];
const dCH = d => (d || '').split('-').reverse().join('.');
const GESDS = 'https://ckan.opendata.swiss/dataset/baugesuche-im-kanton-zurich';
// Amtsblatt zeigt eine Ausschreibung nur bis zum Ablaufdatum, danach bleibt der offene Datensatz
const gesSrc = q => [...(q.bis >= todayStr() ? [{ t: 'Amtsblatt', u: 'https://amtsblatt.zh.ch/#!/search/publications/detail/' + q.id }] : []), { t: 'Datensatz Kanton Zürich', u: GESDS }];
const gesAdr = q => q.adr ? (q.bei ? 'bei ' : '') + q.adr : 'Parzelle ' + q.parz;
const gesKv = q => kv([['Ausgeschrieben', dCH(q.d) + (q.v?.length ? `, früher auch ${q.v.map(dCH).join(', ')}` : ''), 'ver'], ['Vorhaben', esc(q.a) + (q.c ? ', Projektänderung' : ''), 'calc'], ['Wohnungen', q.w ? fmt(q.w) : 'im Text nicht genannt', q.w ? 'ver' : null], q.frist ? ['Frist im Amtsblatt', dCH(q.frist), 'ver'] : null, q.bh ? ['Bauherrschaft', esc(q.bh), 'ver'] : null, q.z ? ['Bauzone laut Gesuch', esc(q.z), 'ver'] : null, q.parz ? ['Parzelle', esc(q.parz), 'ver'] : null, ['Nummer', esc(q.nr), 'ver']]);
const gesBlk = (a, h = 'Baugesuch an dieser Stelle') => a?.length ? `<section class="blk"><h3>${h}</h3>${a.map(q => `<p>„${esc(q.t)}“</p>${gesKv(q)}${srcBox(gesSrc(q))}`).join('')}</section>` : '';
function openGes(q) {
  if (!q) return; const R = S.R[S.reg], near = R.projects.filter(p => !p.ohneLage).map(p => ({ p, d: distM(q.lon, q.lat, p.lon, p.lat) })).filter(a => a.d < 200).sort((a, b) => a.d - b.d)[0];
  openSite(q.lon, q.lat, q.w ? `Baugesuch, ${q.w} Wohnungen` : 'Baugesuch Mehrfamilienhaus', srcBox(gesSrc(q)) + `<p>„${esc(q.t)}“</p><p class="note">Amtliche Ausschreibung vom ${dCH(q.d)}. Ob das Gesuch bewilligt ist, steht dort nicht. Im Bundesregister gibt es auf dieser Parzelle noch keinen Eintrag.${q.u ? ' <b>Lage nur ungefähr.</b>' : ''}${near ? ` Mögliches Projekt: <button class="btn ghost sm" data-prj="${esc(near.p.id)}">${esc(near.p.name)}</button>` : ''}</p>` + gesKv(q));
}
const wsum = (a, s) => a.reduce((t, q) => t + (s && q.s !== s ? 0 : q.w), 0);
function openBauv(q) {
  const R = S.R[S.reg], near = R.projects.filter(p => !p.ohneLage).map(p => ({ p, d: distM(q.lon, q.lat, p.lon, p.lat) })).filter(a => a.d < 250).sort((a, b) => a.d - b.d)[0];
  openSite(q.lon, q.lat, bauName(q) ? `${bauName(q)}, ${q.w} Wohnungen` : `Bauvorhaben mit ${q.w} Wohnungen`, srcBox(bauSrc(q)) + `<p class="note"><b>${BAUST[q.s][0].toUpperCase() + BAUST[q.s].slice(1)}</b>: ${q.w} Wohnungen in ${q.n} ${q.n === 1 ? 'Gebäude' : 'Gebäuden'}. Quelle: Eidg. Gebäude- und Wohnungsregister (BFS). Gebäude mit gleichem Stand im Abstand bis 60 m sind zusammengefasst.${near ? ` Mögliches Projekt: <button class="btn ghost sm" data-prj="${esc(near.p.id)}">${esc(near.p.name)}</button>` : ''}</p>` + (q.mix?.length ? mixHtml(q) : '') + gesBlk(R.gesReg[q.egid], 'Baugesuch dazu'));
}
/* ---------- Fertige Häuser und bezahlte Preise ---------- */
const STATZH = 'https://datenkatalog.statistik.zh.ch/datasets/3158@statistisches-amt-kanton-zuerich', ODNEU = 'https://data.stadt-zuerich.ch/dataset/bau_hae_preis_stockwerkeigentum_gebaeudealter_od5158';
const zr = t => t.split('-').sort().join(' bis '); // "2025-2023" -> "2023 bis 2025"
const mixN = m => (m || []).reduce((s, x) => s + x[1], 0);
/* übliche Fläche: Mitte über alle Wohnungen, gerechnet aus den Mitten je Zimmerzahl */
const mixM = m => { const L = (m || []).filter(x => x[2]); let n = L.reduce((s, x) => s + x[1], 0) / 2; for (const x of [...L].sort((a, b) => a[2] - b[2])) if ((n -= x[1]) <= 0) return x[2]; return null; };
const mixT = m => (m || []).length ? [...m].sort((a, b) => b[1] - a[1]).slice(0, 3).sort((a, b) => a[0] - b[0]).map(x => `${x[1]} × ${x[0]} Zi.`).join(', ') + (m.length > 3 ? ' …' : '') : '';
function mixHtml(q) {
  if (!q.mix?.length) return '<section class="blk"><h3>Wohnungen</h3><p class="hint">Das Register nennt für dieses Haus keine einzelnen Wohnungen.</p></section>';
  return `<section class="blk"><h3>Wohnungen im Haus</h3><div class="ltab wt gt"><table><thead><tr><th>Zimmer</th><th class="n">Anzahl</th><th class="n">Übliche Fläche</th></tr></thead><tbody>${q.mix.map(x => `<tr><td><b>${x[0]}${x[0] === 7 ? ' und mehr' : ''}</b></td><td class="n">${fmt(x[1])}</td><td class="n">${x[2] ? fmt(x[2]) + ' m²' : '–'}</td></tr>`).join('')}</tbody></table></div><p class="hint">Einzelne Wohnungen laut Bundesregister. Halbe Zimmer zählt es nicht mit, 3 steht also auch für 3,5 Zimmer. Fläche: Mitte je Zimmerzahl.</p></section>`;
}
/* Was in der Gegend bezahlt wurde: Quartier in der Stadt, Gemeinde im Kanton Zürich */
function paidHtml(R, gem, quart, j, kreis) {
  const Z = R.paid?.quartZ || {}, isQ = !!Z[quart]; if (!isQ) quart = Z[kreis] ? kreis : null; // zu wenige Käufe im Quartier: ganzer Kreis
  const g = R.paid?.gem[gem], z = quart && R.paid?.quartZ[quart], n = j && gem === 'Zürich' && R.paid?.neu.find(x => x[0] === j);
  if (!g && !z) return R.key === 'zh' && gem ? `<section class="blk"><h3>Bezahlte Preise</h3><p class="hint">Für ${esc(gem)} habe ich keine offenen Angaben gefunden.</p></section>` : '';
  const l = (t, w) => w ? [t, `${mio(w.m)}<br><small>${w.a ? `die mittlere Hälfte: ${mio(w.a).replace(' Mio.', '')} bis ${mio(w.b)}, ` : ''}${fmt(w.n)} Käufe, ${zr(w.t)}</small>`, 'ver'] : null;
  return `<section class="blk"><h3>Bezahlte Preise ${z ? (isQ ? 'im Quartier ' : 'im ') + esc(quart) : 'in ' + esc(gem)}</h3>${z ? `<div class="ltab wt gt"><table><thead><tr><th>Zimmer</th><th class="n">Käufe</th><th class="n">Preis, Mitte</th><th class="n">CHF/m²</th></tr></thead><tbody>${Object.entries(z).map(([k, v]) => `<tr><td><b>${k}${k === '6' ? ' und mehr' : ''}</b></td><td class="n">${v[0]}</td><td class="n">${mio(v[2])}</td><td class="n"><b>${fmt(v[1])}</b></td></tr>`).join('')}</tbody></table></div><p class="hint">Eigentumswohnungen aller Baujahre, Käufe 2023 bis 2025.</p>` : ''}
  ${kv([l(z ? 'Wohnung, ganze Stadt' : 'Eigentumswohnung', g?.w), z ? null : l('Einfamilienhaus', g?.h), n ? [`Neubau in der Stadt, Käufe ${j}`, `${fmt(n[2])} CHF/m², Mitte ${mio(n[3])}`, 'ver'] : null])}
  <p class="hint">Mittelwerte aus dem Grundbuch, veröffentlicht von ${z ? 'Stadt und Kanton' : `<a href="${STATZH}" target="_blank" rel="noopener">Statistik Kanton Zürich</a>`}. Was für ein bestimmtes Haus bezahlt wurde, ist nicht öffentlich.</p></section>`;
}
let vN = 40, vV = 20, vSort = 'neu';
function renderSold() {
  const R = S.R[S.reg]; if (!R) return; const F = readF(), P = R.paid, D = doneF(R, F).sort((a, b) => vSort === 'neu' ? b.j - a.j || b.w - a.w : b.w - a.w || b.j - a.j), o = S.q.ort, okG = n => !F.gem || n === F.gem;
  const V = R.projects.filter(p => (p.status === 'vergeben' || (p.whg || []).some(w => w.st === 'verkauft' && w.p)) && istKauf(p) && (!F.gem || p.gem === F.gem) && (!F.kreis || p.kreis === F.kreis)).map(p => { const W = (p.whg || []).filter(w => w.p), X = p.status === 'vergeben' ? W : W.filter(w => w.st === 'verkauft'); return { p, n: X.length, v: X.length ? Math.min(...X.map(w => w.p)) : p.preisVon, b: X.length ? Math.max(...X.map(w => w.p)) : p.preisBis, ppm: median(X.map(wppm).filter(Boolean)) }; }).sort((a, b) => !!b.v - !!a.v || (pw(b.p) || 0) - (pw(a.p) || 0));
  const L0 = P?.neu[P.neu.length - 1], G = P ? Object.entries(P.gem).filter(([n, g]) => g.w && okG(n)).sort((a, b) => b[1].w.m - a[1].w.m) : [], kp = (v, t) => `<div class="kpi"><b>${v}</b><span>${t}</span></div>`;
  const seit = (g, y) => { const a = g.y.find(z => z[0] === y); return a ? pct(g.m / a[1] - 1, 0) : '–'; };
  $('soldc').innerHTML = `${subNav('verkauft')}<h2>${esc(o || R.name + ' und Umgebung')}: ${fmt(wsum(D))} fertige Wohnungen seit ${F.fj}</h2>
  <p class="note">Mehrfamilienhäuser ab drei Wohnungen aus dem Bundesregister. Was für eine einzelne Wohnung bezahlt wurde, ist in der Schweiz nicht öffentlich. ${P ? 'Offen sind Mittelwerte je Quartier und Gemeinde, sie stehen unten und bei jedem Haus.' : 'Für Luzern habe ich auch keine offenen Mittelwerte gefunden.'}</p>
  <div class="kpis">${kp(fmt(D.length), 'fertige Überbauungen')}${kp(fmt(mixM(mergeMix(D))) + (mixM(mergeMix(D)) ? ' m²' : ''), 'übliche Wohnungsgrösse')}${L0 && okG('Zürich') ? kp(fmt(L0[2]), `CHF/m² bezahlt für Neubau in der Stadt, ${L0[0]}`) + kp(mio(L0[3]), `Mitte aus ${L0[1]} Neubaukäufen in der Stadt, ${L0[0]}`) : ''}</div>
  <div class="card" style="margin-top:14px"><div class="row" style="align-items:center;justify-content:space-between"><h3 style="margin:0">Fertige Häuser</h3><select id="v_sort" aria-label="Sortieren" style="flex:none;width:auto"><option value="neu" ${vSort === 'neu' ? 'selected' : ''}>Neuste zuerst</option><option value="gross" ${vSort === 'gross' ? 'selected' : ''}>Grösste zuerst</option></select></div>
  <div class="scroll"><table class="stack"><thead><tr><th>Haus</th><th class="n">Baujahr</th><th class="n">Wohnungen</th><th>Aufteilung</th><th class="n">Übliche Fläche</th></tr></thead><tbody>${D.slice(0, vN).map(q => `<tr class="clk" data-done="${R.done.indexOf(q)}"><td><b>${esc(bauName(q) || q.adr)}</b><br><small>${esc((bauName(q) ? q.adr + ', ' : '') + (q.kreis || q.gem))}</small></td><td class="n">${q.j}</td><td class="n">${q.w}</td><td>${mixT(q.mix) || '–'}</td><td class="n">${mixM(q.mix) ? fmt(mixM(q.mix)) + ' m²' : '–'}</td></tr>`).join('')}</tbody></table></div>${D.length > vN ? `<button class="btn ghost" id="v_mehr" style="margin-top:10px">Weitere anzeigen (${fmt(D.length - vN)})</button>` : ''}</div>
  <div class="card" style="margin-top:14px"><h3>Verkaufte Wohnungen in Neubauprojekten <small>zuletzt verlangte Preise</small></h3>${V.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Projekt</th><th>Stand</th><th class="n">Letzter Preis</th><th class="n">CHF/m²</th></tr></thead><tbody>${V.slice(0, vV).map(({ p, n, v, b, ppm }) => `<tr class="clk" data-prj="${esc(p.id)}"><td><b>${esc(p.name)}</b><br><small>${esc(p.kreis || p.gem || '')}${pw(p) ? ', ' + fmt(pw(p)) + ' Wohnungen' : ''}</small></td><td>${p.status === 'vergeben' ? 'alles vergeben' : n + ' verkauft mit bekanntem Preis'}</td><td class="n${v ? '' : ' hm'}">${v ? b > v ? `${mio(v).replace(' Mio.', '')} bis ${mio(b)}` : mio(v) : '–'}</td><td class="n${ppm ? '' : ' hm'}">${ppm ? fmt(ppm) : '–'}</td></tr>`).join('')}</tbody></table></div>${V.length > vV ? `<button class="btn ghost" id="v_mehr2" style="margin-top:10px">Weitere anzeigen (${fmt(V.length - vV)})</button>` : ''}<p class="hint">Preise aus den Preislisten der Anbieter. Der bezahlte Preis kann abweichen. ${V.filter(x => x.v).length} von ${V.length} Projekten nennen Preise.</p>` : '<p class="hint">Hier kenne ich kein Projekt mit verkauften Wohnungen.</p>'}</div>
  ${P && okG('Zürich') ? `<div class="grid2" style="margin-top:14px"><div class="card"><h3>Bezahlt für Neubau in der Stadt Zürich <small>CHF/m² je Jahr (Zahl der Käufe)</small></h3>${barsHtml(P.neu.filter(x => x[2]).slice(-10).map(x => ({ k: String(x[0]), v: x[2], n: x[1] })))}<p class="hint">Wohnungen, die höchstens ein Jahr alt sind. Quelle: <a href="${ODNEU}" target="_blank" rel="noopener">Stadt Zürich</a>.</p></div>
  <div class="card"><h3>Neubauwohnungen nach Grösse <small>Stadt Zürich, Käufe 2023 bis 2025</small></h3><div class="ltab wt gt"><table><thead><tr><th>Zimmer</th><th class="n">Käufe</th><th class="n">Preis, Mitte</th><th class="n">CHF/m²</th></tr></thead><tbody>${Object.entries(P.neuZ).map(([k, v]) => `<tr><td><b>${k}${k === '6' ? ' und mehr' : ''}</b></td><td class="n">${v[0]}</td><td class="n">${mio(v[2])}</td><td class="n"><b>${fmt(v[1])}</b></td></tr>`).join('')}</tbody></table></div><p class="hint">Jahreswerte, gewichtet mit der Zahl der Käufe.</p></div></div>` : ''}
  ${G.length ? `<div class="card" style="margin-top:14px"><h3>Bezahlte Preise je Gemeinde <small>Mitte aller Käufe, alle Baujahre</small></h3><div class="scroll"><table class="stack"><thead><tr><th>Gemeinde</th><th class="n">Wohnung</th><th class="n">Seit 2015</th><th class="n">Käufe</th><th class="n">Zeitraum</th><th class="n">Einfamilienhaus</th></tr></thead><tbody>${G.map(([n, g]) => `<tr><td><b>${esc(n)}</b></td><td class="n">${mio(g.w.m)}</td><td class="n">${seit(g.w, 2015)}</td><td class="n">${fmt(g.w.n)}</td><td class="n">${zr(g.w.t)}</td><td class="n">${g.h ? mio(g.h.m) : '–'}</td></tr>`).join('')}</tbody></table></div><p class="hint">Ganze Preise, nicht pro m². Bei wenigen Käufen fasst der Kanton drei oder fünf Jahre zusammen. Quelle: <a href="${STATZH}" target="_blank" rel="noopener">Statistik Kanton Zürich</a>. Gemeinden in anderen Kantonen fehlen.</p></div>` : ''}`;
  const su = $('soldc').querySelector('.sub'), cu = su.querySelector('[aria-current]'); su.scrollLeft = cu.offsetLeft - su.offsetLeft - 60;
  $('v_sort').onchange = e => { vSort = e.target.value; vN = 40; renderSold(); };
  if ($('v_mehr2')) $('v_mehr2').onclick = () => { vV += 60; renderSold(); };
  if ($('v_mehr')) $('v_mehr').onclick = () => { vN += 60; renderSold(); };
}
const mergeMix = D => D.flatMap(q => q.mix || []);
function openDone(q) {
  if (!q) return; const R = S.R[S.reg], near = R.projects.find(p => p.reg?.egid === q.egid);
  openSite(q.lon, q.lat, bauName(q) ? `${bauName(q)}, ${q.w} Wohnungen` : `Neubau ${q.j}, ${q.w} Wohnungen`, srcBox(bauSrc(q)) + `<p class="note"><b>Fertig, Baujahr ${q.j}</b>: ${q.w} Wohnungen in ${q.n} ${q.n === 1 ? 'Mehrfamilienhaus' : 'Mehrfamilienhäusern'}${q.f ? ', bis ' + q.f + ' Geschosse' : ''}. Quelle: Eidg. Gebäude- und Wohnungsregister (BFS). Häuser mit gleichem Baujahr im Abstand bis 60 m sind zusammengefasst.${near ? ` Projekt: <button class="btn ghost sm" data-prj="${esc(near.id)}">${esc(near.name)}</button>` : ''}</p>` + mixHtml(q) + paidHtml(R, q.gem, quartOf(R, q.lon, q.lat)?.n, q.j, q.kreis) + gesBlk(R.gesReg[q.egid], 'Baugesuch dazu'));
}
function pipeAreaHtml(R, test) {
  const pr = FP.filter(p => !p.ohneLage && test(p)), bv = R.bau.filter(test), dn = R.done.filter(test);
  return `<section class="blk"><h3>Neubau im Gebiet</h3>${kv([['Neubauprojekte', String(pr.length), 'ver'], ['Wohnungen im Bau', fmt(wsum(bv, 3)), 'ver'], ['Wohnungen bewilligt', fmt(wsum(bv, 2)), 'ver'], ['Wohnungen projektiert', fmt(wsum(bv, 1)), 'ver'], ['Fertig seit 2020', `${fmt(wsum(dn))} Wohnungen in ${dn.length} Überbauungen`, 'ver']])}
  <p class="hint">Wohnungszahlen aus dem Gebäuderegister des Bundes.</p>
  ${pr.length ? '<table><tbody>' + pr.map(p => `<tr class="clk" data-prj="${esc(p.id)}"><td><b>${esc(p.name)}</b><br><small>${esc(PSTAT[p.status])}, ${esc(p.fertig)}</small></td><td class="n">${pw(p) ? fmt(pw(p)) + ' Whg.' : '–'}</td></tr>`).join('') + '</tbody></table>' : ''}</section>`;
}
function openInfra(p) {
  if (!p) return; S.sel = null;
  openPanel(p.name, `${esc(p.art)}, ${esc(ISTAT[p.stand])}`, `<p>${esc(p.text)}</p>${kv([['In Betrieb', 'um ' + p.jahr, 'ver'], ['Stand', esc(ISTAT[p.stand]), 'ver'], ['Einflussbereich im Modell', fmt(p.radius) + ' m, auslaufend bis ' + fmt(p.radius * 2) + ' m', null]])}<section class="blk"><h3>Quellen</h3><ul class="ql">${p.quellen.map(q => `<li><a href="${esc(q.u)}" target="_blank" rel="noopener">${esc(q.t)}</a></li>`).join('')}</ul><p class="hint">Stand der Websuche vom 22. Dezember 2026.</p></section>`);
}
function openConstr(q, ll) {
  const art = { bau: 'Baustelle', brache: 'Brache', andere: 'Baustelle, laut Name kein Wohnungsbau' }[q.k];
  openSite(ll.lng, ll.lat, q.n || art, `<p class="note"><b>${art}</b>, ${fmt(q.m2)} m² Fläche. Quelle: OpenStreetMap. Was gebaut wird, steht dort meist nicht. Fertige Bauten können noch als Baustelle eingetragen sein.</p>`);
}
function gesDash(R, F) {
  const A = gesF(R, F), row = q => `<tr class="clk" data-ges="${R.ges.indexOf(q)}"><td><b>${esc(gesAdr(q))}</b><br><small>${esc((q.kreis ? q.kreis + ', ' : '') + q.gem)}, ${esc(q.a)}</small></td><td>${dCH(q.d)}</td><td class="n">${q.w || '–'}</td></tr>`;
  const T = (h, a) => `<div class="card"><h3>${h}</h3><div class="scroll"><table class="stack"><thead><tr><th>Ort</th><th>Ausgeschrieben</th><th class="n">Wohnungen</th></tr></thead><tbody>${a.map(row).join('')}</tbody></table></div></div>`;
  return `<h2 style="margin-top:22px">${fmt(A.length)} weitere Baugesuche für Mehrfamilienhäuser</h2><p class="note">Ausgeschrieben im Amtsblatt des Kantons Zürich, 2024 bis ${dCH(R.gesStand)}. Diese Vorhaben fehlen im Bundesregister noch und sind oben nicht mitgezählt. ${fmt(A.filter(q => q.w).length)} Gesuche nennen die Zahl der Wohnungen, zusammen ${fmt(wsum(A))}. Ob sie bewilligt sind, steht dort nicht.</p>
  <div class="grid2">${T('Grösste Baugesuche', [...A].filter(q => q.w).sort((a, b) => b.w - a.w).slice(0, 15))}${T('Neuste Baugesuche', A.slice(0, 15))}</div>`;
}
function renderPipe() {
  const R = S.R[S.reg]; if (!R) return;
  const F = readF(), P = [...FP].sort((a, b) => (a.jahr || 9999) - (b.jahr || 9999)), B = bauF(R, F), tot = wsum(B), okA = k => { const kr = /^Kreis /.test(k); return (!F.kreis || k === F.kreis) && (!F.gem || k === F.gem || (kr && F.gem === 'Zürich')); };
  const keys = Object.keys(R.bestand).filter(okA), best = keys.reduce((s, k) => s + (R.bestand[k] || 0), 0), Y = []; for (let y = 2012; y <= 2026; y++) Y.push([y, keys.reduce((s, k) => s + (R.fert[k]?.[y] || 0), 0)]);
  const my = Math.max(1, ...Y.map(z => z[1])), rows = keys.map(k => { const b = B.filter(q => (q.kreis || q.gem) === k); return { k, a: [1, 2, 3].map(z => wsum(b, z)), t: wsum(b), q: wsum(b) / R.bestand[k], f5: fertRate(R, k), pot: areaPot(R, k) }; }).sort((a, b) => b.t - a.t);
  const mx = Math.max(1, ...rows.map(r => r.t));
  $('pipec').innerHTML = `${subNav('pipeline')}<h2>${esc(R.name)}: ${fmt(tot)} neue Wohnungen gemeldet, ${fmt(wsum(B, 3))} davon im Bau</h2>
  <p class="note">Amtliche Meldungen der Gemeinden im Eidg. Gebäude- und Wohnungsregister, Stand 22. Dezember 2026. Sie folgen den Filtern Ort, Bereich und Fläche. Einzelne Einträge können veraltet sein. Abbrüche sind nicht abgezogen.${F.mfh ? ' Gezählt sind nur Mehrfamilienhäuser.' : ''}</p>
  <div class="kpis"><div class="kpi"><b>${fmt(wsum(B, 1))}</b><span>Wohnungen projektiert</span></div><div class="kpi"><b>${fmt(wsum(B, 2))}</b><span>Wohnungen bewilligt</span></div><div class="kpi"><b>${fmt(wsum(B, 3))}</b><span>Wohnungen im Bau</span></div><div class="kpi"><b>${fmt(wsum(doneF(R, F)))}</b><span>Wohnungen fertig seit ${F.fj}</span></div><div class="kpi"><b>${(tot / best * 100).toFixed(1).replace('.', ',')} %</b><span>des heutigen Bestands</span></div></div>
  <div class="grid2"><div class="card"><h3>Wo künftig Angebot entsteht <small>Wohnungen</small></h3><div class="lgd">${[3, 2, 1].map(k => `<span><i style="background:${BAUCOL[k]}"></i>${BAUST[k]}</span>`).join('')}</div>
   <div class="bars wide" style="margin-top:8px">${rows.slice(0, 16).map(r => `<div class="bar" title="${esc(r.k)}: ${r.a[2]} im Bau, ${r.a[1]} bewilligt, ${r.a[0]} projektiert"><span>${esc(r.k)}</span><span class="stk" style="width:${Math.max(1, r.t / mx * 100)}%">${[3, 2, 1].map(k => r.a[k - 1] ? `<i style="flex:${r.a[k - 1]};background:${BAUCOL[k]}"></i>` : '').join('')}</span><em>${fmt(r.t)}</em></div>`).join('')}</div></div>
  <div class="card"><h3>Fertiggestellte Wohnungen je Jahr</h3><div class="ybars">${Y.map(([y, v]) => `<div class="ycol" title="${y}: ${fmt(v)} Wohnungen"><em>${v >= my * 0.98 || y === 2025 ? fmt(v) : ''}</em><div class="yst" style="height:${v / my * 150}px"><i class="s1" style="flex:1;${y === 2026 ? 'opacity:.45' : ''}"></i></div><span>${String(y).slice(2)}</span></div>`).join('')}</div><p class="hint">Nach Baujahr der heute bestehenden Gebäude. 2026 ist noch unvollständig.</p></div></div>
  <div class="card" style="margin-top:14px"><h3>Gebiete im Vergleich</h3><div class="scroll"><table class="stack"><thead><tr><th>Gebiet</th><th class="n">Im Bau</th><th class="n">Bewilligt</th><th class="n">Projektiert</th><th class="n">Anteil Bestand</th><th class="n">Neu 2021–25</th><th class="n">Potenzial</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.k)}</td><td class="n">${fmt(r.a[2])}</td><td class="n">${fmt(r.a[1])}</td><td class="n">${fmt(r.a[0])}</td><td class="n">${(r.q * 100).toFixed(1).replace('.', ',')} %</td><td class="n">${(r.f5 * 100).toFixed(1).replace('.', ',')} %</td><td class="n">${r.pot ?? '–'}</td></tr>`).join('')}</tbody></table></div><p class="hint">Neu 2021–25: fertiggestellte Wohnungen im Verhältnis zum Bestand. Potenzial: 0 bis 100, Mittel über bis zu 12 Wohnadressen.</p></div>
  <div class="card" style="margin-top:14px"><h3>Grösste laufende Bauvorhaben</h3><div class="scroll"><table class="stack"><thead><tr><th>Ort</th><th>Stand</th><th class="n">Wohnungen</th><th class="n">Gebäude</th></tr></thead><tbody>${[...B].sort((a, b) => b.w - a.w).slice(0, 20).map(q => `<tr class="clk" data-bau="${R.bau.indexOf(q)}"><td><b>${esc(q.adr || '')}</b><br><small>${esc((q.kreis ? q.kreis + ', ' : '') + q.gem)}</small></td><td>${BAUST[q.s]}</td><td class="n">${q.w}</td><td class="n">${q.n}</td></tr>`).join('')}</tbody></table></div></div>
  ${R.ges.length ? gesDash(R, F) : ''}
  <div class="card" style="margin-top:14px"><h3>Grösste fertige Überbauungen seit ${F.fj}</h3><div class="scroll"><table class="stack"><thead><tr><th>Ort</th><th class="n">Baujahr</th><th class="n">Wohnungen</th><th class="n">Gebäude</th></tr></thead><tbody>${doneF(R, F).sort((a, b) => b.w - a.w).slice(0, 20).map(q => `<tr class="clk" data-done="${R.done.indexOf(q)}"><td><b>${esc(q.adr)}</b><br><small>${esc((q.kreis ? q.kreis + ', ' : '') + q.gem)}</small></td><td class="n">${q.j}</td><td class="n">${q.w}</td><td class="n">${q.n}</td></tr>`).join('')}</tbody></table></div></div>
  <div class="grid2" style="margin-top:14px"><div class="card"><h3>Grösste Projekte mit Namen <small>25 von ${P.length}, alle stehen in der <a href="#liste">Tabelle</a></small></h3><table><tbody>${[...P].sort((a, b) => (pw(b) || 0) - (pw(a) || 0)).slice(0, 25).map(p => `<tr class="clk" data-prj="${esc(p.id)}"><td><b>${esc(p.name)}</b><br><small>${esc(PSTAT[p.status])}, ${esc(p.kreis || p.gem || '')}, Bezug: ${esc(p.fertig)}</small></td><td class="n">${pw(p) ? fmt(pw(p)) + ' Whg.' : '–'}</td></tr>`).join('')}</tbody></table></div>
  <div class="card"><h3>Infrastrukturprojekte</h3><table><tbody>${R.infra.map(p => `<tr class="clk" data-infra="${p.id}"><td><b>${esc(p.name)}</b><br><small>${esc(ISTAT[p.stand])}. ${esc(p.text)}</small></td><td class="n">${p.jahr}</td></tr>`).join('')}</tbody></table></div></div>`;
}
const subNav = v => `<nav class="sub" aria-label="Zahlen"><a href="#dashboard" ${v === 'dashboard' ? 'aria-current="page"' : ''}>Preise und Projekte</a><a href="#pipeline" ${v === 'pipeline' ? 'aria-current="page"' : ''}>Bautätigkeit</a><a href="#verkauft" ${v === 'verkauft' ? 'aria-current="page"' : ''}>Fertig und verkauft</a><a href="#daten">Daten</a></nav>`;
const fertRate = (R, k) => { let n = 0; for (let y = 2021; y <= 2025; y++) n += R.fert[k]?.[y] || 0; return R.bestand[k] ? n / R.bestand[k] : 0; };

/* ---------- Parzellen (amtliche Vermessung Kanton Zürich) und Gebäuderegister, kachelweise ---------- */
async function tile(R, i, j) {
  const k = i + '_' + j; R.tiles = R.tiles || {};
  if (!R.parzSet) R.parzSet = new Set(R.parz);
  if (!R.parzSet.has(k)) return null;
  // vier Kacheln liegen zusammen in einer Datei
  const B = R.pzB ||= {}, bk = (i >> 1) + '_' + (j >> 1);
  return R.tiles[k] || (R.tiles[k] = (B[bk] ||= fetch(BASE + `data/pz/${R.key}_${bk}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { delete B[bk]; throw e; })).then(b => {
    const t = b[k];
    t.p = t.p.map(p => { const z = R.zonen[p[2]], vk = p[8] || 0, ring = decLine6(p[7], R.origin); ring.push(ring[0]);
      // Dichte gegenüber dem Median bebauter Parzellen derselben Zone; nur Wohn- und Mischzonen
      const d = z && !vk && (z[2] === 'W' || z[2] === 'M') && z[8] && p[1] >= 300 ? p[4] / p[1] / z[8] : null;
      return { nr: p[0], m2: p[1], z, gf: p[4], ga: p[3], w: p[5], bj: p[6], ring, r: d, vk }; });
    return t;
  }).catch(e => { delete R.tiles[k]; console.warn('Kachel', k, e); return null; }));
}
/* Gebäude, kleine Strassen und Wiesen liegen in 4-km-Kacheln und laden erst beim Hineinzoomen */
let feinKey = '';
function feinTile(R, k) {
  return (R.feinT ||= {})[k] ||= getJSON(`data/fein/${R.key}_${k}.json`, 'Gebäude werden geladen').then(t => {
    const o = R.origin, n0 = R.fein.indexOf(k) * 20000, F = (g, p, id) => ({ type: 'Feature', id, geometry: g, properties: p });
    return {
      b: t.b.map((r, i) => F({ type: 'MultiPolygon', coordinates: (typeof r[0][0][0] === 'number' ? [r[0]] : r[0]).map(p => p.map(c => decLine(c, o))) }, { h: r[1] || (r[2] ? r[2] * 3 : 8), fl: r[2], hs: r[1] ? 1 : 0, cl: r[3], m2: r[4] }, n0 + i + 1)),
      r: t.r.map(r => F(decGeom('l', r[0], o), { n: r[1], r: r[2] })), g: t.g.map(r => F(decGeom(r[2], r[0], o), { k: r[1] }))
    };
  }).catch(e => { delete R.feinT[k]; console.warn('Kachel', k, e); return null; });
}
async function loadFein() {
  const R = S.R[S.reg]; if (!R?.fein || !map?.getSource('bld') || map.getZoom() < 12.7) return;
  const b = map.getBounds(), [x0, y0] = toXY(R, b.getWest(), b.getSouth()), [x1, y1] = toXY(R, b.getEast(), b.getNorth()), ks = [];
  for (let i = Math.floor(x0 / 4000); i <= Math.floor(x1 / 4000); i++) for (let j = Math.floor(y0 / 4000); j <= Math.floor(y1 / 4000); j++) if (R.fein.includes(i + '_' + j)) ks.push(i + '_' + j);
  const key = S.reg + ks.join(';'), src = map.getSource('bld'); if (key === feinKey && src._ok) return; feinKey = key;
  const T = (await Promise.all(ks.slice(0, 20).map(k => feinTile(R, k)))).filter(Boolean); $('load').hidden = true;
  if (feinKey !== key || map?.getSource('bld') !== src) return;
  src.setData(FC(T.flatMap(t => t.b))); map.getSource('roadf').setData(FC(T.flatMap(t => t.r))); map.getSource('greenf').setData(FC(T.flatMap(t => t.g))); src._ok = true;
}
let parzKey = '';
async function loadParz() {
  const R = S.R[S.reg]; if (!R?.parzellen || !map?.getSource('parz') || !(L.parz || L.res) || map.getZoom() < 14.4) return;
  const b = map.getBounds(), [x0, y0] = toXY(R, b.getWest(), b.getSouth()), [x1, y1] = toXY(R, b.getEast(), b.getNorth()), ks = [];
  for (let i = Math.floor(x0 / 2000); i <= Math.floor(x1 / 2000); i++) for (let j = Math.floor(y0 / 2000); j <= Math.floor(y1 / 2000); j++) ks.push([i, j]);
  const key = S.reg + ks.join(';'); if (key === parzKey && map.getSource('parz')._ok) return; parzKey = key;
  const ts = (await Promise.all(ks.slice(0, 16).map(k => tile(R, ...k)))).filter(Boolean);
  if (parzKey !== key || !map.getSource('parz')) return;
  map.getSource('parz').setData(FC(ts.flatMap(t => t.p.map(p => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [p.ring] }, properties: p.r == null ? {} : { r: p.r } }))))); map.getSource('parz')._ok = true;
}
async function parzAt(R, lon, lat) {
  const [x, y] = toXY(R, lon, lat), i = Math.floor(x / 2000), j = Math.floor(y / 2000), out = { p: null, g: [] };
  // die Kachel richtet sich nach dem Mittelpunkt der Parzelle, darum auch Nachbarkacheln prüfen
  const ts = (await Promise.all([[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]].map(([a, b]) => tile(R, i + a, j + b)))).filter(Boolean);
  for (const t of ts) { const p = t.p.find(q => inPoly([lon, lat], q.ring)); if (p) { out.p = p; break; } }
  for (const t of ts) for (const g of t.g) { const gl = R.origin[0] + g[0] / 1e5, gb = R.origin[1] + g[1] / 1e5; const d = distM(lon, lat, gl, gb); if (out.p ? d < 400 && inPoly([gl, gb], out.p.ring) : d < 25) out.g.push({ d, bj: g[2], w: g[3], fl: g[4], m2: g[5], k: g[6] }); }
  out.g.sort((a, b) => out.p ? b.m2 - a.m2 : a.d - b.d);
  return out;
}
const GKL = { 1110: 'Einfamilienhaus', 1121: 'Zweifamilienhaus', 1122: 'Mehrfamilienhaus', 1130: 'Wohnheim', 1220: 'Bürogebäude', 1230: 'Handel', 1211: 'Hotel', 1242: 'Garage', 1251: 'Industrie', 1252: 'Lager', 1263: 'Schule', 1274: 'Nebengebäude' };
async function parzBox(R, lon, lat) {
  const el = $('parzbox'); if (!el) return; el.innerHTML = '<p class="hint">Amtliche Daten werden geladen</p>';
  const { p, g } = await parzAt(R, lon, lat); if (!el.isConnected) return;
  map?.getSource('parzhl')?.setData(FC(p ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [p.ring] }, properties: {} }] : []));
  let h = '';
  if (p) {
    const z = p.z, dens = p.gf / p.m2, res = p.r != null && p.r < 1 ? (z[8] - dens) * p.m2 : 0;
    h += `<section class="blk"><h3>Parzelle ${esc(p.nr)}</h3><div class="row"><div><div class="hint" style="margin:0">Grundstück</div><div class="big">${fmt(p.m2)} m²</div></div><div><div class="hint" style="margin:0">Wohnungen</div><div class="big">${p.w || '–'}</div></div></div>
    ${kv([['Bauzone', z ? `${esc(z[0])}<br><small>${esc(z[1])}</small>` : 'nicht gefunden', z ? 'ver' : null], ['Zonenregeln', z ? [z[6] ? 'max. ' + z[6] + ' Vollgeschosse' : '', z[3] ? 'Ausnützung ' + z[3] + ' %' : '', z[4] ? 'Baumasse ' + String(z[4]).replace('.', ',') : '', z[5] ? 'Überbauung ' + z[5] + ' %' : ''].filter(Boolean).join(', ') || 'keine Ziffer erfasst' : '–', z ? 'ver' : null],
      ['Bebaute Fläche', p.ga ? fmt(p.ga) + ' m² (' + fmt(p.ga / p.m2 * 100) + ' %)' : p.vk === 2 ? 'noch kein fertiges Gebäude' : 'unbebaut', 'ver'], ['Geschossfläche', p.gf ? '≈ ' + fmt(p.gf) + ' m²' : '–', p.gf ? 'est' : null],
      ['Dichte gegenüber gleicher Zone', p.vk ? ['', 'Strasse, Gleis oder schmaler Streifen', 'kein Vergleich, Bauvorhaben gemeldet'][p.vk] : p.r == null ? 'kein Vergleich möglich' : fmt(p.r * 100) + ' % des Üblichen', p.vk ? 'est' : p.r == null ? null : 'calc'], p.r != null ? ['Mögliche Reserve', res > 50 ? '≈ ' + fmt(res) + ' m² Geschossfläche' : 'keine erkennbar', 'est'] : null])}
    ${p.r == null ? '' : `<p class="hint">Die Reserve vergleicht nur mit der mittleren Dichte von ${z?.[9] || 0} bebauten Parzellen derselben Zone. Das ist kein Baurecht. Grenzabstände, Denkmalschutz, Gestaltungspläne und Dienstbarkeiten muss die Gemeinde klären.</p>`}</section>`;
  }
  if (g.length) h += `<section class="blk"><h3>Gebäude laut Register</h3><table><thead><tr><th>Art</th><th class="n">Baujahr</th><th class="n">Geschosse</th><th class="n">Wohnungen</th></tr></thead><tbody>${g.slice(0, 6).map(q => `<tr><td>${GKL[q.k] || 'anderes Gebäude'}<br><small>${fmt(q.m2)} m² Grundfläche</small></td><td class="n">${q.bj || '–'}</td><td class="n">${q.fl || '–'}</td><td class="n">${q.w || '–'}</td></tr>`).join('')}</tbody></table>${g.length > 6 ? `<p class="hint">und ${g.length - 6} weitere</p>` : ''}<p class="hint">Quelle: BFS, Eidg. Gebäude- und Wohnungsregister.</p></section>`;
  h += `<p class="hint"><a href="${geoLink(lon, lat, 'ch.kantone.cadastralwebmap-farbe')}" target="_blank" rel="noopener">Parzelle beim Bund prüfen (map.geo.admin.ch)</a></p>`;
  if (R.parzellen && !p) h += '<p class="hint">Zu dieser Stelle habe ich keine Parzelle. Die amtlichen Daten gelten nur für den Kanton Zürich, und ausserhalb der Stadt und ihrer Nachbarn nur für Bauzonen.</p>';
  if (!R.parzellen) h += '<p class="hint">Parzellengrenzen: Der Kanton Luzern gibt sie nur mit Freigabe und gegen Gebühr ab (100 Franken pro Hektare im Baugebiet).</p>';
  el.innerHTML = h;
}

/* ---------- Entwicklungspotenzial ----------
   Vier Bausteine, je 0–100, Gewichte 3/3/2/2. Bausteine ohne Daten zählen nicht mit.
   Neubauaktivität: Rang gegenüber 200 Wohnadressen; Bevölkerung: 25 % in zehn Jahren = 100; Angebot: 10 % des Bestands in fünf Jahren = 100. */
const ISTAT = { in_bau: 'im Bau', beschlossen: 'beschlossen, noch nicht im Bau', geplant: 'geplant' };
const ISTF = { in_bau: 1, beschlossen: 0.8, geplant: 0.4 };
const actv = (R, lon, lat) => R.bau.reduce((s, q) => { const d = distM(lon, lat, q.lon, q.lat); return d < 2000 ? s + q.w * (1 - d / 2000) : s; }, 0);
const rankIn = (ref, v) => v <= 0 ? 0 : ref.filter(z => z < v).length / ref.length * 100;
function potential(R, lon, lat, loc) {
  if (!R.actRef) { R.actRef = R.ref.alle.map(q => actv(R, q[0], q[1])); }
  const out = [], near = R.bau.filter(q => distM(lon, lat, q.lon, q.lat) < 2000), key = loc?.kreis || loc?.gem;
  out.push({ k: 'Neubauaktivität', w: 3, s: rankIn(R.actRef, actv(R, lon, lat)), t: `${fmt(wsum(near))} gemeldete Wohnungen in 2 km, davon ${fmt(wsum(near, 3))} im Bau. Mehr als an ${fmt(rankIn(R.actRef, actv(R, lon, lat)))} % der Vergleichsorte` });
  let b = null; for (const p of R.infra) for (const c of p.pts) { const d = distM(lon, lat, c[0], c[1]), f = d <= p.radius ? 1 : Math.max(0, 2 - d / p.radius); const v = 100 * f * ISTF[p.stand] * Math.max(0.2, 1 - Math.max(0, p.jahr - 2026) / 30); if (v > (b?.s || 0)) b = { s: v, p, d }; }
  out.push({ k: 'Infrastrukturprojekte', w: 3, s: b?.s || 0, t: b ? `${b.p.name}, ${ISTAT[b.p.stand]}, um ${b.p.jahr}, ${fmt(b.d)} m entfernt` : 'keines der erfassten Projekte in Reichweite' });
  const g = R.gemInfo[loc?.gem];
  out.push(g?.grow != null ? { k: 'Bevölkerungswachstum', w: 2, s: Math.max(0, Math.min(100, g.grow * 400)), t: `${loc.gem}: ${pct(g.grow)} von 2015 bis 2025, auf ${fmt(g.pop)} Personen` } : { k: 'Bevölkerungswachstum', w: 2, s: null, t: 'keine Daten' });
  out.push(key && R.bestand[key] ? { k: 'Angebotsentwicklung', w: 2, s: Math.min(100, fertRate(R, key) * 1000), t: `${key}: 2021 bis 2025 fertiggestellte Wohnungen entsprechen ${(fertRate(R, key) * 100).toFixed(1).replace('.', ',')} % des Bestands` } : { k: 'Angebotsentwicklung', w: 2, s: null, t: 'keine Daten' });
  const use = out.filter(q => q.s != null), W = use.reduce((s, q) => s + q.w, 0);
  return { parts: out, n: use.length, score: use.length >= 2 ? Math.round(use.reduce((s, q) => s + q.w * q.s, 0) / W) : null };
}
function areaPot(R, k) {
  R.potA = R.potA || {}; if (k in R.potA) return R.potA[k];
  const loc = /^Kreis /.test(k) ? { kreis: k, gem: 'Zürich' } : { gem: k }, v = (R.ref.gebiet[k] || []).map(q => potential(R, q[0], q[1], loc).score).filter(z => z != null);
  return R.potA[k] = v.length >= 3 ? Math.round(mean(v)) : null;
}
function potHtml(R, lon, lat, loc) {
  const p = potential(R, lon, lat, loc);
  return `<section class="blk"><h3>Entwicklungspotenzial</h3><div class="row" style="align-items:center;gap:12px"><span class="score" style="flex:none;background:var(--ink);color:var(--bg)">${p.score ?? '–'}</span><div class="hint" style="margin:0">von 100, aus ${p.n} von 4 Bausteinen. Zeigt, wie viel sich hier bewegt, nicht ob Preise steigen. Viel Neubau kann Mieten und Preise auch bremsen.</div></div>
  <div class="bars wide">${p.parts.map(q => `<div class="bar"${q.s == null ? ' style="opacity:.6"' : ''}><span>${esc(q.k)}</span><span><b style="width:${Math.round(q.s || 0)}%"></b></span><em>${q.s == null ? 'fehlt' : Math.round(q.s)}</em></div><p class="hint" style="margin:-3px 0 4px">${esc(q.t)}</p>`).join('')}</div></section>`;
}

/* ---------- Suche ---------- */
// Adressdatei: Hausnummern und Koordinaten als Abstand zum vorigen Eintrag (tools/adr.py)
function decAdr([s, plz, ort, h, c]) { let x = 0, y = 0, l = 0; return [s, plz, ort, h.split(' ').map((a, i) => { x += c[2 * i]; y += c[2 * i + 1]; return [a[0] === "'" ? a.slice(1) : String(l += +a), x, y]; })]; }
async function ensureAdr(R) {
  if (R.adr) return;
  if (!R.adrP) R.adrP = getJSON(`data/${R.key}_adr.json`, 'Adressen werden geladen').then(a => {
    R.adr = a.map(decAdr); R.adrGrid = new Grid(100);
    for (const [s, plz, ort, nums] of R.adr) for (const [n, x, y] of nums) { const lon = R.origin[0] + x / 1e5, lat = R.origin[1] + y / 1e5; const [mx, my] = toXY(R, lon, lat); R.adrGrid.add(mx, my, { s: `${s} ${n}, ${plz} ${ort}`.replace(/\s+,/, ','), lon, lat }); }
  });
  await R.adrP; $('load').hidden = true;
}
const norm = s => s.toLowerCase().replace(/str\.?(\s|$)/g, 'strasse$1').replace(/ß/g, 'ss').trim();
function search(qs) {
  const R = S.R[S.reg]; if (!R) return [];
  const q = norm(qs); if (q.length < 2) return [];
  const out = [];
  const m = q.match(/^(.*?)\s+(\d+[a-z]?)\b\s*(\d{4})?/);
  if (R.adr) {
    const st = m ? m[1] : q;
    for (const [s, plz, ort, nums] of R.adr) {
      if (!norm(s).startsWith(st)) continue;
      if (m && m[3] && plz !== m[3]) continue;
      if (m) { const h = nums.find(n => n[0].toLowerCase() === m[2]); if (h) out.push({ t: `${s} ${h[0]}`, s: `${plz} ${ort} · Adresse`, lon: R.origin[0] + h[1] / 1e5, lat: R.origin[1] + h[2] / 1e5, k: 'adr' }); else { const nn = nums.filter(n => parseInt(n[0])).sort((a, b) => Math.abs(parseInt(a[0]) - parseInt(m[2])) - Math.abs(parseInt(b[0]) - parseInt(m[2])))[0] || nums[0]; out.push({ t: `${s} ${nn[0]}`, s: `${plz} ${ort} · nächste bekannte Hausnummer`, lon: R.origin[0] + nn[1] / 1e5, lat: R.origin[1] + nn[2] / 1e5, k: 'adr' }); } }
      else { const h = nums[nums.length >> 1]; out.push({ t: s, s: `${plz} ${ort} · Strasse (${nums.length} Adressen)`, lon: R.origin[0] + h[1] / 1e5, lat: R.origin[1] + h[2] / 1e5, k: 'adr' }); }
      if (out.length > 8) break;
    }
  }
  for (const f of R.fc.lbl.features) if (norm(f.properties.n).includes(q)) out.unshift({ t: f.properties.n, s: f.properties.k === 'gem' ? 'Gemeinde' : 'Stadtkreis', lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], k: 'area', z: f.properties.k === 'gem' ? 13 : 14 });
  for (const p of R.projects) if (norm(p.name).includes(q)) out.unshift({ t: p.name, s: 'Neubauprojekt · ' + (PSTAT[p.status] || ''), lon: p.lon, lat: p.lat, z: p.ohneLage ? 12.5 : 16, k: 'prj', id: p.id });
  let np = 0;
  for (const p of R.poi) { if (np > 5) break; if (p.n && (p.g === 'bahn' || p.g === 'oev' || p.g === 'schule' || p.g === 'einkauf') && norm(p.n).includes(q)) { out.push({ t: p.n, s: POIG.find(g => g[0] === p.g)[1], lon: p.lon, lat: p.lat, k: 'poi' }); np++; } }
  for (const x of R.listings) if (x.id.toLowerCase() === q) out.unshift({ t: x.adresse, s: 'Inserat ' + x.id, lon: x.lon, lat: x.lat, k: 'lst', id: x.id });
  return out.slice(0, 12);
}
let qResults = [];
function showResults() {
  const r = qResults;
  $('qres').style.display = r.length ? 'block' : 'none';
  $('qres').innerHTML = r.map((x, i) => `<button data-i="${i}" role="option">${esc(x.t)}<small>${esc(x.s)}</small></button>`).join('');
}
function goResult(x) {
  $('qres').style.display = 'none';
  if (S.view !== 'karte') location.hash = 'karte'; S.back = null;
  if (x.k === 'area') { qSet({ ort: x.t }); $('q').value = ''; return zumOrt(); }
  fly([x.lon, x.lat], x.z || 17);
  if (x.k === 'prj') openProject(S.R[S.reg].projects.find(p => p.id === x.id));
  else if (x.k === 'lst') openListing(S.R[S.reg].byId.get(x.id));
  else if (x.k === 'adr' || x.k === 'poi') openSite(x.lon, x.lat, x.t);
  else setSel(x.lon, x.lat);
}

/* ---------- Dashboard ---------- */
function barsHtml(items, f = v => fmt(v), max) {
  const mx = max || Math.max(...items.map(i => i.v || 0), 1);
  return '<div class="bars">' + items.map(i => `<div class="bar"><span title="${esc(i.k)}">${esc(i.k)}</span><span><b style="width:${(i.v / mx * 100).toFixed(1)}%;${i.c ? 'background:' + i.c : ''}"></b></span><em>${f(i.v)}${i.n != null ? ` <small style="font-weight:400;color:var(--mute)">(${i.n})</small>` : ''}</em></div>`).join('') + '</div>';
}
function groupMed(rows, keyFn, minN = 3) {
  const m = new Map(); for (const x of rows) { const k = keyFn(x); if (k == null) continue; (m.get(k) || m.set(k, []).get(k)).push(x.ppm); }
  return [...m].filter(([, v]) => v.length >= minN).map(([k, v]) => ({ k, v: median(v), n: v.length }));
}
const BJB = [[0, 1919, 'vor 1920'], [1920, 1945, '1920–1945'], [1946, 1970, '1946–1970'], [1971, 1990, '1971–1990'], [1991, 2005, '1991–2005'], [2006, 2020, '2006–2020'], [2021, 2100, 'ab 2021']];
function renderDash() {
  const R = S.R[S.reg]; if (!R) return;
  const F = readF(), K = R.kauf, last = K?.stadt[K.stadt.length - 1], v15 = K?.stadt.find(z => z[0] === 2015);
  const Q = K ? K.quart.filter(q => !F.kreis || q.k === F.kreis).map(q => ({ k: q.n, v: kaufInfo(q).m, n: q.p.filter(z => z[2]).slice(-3).reduce((a, z) => a + z[1], 0) })).filter(q => q.v).sort((a, b) => b.v - a.v) : [], Q2 = Q.filter(q => q.n >= 15);
  const D = doneF(R, F), B = bauF(R, F);
  const okG = g => !F.gem || g.n === F.gem;
  $('dashc').innerHTML = `${subNav('dashboard')}${ueberHtml(R)}<h2 style="margin-top:34px">${K ? `Stadt Zürich: ${fmt(last[2])} CHF/m² bezahlt, ${pct(last[2] / v15[2] - 1, 0)} seit 2015` : `${esc(R.name)}: keine offenen Kaufpreise`}</h2>
  <p class="note">${K ? 'Bezahlte Preise für Wohnungen im Stockwerkeigentum, alle Baujahre. Für die Gemeinden im Kanton gibt es nur mittlere Preise pro Wohnung, sie stehen unter <a href="#verkauft">Fertig und verkauft</a>.' : 'Für Luzern habe ich keine offene Quelle mit bezahlten Preisen gefunden. Oben stehen darum nur Angebote aus Neubauprojekten.'}</p>
  ${K ? `<div class="kpis"><div class="kpi"><b style="color:var(--acc)">${fmt(last[2])}</b><span>Median CHF/m² ${last[0]}</span></div><div class="kpi"><b>${fmt(last[1])}</b><span>Käufe ${last[0]}</span></div><div class="kpi"><b>${esc(Q2[0]?.k || '–')}</b><span>teuerstes Quartier, ab 15 Käufen</span></div><div class="kpi"><b>${esc(Q2[Q2.length - 1]?.k || '–')}</b><span>günstigstes Quartier, ab 15 Käufen</span></div></div>
  <div class="grid2"><div class="card"><h3>Bezahlte Preise je Quartier <small>CHF/m², Schnitt der letzten drei Jahre (Zahl der Käufe)</small></h3>${barsHtml(Q)}</div>
  <div class="card"><h3>Entwicklung in der Stadt <small>Median CHF/m² je Jahr</small></h3><svg id="trend" width="100%" height="220" role="img" aria-label="Preisentwicklung 2009 bis 2025"></svg><p class="hint">Quelle: <a href="https://data.stadt-zuerich.ch/dataset/bau_hae_preis_stockwerkeigentum_stadtquartier_od5157" target="_blank" rel="noopener">Stadt Zürich, offene Daten</a>.</p></div></div>` : ''}
  <div class="card" style="margin-top:14px"><h3>Gemeinden im Vergleich</h3><div class="scroll"><table class="stack"><thead><tr><th>Gemeinde</th><th class="n">Einwohner</th><th class="n">Seit 2015</th><th class="n">Im Bau</th><th class="n">Bewilligt</th><th class="n">Fertig seit ${F.fj}</th><th class="n">Projekte</th></tr></thead><tbody>
  ${R.gemeinden.filter(okG).sort((a, b) => (b.pop || 0) - (a.pop || 0)).map(g => { const b = B.filter(q => q.gem === g.n); return `<tr><td>${esc(g.n)}</td><td class="n">${fmt(g.pop)}</td><td class="n">${g.grow != null ? pct(g.grow) : '–'}</td><td class="n">${fmt(wsum(b, 3))}</td><td class="n">${fmt(wsum(b, 2))}</td><td class="n">${fmt(wsum(D.filter(q => q.gem === g.n)))}</td><td class="n">${FP.filter(p => p.gem === g.n).length}</td></tr>`; }).join('')}
  </tbody></table></div><p class="hint">Im Bau, bewilligt und fertig: Wohnungen laut Bundesregister. Einwohner: BFS, Ende 2025.</p></div>
  ${R.listings.length ? '<div id="insdash" style="margin-top:22px"></div>' : ''}`;
  if (K) drawTrend(K.stadt.map(z => ({ k: String(z[0]), v: z[2], n: z[1] })));
  if (R.listings.length) renderInsDash(R, F);
}
/* Auswertung der eigenen Importe */
function renderInsDash(R, F) {
  const rows = FL.filter(x => x.ppm), act = rows.filter(x => x.status === 'aktiv');
  const base = act.length ? act : rows;
  const neu = base.filter(x => x.neubau), bes = base.filter(x => !x.neubau);
  const mod = base.filter(x => x.zustand === 'renoviert' || x.zustand === 'neuwertig'), uns = base.filter(x => x.zustand === 'unsaniert');
  const medAll = median(base.map(x => x.ppm));
  const byQ = groupMed(base, x => x.kreis || x.gem).sort((a, b) => b.v - a.v);
  const byBJ = BJB.map(([a, b, k]) => { const v = base.filter(x => x.baujahr >= a && x.baujahr <= b).map(x => x.ppm); return { k, v: median(v) || 0, n: v.length }; }).filter(i => i.n);
  const dens = R.gemeinden.filter(g => g.pop).map(g => { const n = base.filter(x => x.gem === g.n && x.status === 'aktiv').length; return { k: g.n, v: n / g.pop * 1000, n }; }).filter(i => i.n).sort((a, b) => b.v - a.v).slice(0, 15);
  const nb = median(neu.map(x => x.ppm)), bb = median(bes.map(x => x.ppm)), mb = median(mod.map(x => x.ppm)), ub = median(uns.map(x => x.ppm));
  $('insdash').innerHTML = `<h2>Deine importierten Inserate</h2>
  <div class="kpis">
   <div class="kpi"><b>${fmt(act.length)}</b><span>aktive Angebote</span></div>
   <div class="kpi"><b>${fmt(mean(base.map(x => x.ppm)))}</b><span>Ø CHF/m²</span></div>
   <div class="kpi"><b style="color:var(--acc)">${fmt(medAll)}</b><span>Median CHF/m²</span></div>
  </div>
  <div class="grid2">
   <div class="card"><h3>Median CHF/m² nach ${R.key === 'zh' ? 'Stadtkreis / Gemeinde' : 'Gemeinde'} <small>(Anzahl)</small></h3>${barsHtml(byQ.slice(0, 18))}</div>
   <div class="card"><h3>Neubau gegenüber Bestand</h3>${barsHtml([{ k: 'Neubau', v: nb || 0, n: neu.length, c: 'var(--acc)' }, { k: 'Bestand', v: bb || 0, n: bes.length }])}<p class="hint">Unterschied: <b>${nb && bb ? pct(nb / bb - 1) : '–'}</b></p>
     <h3 style="margin-top:14px">Modernisiert gegenüber unsaniert</h3>${barsHtml([{ k: 'Renoviert / neuwertig', v: mb || 0, n: mod.length }, { k: 'Unsaniert', v: ub || 0, n: uns.length, c: 'var(--mute)' }])}<p class="hint">Unterschied: <b>${mb && ub ? pct(mb / ub - 1) : '–'}</b></p></div>
   <div class="card"><h3>Median CHF/m² nach Baujahr</h3>${barsHtml(byBJ)}</div>
   <div class="card"><h3>Angebotsdichte <small>aktive Angebote je 1000 Einwohner</small></h3>${barsHtml(dens, v => v.toFixed(2).replace('.', ','))}</div>
   <div class="card"><h3>Objektarten</h3>${barsHtml(Object.keys(TYP).map(t => { const v = base.filter(x => x.typ === t); return { k: TYP[t], v: median(v.map(x => x.ppm)) || 0, n: v.length, c: TYPCOL[t] }; }).filter(i => i.n))}</div>
  </div>`;
}
function drawTrend(qs) {
  const svg = $('trend'); if (!svg) return;
  const draw = () => {
    const W = svg.clientWidth || 360, H = 220, pl = 46, pr = 10, pt = 14, pb = 30;
    if (qs.length < 2) { svg.innerHTML = `<text x="10" y="30">Zu wenig Daten</text>`; return; }
    const vs = qs.map(q => q.v), lo = Math.min(...vs) * 0.97, hi = Math.max(...vs) * 1.03;
    const X = i => pl + i / (qs.length - 1) * (W - pl - pr), Y = v => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
    const ticks = [lo, (lo + hi) / 2, hi];
    const step = Math.ceil(qs.length / Math.max(2, Math.floor((W - pl) / 64)));
    svg.innerHTML = ticks.map(t => `<line x1="${pl}" x2="${W - pr}" y1="${Y(t)}" y2="${Y(t)}" stroke="currentColor" stroke-opacity=".12"/><text x="${pl - 6}" y="${Y(t) + 4}" text-anchor="end">${fmt(t / 1000)}k</text>`).join('')
      + `<polyline fill="none" stroke="var(--brown)" stroke-width="2.5" points="${qs.map((q, i) => X(i) + ',' + Y(q.v)).join(' ')}"/>`
      + qs.map((q, i) => `<circle cx="${X(i)}" cy="${Y(q.v)}" r="3.5" fill="var(--brown)"><title>${q.k}: ${fmt(q.v)} CHF/m² (${q.n})</title></circle>`).join('')
      + qs.map((q, i) => i % step === 0 || i === qs.length - 1 ? `<text x="${X(i)}" y="${H - 10}" text-anchor="middle">${q.k.replace('-', ' ')}</text>` : '').join('')
      + `<circle cx="${X(qs.length - 1)}" cy="${Y(qs[qs.length - 1].v)}" r="6" fill="none" stroke="${SCOL}" stroke-width="2"/>`;
  };
  draw();
  if (!svg._ro) { svg._ro = new ResizeObserver(draw); svg._ro.observe(svg); }
}

/* ---------- Vergleich ---------- */
const cmpN = () => { for (const e of document.querySelectorAll('.cmpn')) { e.textContent = S.cmp.length; e.hidden = !S.cmp.length; } };
function renderComp() {
  const R = S.R[S.reg], pr = S.cmp.map(id => S.projects.find(p => p.id === id)).filter(Boolean), miss = pr.find(p => !S.R[p.region]);
  if (miss) { loadRegion(miss.region).then(renderComp); return; }
  const objs = S.cmp.map(id => R?.byId.get(id) || S.custom?.[id]).filter(Boolean);
  cmpN();
  if (!objs.length && !pr.length) { $('compc').innerHTML = `<h2>Projekte nebeneinander vergleichen</h2><p class="hint">Öffne ein Projekt und tippe auf „Vergleichen“. Bis zu vier passen nebeneinander.</p><p class="row pbtn"><a class="btn acc" href="#${mobil() ? 'projekte' : 'karte'}">Projekte ansehen</a>${S.merk.length ? '<button class="btn ghost" id="cmpmerk">Gemerkte vergleichen</button>' : ''}</p>`; return; }
  $('compc').innerHTML = (pr.length ? compProjects(pr) : '') + (objs.length ? compObjects(R, objs) : '');
}
function compProjects(P) {
  const V = P.map(p => { const R = S.R[p.region], m = p.mic ||= micro(R, p.lon, p.lat), q = quartOf(R, p.lon, p.lat); return { p, m, k: q && kaufInfo(q).m, pot: potential(R, p.lon, p.lat, p).score, c: kostenAb(p) }; });
  const rows = [['Ort', v => esc(v.p.kreis ? v.p.kreis + ', ' + v.p.gem : v.p.gem)], ['Stand', v => esc(PSTAT[v.p.status])], ['Bezug', v => esc(v.p.fertig || 'offen')], ['Wohnungen', v => fmt(pw(v.p)), v => pw(v.p)], ['Miete oder Kauf', v => esc(v.p.art || '–')], ['Bauherrschaft', v => esc(v.p.bauherr || '–')],
    ['Grössen', v => [v.p.zi && spanT(v.p.zi, zh) + ' Zi.', v.p.m2 && spanT(v.p.m2, qm) + ' m²'].filter(Boolean).join(', ') || '–'], ['Kaufpreise (Angebot)', v => v.p.preisVon ? priceT(v.p) : '–'], ['CHF/m², Mitte der Angebote', v => v.p.ppmMed ? fmt(v.p.ppmMed) : '–', v => v.p.ppmMed ? -v.p.ppmMed : null], ['Kosten im Monat, günstigste Wohnung', v => v.c ? 'CHF ' + fmt(v.c) : '–', v => v.c ? -v.c : null], ['Bezahlt im Quartier', v => v.k ? fmt(v.k) + ' CHF/m²' : '–'], ['Mikrolage', v => v.m.score + ' von 100', v => v.m.score], ['Entwicklungspotenzial', v => v.pot == null ? '–' : v.pot + ' von 100', v => v.pot],
    ...[['ÖV-Halt', 'oevx'], ['Bahnhof', 'bahn'], ['Einkauf', 'einkauf'], ['Schule', 'schule'], ['Park', 'gruenx']].map(([t, d]) => [t, v => fmt(v.m.d[d]) + ' m', v => v.m.d[d] == null ? null : -v.m.d[d]]), ['Lärm (geschätzt)', v => esc(v.m.laerm)], ['Quellen', v => (v.p.quellen || []).map(srcA).join('<br>')]];
  return `<h2>${P.length} ${P.length === 1 ? 'Projekt' : 'Projekte'} im Vergleich</h2><p class="hint">Höchster Wert, tiefster Preis oder kürzester Weg in Akzentfarbe. Bei ungefährer Lage sind auch die Distanzen ungefähr. Die Kosten im Monat folgen deinen Angaben im <a href="#rechner">Kostenrechner</a>.</p><p class="row pbtn"><button class="btn acc" data-go="anfrage">${P.length === 1 ? 'Anfrage stellen' : `Alle ${P.length} anfragen`}</button><button class="btn ghost" id="cmpcopy">Vergleich kopieren</button></p><div class="scroll card"><table><thead><tr><th></th>${V.map(({ p }) => `<th>${esc(p.name)}<br><button class="btn ghost sm" data-uncmp="${esc(p.id)}">Entfernen</button></th>`).join('')}</tr></thead><tbody>${rows.map(([k, f, sc]) => { const s = sc ? V.map(sc) : [], ok = s.filter(z => z != null), best = ok.length > 1 ? Math.max(...ok) : null; return `<tr><th>${k}</th>${V.map((v, i) => `<td${best != null && s[i] === best ? ' style="color:var(--acc);font-weight:800"' : ''}>${f(v)}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>`;
}
function compObjects(R, objs) {
  const vals = objs.map(o => ({ o, v: valuate(R, o) }));
  const rows = [
    ['Objekt', o => `${zi(o.zimmer)} Zi. ${esc(TYP[o.typ])}${o.neubau ? ' · Neubau' : ''}`],
    ['Adresse', o => esc(o.adresse || 'Eigene Eingabe') + '<br><small>' + esc(o.gem || '') + (o.kreis ? ', ' + esc(o.kreis) : '') + '</small>'],
    ['Preis', o => chf(o.preis), o => o.preis, 'min'], ['Wohnfläche', o => fmt(o.flaeche) + ' m²', o => o.flaeche, 'max'], ['CHF/m²', o => fmt(o.ppm), o => o.ppm, 'min'],
    ['Baujahr', o => esc(o.baujahr ?? '–'), o => o.baujahr, 'max'], ['Zustand', o => esc(o.zustand || '–')], ['Ausstattung', o => esc(AUSST[o.ausst] || '–'), o => o.ausst, 'max'],
    ['Mikrolage', o => o.mic.score + ' / 100', o => o.mic.score, 'max'], ['ÖV-Halt', o => fmt(o.mic.d.oevx) + ' m', o => -o.mic.d.oevx, 'max'], ['Einkauf', o => fmt(o.mic.d.einkauf) + ' m', o => -o.mic.d.einkauf, 'max'], ['Schule', o => fmt(o.mic.d.schule) + ' m', o => -o.mic.d.schule, 'max'],
    ['Lärm (geschätzt)', o => esc(o.mic.laerm)],
    ['Vergleichswert CHF/m²', (o, v) => v ? fmt(v.est) : '–'], ['Median ähnlicher Objekte', (o, v) => v ? fmt(v.med) : '–'],
    ['Abweichung zum Vergleichswert', (o, v) => v && v.unexpl != null ? pct(Math.exp(v.unexpl) - 1) : '–', (o, v) => v && v.unexpl != null ? -v.unexpl : null, 'max'],
    ['Einschätzung', (o, v) => v ? `<b>${esc(v.verdict[1])}</b>` : '–'], ['Daten', o => o.src === 'custom' ? 'Eigene Eingabe' : '<span class="tag t-ver">Import</span>']];
  const body = rows.map(([k, f, sc0, dir]) => {
    const sc = sc0 && ((o, v) => { const z = sc0(o, v); return z == null || !isFinite(z) ? null : dir === 'min' ? -z : z; });
    let best = null;
    if (sc) { const s = vals.map(({ o, v }) => sc(o, v)); const ok = s.filter(z => z != null && isFinite(z)); if (ok.length > 1) best = Math.max(...ok); }
    return `<tr><th>${esc(k)}</th>${vals.map(({ o, v }) => { const s = sc ? sc(o, v) : null; return `<td${best != null && s === best ? ' style="color:var(--acc);font-weight:800"' : ''}>${f(o, v)}</td>`; }).join('')}</tr>`;
  }).join('');
  return `<h2>${objs.length} ${objs.length === 1 ? 'Objekt' : 'Objekte'} im Vergleich</h2><p class="hint">Bester Wert je Zeile in Akzentfarbe.</p><div class="scroll card"><table><thead><tr><th></th>${vals.map(({ o }) => `<th>${o.src === 'custom' ? 'Eigenes Objekt' : esc(o.id)}<br><button class="btn ghost sm" data-uncmp="${esc(o.id)}">Entfernen</button> ${o.src !== 'custom' ? `<button class="btn ghost sm" data-lst="${esc(o.id)}">Öffnen</button>` : ''}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/* ---------- Daten, Qualität, Import ---------- */
const COLS = { preis: ['preis', 'price', 'kaufpreis', 'verkaufspreis', 'angebotspreis'], flaeche: ['flaeche', 'fläche', 'wohnflaeche', 'wohnfläche', 'area', 'm2', 'surface', 'living_space'], zimmer: ['zimmer', 'rooms', 'anzahl_zimmer'],
  baujahr: ['baujahr', 'year', 'year_built', 'baujahr_gebaeude'], typ: ['typ', 'objektart', 'type', 'kategorie'], lat: ['lat', 'latitude', 'breite', 'y'], lon: ['lon', 'lng', 'longitude', 'laenge', 'länge', 'x'],
  adresse: ['adresse', 'address', 'strasse', 'straße', 'street'], plz: ['plz', 'postleitzahl', 'zip', 'postcode'], ort: ['ort', 'gemeinde', 'city', 'locality'], zustand: ['zustand', 'condition', 'modernisierung'],
  ausst: ['ausstattung', 'ausbaustandard', 'standard'], merk: ['merkmale', 'extras'],
  etage: ['etage', 'stockwerk', 'floor'], datum: ['datum', 'inseratsdatum', 'date', 'published'], status: ['status'], portal: ['portal', 'plattform', 'quelle', 'source'], url: ['url', 'link'], anbieter: ['anbieter', 'makler', 'provider'],
  neubau: ['neubau', 'new_building'], grund: ['grundstueck', 'grundstück', 'grundstuecksflaeche', 'plot'], verfuegbar: ['verfuegbar', 'verfügbar', 'bezug', 'availability'],
  name: ['projektname', 'name'], pstatus: ['projektstatus', 'pstatus'], wohnungen: ['wohnungen', 'anzahl_wohnungen'], bauherr: ['bauherr', 'entwickler', 'bauherrschaft'], fertig: ['fertigstellung', 'fertig'] };
function parseCSV(t) {
  t = t.replace(/^\uFEFF/, '');
  const first = t.split(/\r?\n/)[0], d = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : (first.includes('\t') ? '\t' : ',');
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === d) { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(v => v !== '')) rows.push(row); row = []; } else f += c;
  }
  row.push(f); if (row.some(v => v !== '')) rows.push(row);
  const h = rows.shift().map(s => s.trim().toLowerCase().replace(/\s+/g, '_'));
  return rows.map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] ?? '').trim()])));
}
const toNum = v => { if (v == null || v === '') return null; const s = String(v).replace(/[’'\s]|chf|m²|m2/gi, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); const n = parseFloat(s); return isFinite(n) ? n : null; };
function mapRec(r) {
  const o = {};
  for (const [k, syn] of Object.entries(COLS)) for (const s of syn) if (r[s] != null && r[s] !== '') { o[k] = r[s]; break; }
  return o;
}
async function importRows(raw, quelle, zuverl) {
  const log = { ok: 0, prj: 0, geo: 0, fail: [], dups: 0 };
  const recs = raw.map(mapRec);
  for (const rk of Object.keys(S.meta.regions)) { await loadRegion(rk); await ensureAdr(S.R[rk]); }
  for (const [i, m] of recs.entries()) {
    let lon = toNum(m.lon), lat = toNum(m.lat), rk = null;
    if (lon != null && lat != null && lon > 30) [lon, lat] = [lat, lon];
    if (lon == null || lat == null) { const g = geocode(m.adresse, m.plz); if (g) { lon = g.lon; lat = g.lat; rk = g.rk; log.geo++; } }
    if (lon == null) { log.fail.push(`Zeile ${i + 2}: keine Koordinaten und Adresse nicht gefunden (${m.adresse || '–'})`); continue; }
    rk = rk || Object.keys(S.meta.regions).find(k => { const b = S.meta.regions[k].box; return lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3]; });
    if (!rk) { log.fail.push(`Zeile ${i + 2}: liegt ausserhalb Luzern/Zürich`); continue; }
    const R = S.R[rk], loc = locate(R, lon, lat);
    const base = { region: rk, src: 'import', quelle, zuverl, importiert: todayStr(), lon, lat, ...loc, id: `imp-${Date.now().toString(36)}-${i}` };
    if (m.name && (m.pstatus || m.wohnungen || m.bauherr)) {
      const st = Object.entries(PSTAT).find(([k, v]) => (m.pstatus || '').toLowerCase().includes(v.toLowerCase().split(' ')[0]) || (m.pstatus || '').toLowerCase() === k);
      S.imports.push({ ...base, kind: 'projekt', name: m.name, status: st ? st[0] : 'geplant', wohnungen: toNum(m.wohnungen), bauherr: m.bauherr || null, fertig: m.fertig || 'offen', jahr: +((m.fertig || '').match(/20\d\d/g) || []).pop() || null, art: m.typ || '–', quellen: m.url ? [{ t: quelle, u: m.url }] : [], erhoben: todayStr(), lageUngefaehr: !(toNum(m.lon)), lageText: m.adresse || '' });
      log.prj++; continue;
    }
    const t = (m.typ || 'ETW').toLowerCase(), typ = /efh|einfamil|haus$|house|villa/.test(t) ? 'EFH' : /mfh|mehrfam|rendite|anlage/.test(t) ? 'MFH' : 'ETW';
    const z = (m.zustand || '').toLowerCase();
    S.imports.push({ ...base, kind: 'inserat', typ, preis: toNum(m.preis), flaeche: toNum(m.flaeche), zimmer: toNum(m.zimmer), baujahr: toNum(m.baujahr), etage: toNum(m.etage), ausst: m.ausst ? (/exkl|lux/i.test(m.ausst) ? 4 : /gehob|hoch/i.test(m.ausst) ? 3 : /einf|tief/i.test(m.ausst) ? 1 : 2) : null, merk: m.merk ? m.merk.split(/[,|]/).map(z => z.trim()).filter(Boolean) : [],
      zustand: /neu|erst/.test(z) ? 'neuwertig' : /reno|moder|saniert$/.test(z) && !/teil|un/.test(z) ? 'renoviert' : /teil/.test(z) ? 'teilsaniert' : /un|alt|bedürf/.test(z) ? 'unsaniert' : (z ? 'teilsaniert' : null),
      neubau: /^(1|ja|true|yes|x)$/i.test(m.neubau || '') || (toNum(m.baujahr) >= 2025), datum: m.datum || todayStr(), status: /hist|verkauft|alt|inaktiv/i.test(m.status || '') ? 'historisch' : 'aktiv',
      portal: m.portal || quelle, url: m.url || null, anbieter: m.anbieter || null, adresse: m.adresse || '', plz: m.plz || '', ort: m.ort || loc.gem || '', grund: toNum(m.grund), verfuegbar: m.verfuegbar || null });
    log.ok++;
  }
  persistImports();
  for (const rk of Object.keys(S.R)) { const R = S.R[rk]; R.listings = R.listings.filter(x => x.src !== 'import'); R.projects = R.projects.filter(p => p.src !== 'import'); for (const imp of S.imports) if (imp.region === rk) (imp.kind === 'projekt' ? R.projects : R.listings).push(imp); prepListings(R); log.dups += R.listings.filter(x => x.src === 'import' && x.dupOf).length; }
  applyFilters();
  return log;
}
function geocode(a, plz) {
  if (!a) return null;
  const m = norm(a).match(/^(.*?)\s+(\d+[a-z]?)\b/); const st = m ? m[1] : norm(a);
  for (const rk of Object.keys(S.R)) { const R = S.R[rk]; if (!R.adr) continue;
    for (const [s, p, ort, nums] of R.adr) { if (norm(s) !== st || (plz && p !== String(plz))) continue; const h = (m && nums.find(n => n[0].toLowerCase() === m[2])) || nums[nums.length >> 1]; return { lon: R.origin[0] + h[1] / 1e5, lat: R.origin[1] + h[2] / 1e5, rk }; } }
  return null;
}
function persistImports() { try { localStorage.setItem('immoatlas.imports.v1', JSON.stringify(S.imports.map(({ mic, issues, dups, dupOf, out, ppm, _x, _y, quart, ...r }) => r))); } catch (e) { } }
const TEMPLATE = 'adresse;plz;ort;objektart;preis;flaeche;zimmer;baujahr;zustand;ausstattung;etage;datum;status;portal;url\nBahnhofstrasse 10;8001;Zürich;Eigentumswohnung;2450000;105;3.5;1998;renoviert;gehoben;3;2026-12-01;aktiv;Eigene Recherche;\n';
function csvOf(rows) { const h = ['id', 'typ', 'adresse', 'plz', 'ort', 'gem', 'kreis', 'preis', 'flaeche', 'zimmer', 'baujahr', 'zustand', 'etage', 'datum', 'status', 'ppm', 'mikrolage', 'quelle']; return h.join(';') + '\n' + rows.map(x => h.map(k => k === 'ppm' ? Math.round(x.ppm || 0) : k === 'mikrolage' ? x.mic.score : String(x[k] ?? '').replace(/;/g, ',')).join(';')).join('\n'); }
function renderData() {
  const R = S.R[S.reg]; if (!R) return;
  const L2 = R.listings, iss = {};
  for (const x of L2) for (const i of x.issues) iss[i] = (iss[i] || 0) + 1;
  const approx = R.projects.filter(p => p.lageUngefaehr).length;
  const shown = FL.slice(0, 300), bt = L2.length ? backtest(R) : null;
  $('datac').innerHTML = `<h2>Datenquellen, Qualität und eigene Daten</h2>
  <div class="grid2">
  <div class="card" style="grid-column:1/-1"><h3>Quellen in dieser Version</h3><div class="scroll"><table class="stack"><thead><tr><th>Daten</th><th>Quelle</th><th>Stand</th><th>Verlässlichkeit</th></tr></thead><tbody>
   <tr><td>Strassen, Gebäude, Gewässer, Grünflächen</td><td><a href="https://www.openstreetmap.org/" target="_blank" rel="noopener">OpenStreetMap</a> über <a href="https://overturemaps.org/" target="_blank" rel="noopener">Overture Maps</a> (${esc(S.meta.release)})</td><td>Dez. 2026</td><td>hoch (Lage), Attribute lückenhaft</td></tr>
   <tr><td>Gemeinde- und Kreisgrenzen</td><td>Overture Divisions (OSM)</td><td>Dez. 2026</td><td>hoch</td></tr>
   <tr><td><b>Parzellen</b> (nur Kanton Zürich)</td><td><a href="https://maps.zh.ch/" target="_blank" rel="noopener">Amtliche Vermessung, Kanton Zürich</a></td><td>Dez. 2026</td><td>amtlich, für die Anzeige leicht vereinfacht</td></tr>
   <tr><td>Bauzonen (Kanton Zürich)</td><td><a href="https://maps.zh.ch/" target="_blank" rel="noopener">Zonenpläne der Gemeinden, Kanton Zürich</a></td><td>2025</td><td>amtlich, ohne Rechtswirkung</td></tr>
   <tr><td><b>Bauvorhaben</b> (${R.bau.length}), Baujahr, Wohnungen</td><td><a href="https://public.madd.bfs.admin.ch/" target="_blank" rel="noopener">BFS, Eidg. Gebäude- und Wohnungsregister</a></td><td>22.12.2026</td><td>amtlich, einzelne Meldungen veraltet</td></tr>
   <tr><td><b>Fertige Mehrfamilienhäuser</b> seit 2020 (${fmt(R.done.length)})</td><td><a href="https://public.madd.bfs.admin.ch/" target="_blank" rel="noopener">BFS, Eidg. Gebäude- und Wohnungsregister</a></td><td>22.12.2026</td><td>amtlich, 2026 noch unvollständig. Dazu Zimmer und Fläche der einzelnen Wohnungen</td></tr>
   ${R.gesStand ? `<tr><td><b>Baugesuche</b> für Mehrfamilienhäuser seit 2024 (${fmt(R.gesAll.length)}, davon ${fmt(R.ges.length)} noch nicht im Register)</td><td><a href="${GESDS}" target="_blank" rel="noopener">Kanton Zürich, Baugesuche aus dem Amtsblatt</a></td><td>${dCH(R.gesStand)}</td><td>amtlich, Auswahl und Wohnungszahl automatisch aus dem Text gelesen</td></tr>` : '<tr><td>Baugesuche</td><td>Für Luzern habe ich keinen offenen Datensatz gefunden. Die Gemeinden schreiben Gesuche einzeln aus.</td><td>–</td><td>nicht enthalten</td></tr>'}
   <tr><td>Einwohner 2015 bis 2025</td><td><a href="https://www.pxweb.bfs.admin.ch/pxweb/de/px-x-0102010000_101/" target="_blank" rel="noopener">BFS, ständige Wohnbevölkerung</a></td><td>2025</td><td>amtlich</td></tr>
   ${R.kauf ? '<tr><td><b>Bezahlte Preise</b> je Quartier</td><td><a href="https://data.stadt-zuerich.ch/dataset/bau_hae_preis_stockwerkeigentum_stadtquartier_od5157" target="_blank" rel="noopener">Stadt Zürich, Handänderungen Stockwerkeigentum</a></td><td>2009 bis 2025</td><td>amtlich, kleine Quartiere schwanken</td></tr><tr><td><b>Bezahlte Preise</b> für Neubau, nach Zimmerzahl</td><td><a href="' + ODNEU + '" target="_blank" rel="noopener">Stadt Zürich, Stockwerkeigentum nach Baualter</a></td><td>2009 bis 2025</td><td>amtlich</td></tr><tr><td><b>Bezahlte Preise</b> je Gemeinde</td><td><a href="' + STATZH + '" target="_blank" rel="noopener">Statistik Kanton Zürich</a></td><td>2007 bis 2025</td><td>amtlich, nur Kanton Zürich</td></tr>' : ''}
   <tr><td>Haltestellen, Läden, Schulen, Gastro …</td><td>Overture Places (Meta, Microsoft, OSM u. a.)</td><td>Dez. 2026</td><td>mittel (Vertrauenswert ≥ 0,55)</td></tr>
   <tr><td>Adressen (Suche, Geocoding)</td><td>Overture Addresses</td><td>Dez. 2026</td><td>hoch</td></tr>
   <tr><td>Neubauprojekte (${R.projects.filter(p => p.src !== 'import').length})</td><td>${R.projects.filter(p => p.nn).length} von <a href="https://novanest.ch/de" target="_blank" rel="noopener">novanest.ch</a> (nur Fakten, jedes Projekt mit Link), die übrigen aus der Websuche. Je Projekt verlinkt in der <a href="#liste">Tabelle</a>. ${R.projects.filter(p => p.reg).length} davon mit dem Bundesregister abgeglichen, ${R.projects.filter(p => p.ab?.st === 'geprüft').length} mit der Projektseite des Anbieters</td><td>23.12.2026</td><td>mittel, Termine und Zahlen in der Quelle prüfen</td></tr>
   <tr><td>Baustellen (${R.sites.length})</td><td>OpenStreetMap über Overture Maps</td><td>Dez. 2026</td><td>Lage hoch, Nutzung meist unbekannt</td></tr>
   <tr><td>Infrastrukturprojekte (${R.infra.length})</td><td>Websuche, je Projekt verlinkt in der <a href="#liste">Tabelle</a></td><td>22.12.2026</td><td>mittel, Termine verschieben sich</td></tr>
   ${L2.length ? `<tr><td>Inserate (${fmt(L2.length)})</td><td>deine Importe, nur in diesem Browser</td><td>laufend</td><td>wie beim Import angegeben</td></tr>` : ''}
   <tr><td>Landeskarte, Luftbild, Lärm</td><td>geo.admin.ch (online, nur ausserhalb der Claude-Vorschau)</td><td>laufend</td><td>amtlich</td></tr>
  </tbody></table></div>
  <p class="hint">Homegate und ImmoScout24 verbieten das systematische Auslesen laut einem Bericht über ihre AGB vom Juli 2026. Den Originaltext habe ich nicht geprüft, für die übrigen Portale ist es offen. Diese Version liest diese Portale deshalb nicht aus. Novanest.ch erlaubt das Lesen seiner Projektseiten. Texte, Darstellung und Auswahl dürfen dort aber nicht ohne Zustimmung gewerblich verwendet werden, darum stehen hier nur Fakten mit Link. Vorgesehen sind: Export/CSV-Import, Partner-Schnittstellen (z. B. Datenlizenz bei Portalen oder Anbietern wie Wüest Partner, IAZI, PriceHubble), Makler-Feeds und manuelle Erfassung.</p></div>
  ${L2.length ? `<div class="card"><h3>Datenqualität ${esc(R.name)}</h3>${barsHtml(Object.entries(iss).map(([k, v]) => ({ k, v, c: 'var(--warn)' })).sort((a, b) => b.v - a.v))}
   ${kv([['Inserate gesamt', fmt(L2.length), null], ['davon Dubletten (zusammengeführt)', fmt(L2.filter(x => x.dupOf).length), 'calc'], ['Ausreisser beim m²-Preis', fmt(L2.filter(x => x.out).length), 'calc'], ['Projekte mit ungefährer Lage', `${approx} von ${R.projects.length}`, null], ['Modell ETW', R.model.w ? `R² ${R.model.w.r2.toFixed(2)} · ${R.model.w.n} Objekte` : '–', 'calc'], ['Modell Häuser', R.model.h ? `R² ${R.model.h.r2.toFixed(2)} · ${R.model.h.n} Objekte` : '–', 'calc']])}
   <p class="hint">Dubletten: gleiche Objektart und Zimmerzahl, &lt; 40 m entfernt, Fläche und Preis ±3 %. Ausreisser: robuste Abweichung &gt; 3,5 vom Median.</p></div>
  <div class="card"><h3>Test des Vergleichsmodells</h3><p class="hint">Jede Testwohnung wird aus den anderen geschätzt. Angegeben ist der mittlere Fehler (Median) gegen den Angebotspreis, ${bt.n} Wohnungen.</p>${bt.n ? barsHtml([{ k: 'Alle im Umkreis 1 km', v: bt.radius * 100, c: 'var(--mute)' }, { k: 'Ähnliche, gewichtet', v: bt.sim * 100 }, { k: 'Dazu umgerechnet', v: bt.adj * 100, c: 'var(--acc)' }], v => v.toFixed(1).replace('.', ',') + ' %') : ''}</div>` : ''}
  <div class="card"><h3>Eigene Daten importieren</h3>
   <div class="drop" id="drop"><p>CSV- oder JSON-Datei hierher ziehen oder auswählen</p><input type="file" id="ffile" accept=".csv,.txt,.json,.tsv"></div>
   <div class="row"><div><label for="imp_q">Quellenname</label><input id="imp_q" type="text" placeholder="z. B. Exposé Muster AG"></div><div><label for="imp_z">Zuverlässigkeit</label><select id="imp_z"><option>hoch</option><option selected>mittel</option><option>tief</option></select></div></div>
   <label for="imp_t">Oder Tabelle einfügen (mit Kopfzeile)</label><textarea id="imp_t" rows="4" placeholder="adresse;plz;preis;flaeche;zimmer;baujahr"></textarea>
   <div class="row" style="margin-top:8px"><button class="btn acc" id="b_imp">Importieren</button><button class="btn ghost" id="b_tpl">Vorlage kopieren</button></div>
   <div id="implog" class="hint"></div>
   <p class="hint">Erkannte Spalten: Adresse, PLZ, Ort, Objektart, Preis, Fläche, Zimmer, Baujahr, Zustand, Ausstattung, Etage, Datum, Status, Portal, URL, Lat/Lon. Projekte und Baubewilligungen mit den Spalten Projektname, Projektstatus, Wohnungen, Fertigstellung. Ohne Koordinaten wird die Adresse über den Adressindex verortet. Importe bleiben in diesem Browser gespeichert (${S.imports.length} vorhanden${S.imports.length ? ' · <button class="btn ghost sm" id="b_impclr">alle löschen</button>' : ''}).</p></div>
  <div class="card"><h3>Ausbau-Fahrplan</h3><ol class="ql">
   <li><b>Karte:</b> fertig. Strassen, Gebäude, Grenzen, Infrastruktur, Baustellen.</li>
   <li><b>Parzellen:</b> Kanton Zürich fertig. Luzern nur mit Freigabe und Gebühr.</li>
   <li><b>Inserate:</b> nur eigene Importe. Laufende Inserate brauchen eine Lizenz der Portale.</li>
   <li><b>Neubau:</b> amtliche Bauvorhaben, Baugesuche (Kanton Zürich), fertige Mehrfamilienhäuser seit 2020 und recherchierte Projekte sind drin.</li>
   <li><b>Preise:</b> bezahlte Preise für die Stadt Zürich und die Gemeinden im Kanton. Das Vergleichsmodell startet, sobald du Inserate importierst.</li>
   <li><b>Potenzial:</b> vier Bausteine fertig. Leerstand und Arbeitsplätze ergänzen.</li></ol></div>
  </div>
  ${L2.length ? `<div class="card" style="margin-top:14px"><h3>Trefferliste <small>${fmt(FL.length)} Inserate im Filter${FL.length > 300 ? ', erste 300' : ''}</small></h3><div class="row" style="margin-bottom:8px"><button class="btn ghost sm" id="b_csv">Als CSV kopieren</button><span id="csvok" class="hint"></span></div>
  <div class="scroll"><table class="stack" id="tbl"><thead><tr><th>Objekt</th><th>Adresse</th><th class="n">Preis</th><th class="n">m²</th><th class="n">CHF/m²</th><th class="n">Bj.</th><th class="n">Lage</th><th>Daten</th></tr></thead><tbody>
  ${shown.map(x => `<tr class="clk" data-lst="${esc(x.id)}"><td>${zi(x.zimmer)} Zi. ${esc(x.typ)}${x.neubau ? ' · Neubau' : ''}</td><td>${esc(x.adresse)}<br><small>${esc(x.plz)} ${esc(x.ort)}</small></td><td class="n">${fmt(x.preis)}</td><td class="n">${fmt(x.flaeche)}</td><td class="n">${fmt(x.ppm)}</td><td class="n">${esc(x.baujahr ?? '–')}</td><td class="n">${x.mic.score}</td><td>${esc(x.quelle)}${x.issues.length ? ' · <span style="color:var(--warn)">' + esc(x.issues.join(', ')) + '</span>' : ''}</td></tr>`).join('')}
  </tbody></table></div></div>` : ''}`;
}

/* ---------- Ansichten ---------- */
const VIEWS = ['karte', 'projekte', 'liste', 'dashboard', 'pipeline', 'verkauft', 'vergleich', 'rechner', 'daten'];
function setView(v) {
  if (v === 'projekte' && !mobil()) v = 'karte';
  S.view = v; $('app').dataset.v = v; closeFp(); $('side').classList.remove('open');
  if (v !== 'karte') { $('detail').classList.remove('open', 'peek', 'full'); if (S.sel && !S.back) { S.sel = null; setSel(null); markSel(); } }
  for (const a of document.querySelectorAll('[data-v].nv')) { if (a.dataset.v === (v === 'pipeline' || v === 'verkauft' ? 'dashboard' : v === 'liste' && a.closest('#bnav') ? 'projekte' : v)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  for (const [id, n] of [['list', 'liste'], ['dash', 'dashboard'], ['pipe', 'pipeline'], ['sold', 'verkauft'], ['comp', 'vergleich'], ['calc', 'rechner'], ['data', 'daten']]) $(id).hidden = v !== n;
  ({ liste: renderList, pipeline: renderPipe, verkauft: renderSold, dashboard: renderDash, vergleich: renderComp, rechner: renderCalc, daten: renderData })[v]?.();
  if (v === 'karte' && map) setTimeout(() => map.resize(), 0);
  saveHot();
}
function route() { const h = location.hash.slice(1); if (h !== 'karte') S.back = null; setView(VIEWS.includes(h) ? h : 'karte'); }

/* ---------- Quellenlinks ---------- */
function lv95(lon, lat) { // Näherungsformel swisstopo, rund 1 m genau
  const l = (lon * 3600 - 26782.5) / 10000, p = (lat * 3600 - 169028.66) / 10000;
  return [Math.round(2600072.37 + 211455.93 * l - 10938.51 * l * p - 0.36 * l * p * p - 44.54 * l ** 3), Math.round(1200147.07 + 308807.95 * p + 3745.25 * l * l + 76.63 * p * p - 194.56 * l * l * p + 119.79 * p ** 3)];
}
const geoLink = (lon, lat, layer) => `https://map.geo.admin.ch/#/map?lang=de&center=${lv95(lon, lat).join(',')}&z=11&layers=${layer}&crosshair=marker`;
const egidLink = e => `https://api3.geo.admin.ch/rest/services/ech/MapServer/ch.bfs.gebaeude_wohnungs_register/${e}_0/extendedHtmlPopup?lang=de`;
const bauName = q => q.name && q.name.length > 3 && !/^bla/i.test(q.name) ? q.name : '';
const bauSrc = q => [{ t: 'Amtlicher Registereintrag', u: egidLink(q.egid) }, { t: 'Auf der Karte des Bundes', u: geoLink(q.lon, q.lat, 'ch.bfs.gebaeude_wohnungs_register') }];
const httpOk = u => /^https?:\/\//i.test(u || '');
const srcA = q => httpOk(q.u) ? `<a href="${esc(q.u)}" target="_blank" rel="noopener">${esc(q.t)}&nbsp;↗</a>` : esc(q.t || '');
// am Handy kurze Linktexte, damit die Tabelle auf den Bildschirm passt
const srcT = (a, k) => a.map((q, i) => `<span class="hm">${srcA(q)}</span><span class="om">${srcA({ u: q.u, t: a.length > 1 ? 'Link ' + (i + 1) : k })}</span>`).join('');
const srcBox = a => a.length ? `<div class="srcbox"><b>Quelle prüfen</b>${a.map(srcA).join('')}</div>` : '';

/* ---------- Schalter auf der Karte ---------- */
const LB = [['prj', 'Projekte', () => icoImg('prj', 22)], ['bauv', 'Bauvorhaben', () => icoImg('bau3', 18)], ['ges', 'Baugesuche', () => icoImg('ges', 18)], ['fert', 'Fertige', () => icoImg('fert', 17)], ['lst', 'Inserate', () => '<span class="ptag">CHF</span>']];
const UMG = ['bahn', 'oev', 'einkauf', 'schule', 'gruen'];
function layerBar() {
  const R = S.R[S.reg]; if (!R || !R.bau) return; const F = readF(), an = UMG.every(k => L[k]);
  const n = S.pick ? { prj: S.pick.prj.size, bauv: S.pick.bau.size, ges: S.pick.ges.size, fert: S.pick.fert.size, lst: S.pick.lst.size } : { prj: FP.length, bauv: bauF(R, F).length, ges: gesF(R, F).length, fert: doneF(R, F).length, lst: FL.length };
  $('lbar').innerHTML = LB.filter(b => (b[0] !== 'lst' || R.listings.length) && (b[0] !== 'ges' || R.ges.length)).map(([k, t, ic]) => `<button data-lb="${k}" aria-pressed="${!!L[k]}">${ic()}<span>${t}${n[k] != null ? ` <b>${fmt(n[k])}</b>` : ''}</span></button>`).join('') + (R.kauf ? `<button data-lb="heat" aria-pressed="${S.heat === 'kauf'}">Bezahlte Preise</button>` : '') + `<button data-lb="umg" aria-pressed="${an}">Umgebung</button><button id="b_ebenen">Mehr Ebenen</button>`;
  $('pickbar').hidden = !S.pick;
}

/* ---------- Tabelle ---------- */
const FL0 = R => R.listings.filter(x => !x.dupOf && !x.out);
function listRows(R) {
  const q = norm(S.ls.q || ''), l = S.ls, hit = (...a) => !q || a.some(t => t && norm(String(t)).includes(q)), ortOk = ortQ, min = +l.min || 0, enger = S.q.p0 || S.q.p1 || S.q.z.length || S.nurMerk, k = pk();
  if (l.tab === 'neu') {
    const jOk = x => !l.jahr || (l.jahr === 'neu' ? x.j >= 2027 : x.j === +l.jahr);
    const P = l.herk === 'reg' || l.herk === 'ges' ? [] : R.projects.filter(p => qFit(p) === 2 || (S.q.ohne && qFit(p) === 1)).map(p => ({ k: 'prj', key: p.id, name: p.name, sub: [p.haus ? 'Einfamilienhäuser' : '', p.umbau ? 'Umbau oder Sanierung' : '', p.bauherr, p.art === 'offen' ? '' : p.art, p.preisVon ? priceT(p) : '', p.frei ? p.frei + ' frei' : ''].filter(Boolean).join(', '), art: p.art, ort: p.kreis || p.gem || '', plz: p.plz, kreis: p.kreis, gem: p.gem, st: PGR[p.status] || 1, stt: PSTAT[p.status] || p.status, w: pw(p), mfh: !p.haus && (pw(p) ?? 3) >= 3, j: p.jahr || null, jt: p.fertig && p.fertig !== 'offen' ? p.fertig : '', src: [...(p.quellen || []), ...(p.reg ? [{ t: 'Bundesregister', u: egidLink(p.reg.egid) }] : [])], rank: 0 }));
    const inPrj = new Map(R.projects.filter(p => p.reg).map(p => [p.reg.egid, p.name]));
    const reg = (b, i, k) => ({ k, key: i, name: bauName(b) || b.adr || 'ohne Adresse', sub: [bauName(b) ? b.adr : '', b.n > 1 ? b.n + ' Gebäude' : '', inPrj.has(b.egid) ? 'Projekt „' + inPrj.get(b.egid) + '“' : ''].filter(Boolean).join(', '), plz: b.ort, ort: b.kreis || b.gem, kreis: b.kreis, gem: b.gem, w: b.w, src: [{ t: 'Bundesregister', u: egidLink(b.egid) }, ...(R.gesReg[b.egid] || []).slice(0, 1).flatMap(q => gesSrc(q).slice(0, 1).map(s => ({ t: 'Baugesuch ' + dCH(q.d), u: s.u })))] });
    const GS = enger || (l.herk && l.herk !== 'ges') ? [] : R.ges.map((q, i) => ({ k: 'ges', key: i, name: gesAdr(q), sub: `${q.a}: ${q.t.length > 110 ? q.t.slice(0, 108).replace(/\s+\S*$/, '') + ' …' : q.t}`, plz: q.plz + ' ' + q.parz, ort: q.kreis || q.gem, kreis: q.kreis, gem: q.gem, w: q.w, mfh: 1, st: 1, stt: 'Baugesuch', j: null, d: q.d, jt: 'offen, ausgeschrieben ' + dCH(q.d), src: gesSrc(q), rank: 1 }));
    const B = enger || l.herk === 'web' || l.herk === 'ges' ? [] : [...R.bau.map((b, i) => ({ ...reg(b, i, 'bau'), mfh: b.mfh, st: b.s, stt: BAUST[b.s][0].toUpperCase() + BAUST[b.s].slice(1), j: null, jt: '', rank: 1 })), ...R.done.map((b, i) => ({ ...reg(b, i, 'done'), mfh: 1, st: 5, stt: 'Fertig', j: b.j, jt: 'Baujahr ' + b.j, rank: 2 }))];
    const r = [...P, ...B, ...GS].filter(x => l.st.includes(x.st) && ortOk(x) && jOk(x) && (!min || (min === 3 ? x.mfh : (x.w || 0) >= min)) && hit(x.name, x.sub, x.ort, x.gem, x.plz));
    return sortBy(r, l.sort || 'std', { std: x => x.rank * 1e6 - (x.w || 0), name: x => x.name.toLowerCase(), ort: x => x.ort, st: x => x.st, w: x => x.w ?? null, j: x => x.j });
  }
  if (l.tab === 'kauf') {
    const pOk = p => ortOk(p) && qArt(p) && (!S.nurMerk || S.merk.includes(p.id)) && (l.kst === 'alle' || p.status !== 'vergeben') && (!['neu', 'fertig'].includes(l.kst) || (l.kst === 'fertig') === ['fertig', 'kurz_vor'].includes(p.status)) && hit(p.name, p.bauherr, p.kreis, p.gem, p.plz);
    const A = R.projects.filter(p => pOk(p)).flatMap(p => {
      const V = (p.whg || []).filter(w => w[k]), W = V.filter(w => l.kst === 'alle' || !weg(w)).map(w => ({ p, w, v: w[k], ppm: w.m ? w[k] / w.m : null }));
      return V.length ? W : k === 'p' && p.preisVon ? [{ p, w: null, v: p.preisVon, ppm: null }] : [];
    }).filter(({ p, w }) => w ? (!S.q.z.length || zQ(w.z)) && (!l.wtyp || w.typ === l.wtyp) && pQ(w[k]) && (!l.mab || w.m >= +l.mab)
      : qFit(p) === 2 && !l.wtyp && (!l.mab || (p.m2 && p.m2[1] >= +l.mab)));
    return sortBy(A, l.sort || 'preis', { std: x => x.p.name.toLowerCase() + String(x.w ? x.w.z * 10 : 0).padStart(4, '0') + String(x.v).padStart(9, '0'), z: x => x.w ? x.w.z : null, m: x => x.w ? x.w.m ?? null : null, preis: x => x.v, ppm: x => x.ppm });
  }
  if (l.tab === 'ins') {
    const r = FL0(R).filter(x => x.status === 'aktiv' && ortOk(x) && (!l.typ || x.typ === l.typ) && (l.neu === '' || !!x.neubau === (l.neu === '1')) && (k === 'r' || pQ(x.preis)) && (!S.q.z.length || zQ(x.zimmer)) && hit(x.adresse, x.ort, x.plz, x.kreis, TYP[x.typ]));
    return sortBy(r, l.sort || 'preis', { name: x => x.adresse.toLowerCase(), ort: x => x.kreis || x.gem, neu: x => x.neubau ? 0 : 1, preis: x => x.preis, m2: x => x.flaeche, ppm: x => x.ppm });
  }
  return sortBy(R.infra.filter(p => hit(p.name, p.art, p.text)), l.sort || 'j', { name: p => p.name, st: p => ISTAT[p.stand], j: p => p.jahr });
}
function sortBy(a, key, f) { const g = f[key] || Object.values(f)[0], d = S.ls.dir || 1; return a.sort((x, y) => { const u = g(x), v = g(y); if (u == null || v == null) return (u == null) - (v == null); return (u < v ? -1 : u > v ? 1 : 0) * d; }); }
const ortOpts = R => (R.kreise.length ? `<optgroup label="Stadt Zürich">${R.kreise.map(k => `<option>${esc(k)}</option>`).join('')}</optgroup>` : '') + `<optgroup label="Gemeinden">${R.gemeinden.map(g => `<option>${esc(g.n)}</option>`).join('')}</optgroup>`;
function renderList() {
  const R = S.R[S.reg]; if (!R || !R.bau) return; const l = S.ls;
  if (l.tab === 'ins' && !R.listings.length) l.tab = 'neu';
  const tab = (k, t) => `<button role="tab" data-tab="${k}" aria-selected="${l.tab === k}">${t}</button>`;
  const sel = (id, lab, opts) => `<div><label for="l_${id}">${lab}</label><select id="l_${id}" data-f="${id}">${opts.map(([v, t]) => `<option value="${v}" ${String(l[id]) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
  $('listc').innerHTML = `<div class="ltabs" role="tablist">${tab('kauf', pk() === 'r' ? 'Mietpreise' : 'Kaufpreise')}${tab('neu', 'Alle Neubauten')}${R.listings.length ? tab('ins', 'Inserate') : ''}${tab('inf', '<span class="hm">Bahn und Strasse</span><span class="om">Verkehr</span>')}</div>
  <div class="lfilt"><div class="wide"><label for="l_q">Suche</label><input type="text" id="l_q" data-f="q" value="${esc(l.q)}" placeholder="Name, Strasse, Ort" autocomplete="off"></div>
  ${l.tab === 'neu' ? sel('min', 'Wohnungen', [['3', 'ab 3 (Mehrfamilien)'], ['', 'auch kleinere'], ['10', 'ab 10'], ['25', 'ab 25'], ['50', 'ab 50'], ['100', 'ab 100'], ['200', 'ab 200']]) + sel('herk', 'Quelle', [['', 'Alle Quellen'], ['web', 'Projekte mit Webseite'], ['reg', 'Bundesregister'], ...(R.ges.length ? [['ges', 'Baugesuche']] : [])]) + sel('jahr', 'Bezug oder Baujahr', [['', 'Alle Jahre'], ['neu', 'ab 2027'], ...[2026, 2025, 2024, 2023, 2022, 2021, 2020].map(y => [String(y), String(y)])]) + `<div class="wide"><div class="chips" id="l_st">${Object.entries(STG).map(([k, t]) => `<label class="chip"><input type="checkbox" value="${k}" ${l.st.includes(+k) ? 'checked' : ''}> ${t}</label>`).join('')}</div></div>` : ''}
  ${l.tab === 'kauf' ? sel('wtyp', 'Art der Wohnung', [['', 'Alle Arten'], ...WTYP.map(t => [t, t])]) + sel('mab', 'Fläche', [['', 'egal'], ...[50, 75, 100, 125, 150].map(v => [String(v), `ab ${v} m²`])]) + sel('kst', 'Stand', [['', 'Noch zu haben'], ['neu', 'Geplant oder im Bau'], ['fertig', 'Fertig oder kurz davor'], ['alle', 'Auch vergebene']]) : ''}
  ${l.tab === 'ins' ? sel('typ', 'Objektart', [['', 'Alle Arten'], ...Object.entries(TYP)]) + sel('neu', 'Neubau oder Bestand', [['', 'Beides'], ['1', 'Neubau'], ['0', 'Bestand']]) : ''}</div><div id="lres"></div>`;
  listUpd();
}
const Lh = (k, t, c = '') => `<th class="${c}" aria-sort="${S.ls.sort === k ? (S.ls.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button data-sort="${k}">${t}${S.ls.sort === k ? (S.ls.dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`;
function listUpd() {
  const R = S.R[S.reg], l = S.ls, A = listRows(R), V = A.slice(0, l.n); let head, body, note = ''; const k = pk();
  if (l.tab === 'neu') {
    head = Lh('name', 'Projekt') + Lh('ort', 'Ort', 'hm') + Lh('st', 'Stand') + Lh('w', '<span class="hm">Wohnungen</span><span class="om">Whg.</span>', 'n') + Lh('j', 'Bezug', 'hm') + '<th>Quelle</th>';
    body = V.map(x => `<tr class="clk" data-${x.k}="${esc(x.key)}"><td><span class="nm">${x.k === 'prj' ? icoImg(x.st === 1 ? 'prjo' : 'prj', 22) : icoImg(x.k === 'done' ? 'fert' : x.k === 'ges' ? 'ges' : 'bau' + x.st, 18)}<span><button class="lnk">${esc(x.name)}</button><small>${esc(x.sub)}</small><small class="om">${esc(x.ort)}${x.jt ? '. Bezug: ' + esc(x.jt) : ''}</small></span></span></td><td class="hm">${esc(x.ort)}</td><td><span class="hm">${esc(x.stt)}</span><span class="om">${{ 1: 'Geplant', 2: 'Bewilligt', 3: 'Im Bau', 4: x.stt === PSTAT.miete ? 'Miete' : 'Verkauf', 5: 'Fertig', 6: x.stt === PSTAT.offen ? 'Unklar' : 'Vergeben' }[x.st]}</span></td><td class="n">${x.w ? fmt(x.w) : '–'}</td><td class="hm">${esc(x.jt || '–')}</td><td class="src">${srcT(x.src, x.k === 'prj' ? 'Webseite' : x.k === 'ges' ? 'Datensatz' : 'Register') || '–'}</td></tr>`).join('');
    note = 'Pin: Projekt mit Name und Webseite, aus der Websuche. Quadrat: laufendes Bauvorhaben, amtliche Meldung der Gemeinde. Blaues Blatt: Baugesuch aus dem Amtsblatt des Kantons Zürich, das im Register noch fehlt, ein Entscheid steht dort nicht. Violettes Haus: fertiges Mehrfamilienhaus aus dem Register. „Bundesregister“ öffnet den Eintrag zum grössten Gebäude des Vorhabens. Register und Baugesuche nennen weder Preis noch Zimmer. Sie fehlen darum, sobald du danach filterst.';
  } else if (l.tab === 'kauf') {
    head = Lh('std', 'Projekt') + Lh('z', 'Wohnung', 'hm') + Lh('m', 'm²', 'n') + Lh('preis', k === 'r' ? 'Miete im Monat' : 'Kaufpreis', 'n') + Lh('ppm', 'CHF/m²', 'n') + '<th class="hm">Quelle</th>';
    body = V.map(({ p, w, v, ppm }) => { const art = w ? whgZ(w) : p.zi ? spanT(p.zi, zh) + ' Zimmer' : 'Ganzes Projekt', q = w ? { t: 'Angebot', u: w.u || p.ab?.u } : (p.quellen || []).slice(-1)[0], sub = w ? wArt(w) : 'nur Preisspanne bekannt';
      return `<tr class="clk" data-prj="${esc(p.id)}"><td><button class="lnk">${esc(p.name)}</button><small class="hm">${esc(p.kreis || p.gem || '')}, ${esc(PSTAT[p.status])}${p.baurecht ? ', im Baurecht' : ''}</small><small class="om"><b>${art}</b>${w ? stTag(w.st) : ''}<br>${esc(sub)}<br>${esc(p.kreis || p.gem || '')}${p.baurecht ? ', im Baurecht' : ''}. ${srcA(q)}</small></td><td class="hm"><b>${art}</b>${w ? stTag(w.st) : ''}<small>${esc(sub)}</small></td><td class="n">${w ? qm(w.m) : p.m2 ? spanT(p.m2, qm) : '–'}</td><td class="n">${w ? `<button class="lnk calc" data-calc="${esc(p.id)}|${p.whg.indexOf(w)}" title="Kosten berechnen">${fmt(v)}</button>` : p.preisBis ? `${fmt(p.preisVon)} bis ${fmt(p.preisBis)}` : 'ab ' + fmt(p.preisVon)}</td><td class="n"><b>${ppm ? fmt(ppm) : '–'}</b></td><td class="src hm">${srcA(q)}</td></tr>`; }).join('');
    note = k === 'r' ? 'Mieten aus Projektseiten und Inseraten, Stand 23. Dezember 2026, brutto, falls die Projektseite nichts anderes sagt. Preis antippen, um die Wohnkosten zu rechnen.' : 'Angebotspreise aus Projektseiten und Inseraten, Stand 23. Dezember 2026. Preis antippen, um die monatlichen Kosten zu rechnen. Es sind keine bezahlten Preise. Der Quadratmeterpreis ist der Kaufpreis geteilt durch die Wohnfläche. Parkplätze sind meist nicht enthalten. „Im Baurecht“ heisst: Das Land ist nicht im Preis, dafür fällt jedes Jahr ein Zins an.';
  } else if (l.tab === 'ins') {
    head = Lh('name', 'Objekt') + Lh('ort', 'Ort', 'hm') + Lh('neu', 'Bau', 'hm') + Lh('preis', 'Preis', 'n') + Lh('m2', 'm²', 'n hm') + Lh('ppm', 'CHF/m²', 'n') + '<th>Quelle</th>';
    body = V.map(x => `<tr class="clk" data-lst="${esc(x.id)}"><td><button class="lnk">${zi(x.zimmer)} Zimmer, ${esc(TYP[x.typ] || x.typ)}</button><small>${esc(x.adresse)}</small><small class="om">${esc(x.kreis || x.gem || '')}, ${x.neubau ? 'Neubau' : 'Bestand'}, ${fmt(x.flaeche)} m²</small></td><td class="hm">${esc(x.kreis || x.gem || '')}</td><td class="hm">${x.neubau ? 'Neubau' : 'Bestand'}</td><td class="n">${fmt(x.preis)}</td><td class="n hm">${fmt(x.flaeche)}</td><td class="n">${fmt(x.ppm)}</td><td class="src">${httpOk(x.url) ? srcA({ t: 'Inserat', u: x.url }) : esc(x.quelle || '–')}</td></tr>`).join('');
    note = 'Deine eigenen Importe.';
  } else {
    head = Lh('name', 'Projekt') + Lh('st', 'Stand') + Lh('j', 'Jahr', 'n') + '<th>Quelle</th>';
    body = V.map(p => `<tr class="clk" data-infra="${esc(p.id)}"><td><span class="nm">${icoImg('infra', 16)}<span><button class="lnk">${esc(p.name)}</button><small>${esc(p.art)}</small></span></span></td><td>${esc(ISTAT[p.stand])}</td><td class="n">${p.jahr}</td><td class="src">${srcT(p.quellen, 'Webseite')}</td></tr>`).join('');
  }
  $('lres').innerHTML = `<div class="lbarx"><b>${fmt(A.length)} ${l.tab === 'kauf' ? 'Angebote' : 'Treffer'} in ${esc(S.q.ort || R.name)}</b><button class="btn acc sm" id="l_map" ${A.length ? '' : 'disabled'}>Treffer auf der Karte</button>${l.q || (l.tab === 'neu' && (l.min !== '3' || l.herk || l.jahr || l.st.length < 6)) || (l.tab === 'ins' && (l.typ || l.neu)) || (l.tab === 'kauf' && (l.wtyp || l.mab || l.kst)) ? '<button class="btn ghost sm" id="l_reset">Filter löschen</button>' : ''}</div>
  ${l.tab === 'kauf' ? kaufSum(A) : ''}${A.length ? `<div class="card ltab"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>` : '<p class="note">Kein Treffer. Weniger Filter setzen oder die Suche leeren.</p>'}
  ${A.length > l.n ? `<p><button class="btn ghost" id="l_more">Weitere ${Math.min(100, A.length - l.n)} zeigen</button></p>` : ''}${note ? `<p class="hint">${note}</p>` : ''}<p><button class="btn ghost sm" id="l_copy">Tabelle kopieren</button></p>${l.tab === 'kauf' ? ohnePreis(R) : ''}`;
}
/* Quadratmeterpreise nach Grösse und Art, folgt den Filtern */
function kaufSum(A) {
  const V = A.filter(x => x.ppm && !x.p.baurecht); if (V.length < 3) return '';
  const grp = f => groupMed(V, f, 2), Z = ['1 bis 1½', '2 bis 2½', '3 bis 3½', '4 bis 4½', 'ab 5'], g1 = grp(x => Z[Math.min(5, Math.floor(x.w.z)) - 1]).sort((a, b) => Z.indexOf(a.k) - Z.indexOf(b.k)), g2 = grp(x => x.w.typ).sort((a, b) => b.v - a.v);
  return `<div class="grid2 ksum"><div class="card"><h3>CHF/m² nach Zimmern <small>Mitte${pk() === 'r' ? ' im Monat' : ''} (Zahl der Angebote)</small></h3>${barsHtml(g1)}</div><div class="card"><h3>CHF/m² nach Art <small>Mitte (Zahl der Angebote)</small></h3>${g2.length ? barsHtml(g2) : '<p class="hint">Zu wenige Angebote mit dieser Angabe.</p>'}</div></div>${A.some(x => x.p.baurecht) ? '<p class="hint">Angebote im Baurecht sind in diesen Balken nicht dabei, weil dort das Land nicht im Preis ist.</p>' : ''}`;
}
function ohnePreis(R) {
  const mi = pk() === 'r', P = R.projects.filter(p => (mi ? istMiete(p) && !(p.whg || []).some(w => w.r) : istKauf(p) && !p.preisVon && !(p.whg || []).some(w => w.p)) && p.status !== 'vergeben' && ortQ(p)); if (!P.length) return '';
  return `<div class="card" style="margin-top:14px"><h3>${P.length} ${P.length === 1 ? 'Projekt' : 'Projekte'} ${mi ? 'mit Mietwohnungen, aber ohne veröffentlichte Miete' : 'mit Eigentum, aber ohne veröffentlichten Preis'}</h3><div class="olist">${P.slice(0, S.opAll ? P.length : 12).map(p => `<div class="clk" data-prj="${esc(p.id)}"><span><button class="lnk">${esc(p.name)}</button><small>${esc([p.kreis || p.gem, p.zi && spanT(p.zi, zh) + ' Zimmer', p.m2 && spanT(p.m2, qm) + ' m²', p.fertig].filter(Boolean).join(', '))}</small></span>${anfBtn(p)}</div>`).join('')}</div>${P.length > 12 && !S.opAll ? `<p><button class="btn ghost" id="op_all">Alle ${P.length} zeigen</button></p>` : ''}</div>`;
}
function bindList() {
  const c = $('list'), upd = () => { S.ls.n = 50; listUpd(); saveHot(); };
  c.addEventListener('input', e => { const k = e.target.dataset.f; if (k) { S.ls[k] = e.target.value; clearTimeout(bindList.t); bindList.t = setTimeout(upd, k === 'q' ? 180 : 0); } else if (e.target.closest('#l_st')) { S.ls.st = checked('l_st').map(Number); upd(); } });
  c.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const R = S.R[S.reg];
    if (b.id === 'op_all') { S.opAll = true; upd(); return; }
    if (b.dataset.tab) { Object.assign(S.ls, { tab: b.dataset.tab, sort: '', dir: 1, n: 50 }); renderList(); saveHot(); }
    else if (b.dataset.sort) { const k = b.dataset.sort; if (S.ls.sort === k) S.ls.dir = -S.ls.dir; else { S.ls.sort = k; S.ls.dir = ['w', 'm2'].includes(k) ? -1 : 1; } upd(); c.querySelector(`[data-sort=${k}]`)?.focus(); }
    else if (b.id === 'l_more') { S.ls.n += 100; listUpd(); }
    else if (b.id === 'l_reset') { S.ls = { ...LS0, st: [...LS0.st], tab: S.ls.tab }; renderList(); saveHot(); }
    else if (b.id === 'l_copy') { const t = [...listRows(R)].map(x => S.ls.tab === 'kauf' ? [x.p.name, x.p.kreis || x.p.gem || '', x.w ? x.w.z : (x.p.zi || []).join('-'), x.w ? wArt(x.w) : 'Preisspanne', x.w ? x.w.m ?? '' : (x.p.m2 || []).join('-'), x.w ? x.v : [x.p.preisVon, x.p.preisBis].filter(Boolean).join('-'), x.ppm ? Math.round(x.ppm) : '', x.w ? x.w.st || '' : '', x.w ? x.w.u : ''] : S.ls.tab === 'neu' ? [x.name, x.plz || x.ort, x.stt, x.w ?? '', x.jt, x.src.map(q => q.u).join(' ')] : S.ls.tab === 'ins' ? [x.adresse, x.ort, x.preis, x.flaeche, Math.round(x.ppm), x.url || x.quelle] : [x.name, ISTAT[x.stand], x.jahr, x.quellen.map(q => q.u).join(' ')]).map(r => r.join('\t')).join('\n'); try { await navigator.clipboard.writeText(t); b.textContent = 'Kopiert'; } catch (er) { b.textContent = 'Kopieren nicht erlaubt'; } }
    else if (b.id === 'l_map') {
      const A = listRows(R), t = S.ls.tab, ids = k => new Set(A.filter(x => x.k === k).map(x => x.key));
      S.pick = t === 'inf' ? null : { prj: t === 'neu' ? ids('prj') : t === 'kauf' ? new Set(A.map(x => x.p.id)) : new Set(), bau: t === 'neu' ? ids('bau') : new Set(), ges: t === 'neu' ? ids('ges') : new Set(), fert: t === 'neu' ? ids('done') : new Set(), lst: t === 'ins' ? new Set(A.map(x => x.id)) : new Set() };
      S.Lalt ||= { ...L };
      if (t === 'neu') L.prj = L.bauv = L.ges = L.fert = true; else if (t === 'ins') L.lst = true; else if (t === 'kauf') L.prj = true; else L.infra = true;
      buildLayerUIChecks(); closePanel(); location.hash = 'karte'; applyLayerVis(); applyFilters();
      const P = t === 'neu' ? A.map(x => x.k === 'prj' ? R.projects.find(p => p.id === x.key) : x.k === 'done' ? R.done[x.key] : x.k === 'ges' ? R.ges[x.key] : R.bau[x.key]) : t === 'ins' ? A : t === 'kauf' ? A.map(x => x.p) : A.flatMap(p => p.pts.map(q => ({ lon: q[0], lat: q[1] }))), X = P.map(p => p.lon), Y = P.map(p => p.lat);
      setTimeout(() => { map.resize(); map.fitBounds([[Math.min(...X), Math.min(...Y)], [Math.max(...X), Math.max(...Y)]], { padding: 60, maxZoom: 15 }); }, 60);
    }
  });
}
const buildLayerUIChecks = () => { for (const c of document.querySelectorAll('[data-l]')) if (c.dataset.l in L) c.checked = !!L[c.dataset.l]; };

/* ---------- Anfrage an den Anbieter ----------
   Die Seite kann selbst keine E-Mail verschicken. Sie bereitet Empfänger, Betreff und Text vor und übergibt sie dem Mailprogramm. */
const AN = { get() { try { return JSON.parse(localStorage.getItem('immoatlas.anfrage.v1') || '{}'); } catch (e) { return AN.m || {}; } }, set(o) { AN.m = o; try { localStorage.setItem('immoatlas.anfrage.v1', JSON.stringify(o)); } catch (e) { } } };
const FRAGEN = [['preis', 'Kaufpreis und Preis pro m²', 'Mietzins und Nebenkosten', 1], ['fl', 'Genaue Wohnfläche und Grundriss', '', 1], ['frei', 'Was noch frei ist', '', 1], ['liste', 'Ganze Preisliste', 'Ganze Mietzinsliste', 1], ['neben', 'Nebenkosten und Erneuerungsfonds', 'Kaution und Vertragsdauer', 0], ['park', 'Parkplatz und Kosten', '', 0], ['bezug', 'Bezugstermin', '', 0], ['termin', 'Besichtigung oder Beratung', '', 0]];
const FTEXT = { preis: ['Kaufpreis und Preis pro Quadratmeter Wohnfläche', 'Nettomietzins und Nebenkosten pro Monat'], fl: ['Genaue Wohnfläche, Aussenfläche und Grundriss'], frei: ['Stand der Verfügbarkeit (frei, reserviert, verkauft)', 'Stand der Verfügbarkeit'], liste: ['Aktuelle Preisliste aller Wohnungen im Projekt', 'Aktuelle Mietzinsliste aller Wohnungen im Projekt'], neben: ['Nebenkosten und Einlage in den Erneuerungsfonds pro Jahr', 'Kaution und Mindestdauer des Vertrags'], park: ['Verfügbare Parkplätze und deren Kosten'], bezug: ['Voraussichtlicher Bezugstermin'], termin: ['Möglichkeit für eine Besichtigung oder ein Beratungsgespräch'] };
const mailOk = m => /^[^\s@,;:?&<>()"]+@[^\s@,;:?&<>()"]+\.[a-z]{2,}$/i.test(m || '');
/* Auswahl: erst die bekannten Wohnungen, dann die übrigen Zimmerzahlen des Projekts */
function anfOpts(p) {
  const W = (p.whg || []).filter(w => !weg(w)).sort((a, b) => (a.z || 99) - (b.z || 99) || (a.p || 9e9) - (b.p || 9e9));
  // viele Wohnungen: nach Zimmerzahl zusammenfassen
  const o = W.length > 14 ? whgGruppen(W).filter(g => g.z).map(g => ({ k: 'g' + g.z, t: `${zh(g.z)} Zimmer${g.m !== '–' ? ', ' + g.m + ' m²' : ''}`, s: `${g.n} ${g.n === 1 ? 'Wohnung' : 'Wohnungen'} auf der Projektseite${g.p !== '–' ? ', CHF ' + g.p : g.r !== '–' ? ', Miete CHF ' + g.r : ''}`, m: `${zh(g.z)} Zimmer${g.m !== '–' ? ', ' + g.m + ' m²' : ''}`, fehlt: g.p === '–' && g.r === '–' })) : W.map((w, i) => ({ k: 'w' + i, t: `${whgZ(w)}${w.m ? ', ' + qm(w.m) + ' m²' : ''}`, s: [wArt(w), w.r ? 'Miete CHF ' + mietT(w) : w.p ? 'CHF ' + fmt(w.p) + (w.m ? ', ' + fmt(wppm(w)) + ' pro m²' : '') : 'Preis fehlt'].join('. '), st: w.st,
    m: `${whgZ(w)}${w.m ? ', ' + qm(w.m) + ' m²' : ''}${[w.typ && w.typ !== 'Etage' ? w.typ.replace('Attika oder Dach', 'Attika/Dach') : '', w.lage, /^Wohnung |Haus \d|strasse \d/.test(w.mk || '') ? w.mk : ''].filter(Boolean).map(x => ', ' + x).join('')}${w.p ? ` (im Inserat CHF ${fmt(w.p)})` : ''}`, fehlt: !(w.p || w.r) || !w.m }));
  const [a, b] = p.zi || [1.5, 5.5], da = new Set(W.map(w => Math.floor(w.z)));
  for (let z = Math.floor(a); z <= b; z++) if (!da.has(z)) { const x = p.zi && z === Math.floor(a) ? a : z + 0.5 <= b ? z + 0.5 : z; o.push({ k: 'z' + z, t: `${zh(x)} Zimmer`, s: p.zi ? 'im Projekt vorhanden, Fläche und Preis fehlen' : 'Grösse nicht bestätigt', m: `${zh(x)} Zimmer`, fehlt: 1 }); }
  return o;
}
const anfP = () => S.anf && (S.projects.concat(S.imports).find(p => p.id === S.anf.id));
function anfText() {
  const A = S.anf, p = anfP(), mi = A.art === 'miete' ? 1 : 0, sel = anfOpts(p).filter(o => A.sel.includes(o.k)), ort = p.gem || '', viele = sel.length !== 1;
  const F = FRAGEN.filter(f => A.fr.includes(f[0])).map(f => '- ' + (FTEXT[f[0]][mi] || FTEXT[f[0]][0]));
  const fl = (A.mv || A.mb) ? `- Wohnfläche ${A.mv ? 'ab ' + A.mv : ''}${A.mv && A.mb ? ' ' : ''}${A.mb ? 'bis ' + A.mb : ''} m²` : '';
  const L = [...sel.map(o => '- ' + o.m), fl].filter(Boolean);
  const was = L.length ? `Ich interessiere mich für das Projekt «${p.name}»${ort && !p.name.includes(ort) ? ' in ' + ort : ''} und möchte ${mi ? 'eine Wohnung mieten' : 'eine Wohnung kaufen'}. Es geht um:\n${L.join('\n')}` : `Ich interessiere mich für das Projekt «${p.name}»${ort && !p.name.includes(ort) ? ' in ' + ort : ''} und möchte ${mi ? 'eine Wohnung mieten' : 'eine Wohnung kaufen'}. Welche Wohnungen sind noch frei?`;
  return { s: `Anfrage ${p.name}${sel.length && sel.length < 3 ? ': ' + sel.map(o => o.t).join(' und ') : ''}`,
    b: ['Guten Tag', was, F.length ? `Bitte senden Sie mir dazu folgende Angaben:\n${F.join('\n')}` : '', L.length ? `Falls ${viele ? 'diese Wohnungen' : 'diese Wohnung'} nicht mehr verfügbar ${viele ? 'sind' : 'ist'}, freue ich mich über Angaben zu ähnlichen freien Wohnungen.` : '', 'Vielen Dank und freundliche Grüsse' + (A.name ? '\n' + A.name : '') + (A.tel ? '\nTelefon ' + A.tel : '')].filter(Boolean).join('\n\n') };
}
function openAnf(id, st, q) {
  const p = S.projects.concat(S.imports).find(q => q.id === id); if (!p) return;
  const g = AN.get(), O = anfOpts(p), kauf = istKauf(p) && istMiete(p) ? S.q.art !== 'miete' : istKauf(p) || (!istMiete(p) && S.q.art !== 'miete');
  S.anf = st || { id, sel: O.length > 4 ? [] : O.filter(o => o.k[0] === 'w' && o.fehlt && o.st !== 'reserviert').map(o => o.k), fr: FRAGEN.filter(f => f[3]).map(f => f[0]), art: kauf ? 'kauf' : 'miete', mv: '', mb: '', name: g.name || '', tel: g.tel || '', mail: g.mails?.[id] || p.kontakt?.mail || '', betreff: null, text: null, ...(q?.length ? { q } : {}) };
  renderAnf(); const d = $('anf'); if (!d.open) d.showModal(); d.scrollTop = 0; saveHot();
}
function renderAnf() {
  const A = S.anf, p = anfP(), O = anfOpts(p), k = p.kontakt || {}, mi = A.art === 'miete' ? 1 : 0, web = k.web || (p.quellen || []).find(q => httpOk(q.u))?.u, beide = !!(istKauf(p) && istMiete(p)) || (!istKauf(p) && !istMiete(p));
  const chk = (n, v, on, t) => `<label class="chip"><input type="checkbox" name="${n}" value="${v}" ${on ? 'checked' : ''}> ${esc(t)}</label>`, bek = O.filter(o => o.k[0] !== 'z'), rest = O.filter(o => o.k[0] === 'z');
  $('anf').innerHTML = `<form id="anff" method="dialog"><div class="hd"><h2>Anfrage: ${esc(p.name)}</h2><p class="hint">${esc([p.kreis || p.gem, PSTAT[p.status], p.wohnungen ? p.wohnungen + ' Wohnungen' : ''].filter(Boolean).join(', '))}</p><button type="button" class="x" id="anfx" aria-label="Schliessen">×</button></div>
  ${beide ? `<fieldset><legend>Kaufen oder mieten</legend><div class="chips">${[['kauf', 'Kaufen'], ['miete', 'Mieten']].map(([v, t]) => `<label class="chip"><input type="radio" name="art" value="${v}" ${A.art === v ? 'checked' : ''}> ${t}</label>`).join('')}</div></fieldset>` : ''}
  <fieldset><legend>Welche Wohnungen?</legend>${bek.length ? `<div class="wsel">${bek.map(o => `<label><input type="checkbox" name="sel" value="${o.k}" ${A.sel.includes(o.k) ? 'checked' : ''}><span><b>${o.t}</b>${stTag(o.st)}<small>${esc(o.s)}</small></span></label>`).join('')}</div>` : ''}
  ${rest.length ? `<p class="hint">${bek.length ? 'Weitere Grössen im Projekt, dazu fehlen Angaben:' : p.zi ? `Laut Quelle gibt es ${spanT(p.zi, zh)} Zimmer${p.m2 ? ` mit ${spanT(p.m2, qm)} m²` : ''}:` : 'Die Quellen nennen keine Grössen. Wähle, was du suchst:'}</p><div class="chips">${rest.map(o => chk('sel', o.k, A.sel.includes(o.k), o.t)).join('')}</div>` : ''}
  <div class="row"><div><label for="an_mv">Fläche ab m²</label><input type="number" id="an_mv" name="mv" min="10" max="500" value="${esc(A.mv)}" placeholder="egal"></div><div><label for="an_mb">bis m²</label><input type="number" id="an_mb" name="mb" min="10" max="500" value="${esc(A.mb)}" placeholder="egal"></div></div></fieldset>
  <fieldset><legend>Was willst du wissen?</legend><div class="chips">${FRAGEN.map(f => chk('fr', f[0], A.fr.includes(f[0]), mi && f[2] || f[1])).join('')}</div></fieldset>
  <fieldset><legend>Von dir</legend><div class="row"><div><label for="an_name">Name</label><input type="text" id="an_name" name="name" value="${esc(A.name)}" autocomplete="name"></div><div><label for="an_tel">Telefon (freiwillig)</label><input type="text" inputmode="tel" id="an_tel" name="tel" value="${esc(A.tel)}" autocomplete="tel"></div></div><p class="hint">Bleibt auf diesem Gerät gespeichert.</p></fieldset>
  <fieldset><legend>An den Anbieter</legend><label for="an_mail">E-Mail-Adresse</label><input type="text" inputmode="email" id="an_mail" name="mail" value="${esc(A.mail)}" placeholder="Adresse von der Webseite" autocomplete="off" autocapitalize="none" spellcheck="false">
  <p class="hint">${k.mail ? `${k.wer ? 'Hinterlegt: ' + esc(k.wer) + '. ' : ''}Adresse aus der Websuche, von novanest oder der Projektseite, Stand 23. Dezember 2026.` : `Für dieses Projekt habe ich keine E-Mail-Adresse gefunden${k.wer ? `. Anbieter: ${esc(k.wer)}` : ''}. Schau auf der Webseite nach und trage sie hier ein, dann ist sie beim nächsten Mal da.`}${k.note ? ' ' + esc(k.note) : ''}</p>${web ? `<p style="margin:0"><a class="btn ghost sm" style="display:inline-flex;align-items:center;text-decoration:none" href="${esc(web)}" target="_blank" rel="noopener">Webseite öffnen&nbsp;↗</a></p>` : ''}</fieldset>
  <fieldset><legend>Dein Text</legend><label for="an_bet">Betreff</label><input type="text" id="an_bet" name="betreff"><label for="an_text">Nachricht</label><textarea id="an_text" name="text" rows="14"></textarea><p id="an_auto" hidden><button type="button" class="btn ghost sm" id="an_neu">Text neu erstellen</button></p></fieldset>
  <div class="ft"><a class="btn acc" id="an_go">Im Mailprogramm absenden</a><button type="button" class="btn ghost" id="an_copy">Text kopieren</button><button type="button" class="btn ghost" id="an_copym">Adresse kopieren</button>${A.q?.length ? `<button type="button" class="btn ghost" id="an_next">Weiter: ${esc((S.projects.find(x => x.id === A.q[0]) || {}).name || '')}</button>` : ''}<p class="hint" id="an_msg" role="status"></p></div></form>`;
  anfUpd();
}
function anfUpd() {
  const A = S.anf, t = anfText(), bet = A.betreff ?? t.s, txt = A.text ?? t.b, ok = mailOk(A.mail), go = $('an_go');
  if (document.activeElement !== $('an_bet')) $('an_bet').value = bet;
  if (document.activeElement !== $('an_text')) $('an_text').value = txt;
  $('an_auto').hidden = A.text == null && A.betreff == null; $('an_copym').hidden = !ok;
  if (ok) { go.href = `mailto:${encodeURIComponent(A.mail).replace('%40', '@')}?subject=${encodeURIComponent(bet)}&body=${encodeURIComponent(txt.replace(/\r?\n/g, '\r\n'))}`; go.removeAttribute('aria-disabled'); } else { go.removeAttribute('href'); go.setAttribute('aria-disabled', 'true'); }
  $('an_msg').textContent = ok ? `Öffnet dein Mailprogramm mit Text und Empfänger ${A.mail}. Gesendet wird erst, wenn du dort auf Senden tippst. Öffnet sich nichts, kopiere Adresse und Text.` : A.mail ? 'Diese E-Mail-Adresse ist noch nicht vollständig.' : 'Zum Senden fehlt noch die E-Mail-Adresse des Anbieters.';
}
function closeAnf() { S.anf = null; const d = $('anf'); if (d.open) d.close(); saveHot(); }
function bindAnf() {
  const d = $('anf');
  d.addEventListener('cancel', () => { S.anf = null; saveHot(); });
  d.addEventListener('submit', e => e.preventDefault());
  d.addEventListener('input', e => {
    const A = S.anf, n = e.target.name; if (!A || !n) return; const all = k => [...d.querySelectorAll(`[name=${k}]:checked`)].map(i => i.value);
    if (n === 'sel' || n === 'fr') A[n] = all(n); else if (n === 'art') { A.art = e.target.value; const y = d.scrollTop; renderAnf(); d.scrollTop = y; d.querySelector(`[name=art][value=${A.art}]`).focus({ preventScroll: true }); } else A[n] = e.target.value.trimStart();
    if (['name', 'tel', 'mail'].includes(n)) { const g = AN.get(); if (n === 'mail') { g.mails ||= {}; const std = anfP().kontakt?.mail || ''; A.mail = A.mail.trim(); if (mailOk(A.mail) && A.mail !== std) g.mails[A.id] = A.mail; else delete g.mails[A.id]; } else g[n] = A[n]; AN.set(g); }
    anfUpd(); saveHot();
  });
  d.addEventListener('click', async e => {
    if (e.target === d || e.target.id === 'anfx') return closeAnf();
    const A = S.anf, id = e.target.id; if (!A) return;
    const cp = async (t, ok) => { try { await navigator.clipboard.writeText(t); $('an_msg').textContent = ok; } catch (er) { $('an_msg').textContent = 'Kopieren ist hier nicht erlaubt. Markiere den Text und kopiere ihn von Hand.'; } };
    const log = () => { const g = AN.get(); (g.log ||= {})[A.id] = todayStr(); AN.set(g); };
    if (id === 'an_next') return openAnf(A.q[0], null, A.q.slice(1));
    if (id === 'an_neu') { A.text = A.betreff = null; anfUpd(); saveHot(); }
    else if (id === 'an_copy') { log(); cp(`${$('an_bet').value}\n\n${$('an_text').value}`, 'Betreff und Text sind kopiert.'); }
    else if (id === 'an_copym') cp(A.mail, 'Die Adresse ist kopiert.');
    else if (id === 'an_go') { if (!e.target.hasAttribute('href')) { e.preventDefault(); $('an_mail').focus(); } else log(); }
  });
}

/* ---------- Suche: Kaufen oder Mieten, Ort, Preis, Zimmer ---------- */
const ART = { kauf: 'Kaufen', miete: 'Mieten', alle: 'Beides' };
const pk = () => S.q.art === 'miete' ? 'r' : 'p';
const qArt = p => !['kauf', 'miete'].includes(S.q.art) || (!istKauf(p) && !istMiete(p)) || (S.q.art === 'kauf' ? istKauf(p) : istMiete(p));
const ortQ = o => !S.q.ort || o.kreis === S.q.ort || o.gem === S.q.ort;
const zQ = v => v != null && S.q.z.some(k => k === 5 ? v >= 5 : Math.floor(v) === k);
const pQ = v => (!S.q.p0 || v >= +S.q.p0) && (!S.q.p1 || v <= +S.q.p1);
const offers = (p, k = pk()) => (p.whg || []).filter(w => w[k] && !weg(w));
/* tiefster Preis (p) oder tiefste Miete (r) des Projekts */
function abP(p, k = pk()) { const O = offers(p, k); return O.length ? Math.min(...O.map(w => w[k])) : k === 'p' ? p.preisVon || null : null; }
const kurzP = (v, k = pk()) => v == null ? '' : k === 'r' ? fmt(v) : (v / 1e6).toFixed(2).replace('.', ',');
const pillT = p => p.status === 'vergeben' ? '' : kurzP(abP(p));
/* 2 passt, 1 passt vielleicht (Preis oder Zimmer nicht bekannt), 0 passt nicht */
function qFit(p) {
  if (!qArt(p) || (S.nurMerk && !S.merk.includes(p.id))) return 0;
  const price = S.q.p0 || S.q.p1, z = S.q.z.length > 0, k = pk(); if (!price && !z) return 2;
  const W = p.whg || [], O = offers(p, k);
  if (O.some(w => (!z || zQ(w.z)) && (!price || pQ(w[k])))) return 2;
  const zi = !z ? true : W.some(w => zQ(w.z)) ? true : p.zi ? S.q.z.some(n => n === 5 ? p.zi[1] >= 5 : Math.floor(p.zi[0]) <= n && p.zi[1] >= n) : null;
  if (zi === false) return 0;
  if (!price) return zi ? 2 : 1;
  if (O.length) return z && !O.some(w => zQ(w.z)) ? 1 : 0;
  if (k === 'p' && p.preisVon) return (!S.q.p1 || p.preisVon <= +S.q.p1) && (!S.q.p0 || (p.preisBis || Infinity) >= +S.q.p0) ? zi ? 2 : 1 : 0;
  return 1;
}
/* Ort in die alten Filterfelder spiegeln, dann alles neu zeichnen */
function qSync() { const R = S.R[S.reg], o = S.q.ort; if (R && o && !R.kreise.includes(o) && !R.gemeinden.some(g => g.n === o)) S.q.ort = ''; const kr = /^Kreis /.test(S.q.ort); $('f_kreis').value = kr ? S.q.ort : ''; $('f_gem').value = kr ? '' : S.q.ort; }
function qSet(o) { Object.assign(S.q, o); if (S.pick) $('pickx').onclick(); S.ls.n = 50; S.ln = 40; if ('ohne' in o) $('f_ohne').checked = o.ohne; if ('art' in o) { S.q.p0 = S.q.p1 = ''; S.rk.tab = o.art === 'miete' ? 'miete' : 'kauf'; } qSync(); applyFilters(); if ('art' in o) { applyLayerVis(); if (S.view === 'liste') renderList(); } if (S.view === 'vergleich') renderComp(); }
const preisT = v => pk() === 'r' ? fmt(v) : v >= 1e6 ? String(+(v / 1e6).toFixed(2)).replace('.', ',') + ' Mio.' : fmt(v);
const qPreisT = () => { const { p0, p1 } = S.q; return p0 && p1 ? `${preisT(p0)} bis ${preisT(p1)}` : p1 ? 'bis ' + preisT(p1) : p0 ? 'ab ' + preisT(p0) : 'Preis'; };
const zimT = () => S.q.z.length ? [...S.q.z].sort().map(z => z === 5 ? '5+' : z).join(', ') + ' Zi.' : 'Zimmer';
/* wie viele Einstellungen unter „Mehr“ vom Standard abweichen */
function mehrN() { const F = readF(); return [F.plz, F.view, S.box || S.circle || S.poly, F.doev != null, F.dschule != null, F.deink != null, F.dbahn != null, !F.mfh, F.w0 != null, F.fj !== 2020, F.pst.length !== Object.keys(PSTAT).length - 1 || F.pst.includes('vergeben'), S.q.ohne].filter(Boolean).length; }
function renderFbar() {
  const n = mehrN(), a = S.q.art || 'alle', pill = (k, t, on) => `<button class="fp${on ? ' on' : ''}" data-fp="${k}" aria-haspopup="dialog" aria-expanded="${S.fp === k}">${esc(t)}<i class="car"></i></button>`;
  $('fbar').innerHTML = `<div class="seg2 hm" role="group" aria-label="Kaufen oder mieten">${Object.entries(ART).map(([k, t]) => `<button data-art="${k}" aria-pressed="${a === k}">${t}</button>`).join('')}</div><button class="fp on om2" data-fp="art" aria-haspopup="dialog">${ART[a]}<i class="car"></i></button>${pill('ort', S.q.ort || 'Ort', S.q.ort)}${pill('preis', pk() === 'r' && !S.q.p0 && !S.q.p1 ? 'Miete' : qPreisT(), S.q.p0 || S.q.p1)}${pill('zim', zimT(), S.q.z.length)}<button class="fp${n ? ' on' : ''}" id="b_mehr">Mehr${n ? ` <b class="nr">${n}</b>` : ''}</button>${S.q.ort || S.q.p0 || S.q.p1 || S.q.z.length || n ? '<button class="fp leer" id="b_leer">Zurücksetzen</button>' : ''}`;
}
const PST = { p: [750e3, 1e6, 1.25e6, 1.5e6, 2e6, 3e6], r: [1500, 2000, 2500, 3000, 4000] };
function openFp(k, btn) {
  const R = S.R[S.reg], d = $('fpop'); if (!R) return; if (S.fp === k) return closeFp(); S.fp = k;
  const n = o => R.projects.filter(p => qArt(p) && p.status !== 'vergeben' && (p.kreis === o || p.gem === o)).length, ch = (v, t, on, a) => `<button class="ch${on ? ' on' : ''}" ${a}="${esc(v)}">${t}</button>`;
  d.innerHTML = k === 'art' ? `<h3>Was suchst du?</h3><div class="chg">${Object.entries(ART).map(([v, t]) => ch(v, t, (S.q.art || 'alle') === v, 'data-art')).join('')}</div>`
    : k === 'ort' ? `<h3>Ort</h3><div class="chg">${ch('', 'Ganze Region', !S.q.ort, 'data-ort')}</div>${R.kreise.length ? `<h4>Stadt Zürich</h4><div class="chg">${ch('Zürich', `Ganze Stadt <small>${n('Zürich')}</small>`, S.q.ort === 'Zürich', 'data-ort')}${[...R.kreise].sort((a, b) => a.slice(6) - b.slice(6)).map(o => ch(o, `${esc(o)} <small>${n(o)}</small>`, S.q.ort === o, 'data-ort')).join('')}</div>` : ''}<h4>Gemeinden</h4><div class="chg">${R.gemeinden.filter(g => !(R.kreise.length && g.n === 'Zürich')).map(g => [g.n, n(g.n)]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([o, z]) => ch(o, `${esc(o)} <small>${z}</small>`, S.q.ort === o, 'data-ort')).join('')}</div><p class="hint">Die Zahl nennt Neubauprojekte, die noch nicht vergeben sind.</p>`
    : k === 'preis' ? `<h3>${pk() === 'r' ? 'Miete im Monat' : 'Kaufpreis'}</h3><div class="row"><div><label for="q_p0">ab CHF</label><input id="q_p0" inputmode="numeric" value="${S.q.p0 ? fmt(S.q.p0) : ''}" placeholder="egal"></div><div><label for="q_p1">bis CHF</label><input id="q_p1" inputmode="numeric" value="${S.q.p1 ? fmt(S.q.p1) : ''}" placeholder="egal"></div></div><div class="chg">${PST[pk()].map(v => ch(v, 'bis ' + preisT(v), +S.q.p1 === v, 'data-p1')).join('')}${ch('', 'egal', !S.q.p1 && !S.q.p0, 'data-p1')}</div><p class="hint">Nur ein Teil der Projekte nennt Preise. Die anderen kannst du in der Liste einblenden.</p><button class="btn ghost" data-go="rechner">Was kann ich mir leisten?</button>`
    : `<h3>Zimmer</h3><div class="chg">${[1, 2, 3, 4, 5].map(z => ch(z, z === 5 ? 'ab 5' : `${z} bis ${z}½`, S.q.z.includes(z), 'data-z')).join('')}</div><p class="hint">Mehrere Grössen sind möglich.</p>`;
  d.insertAdjacentHTML('beforeend', '<div class="fuss"><button class="btn acc fertig" data-fpx>Fertig</button></div>');
  d.hidden = false; const r = btn.getBoundingClientRect(); d.style.left = mobil() ? '' : Math.max(12, Math.min(r.left, innerWidth - 412)) + 'px'; d.style.top = mobil() ? '' : r.bottom + 8 + 'px';
  for (const b of document.querySelectorAll('[data-fp]')) b.setAttribute('aria-expanded', b.dataset.fp === k);
}
function closeFp() { S.fp = null; $('fpop').hidden = true; for (const b of document.querySelectorAll('[data-fp]')) b.setAttribute('aria-expanded', 'false'); }
const zahl = t => { const v = parseFloat(String(t).replace(/[^\d,.-]/g, '').replace(',', '.')); return isFinite(v) ? v : ''; };
const zahlG = t => { const v = String(t).replace(/\D/g, ''); return v ? +v : ''; }; // ganze Beträge
function resetQ() { $('b_reset').onclick(); }
function openSide(t) { closeFp(); $('side').classList.add('open'); for (const x of document.querySelectorAll('.tabs [data-t]')) x.setAttribute('aria-selected', x.dataset.t === t); $('pf').hidden = t !== 'f'; $('pl').hidden = t !== 'l'; $('side').scrollTop = 0; }

/* ---------- Projektliste neben der Karte ---------- */
const HERZ = '<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z"/></svg>';
const merkBtn = p => `<button class="hz" data-merk="${esc(p.id)}" aria-pressed="${S.merk.includes(p.id)}" aria-label="${esc(p.name)} merken">${HERZ}</button>`;
const LSORT = { preis: 'Günstigste zuerst', ppm: 'Tiefster Preis pro m²', bezug: 'Frühester Bezug', gross: 'Grösste zuerst' };
const ppmP = p => pk() === 'r' ? median(offers(p).filter(w => w.m).map(w => w.r / w.m)) : p.ppmMed || null;
function lrow(p) {
  const v = abP(p), z = p.zi && spanT(p.zi, zh).replace(' bis ', ' bis ') + ' Zi.';
  return `<div class="lr clk${S.sel?.t === 'prj' && S.sel.id === p.id ? ' on' : ''}" data-prj="${esc(p.id)}"><span class="a"><button class="lnk">${esc(p.name)}</button><small>${esc([p.kreis || p.gem, pw(p) ? fmt(pw(p)) + ' Whg.' : '', z].filter(Boolean).join(' · '))}</small><small>${esc(PSTAT[p.status])}${p.fertig && p.fertig !== 'offen' && p.status !== 'fertig' ? ', Bezug ' + esc(p.fertig) : ''}</small></span><span class="p">${v ? `<b>ab ${pk() === 'r' ? fmt(v) : kurzP(v) + ' Mio.'}</b>` : ''}${p.frei ? `<small class="frei">${fmt(p.frei)} frei</small>` : ''}</span>${merkBtn(p)}</div>`;
}
function renderLp() {
  const R = S.R[S.reg]; if (!R) return; const mi = pk() === 'r', P = S.pick ? R.projects.filter(p => S.pick.prj.has(p.id)) : FP, nl = v => v ?? Infinity;
  const so = { preis: p => nl(abP(p)), ppm: p => nl(ppmP(p)), bezug: p => nl(p.jahr), gross: p => -(pw(p) || 0) }[S.lsort], srt = a => [...a].sort((x, y) => so(x) - so(y) || (pw(y) || 0) - (pw(x) || 0));
  const A = srt(P.filter(p => abP(p))), B = srt(P.filter(p => !abP(p))), V = [...A, ...B], n = V.length, k = Math.min(S.ln, n);
  $('lphd').innerHTML = `<h2>${n ? `${fmt(n)} ${n === 1 ? 'Projekt' : 'Projekte'}${S.q.ort ? ' in ' + esc(S.q.ort) : ''}` : 'Kein Projekt passt'}</h2><p>${A.length ? `${fmt(A.length)} mit ${mi ? 'Miete' : 'Kaufpreis'}${B.length ? `, ${fmt(B.length)} ohne Preisangabe` : ''}` : n ? `Keines nennt ${mi ? 'eine Miete' : 'einen Kaufpreis'}` : 'Preis erhöhen, mehr Zimmergrössen wählen oder den Ort weiter fassen.'}</p><div class="lpc"><label class="sr" for="lpsort">Sortieren</label><select id="lpsort">${Object.entries(LSORT).map(([v, t]) => `<option value="${v}" ${S.lsort === v ? 'selected' : ''}>${t}</option>`).join('')}</select><button class="ch${S.nurMerk ? ' on' : ''}" id="lpmerk" aria-pressed="${S.nurMerk}">Gemerkt <small>${S.merk.length}</small></button></div>`;
  $('lprows').innerHTML = V.slice(0, k).map((p, i) => (i === A.length && A.length ? '<h3 class="lpt">Ohne Preisangabe</h3>' : '') + lrow(p)).join('') + (n > k ? `<button class="btn ghost" id="lpmore">Weitere ${Math.min(40, n - k)} zeigen</button>` : '') + (!S.pick && FM.length && !S.q.ohne ? `<div class="fehl"><p>Bei ${fmt(FM.length)} weiteren Projekten fehlt ${S.q.p0 || S.q.p1 ? S.q.z.length ? 'Preis oder Zimmerzahl' : 'der Preis' : 'die Zimmerzahl'}. Sie könnten auch passen.</p><button class="btn ghost" id="lpohne">Auch diese zeigen</button></div>` : '');
}

/* ---------- Preise ähnlicher Projekte im selben Gebiet ---------- */
function umfeldHtml(R, p, mi) {
  const k = mi ? 'r' : 'p', f = q => mi ? median(offers(q, 'r').filter(w => w.m).map(w => w.r / w.m)) : q.baurecht ? null : q.ppmMed, geb = p.kreis || p.gem;
  const A = R.projects.filter(q => (q.kreis || q.gem) === geb && (q.id === p.id || f(q))).map(q => ({ q, v: f(q) })).filter(x => x.v).sort((a, b) => a.v - b.v), alle = median(R.projects.map(f).filter(Boolean)), i = A.findIndex(x => x.q.id === p.id), V = A.length > 9 ? A.slice(Math.max(0, Math.min(i - 4, A.length - 9)), Math.max(0, Math.min(i - 4, A.length - 9)) + 9) : A;
  const mine = f(p); if (!mine && !A.length) return `<p class="hint">Für ${esc(geb)} habe ich keine Preise pro m² aus anderen Neubauprojekten.</p>`;
  return `<section class="blk"><h3>${mi ? 'Miete' : 'Preis'} pro m² in ${esc(geb)}</h3>${barsHtml(V.map(x => ({ k: x.q.name, v: x.v, c: x.q.id === p.id ? 'var(--sel)' : null })))}<p class="hint">Mitte der ${mi ? 'Mieten im Monat' : 'Angebotspreise'} je Neubauprojekt, dieses Projekt in Orange.${alle ? ` Mitte aller Projekte in der Region: ${fmt(alle)} CHF.` : ''} Angebote, keine bezahlten Preise.</p></section>`;
}

/* ---------- Überblick: Kennzahlen, Preise nach Gebiet, Bezugsjahre, Schrittfolge ---------- */
function stepsHtml() {
  const c = S.cmp.length, st = [['Gebiet', S.q.ort || 'ganze Region', 'ort', !!S.q.ort], ['Projekte', fmt(FP.length) + ' passen', 'projekte', FP.length > 0 && FP.length < 40], ['Vergleich', c ? c + ' gewählt' : 'bis zu 4', 'vergleich', c > 1], ['Kosten', S.rk.eink ? 'gerechnet' : 'tragbar?', 'rechner', !!S.rk.eink], ['Anfrage', 'an Anbieter', 'anfrage', S.cmp.some(id => AN.get().log?.[id])]];
  return `<ol class="steps">${st.map(([t, s, g, ok], i) => `<li><button data-go="${g}" class="${ok ? 'ok' : ''}"><i>${ok ? '✓' : i + 1}</i><span><b>${t}</b><small>${esc(s)}</small></span></button></li>`).join('')}</ol>`;
}
function ueberHtml(R) {
  const mi = pk() === 'r', k = pk(), O = P => P.flatMap(p => offers(p).map(w => ({ p, w, ppm: w.m && !p.baurecht ? w[k] / w.m : null }))), A = O(FP).filter(x => (!S.q.z.length || zQ(x.w.z)) && pQ(x.w[k])), med = median(A.map(x => x.ppm).filter(Boolean)), ab = FP.map(p => abP(p)).filter(Boolean), min = ab.length ? Math.min(...ab) : null, W = FP.reduce((s, p) => s + (pw(p) || 0), 0);
  const gm = groupMed(O(R.projects.filter(p => qArt(p))).filter(x => x.ppm), x => x.p.kreis || x.p.gem, 3).sort((a, b) => b.v - a.v), mx = Math.max(...gm.map(g => g.v), 1);
  const J = new Map(); for (const p of FP) if (p.jahr >= 2025 && pw(p)) J.set(p.jahr, (J.get(p.jahr) || 0) + pw(p)); const y0 = Math.min(...J.keys()), y1 = Math.min(y0 + 9, Math.max(...J.keys())), Y = J.size ? Array.from({ length: y1 - y0 + 1 }, (_, i) => [y0 + i, J.get(y0 + i) || 0]) : [], my = Math.max(1, ...Y.map(y => y[1]));
  const T = [...FP].filter(p => abP(p)).sort((a, b) => abP(a) - abP(b)).slice(0, 10), kp = (v, t) => `<div class="kpi"><span>${t}</span><b>${v}</b></div>`;
  return `<h2>${esc(S.q.ort || R.name + ' und Umgebung')} im Überblick</h2>${stepsHtml()}
  <div class="kpis">${kp(fmt(FP.length), 'Neubauprojekte')}${kp(fmt(W), 'Wohnungen in diesen Projekten')}${kp(med ? 'CHF ' + fmt(med) : '–', `${mi ? 'Miete im Monat' : 'Angebotspreis'} pro m², Mitte aus ${fmt(A.filter(x => x.ppm).length)} Wohnungen`)}${kp(min ? mi ? 'CHF ' + fmt(min) : mio(min) : '–', mi ? 'tiefste Miete im Monat' : 'tiefster Kaufpreis')}</div>
  <div class="grid2"><div class="card"><h3>${mi ? 'Miete' : 'Preis'} pro m² nach Gebiet <small>Mitte der Angebote (Zahl der Wohnungen)</small></h3>${gm.length ? `<div class="bars gbars">${gm.slice(0, 14).map(g => `<button class="bar${S.q.ort === g.k ? ' on' : ''}" data-ort="${esc(g.k)}"><span>${esc(g.k)}</span><span><b style="width:${(g.v / mx * 100).toFixed(1)}%"></b></span><em>${fmt(g.v)} <small>(${g.n})</small></em></button>`).join('')}</div><p class="hint">Gebiet antippen, dann zeigt der ganze Überblick nur diesen Ort. Gebiete mit weniger als drei Angeboten fehlen.${mi ? ' Miete im Monat.' : ''}</p>` : '<p class="hint">Zu wenige Angebote mit Preis und Fläche.</p>'}</div>
  <div class="card"><h3>Neue Wohnungen nach Bezugsjahr <small>in den gefundenen Projekten</small></h3>${Y.length ? `<div class="ybars">${Y.map(([y, v]) => `<div class="ycol" title="${y}: ${fmt(v)} Wohnungen"><em>${v ? fmt(v) : ''}</em><div class="yst" style="height:${v / my * 150}px"><i style="flex:1;background:var(--brown)"></i></div><span>${y}</span></div>`).join('')}</div><p class="hint">Projekte ohne genannten Bezug sind nicht dabei.</p>` : '<p class="hint">Kein Projekt nennt einen Bezugstermin.</p>'}</div></div>
  <div class="card ltab" style="margin-top:14px"><h3 style="padding:14px 14px 0">Günstigste Projekte ${S.q.ort ? 'in ' + esc(S.q.ort) : 'in der Region'}</h3>${T.length ? `<table><thead><tr><th>Projekt</th><th class="n">${mi ? 'Miete ab' : 'Preis ab'}</th><th class="n">CHF/m²</th><th class="hm">Bezug</th><th class="n hm">Frei</th><th></th></tr></thead><tbody>${T.map(p => `<tr class="clk" data-prj="${esc(p.id)}"><td><button class="lnk">${esc(p.name)}</button><small>${esc(p.kreis || p.gem || '')}${p.zi ? ', ' + spanT(p.zi, zh) + ' Zimmer' : ''}</small></td><td class="n"><b>${mi ? fmt(abP(p)) : kurzP(abP(p)) + ' Mio.'}</b></td><td class="n">${ppmP(p) ? fmt(ppmP(p)) : '–'}</td><td class="hm">${esc(p.fertig || '–')}</td><td class="n hm">${p.frei ?? '–'}</td><td class="n">${p.ohneLage ? '' : `<button class="btn ghost sm" data-cmp="${esc(p.id)}">${S.cmp.includes(p.id) ? '✓' : '+'}<span class="hm">&nbsp;Vergleich</span></button>`}</td></tr>`).join('')}</tbody></table>` : '<p class="hint" style="padding:0 14px 14px">Kein passendes Projekt nennt einen Preis.</p>'}</div>
  <p class="row pbtn" style="margin-top:12px"><button class="btn acc" data-ltab="kauf">Alle Wohnungen mit Preis</button><button class="btn ghost" data-go="vergleich">Vergleich öffnen</button></p>`;
}

/* ---------- Kostenrechner ---------- */
const RC = window.ImmoRechner, RK0 = { tab: 'kauf', preis: 1000000, pp: '', hart: '', pk: '', eink: '', zins: 2, kalk: 5, nk: 1, ks: '', aj: 15, miete: 2500, mnk: 250, mpp: '', jahre: 15, rend: 2, wert: 0, mst: 0, miv: '', ls: 3, uh: 1, vw: 5, lz: 25, plan: 'ganz', sx: '', ue: 1, zb: 10, zan: '', gst: 25, verm: '', vkp: 3, ggs: 25, src: null };
const ksStd = () => S.reg === 'lu' ? 2 : 0.3; // Kaufnebenkosten in Prozent
function calcIn(o = {}) {
  const r = { ...RK0, ...S.rk, ...o }, i = { ks: r.ks === '' ? ksStd() : r.ks }; for (const k of Object.keys(RK0)) if (!['tab', 'src', 'ks', 'plan'].includes(k)) i[k] = +r[k] || 0;
  i.bsp = r.hart === '' && r.pk === ''; if (i.bsp) i.hart = Math.round((i.preis + i.pp) * (0.2 + i.ks / 100)); return i;
}
/* Eingaben für „Kaufen und vermieten“; leere Felder bekommen eine Annahme */
function calcInv() {
  const r = { ...RK0, ...S.rk }, i = calcIn(); i.bsp = r.hart === ''; i.ek = i.bsp ? Math.round((i.preis + i.pp) * (0.25 + i.ks / 100)) : i.hart;
  i.mGesch = r.miv === ''; if (i.mGesch) i.miv = mivStd(i.preis).v; if (r.zan === '') i.zan = i.zins; i.zh = S.reg === 'zh'; i.nurMin = r.plan === 'min'; if (i.nurMin) i.lz = 0; else i.lz = Math.max(1, i.lz); return i;
}
/* Miete schätzen: Mitte der Mietangebote mit ähnlicher Fläche, minus 10 % für Nebenkosten; ohne Fläche 3,5 % des Kaufpreises im Jahr */
function mivStd(preis) {
  const p = srcP(), w = p && S.rk.src.i != null ? (p.whg || [])[S.rk.src.i] : null, R = S.R[S.reg];
  if (w && w.m && R) {
    const A = R.projects.flatMap(q => (q.whg || []).filter(x => x.r && x.m && Math.abs(x.m - w.m) <= w.m * 0.25).map(x => ({ o: q.kreis || q.gem, v: x.r / x.m }))), hier = A.filter(x => x.o === (p.kreis || p.gem)), B = hier.length >= 5 ? hier : A;
    if (B.length >= 5) { const V = B.map(x => x.v).sort((a, b) => a - b), md = V[Math.floor(V.length / 2)]; return { v: Math.round(md * w.m * 0.9 / 10) * 10, t: `Geschätzt aus ${B.length} Mietangeboten mit ähnlicher Fläche ${hier.length >= 5 ? 'in ' + esc(p.kreis || p.gem) : 'in der Region'}, minus 10 % für Nebenkosten.` }; }
  }
  return { v: Math.round(preis * 0.035 / 12 / 10) * 10, t: 'Annahme: 3,5 % des Kaufpreises im Jahr. Bitte die echte Miete eintragen, ohne Nebenkosten.' };
}
const srcP = () => S.rk.src && S.projects.find(p => p.id === S.rk.src.id);
function calcFrom(id, i) {
  const p = S.projects.concat(S.imports).find(q => q.id === id); if (!p) return; const w = i != null ? p.whg[i] : null, k = w ? w.r ? 'r' : 'p' : abP(p, pk()) ? pk() : abP(p, 'p') ? 'p' : 'r', v = w ? w[k] : abP(p, k); if (!v) return;
  S.rk.src = { id, i: i ?? null }; if (k === 'r') { S.rk.miete = v; S.rk.mnk = w?.rn ? 250 : 0; S.rk.tab = 'miete'; } else { S.rk.preis = v; if (!['vergl', 'inv'].includes(S.rk.tab)) S.rk.tab = 'kauf'; } location.hash = 'rechner'; if (S.view === 'rechner') renderCalc(); saveHot();
}
const rkF = (id, lab, unit, hint, rg) => { const v = S.rk[id] ?? RK0[id], geld = unit.startsWith('CHF'), t = v === '' ? '' : geld ? fmt(v) : String(v).replace('.', ','); return `<div class="rf"><label for="rk_${id}">${lab}</label><div class="rin"><input id="rk_${id}" data-rk="${id}" inputmode="${geld ? 'numeric' : 'decimal'}" autocomplete="off" value="${t}" placeholder="${id === 'ks' ? String(ksStd()).replace('.', ',') : id === 'miv' ? fmt(calcInv().miv) : id === 'zan' ? String(S.rk.zins ?? RK0.zins).replace('.', ',') : '0'}"><span>${unit}</span></div>${rg ? `<input type="range" data-rr="${id}" min="${rg[0]}" max="${rg[1]}" step="${rg[2]}" value="${v || 0}" aria-label="${lab}">` : ''}${hint ? `<small>${hint}</small>` : ''}</div>`; };
function renderCalc() {
  const R = S.R[S.reg]; if (!R) return; const t = S.rk.tab || 'kauf', p = srcP(), k = t === 'miete' ? 'r' : 'p', PP = R.projects.filter(q => abP(q, k) && q.status !== 'vergeben').sort((a, b) => a.name.localeCompare(b.name)), inP = p && p.region === S.reg && abP(p, k);
  const sel = `<div class="rf"><label for="rk_prj">Projekt übernehmen</label><select id="rk_prj"><option value="">Eigener Betrag</option>${PP.map(q => `<option value="${esc(q.id)}" ${inP && p.id === q.id ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select>${inP && offers(p, k).length ? `<label for="rk_whg">Wohnung</label><select id="rk_whg">${offers(p, k).map(w => { const i = p.whg.indexOf(w); return `<option value="${i}" ${S.rk.src.i === i || (S.rk.src.i == null && w[k] === abP(p, k)) ? 'selected' : ''}>${whgZ(w)}${w.m ? ', ' + qm(w.m) + ' m²' : ''}, CHF ${fmt(w[k])}</option>`; }).join('')}</select>` : ''}</div>`;
  const kaufF = `${sel}${rkF('preis', 'Kaufpreis', 'CHF', '', [300000, 4000000, 10000])}${rkF('pp', 'Parkplatz dazu', 'CHF', 'Meist nicht im Kaufpreis enthalten.')}`, ekF = `${rkF('hart', 'Eigenmittel ohne Pensionskasse', 'CHF', 'Erspartes, Wertschriften, Säule 3a, Schenkung oder Erbvorbezug.', [0, 1500000, 5000])}${rkF('pk', 'Aus der Pensionskasse', 'CHF', 'Vorbezug oder Verpfändung der 2. Säule.')}${rkF('eink', 'Bruttoeinkommen im Jahr', 'CHF', 'Vom ganzen Haushalt.')}`;
  const annF = `${rkF('zins', 'Dein Hypothekarzins', '%', 'Richtzins für 10 Jahre fest: 1,97 % am 2. Dezember 2026 (Comparis).', [0.5, 6, 0.05])}<details class="mehrw"><summary>Weitere Annahmen</summary>${rkF('kalk', 'Kalkulatorischer Zins der Bank', '%', 'Damit prüfen Banken, ob du auch hohe Zinsen tragen kannst. Üblich sind 4,5 bis 5 %.')}${rkF('nk', 'Unterhalt und Nebenkosten im Jahr', '%', 'Üblich ist 1 % des Kaufpreises.')}${rkF('aj', 'Zweite Hypothek abzahlen in', 'Jahren', 'Höchstens 15 Jahre.')}${rkF('ks', 'Kaufnebenkosten', '%', S.reg === 'lu' ? 'Kanton Luzern: 1,5 % Handänderungssteuer, dazu Grundbuch, Notariat und Schuldbrief.' : 'Kanton Zürich: keine Handänderungssteuer, nur Notariat, Grundbuch und Schuldbrief.')}</details>`;
  const mietF = `${rkF('miete', 'Miete im Monat', 'CHF', t === 'vergl' ? 'Miete einer Wohnung, die mit der Kaufwohnung vergleichbar ist.' : '', [800, 6000, 50])}${rkF('mnk', 'Nebenkosten im Monat', 'CHF', 'Heizung, Warmwasser und Hauswart. Null, wenn die Miete brutto ist. Das gilt bei übernommenen Projekten, ausser dort steht „netto“.')}${rkF('mpp', 'Parkplatz im Monat', 'CHF', '')}`;
  const g = (h, x) => `<fieldset><legend>${h}</legend>${x}</fieldset>`;
  const rs = S.rk.plan || 'ganz', invF = () => g('Wohnung', `<button type="button" class="btn ghost sm" id="rk_bsp">Beispiel laden: 500'000, davon 125'000 eigenes Geld</button>${kaufF}`)
    + g('Miete', rkF('miv', 'Nettomiete im Monat', 'CHF', `<span id="rk_mivt">${mivStd(calcIn().preis).t}</span>`) + rkF('ls', 'Leerstand und Mietausfall', '%', 'Anteil der Jahresmiete. 3 % sind etwa elf Tage im Jahr.', [0, 15, 1]))
    + g('Eigenes Geld', rkF('hart', 'Eigenkapital', 'CHF', 'Pensionskasse und Säule 3a gehen nur für selbst bewohntes Eigentum.', [0, 1500000, 5000]))
    + g('Kredit', rkF('zins', 'Zins', '%', 'Richtzins für 10 Jahre fest: 1,97 % am 2. Dezember 2026 (Comparis). Vermietet ist er oft etwas höher.', [0.5, 6, 0.05])
      + `<div class="rf"><label for="rk_plan">Wie abzahlen?</label><select id="rk_plan"><option value="ganz" ${rs === 'ganz' ? 'selected' : ''}>Ganz, mit fester Laufzeit</option><option value="min" ${rs === 'min' ? 'selected' : ''}>Nur das Nötige, bis zwei Drittel bleiben</option></select></div>`
      + (rs === 'ganz' ? rkF('lz', 'Laufzeit bis schuldenfrei', 'Jahre', '', [5, 40, 1]) : '') + rkF('sx', 'Extra abzahlen im Monat', 'CHF', 'Aus deiner eigenen Tasche, zusätzlich zur Rate.', [0, 5000, 50])
      + `<label class="chip"><input type="checkbox" id="rk_ue" ${(S.rk.ue ?? 1) ? 'checked' : ''}> Was von der Miete übrig bleibt, auch abzahlen</label>` + rkF('zb', 'Zins fest für', 'Jahre', '') + rkF('zan', 'Zins danach', '%', 'Leer heisst: gleich wie heute.'))
    + g('Steuern und Verkauf', rkF('gst', 'Dein Grenzsteuersatz', '%', 'So viel Steuer zahlst du auf jeden zusätzlichen Franken. 25 % ist eine Annahme.') + rkF('verm', 'Übriges Vermögen', 'CHF', 'Konto, Wertschriften, Eigenheim. Ab 2029 ist nur der Teil der Zinsen abziehbar, der dem Anteil der vermieteten Wohnung am ganzen Vermögen entspricht.') + rkF('jahre', 'Verkauf nach', 'Jahren', '', [1, 40, 1]) + rkF('rend', 'Rendite, wenn du das Geld anders anlegst', '%', 'Nach Steuern und Gebühren. Annahme, bitte anpassen.', [0, 8, 0.25]))
    + `<details class="mehrw"><summary>Weitere Annahmen</summary>${rkF('uh', 'Unterhalt und Erneuerungsfonds im Jahr', '%', 'Vom Kaufpreis. Banken rechnen mit 1 %, in den ersten Jahren ist ein Neubau meist günstiger.')}${rkF('vw', 'Verwaltung', '%', 'Von der Miete. Null, wenn du selbst verwaltest. 5 % ist eine Annahme.')}${rkF('mst', 'Anstieg von Miete und Kosten im Jahr', '%', 'Bestehende Mieten folgen in der Schweiz meist dem Referenzzinssatz, nicht dem Markt.')}${rkF('wert', 'Wertänderung der Wohnung im Jahr', '%', 'Null heisst: Der Preis bleibt gleich.')}${rkF('ks', 'Kaufnebenkosten', '%', '')}${rkF('vkp', 'Verkaufskosten', '%', 'Makler und Gebühren. 3 % ist eine Annahme.')}${S.reg === 'lu' ? rkF('ggs', 'Steuer auf den Gewinn', '%', 'Grobe Annahme für Luzern.') : ''}${rkF('kalk', 'Kalkulatorischer Zins der Bank', '%', '')}</details>`;
  $('calcc').innerHTML = `<h2>Kostenrechner</h2><div class="ltabs" role="tablist">${[['kauf', 'Kaufen'], ['inv', 'Vermieten'], ['miete', 'Mieten'], ['vergl', 'Kaufen oder mieten']].map(([v, x]) => `<button role="tab" data-rt="${v}" aria-selected="${t === v}">${x}</button>`).join('')}</div>
  <div class="rgrid"><form class="card rform" id="rform">${t === 'inv' ? invF() : t === 'kauf' ? g('Wohnung', kaufF) + g('Deine Mittel', ekF) + g('Hypothek', annF) : t === 'miete' ? g('Wohnung', sel + mietF) + g('Deine Mittel', rkF('eink', 'Bruttoeinkommen im Jahr', 'CHF', 'Vom ganzen Haushalt.')) : g('Kaufen', kaufF + ekF) + g('Hypothek', annF) + g('Mieten', mietF) + g('Vergleich', rkF('jahre', 'Zeitraum', 'Jahre', '', [1, 30, 1]) + rkF('rend', 'Rendite auf angelegtes Geld', '%', 'Annahme, bitte anpassen.') + rkF('wert', 'Wertänderung der Wohnung im Jahr', '%', 'Null heisst: Der Preis bleibt gleich.') + rkF('mst', 'Anstieg der Miete im Jahr', '%', ''))}<p class="hint">Deine Zahlen bleiben auf diesem Gerät.</p><button type="button" class="btn ghost sm" id="rk_leer">Eingaben löschen</button><button type="button" id="rmini"></button></form><div id="rout" aria-live="polite"></div></div>${calcQuellen()}`;
  calcUpd();
}
const ampel = (ok, t, d) => `<li class="${ok == null ? 'na' : ok ? 'ok' : 'no'}"><i>${ok == null ? '?' : ok ? '✓' : '!'}</i><span><b>${t}</b><small>${d}</small></span></li>`;
const p1 = (x, d = 1) => (x * 100).toFixed(d).replace('.', ',') + ' %';
function calcUpd() { calcOut(); const m = $('rmini'), b = document.querySelector('#rout .rbig'); if (m && b) { const [t, v] = b.dataset.m ? b.dataset.m.split('|') : [b.querySelector('span').textContent, b.querySelector('b').textContent]; m.innerHTML = `<span>${t}</span><b>${v}</b>`; } }
function calcOut() {
  const o = $('rout'); if (!o) return; const i = calcIn(), t = S.rk.tab || 'kauf', C = v => 'CHF ' + fmt(v), ab = v => Math.floor(v / 1e4) * 1e4;
  if (t === 'miete') {
    const m = RC.miete(i); o.innerHTML = `<div class="card rbig"><span>Wohnkosten im Monat</span><b>${C(m.monat)}</b><p>${C(m.jahr)} im Jahr</p>${m.quote != null ? `<div class="meter ${m.tragOk ? '' : 'no'}"><i style="width:${Math.min(100, m.quote * 200).toFixed(1)}%"></i><em></em></div><p>${p1(m.quote, 0)} deines Einkommens. Der Strich steht bei einem Drittel.</p>` : ''}</div>
    <div class="card"><ul class="amp">${ampel(m.tragOk, m.tragOk == null ? 'Tragbar?' : m.tragOk ? 'Gut tragbar' : 'Knapp oder zu teuer', m.tragOk == null ? 'Trage dein Einkommen ein.' : `Faustregel: höchstens ein Drittel des Bruttoeinkommens. Für diese Miete wären das ${C(m.brauchtEink)} im Jahr.`)}</ul>${kv([['Nötiges Einkommen', C(m.brauchtEink) + ' im Jahr'], ['Kaution, höchstens drei Monatsmieten', C(m.kaution)], m.max ? ['Höchste Miete für dich', C(m.max) + ' im Monat'] : null])}${m.max ? `<button class="btn acc" data-such="miete|${Math.floor(m.max / 50) * 50}">Projekte bis CHF ${fmt(Math.floor(m.max / 50) * 50)} zeigen</button>` : ''}</div>`; return;
  }
  if (t === 'inv') return invOut(o);
  const r = RC.kauf(i), mx = RC.maxKauf(i.bsp ? { ...i, hart: 0 } : i), bal = [['Zins', r.zins, 'var(--c1)'], ['Abzahlung', r.amort, 'var(--c2)'], ['Unterhalt und Nebenkosten', r.unterhalt, 'var(--c3)']], fehlt = Math.max(0, r.brauchtEk - r.ek, r.brauchtHart - i.hart);
  if (t === 'vergl') {
    const v = RC.vergleich(i), e = v.ende, d = e.kauf - e.miete, m0 = (i.miete + i.mnk + i.mpp), J = [...new Set([1, 5, 10, 15, 20, 25, 30, v.Z.length])].filter(j => j <= v.Z.length).sort((a, b) => a - b);
    o.innerHTML = `<div class="card rbig"><span>Nach ${v.Z.length} Jahren</span><b>${Math.abs(d) < 5000 ? 'Etwa gleich' : `${d > 0 ? 'Kaufen' : 'Mieten'} bringt ${C(Math.abs(d))} mehr`}</b><p>${v.dreh ? `Kaufen liegt ab dem Jahr ${v.dreh} vorn.` : 'Mieten bleibt in diesem Zeitraum vorn.'}</p></div>
    <div class="card"><h3>Vermögen am Jahresende</h3><div class="ltab wt"><table><thead><tr><th>Jahr</th><th class="n">Kaufen</th><th class="n">Mieten</th><th class="n">Restschuld</th></tr></thead><tbody>${J.map(j => { const z = v.Z[j - 1]; return `<tr><td>${j}</td><td class="n">${z.kauf >= z.miete ? '<b>' : ''}${fmt(z.kauf)}${z.kauf >= z.miete ? '</b>' : ''}</td><td class="n">${z.miete > z.kauf ? '<b>' : ''}${fmt(z.miete)}${z.miete > z.kauf ? '</b>' : ''}</td><td class="n">${fmt(z.schuld)}</td></tr>`; }).join('')}</tbody></table></div>${kv([['Kaufen im Monat, erstes Jahr', C(r.monat)], ['Mieten im Monat, erstes Jahr', C(m0)], ['Eingesetzte Eigenmittel', C(r.ek)], ['Bezahlte Hypothekarzinsen', C(v.zinsSumme)], ['Bezahlte Mieten', C(v.sumM)]])}<p class="hint">Beide geben gleich viel aus: Wer im Monat weniger zahlt, legt den Unterschied an. Wer mietet, legt auch die Eigenmittel an. Steuern, Verkaufskosten und grosse Sanierungen fehlen in der Rechnung.</p>${i.bsp ? '<p class="note">Beispiel mit 20 % Eigenmitteln. Trage deine Zahlen ein.</p>' : ''}</div>`; return;
  }
  o.innerHTML = `<div class="card rbig"><span>Kosten im Monat</span><b>${C(r.monat)}</b><div class="stk" role="img" aria-label="${bal.map(b => `${b[0]} ${fmt(b[1] / 12)}`).join(', ')}">${bal.map(b => b[1] > 0 ? `<i style="flex:${b[1]};background:${b[2]}" title="${b[0]}: ${C(b[1] / 12)}"></i>` : '').join('')}</div><ul class="lgd2">${bal.map(b => `<li><i style="background:${b[2]}"></i>${b[0]}<b>${fmt(b[1] / 12)}</b></li>`).join('')}</ul>${i.bsp ? '<p class="note">Beispiel mit 20 % Eigenmitteln. Trage deine Zahlen ein.</p>' : ''}</div>
  <div class="card"><h3>Finanziert dir das eine Bank?</h3><ul class="amp">${ampel(i.bsp ? null : r.ekOk, 'Eigenmittel mindestens 20 %', i.bsp ? `Nötig sind ${C(r.brauchtEk)}, Kaufnebenkosten eingerechnet.` : r.ekOk ? `${C(r.ek)} reichen, nötig sind ${C(r.brauchtEk)} mit Kaufnebenkosten.` : `Es fehlen ${C(r.brauchtEk - r.ek)}. Nötig sind ${C(r.brauchtEk)} mit Kaufnebenkosten.`)}${ampel(i.bsp ? null : r.hartOk, 'Davon 10 % nicht aus der Pensionskasse', i.bsp || r.hartOk ? `Mindestens ${C(r.brauchtHart)}, Kaufnebenkosten eingerechnet.` : `Es fehlen ${C(r.brauchtHart - i.hart)}.`)}${ampel(r.tragOk, r.quote == null ? 'Tragbarkeit' : `Tragbarkeit: ${p1(r.quote)} des Einkommens`, `Mit ${String(i.kalk).replace('.', ',')} % Zins gerechnet kostet die Wohnung ${C(r.kalk)} im Jahr. Höchstens ein Drittel des Einkommens ist üblich, dafür brauchst du ${C(r.brauchtEink)}.`)}</ul></div>
  ${mx && mx.preis > 1e4 ? `<div class="card"><h3>Dein höchster Kaufpreis: ${C(ab(mx.preis))}</h3><p class="hint">Begrenzt durch ${{ eink: 'das Einkommen', ek: 'die Eigenmittel', hart: 'die Eigenmittel ohne Pensionskasse' }[mx.grund]}.</p><button class="btn acc" data-such="kauf|${ab(mx.preis)}">Projekte bis ${preisK(ab(mx.preis))} zeigen</button></div>` : ''}
  <div class="grid2"><div class="card"><h3>So setzt es sich zusammen</h3>${kv([['Kaufpreis mit Parkplatz', C(r.T)], ['Kaufnebenkosten', 'rund ' + C(r.neben)], ['Eigenmittel', C(r.ek)], ['Hypothek', `${C(r.hypo)} (${p1(r.T ? r.hypo / r.T : 0, 0)})`], ['Erste Hypothek, bis zwei Drittel', C(r.h1)], ['Zweite Hypothek', C(r.h2)], r.amort ? ['Abzahlung im Jahr', C(r.amort)] : null, ['Restschuld nach ' + i.aj + ' Jahren', C(RC.rest(r, i, i.aj))]])}</div>
  <div class="card"><h3>Wenn der Zins steigt</h3><div class="ltab wt"><table><thead><tr><th>Zins</th><th class="n">Kosten im Monat</th></tr></thead><tbody>${[1, 2, 3, 4, 5].map(z => { const q = RC.kauf({ ...i, zins: z }); return `<tr><td>${z} %</td><td class="n"><b>${fmt(q.monat)}</b></td></tr>`; }).join('')}</tbody></table></div><p class="hint">Nach ${i.aj} Jahren fällt die Abzahlung weg.</p></div></div>
  <div class="card"><h3>Mehr abzahlen als nötig?</h3><p>Jeder extra abbezahlte Franken spart dir sicher ${pz(i.zins, 2)} im Jahr. Anlegen lohnt sich nur, wenn nach Steuern und Gebühren klar mehr bleibt. Ab 2029 zählt beim Eigenheim der volle Zins, weil du ihn fast nicht mehr abziehen kannst.</p><p>Ganz schuldenfrei in 25 Jahren hiesse ${C(RC.rate(r.hypo, i.zins / 1200, 300))} Zins und Abzahlung im Monat. Halte vorher eine Reserve zurück und zahle beim Ablauf der Festhypothek ab, sonst kann es eine Entschädigung kosten.</p><button class="btn ghost" data-rt="inv">Wohnung vermieten? Hier rechnen</button></div>${srcP()?.baurecht ? '<p class="note"><b>Dieses Projekt steht im Baurecht.</b> Dazu kommt jedes Jahr ein Baurechtszins, der hier fehlt.</p>' : ''}`;
}
const pz = (x, d = 1) => (Math.abs(x) < 0.05 / 10 ** (d - 1) ? 0 : x).toFixed(d).replace('.', ',').replace('-', '−') + ' %', dauer = m => { const j = Math.floor(m / 12), k = m % 12; return [j ? j + (j === 1 ? ' Jahr' : ' Jahre') : '', k ? k + (k === 1 ? ' Monat' : ' Monate') : ''].filter(Boolean).join(', ') || 'sofort'; }, dauerN = m => dauer(m).replace('Jahre', 'Jahren').replace('Monate', 'Monaten');
const WEGE = [['Alles in den Kredit', 'var(--c1)'], ['Halb und halb', 'var(--c2)'], ['Nur das Nötige, Rest anlegen', 'var(--c3)']];
function invOut(o) {
  const i = calcInv(), x = RC.vermieten(i), C = v => (v < 0 ? '−' : '') + 'CHF ' + fmt(Math.abs(v)), b = x.b, y = x.y1, J = x.J, ph = $('rk_miv'); if (ph) ph.placeholder = fmt(mivStd(i.preis).v); if ($('rk_mivt')) $('rk_mivt').textContent = mivStd(i.preis).t; if ($('rk_zan')) $('rk_zan').placeholder = String(i.zins).replace('.', ',');
  if (!b.T) { o.innerHTML = '<div class="card rbig"><span>Kaufpreis fehlt</span><b>–</b></div>'; return; }
  const irr = x.irr == null ? null : x.irr * 100, dazu = -x.monat, W = x.wege.map(w => w.Z[J - 1].wohlstand), abst = i.rend - x.zNetto, rat = !b.hypo ? 'frei' : abst >= 1 ? 'anlegen' : abst <= 0 ? 'zahlen' : 'mitte', beste = W.indexOf(Math.max(...W));
  const reserve = Math.round((Math.max(0, y.rate) * 6 + b.T * 0.01) / 500) * 500, ersparnis = x.ohne.zinsSumme - x.zinsSumme;
  const ur = irr == null ? [false, 'Verlust'] : irr >= i.rend + 0.5 ? [true, 'Ja, nach diesen Zahlen'] : irr >= i.rend - 0.5 ? [null, 'Knapp, etwa gleich gut wie anlegen'] : [false, 'Eher nicht, anlegen bringt mehr'];
  const am = (ok, t, d) => ampel(ok, t, d);
  const tipps = [
    `<b>Zuerst eine Reserve.</b> Lege rund ${C(reserve)} beiseite, bevor du extra abzahlst: sechs Monatsraten und ein Jahr Unterhalt. Abbezahltes Geld steckt in der Wohnung, und die Bank gibt es dir später nicht automatisch wieder.`,
    b.minAm > 0 ? `<b>Das Nötige immer.</b> Die Bank will die Schuld meist innert zehn Jahren auf zwei Drittel des Werts sehen. Das sind ${C(b.minAm * 12)} im Jahr.` : b.hypo ? '<b>Kein Muss.</b> Deine Schuld liegt schon unter zwei Dritteln des Werts. Manche Banken wollen bei vermieteten Wohnungen trotzdem rund 1 % im Jahr.' : null,
    rat === 'zahlen' ? `<b>Danach: möglichst viel abzahlen.</b> Dein Kredit kostet nach Steuern ${pz(x.zNetto, 2)}, anderes Geld bringt dir nur ${pz(i.rend, 2)}. Jeder abbezahlte Franken bringt also sicher mehr.`
      : rat === 'anlegen' ? `<b>Danach: kleine Beträge genügen.</b> Dein Kredit kostet nach Steuern ${pz(x.zNetto, 2)}, angelegt rechnest du mit ${pz(i.rend, 2)}. Der Vorteil ist aber nicht sicher: Zinsen sparst du garantiert, Kurse können fallen.`
        : rat === 'mitte' ? `<b>Danach: halb und halb.</b> Dein Kredit kostet nach Steuern ${pz(x.zNetto, 2)}, angelegt rechnest du mit ${pz(i.rend, 2)}. Der Unterschied ist zu klein für das Risiko. Wer ruhig schlafen will, zahlt ab.` : null,
    dazu > 1 ? (x.deck ? `<b>Oder länger laufen lassen.</b> Ab ${x.deck} Jahren Laufzeit zahlt sich die Wohnung im ersten Jahr selbst.` : `<b>Die Miete deckt die Rate nicht.</b> Auch bei sehr langer Laufzeit legst du drauf. Ohne Zuschuss bräuchte es ${C(Math.ceil(x.mieteDeck / 10) * 10)} Miete im Monat, mehr Eigenkapital oder einen tieferen Kaufpreis.`) : b.hypo ? `<b>Überschuss nutzen.</b> Im Monat bleiben ${C(x.monat)}${i.ue ? ', nachdem der freie Teil der Miete schon in den Kredit fliesst' : ''}. Erst die Reserve füllen, dann ${rat === 'anlegen' ? 'anlegen' : 'abzahlen'}.` : null,
    b.hypo ? `<b>Den richtigen Zeitpunkt wählen.</b> Bei einer Festhypothek kostet vorzeitiges Abzahlen oft eine Entschädigung. Vereinbare Extra-Zahlungen vor der Unterschrift, zahle beim Ablauf ab oder teile den Kredit in zwei Laufzeiten.` : null
  ].filter(Boolean);
  o.innerHTML = `<div class="card rbig" data-m="Rendite pro Jahr|${irr == null ? 'Verlust' : pz(irr)}"><span>Rendite auf dein eigenes Geld, Verkauf nach ${J} ${J === 1 ? 'Jahr' : 'Jahren'}</span><b>${irr == null ? 'Verlust' : pz(irr) + ' pro Jahr'}</b><p>${dazu > 1 ? `Im Monat legst du anfangs <strong>${C(dazu)}</strong> dazu.` : `Im Monat bleiben anfangs <strong>${C(x.monat)}</strong> übrig.`} ${x.fertig == null ? 'Der Kredit läuft weiter.' : x.fertig ? `Schuldenfrei nach ${dauerN(x.fertig)}.` : ''}</p>${i.bsp || i.mGesch ? `<p class="note">${i.bsp ? 'Beispiel mit 25 % Eigenkapital plus Kaufnebenkosten. ' : ''}${i.mGesch ? `Die Miete von ${C(i.miv)} ist geschätzt. ` : ''}Trage deine Zahlen ein.</p>` : ''}</div>
  <div class="card"><h3>Lohnt sich das?</h3><ul class="amp">${am(ur[0], ur[1], irr == null ? 'Am Ende ist weniger da, als du eingesetzt hast.' : `Die Wohnung bringt ${pz(irr)} pro Jahr nach Steuern, anders angelegt rechnest du mit ${pz(i.rend)}.${i.wert ? '' : ' Ohne Wertsteigerung gerechnet.'}${x.wertNoetig != null && x.wertNoetig > i.wert ? ` Gleich gut wird sie, wenn der Wert um ${pz(Math.ceil(x.wertNoetig * 10) / 10)} im Jahr steigt.` : ''}`)}${b.hypo ? am(x.netto * 100 > i.zins, x.netto * 100 > i.zins ? 'Der Kredit hilft der Rendite' : 'Der Kredit drückt die Rendite', `Die Wohnung bringt nach Kosten ${pz(x.netto * 100)} im Jahr, der Kredit kostet ${pz(i.zins)}.`) : ''}${am(dazu <= 1, dazu <= 1 ? 'Die Miete trägt alles' : 'Du legst jeden Monat dazu', dazu <= 1 ? 'Zins, Abzahlung, Kosten und Steuern sind im ersten Jahr gedeckt.' : `${C(dazu)} im Monat. Davon sind ${C(y.tilg / 12)} Abzahlung, die dir als Vermögen bleibt.`)}${b.hypo ? am(i.bsp ? null : i.ek >= x.brauchtEk - 0.5, 'Eigenkapital mindestens 25 %', i.ek >= x.brauchtEk - 0.5 ? `Mit Kaufnebenkosten sind ${C(x.brauchtEk)} nötig.` : `Es fehlen ${C(x.brauchtEk - i.ek)}. Mit Kaufnebenkosten sind ${C(x.brauchtEk)} nötig.`) + am(x.bank >= 0, 'Bankprüfung mit ' + pz(i.kalk, i.kalk % 1 ? 1 : 0) + ' Zins', x.bank >= 0 ? 'Die Miete deckt auch einen so hohen Zins.' : `Der Miete fehlen ${C(-x.bank)} im Jahr. Allein mit der Miete bräuchtest du rund ${C(Math.ceil(x.bankEk / 5000) * 5000)} Eigenkapital. Frag die Bank, ob sie dein Einkommen mitzählt.`) : ''}${am(x.stress >= 0, 'Schlechtes Jahr', `Zins 2 Punkte höher und drei Monate leer: ${x.stress >= 0 ? `Es bleiben ${C(x.stress)} im Monat.` : `Dann legst du ${C(-x.stress)} im Monat dazu.`}`)}</ul></div>
  <div class="card"><h3>Empfehlung für deine Zahlen</h3><ol class="tipps">${tipps.map(t => `<li>${t}</li>`).join('')}</ol></div>
  ${b.hypo ? `<div class="card"><h3>Dein Kredit</h3>${kv([['Kredit', `${C(b.hypo)} (${p1(x.belehnung, 0)} des Preises)`], ['Zahlung im ersten Monat', C(y.rate)], ['Schuldenfrei nach', x.fertig == null ? 'gar nicht, die Restschuld bleibt' : dauerN(x.fertig)], ['Zinsen bis dahin', x.fertig == null ? null : C(x.zinsSumme)], ersparnis > 500 && x.fertig != null && x.ohne.fertig != null ? ['Durch Extra-Zahlungen gespart', `${C(ersparnis)} Zins, ${dauer(x.ohne.fertig - x.fertig)}`] : null, ['Restschuld beim Verkauf', C(x.Z[J - 1].schuld)]].filter(r => r && r[1] != null))}
    <h4>Kurze oder lange Laufzeit?</h4><div class="ltab wt"><table><thead><tr><th>Jahre</th><th class="n">Rate im Monat</th><th class="n">Zinsen total</th><th class="n">Bleibt im Monat</th></tr></thead><tbody>${x.laufzeiten.map(l => `<tr${l.n === i.lz ? ' class="sel"' : ''}><td>${l.n}</td><td class="n">${fmt(l.rate)}</td><td class="n">${fmt(l.zins)}</td><td class="n"><b>${l.bar < 0 ? '−' : ''}${fmt(Math.abs(l.bar))}</b></td></tr>`).join('')}</tbody></table></div><p class="hint">Ohne Extra-Zahlungen, im ersten Jahr nach Kosten und Steuern. Kurz spart Zins, lang lässt dir jeden Monat mehr Luft.</p></div>
  <div class="card"><h3>Viel abzahlen oder wenig?</h3><p class="hint">Dreimal gleich viel Geld im Monat, nur anders verteilt. Vermögen heisst: Wohnung minus Schuld plus Angelegtes.</p><div class="ltab wt"><table><thead><tr><th>Weg</th><th class="n">Restschuld</th><th class="n">Vermögen</th></tr></thead><tbody>${WEGE.map(([t, c], k) => { const z = x.wege[k].Z[J - 1]; return `<tr><td><i class="kk" style="background:${c}"></i>${t}</td><td class="n">${fmt(z.schuld)}</td><td class="n">${k === beste ? `<b>${fmt(z.wohlstand)}</b>` : fmt(z.wohlstand)}</td></tr>`; }).join('')}</tbody></table></div><p>${Math.max(...W) - Math.min(...W) < 1000 ? `Nach ${J} Jahren liegen alle drei fast gleichauf.` : `„${WEGE[beste][0]}“ liegt nach ${J} Jahren um ${C(Math.max(...W) - Math.min(...W))} vor dem schwächsten Weg.`} Die Grenze liegt bei <b>${pz(x.zNetto, 2)}</b>: Bringt dein Geld anderswo sicher mehr, lohnt sich Anlegen, sonst Abzahlen.</p>
    <h4>Restschuld über die Jahre</h4><div class="schart"><svg id="rchart" role="img" aria-label="Restschuld der drei Wege, Werte in der Tabelle darüber"></svg></div><p class="hint" id="rchartt" aria-hidden="true"></p></div>` : ''}
  <div class="grid2"><div class="card"><h3>Das erste Jahr</h3>${kv([['Nettomiete', C(y.soll)], ['Leerstand', C(-y.leer)], ['Verwaltung', C(-y.verw)], ['Unterhalt', C(-y.unter)], ['Zins', C(-y.zins)], [y.steuer >= 0 ? 'Steuern' : 'Weniger Steuern', C(-y.steuer)], ['Abzahlung', C(-y.tilg)], ['Bleibt im Jahr', `<b>${C(y.bar)}</b>`], ['Bruttorendite', pz(x.brutto * 100)], ['Nettorendite', pz(x.netto * 100)], ['Kaufpreis in Jahresmieten', x.brutto ? String((1 / x.brutto).toFixed(1)).replace('.', ',') : '–']])}</div>
  <div class="card"><h3>Verkauf nach ${J} ${J === 1 ? 'Jahr' : 'Jahren'}</h3>${kv([['Verkaufspreis', C(x.verkauf)], ['Verkaufskosten', C(-x.vk)], ['Grundstückgewinnsteuer', C(-x.ggs)], ['Restschuld', C(-x.Z[J - 1].schuld)], ['Bleibt nach Verkauf', `<b>${C(x.erloes)}</b>`], ['Eingesetzt am Anfang', C(b.ek)], [x.plus >= 0 ? 'Gewinn über alles' : 'Verlust über alles', `<b>${C(x.plus)}</b>`]])}<p class="hint">Der Gewinn zählt alles mit, was du unterwegs dazugelegt oder erhalten hast.</p></div></div>${srcP()?.baurecht ? '<p class="note"><b>Dieses Projekt steht im Baurecht.</b> Dazu kommt jedes Jahr ein Baurechtszins, der hier fehlt.</p>' : ''}`;
  if (b.hypo) invChart(x, J);
}
/* Linien der Restschuld, mit Ablesen per Finger oder Maus */
function invChart(x, J) {
  const s = $('rchart'), w = Math.max(260, s.parentNode.clientWidth), h = 210, l = 46, r = 12, t = 12, u = 26, N = Math.min(40, Math.max(J, ...x.wege.map(q => q.fertig ? Math.ceil(q.fertig / 12) : 0), 15)), mx = x.b.hypo, X = j => l + (w - l - r) * j / N, Y = v => t + (h - t - u) * (1 - v / mx), pkt = q => [mx, ...q.Z.slice(0, N).map(z => z.schuld)];
  s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.style.height = h + 'px'; const P = x.wege.map(pkt), k = N > 25 ? 10 : 5, T = [0, 0.5, 1].map(v => v * mx);
  s.innerHTML = T.map(v => `<line x1="${l}" x2="${w - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end">${v ? Math.round(v / 1000) + 'k' : 0}</text>`).join('') + Array.from({ length: Math.floor(N / k) + 1 }, (_, a) => a * k).map(j => `<text x="${X(j)}" y="${h - 6}" text-anchor="${j ? 'middle' : 'start'}">${j ? j : 'Start'}</text>`).join('') + P.map((V, a) => `<path d="M${V.map((v, j) => X(j).toFixed(1) + ' ' + Y(v).toFixed(1)).join('L')}" fill="none" stroke="${WEGE[a][1]}" stroke-width="2.5" stroke-linejoin="round"/>`).join('') + `<g id="rcur"></g>`;
  const zeig = j => { $('rcur').innerHTML = `<line x1="${X(j)}" x2="${X(j)}" y1="${t}" y2="${h - u}" stroke="var(--mute)"/>` + P.map((V, a) => `<circle cx="${X(j)}" cy="${Y(V[j])}" r="4.5" fill="${WEGE[a][1]}" stroke="var(--panel)" stroke-width="2"/>`).join(''); $('rchartt').innerHTML = `<b>Nach ${j} Jahren</b> ` + P.map((V, a) => `<span><i class="kk" style="background:${WEGE[a][1]}"></i>${['Alles', 'Halb', 'Nötiges'][a]} ${fmt(V[j])}</span>`).join(' '); };
  const auf = e => { const q = s.getBoundingClientRect(); zeig(Math.max(0, Math.min(N, Math.round(((e.clientX - q.left) / q.width * w - l) / (w - l - r) * N)))); }; s.onpointermove = auf; s.onpointerdown = auf; zeig(Math.min(J, N));
}
const preisK = v => v >= 1e6 ? 'CHF ' + String(+(v / 1e6).toFixed(2)).replace('.', ',') + ' Mio.' : 'CHF ' + fmt(v);
const calcQuellen = () => { const a = (t, u) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`; return `<details class="card rq"><summary>Regeln und Quellen</summary><ul class="ql"><li>Eigenmittel und Abzahlung: ${a('Schweizerische Bankiervereinigung, Mindestanforderungen', 'https://www.swissbanking.ch/de/themen/regulierung-compliance/hypothekarmarkt')}, von der FINMA anerkannt, in Kraft seit 1. Januar 2025. 10 % der Eigenmittel dürfen nicht aus der 2. Säule kommen, die Schuld muss innert 15 Jahren auf zwei Drittel sinken.</li><li>Tragbarkeit, Zins von 4,5 bis 5 % und 1 % Unterhalt: ${a('UBS', 'https://www.ubs.com/ch/de/services/guide/mortgages-and-financing/articles/affordability.html')} und ${a('Raiffeisen', 'https://www.raiffeisen.ch/cadi/de/privatkunden/wohnen-und-hypotheken/tragbarkeit-hypothek.html')}. Das ist Praxis der Banken, jede Bank rechnet etwas anders.</li><li>Zinsniveau: ${a('Comparis, 8. Dezember 2026', 'https://www.presseportal.ch/de/pm/100003671/100944057')}.</li><li>Luzern: 1,5 % Handänderungssteuer für Käufer (${a('SRL 645', 'https://srl.lu.ch/app/de/texts_of_law/645')}), 2 Promille Grundbuchgebühr auf Kauf und Schuldbrief (${a('SRL 228', 'https://srl.lu.ch/app/de/texts_of_law/228')}). Gerechnet ist mit rund 2 % für alles.</li><li>Zürich: je rund 1 Promille für Notariat und Grundbuch, auf Kauf und Schuldbrief (${a('Neho', 'https://neho.ch/de/blog/notariatsgebuehren-zuerich')}, keine amtliche Quelle). Gerechnet ist mit 0,3 %.</li><li>Vermieten: Banken verlangen meist 25 % Eigenkapital, die Schuld soll innert zehn Jahren auf zwei Drittel sinken, und die Miete muss Zins, Abzahlung und Nebenkosten decken (${a('UBS', 'https://www.ubs.com/ch/de/services/guide/mortgages-and-financing/articles/affordability-investment-property.html')}). Seit 2025 ist das keine Vorgabe der Bankiervereinigung mehr, sondern Praxis der einzelnen Bank.</li><li>Abzahlen oder anlegen: Vergleich von Zins nach Steuern und Rendite nach Steuern, wie bei ${a('ZKB', 'https://www.zkb.ch/de/blog/meine-vorsorge/freiwillige-amortisation-der-hypothek.html')} und ${a('VermögensZentrum', 'https://www.vermoegenszentrum.ch/wissen/amortisation-der-hypothek-so-machen-sie-alles-richtig')}.</li><li>Steuern ab 2029: Unterhalt vermieteter Wohnungen bleibt abziehbar, Zinsen nur noch anteilig (${a('Eidg. Finanzdepartement', 'https://www.efd.admin.ch/de/wohneigentumsbesteuerung')}). Der Rechner nimmt diese Regel für alle Jahre.</li><li>Grundstückgewinnsteuer Zürich: Tarif nach ${a('§ 225 Steuergesetz', 'https://www.zh.ch/content/dam/zhweb/bilder-dokumente/themen/steuern-finanzen/steuern/vertreter/steuerbuch/zstb-nr-225-1.pdf')}. Für Luzern steht nur eine grobe Annahme.</li><li>Kaution: höchstens drei Monatsmieten (${a('ch.ch', 'https://www.ch.ch/de/wohnen/miete/mietvertrag-und-pachtvertrag/')}).</li><li>Aufbau nach den Rechnern von Finanzfluss: ${a('Wie viel Haus kann ich mir leisten?', 'https://www.finanzfluss.de/rechner/wieviel-haus-kann-ich-mir-leisten/')} und ${a('Mieten oder kaufen', 'https://www.finanzfluss.de/rechner/mieten-oder-kaufen/')}. Deren Zahlen gelten für Deutschland, darum stehen hier Schweizer Regeln.</li><li>Steuern sind nur unter „Vermieten“ eingerechnet. Der Eigenmietwert fällt am 1. Januar 2029 weg, der Abzug für Schuldzinsen wird dann stark eingeschränkt (${a('Bund', 'https://www.estv.admin.ch/de/newnsb/yGTqBPowRqyVh0zPokW-q')}).</li></ul><p class="hint">Richtwerte, kein Angebot und keine Beratung. Verbindlich rechnet deine Bank.</p></details>`; };
function bindCalc() {
  const c = $('calc');
  const setz = (k, v) => { S.rk[k] = v; if (k === 'preis' || k === 'miete') { S.rk.src = null; const s = $('rk_prj'); if (s) s.value = ''; $('rk_whg')?.closest('.rf').querySelectorAll('#rk_whg,[for=rk_whg]').forEach(e => { e.hidden = true; }); } calcUpd(); clearTimeout(bindCalc.t); bindCalc.t = setTimeout(saveHot, 300); };
  c.addEventListener('submit', e => e.preventDefault());
  c.addEventListener('input', e => {
    const k = e.target.dataset.rk, r = e.target.dataset.rr;
    if (k) { const geld = e.target.inputMode === 'numeric', v = geld ? zahlG(e.target.value) : zahl(e.target.value); const g = c.querySelector(`[data-rr=${k}]`); if (g) g.value = v || 0; setz(k, v); }
    if (r) { const v = +e.target.value, i = $('rk_' + r); i.value = i.inputMode === 'numeric' ? fmt(v) : String(v).replace('.', ','); setz(r, v); }
  });
  c.addEventListener('change', e => {
    if (e.target.dataset.rk && e.target.inputMode === 'numeric') { const v = zahlG(e.target.value); e.target.value = v === '' ? '' : fmt(v); }
    if (e.target.id === 'rk_prj') { if (e.target.value) { const p = S.projects.find(q => q.id === e.target.value), k = S.rk.tab === 'miete' ? 'r' : 'p', w = offers(p, k).find(x => x[k] === abP(p, k)); S.rk.src = { id: p.id, i: w ? p.whg.indexOf(w) : null }; S.rk[k === 'r' ? 'miete' : 'preis'] = abP(p, k); if (k === 'r') S.rk.mnk = w?.rn ? 250 : 0; } else S.rk.src = null; renderCalc(); saveHot(); }
    if (e.target.id === 'rk_plan') { S.rk.plan = e.target.value; renderCalc(); saveHot(); }
    if (e.target.id === 'rk_ue') { S.rk.ue = e.target.checked ? 1 : 0; calcUpd(); saveHot(); }
    if (e.target.id === 'rk_whg') { const p = srcP(), w = p.whg[+e.target.value], k = S.rk.tab === 'miete' ? 'r' : 'p'; S.rk.src.i = +e.target.value; S.rk[k === 'r' ? 'miete' : 'preis'] = w[k]; if (k === 'r') S.rk.mnk = w.rn ? 250 : 0; renderCalc(); saveHot(); }
  });
  c.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.rt) { S.rk.tab = b.dataset.rt; renderCalc(); if (b.closest('#rout')) $('calc').scrollTop = 0; saveHot(); }
    if (b.id === 'rmini') $('rout').scrollIntoView({ behavior: 'smooth' });
    if (b.id === 'rk_bsp') { S.rk = { ...S.rk, tab: 'inv', src: null, preis: 500000, pp: '', hart: 125000, miv: '' }; renderCalc(); saveHot(); }
    if (b.id === 'rk_leer') { S.rk = { tab: S.rk.tab }; renderCalc(); saveHot(); }
    if (b.dataset.such) { const [a, v] = b.dataset.such.split('|'); qSet({ art: a }); qSet({ p1: +v }); location.hash = mobil() ? 'projekte' : 'karte'; }
  });
}
/* Kosten der günstigsten Wohnung mit den Annahmen aus dem Rechner, für den Vergleich */
function kostenAb(p) { const k = abP(p, pk()) ? pk() : abP(p, 'p') ? 'p' : 'r', v = abP(p, k); if (!v) return null; return k === 'r' ? RC.miete(calcIn({ miete: v, mnk: (p.whg || []).find(w => w.r === v)?.rn ? 250 : 0, mpp: 0 })).monat : RC.kauf(calcIn({ preis: v, ks: S.rk.ks !== '' && S.rk.ks != null ? S.rk.ks : p.region === 'lu' ? 2 : 0.3 })).monat; }

/* ---------- Erste Frage: Kaufen oder Mieten ---------- */
function openStart() {
  const d = $('startd'); d.innerHTML = `<h2 tabindex="-1" autofocus>Was suchst du?</h2><p>Karte, Preise und Rechner richten sich danach. Du kannst jederzeit wechseln.</p><div class="seg big" role="group" aria-label="Region">${[['zh', 'Zürich'], ['lu', 'Luzern']].map(([k, t]) => `<button data-sr="${k}" aria-pressed="${S.reg === k}">${t}</button>`).join('')}</div><div class="wahl"><button data-start="kauf"><b>Kaufen</b><span>Neubauten mit Eigentum</span></button><button data-start="miete"><b>Mieten</b><span>Neubauten mit Mietwohnungen</span></button></div><button class="lnk" data-start="alle">Erst mal alles ansehen</button>`;
  if (!d.open) d.showModal();
}
function bindNeu() {
  $('startd').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.sr) { if (b.dataset.sr !== S.reg) switchRegion(b.dataset.sr); for (const x of $('startd').querySelectorAll('[data-sr]')) x.setAttribute('aria-pressed', x === b); } if (b.dataset.start) { $('startd').close(); qSet({ art: b.dataset.start }); } });
  $('startd').addEventListener('cancel', () => qSet({ art: 'alle' }));
  $('fbar').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.fp) openFp(b.dataset.fp, b); else if (b.id === 'b_mehr') { $('side').classList.contains('open') ? $('side').classList.remove('open') : openSide('f'); } else if (b.id === 'b_leer') { closeFp(); resetQ(); } });
  $('fpop').addEventListener('input', e => { if (['q_p0', 'q_p1'].includes(e.target.id)) { clearTimeout(bindNeu.t); bindNeu.t = setTimeout(() => qSet({ p0: zahlG($('q_p0').value), p1: zahlG($('q_p1').value) }), 250); } });
  $('fpop').addEventListener('change', e => { if (e.target.value) e.target.value = fmt(zahlG(e.target.value)); });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'), d = b?.dataset; if (!b) { if (S.fp && !e.target.closest('#fpop')) closeFp(); return; }
    if ('fpx' in d) closeFp();
    else if (d.art && !b.closest('#anf')) { qSet({ art: d.art }); closeFp(); }
    else if ('ort' in d) { qSet({ ort: b.classList.contains('bar') && S.q.ort === d.ort ? '' : d.ort }); closeFp(); if (S.view === 'karte') zumOrt(); }
    else if ('p1' in d) { qSet({ p1: d.p1 ? +d.p1 : '', p0: '' }); closeFp(); }
    else if (d.z && b.closest('#fpop')) { const z = +d.z; qSet({ z: S.q.z.includes(z) ? S.q.z.filter(x => x !== z) : [...S.q.z, z] }); b.classList.toggle('on'); }
    else if (d.go) { closeFp(); if (d.go === 'ort') { const x = document.querySelector('[data-fp=ort]'); setTimeout(() => openFp('ort', x), 0); } else if (d.go === 'anfrage') { const id = S.cmp.find(i => S.projects.some(p => p.id === i)); id ? openAnf(id, null, S.cmp.filter(i => i !== id && S.projects.some(p => p.id === i))) : location.hash = 'vergleich'; } else location.hash = d.go === 'projekte' ? mobil() ? 'projekte' : 'liste' : d.go; }
    else if (d.ptab) { S.ptab = d.ptab; for (const x of document.querySelectorAll('[data-ptab]')) x.setAttribute('aria-selected', x === b); for (const x of document.querySelectorAll('[data-pp]')) x.hidden = x.dataset.pp !== d.ptab; $('dbody').scrollTop = Math.min($('dbody').scrollTop, document.querySelector('.ptabs').offsetTop - $('dbody').offsetTop); }
    else if (b.id === 'dmore' || b.id === 'dgrip') { const x = $('detail'); if (x.classList.contains('peek')) { x.classList.remove('peek'); x.classList.add('full'); } else x.classList.toggle('full'); }
    else if (b.id === 'lpmore') { S.ln += 40; renderLp(); }
    else if (b.id === 'lpohne') qSet({ ohne: true });
    else if (b.id === 'lpmerk') { S.nurMerk = !S.nurMerk; qSet({}); }
    else if (b.id === 'lptab') location.hash = 'liste';
    else if (b.id === 'b_ebenen') $('side').classList.contains('open') ? $('side').classList.remove('open') : openSide('l');
    else if (b.id === 'sidex') $('side').classList.remove('open');
  });
  $('lp').addEventListener('change', e => { if (e.target.id === 'lpsort') { S.lsort = e.target.value; renderLp(); saveHot(); } });
  bindCalc();
}
function zumOrt() {
  const R = S.R[S.reg]; if (!map || !S.q.ort) return; const f = [...R.fc.kreis.features, ...R.fc.gem.features].filter(x => x.properties.n === S.q.ort); let b = [180, 90, -180, -90];
  const go = c => typeof c[0] === 'number' ? b = [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[0]), Math.max(b[3], c[1])] : c.forEach(go); f.forEach(x => go(x.geometry.coordinates));
  if (b[0] < b[2]) map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 30, maxZoom: 14.5 });
}

/* ---------- Ebenen-Schalter ---------- */
function chip(id, label, col, on) { return `<label class="chip"><input type="checkbox" data-l="${id}" ${on ? 'checked' : ''}>${col ? `<i style="background:${col}"></i>` : ''}${esc(label)}</label>`; }
function buildLayerUI() {
  $('l_imm').innerHTML = chip('prj', 'Neubauprojekte', PCOL, L.prj) + chip('bauv', 'Bauvorhaben (amtlich)', '#e07b1a', L.bauv) + chip('ges', 'Baugesuche (Kanton Zürich)', GCOL, L.ges) + chip('fert', 'Fertig seit 2020 (amtlich)', FCOL, L.fert) + `<span data-ins>${chip('lst', 'Eigene Inserate', LCOL, L.lst) + chip('hist', 'Frühere Angebote', '#8a979d', L.hist)}</span>` + chip('sites', 'Baustellenflächen', '#e8a317', L.sites) + chip('infra', 'Infrastrukturprojekte', '#0b6b57', L.infra);
  $('l_poi').innerHTML = POIG.map(([g, l, c]) => chip(g, l, c, L[g])).join('');
  $('l_base').innerHTML = chip('parz', 'Parzellen', '#7a5c2e', L.parz) + chip('res', 'Wenig genutzte Parzellen', '#18a383', L.res) + chip('bld', 'Gebäude', null, L.bld) + chip('b3d', 'Gebäude 3D', null, L.b3d) + chip('gem', 'Gemeindegrenzen', '#a8551b', L.gem) + chip('kreis', 'Stadtkreise', '#566770', L.kreis) + chip('lbl', 'Strassennamen', null, L.lbl) + chip('green', 'Grünflächen', '#9ccf7a', true) + chip('rail', 'Bahn & Tram', null, true);
  $('l_onl').innerHTML = ONLINE.map(([id, l]) => chip(id, l, null, L[id])).join('');
  $('f_pst').innerHTML = Object.entries(PSTAT).map(([k, v]) => `<label class="chip"><input type="checkbox" value="${k}" ${k === 'vergeben' ? '' : 'checked'}> ${esc(v)}</label>`).join('');
}

/* ---------- Region wechseln ---------- */
async function switchRegion(rk, keepSel) {
  S.reg = rk; S.pick = null; S.box = S.circle = S.poly = null; drawGeo(); parzKey = feinKey = '';
  for (const k of ['parz', 'res']) { const c = document.querySelector(`[data-l=${k}]`); if (c) c.closest('label').hidden = !S.meta.regions[rk].parzellen; }
  for (const b of document.querySelectorAll('#regsel button')) b.setAttribute('aria-pressed', b.dataset.r === rk);
  closePanel();
  const R = await loadRegion(rk);
  $('f_gem').innerHTML = '<option value="">Alle Gemeinden</option>' + R.gemeinden.map(g => `<option>${esc(g.n)}</option>`).join('');
  $('f_kreis').innerHTML = '<option value="">Alle Kreise</option>' + R.kreise.map(k => `<option>${esc(k)}</option>`).join('');
  if (S.restoreF) { restoreFields(S.restoreF); S.restoreF = null; }
  if (keepSel !== true) S.q.ort = ''; qSync();
  initMap(R); applyFilters();
  ensureAdr(R).catch(() => { });
  if (S.view !== 'karte') setView(S.view);
  saveHot();
}

/* ---------- Zustand über Neuladen hinweg ---------- */
function fieldVals() { const o = {}; for (const id of FIELDS) { const e = $(id); o[id] = e.type === 'checkbox' ? e.checked : e.value; } for (const id of ['f_typ', 'f_zust', 'f_stat', 'f_pst']) o[id] = checked(id); o.pst2 = 1; return o; }
function restoreFields(o) {
  for (const id of FIELDS) { const e = $(id); if (!e || !(id in o)) continue; if (e.type === 'checkbox') e.checked = o[id]; else e.value = o[id]; }
  for (const id of ['f_typ', 'f_zust', 'f_stat', 'f_pst']) if (o[id]) for (const i of $(id).querySelectorAll('input')) i.checked = o[id].includes(i.value) || (id === 'f_pst' && !o.pst2 && o[id].length === 7);
}
function saveHot() {
  const st = { v: 4, q: S.q, merk: S.merk, rk: S.rk, lsort: S.lsort, ls: S.ls, reg: S.reg, view: S.view, cmp: S.cmp, f: fieldVals(), L, sel: S.sel, box: S.box, circle: S.circle, poly: S.poly, anf: S.anf };
  try { localStorage.setItem('immoatlas.ui.v3', JSON.stringify({ ly: 4, q: S.q, merk: S.merk, rk: S.rk, lsort: S.lsort, reg: S.reg, L: S.Lalt || L, cmp: S.cmp, W: S.W, heat: S.heat, heatAdj: S.heatAdj, ls: S.ls })); } catch (e) { }
  S.hotState = st;
}

/* ---------- Ereignisse ---------- */
function bind() {
  document.addEventListener('click', e => {
    if (e.target.closest('a[target=_blank]')) return; // Quellenlinks öffnen nur die Quelle
    const t = e.target.closest('[data-ges],[data-done],[data-bau],[data-infra],[data-lst],[data-prj],[data-cmp],[data-uncmp],[data-zoom],[data-clr],[data-anf],[data-ltab],[data-calc],[data-merk]');
    if (!t) return;
    if (t.dataset.anf) return openAnf(t.dataset.anf);
    if (t.dataset.calc) { const [id, i] = t.dataset.calc.split('|'); return calcFrom(id, i === undefined ? null : +i); }
    if (t.dataset.merk) { const id = t.dataset.merk; S.merk = S.merk.includes(id) ? S.merk.filter(x => x !== id) : [...S.merk, id]; for (const b of document.querySelectorAll('[data-merk]')) b.setAttribute('aria-pressed', S.merk.includes(b.dataset.merk)); const n = document.querySelector('#lpmerk small'); if (n) n.textContent = S.merk.length; if (S.nurMerk) qSet({}); else saveHot(); return; }
    if (t.dataset.ltab) { Object.assign(S.ls, { tab: t.dataset.ltab, sort: '', dir: 1, n: 50 }); location.hash = 'liste'; return; }
    const R = S.R[S.reg];
    if (t.dataset.cmp) { const id = t.dataset.cmp; if (S.cmp.includes(id)) { location.hash = 'vergleich'; return; } { if (S.cmp.length >= 4) S.cmp.shift(); S.cmp.push(id); } t.textContent = t.closest('table') ? '✓' : 'Verglichen ✓'; cmpN(); saveHot(); return; }
    if (t.dataset.uncmp) { S.cmp = S.cmp.filter(i => i !== t.dataset.uncmp); cmpN(); renderComp(); saveHot(); return; }
    if (t.dataset.zoom) { const [lo, la] = t.dataset.zoom.split(',').map(Number); setView('karte'); fly([lo, la], 17); return; }
    if (t.dataset.clr) { if (t.dataset.clr === 'box') S.box = null; else if (t.dataset.clr === 'poly') S.poly = null; else S.circle = null; drawGeo(); applyFilters(); return; }
    if (t.dataset.lst) { const x = R.byId.get(t.dataset.lst); if (!x) return; if (S.view !== 'karte') { location.hash = 'karte'; } fly([x.lon, x.lat], Math.max(map.getZoom(), 15.5)); openListing(x); return; }
    if (t.dataset.bau) { const q = R.bau[+t.dataset.bau]; location.hash = 'karte'; fly([q.lon, q.lat], 16); return openBauv(q); }
    if (t.dataset.ges) { const q = R.ges[+t.dataset.ges]; location.hash = 'karte'; fly([q.lon, q.lat], 16); return openGes(q); }
    if (t.dataset.done) { const q = R.done[+t.dataset.done]; location.hash = 'karte'; fly([q.lon, q.lat], 16); return openDone(q); }
    if (t.dataset.infra) { const p = R.infra.find(q => q.id === t.dataset.infra); location.hash = 'karte'; fly(p.pts[0], 13.5); return openInfra(p); }
    if (t.dataset.prj) { const von = S.view; if (von !== 'karte') { S.back = mobil() ? von : null; setView('karte'); history.pushState(null, '', '#karte'); } const p = R.projects.find(q => q.id === t.dataset.prj); if (p) { fly([p.lon, p.lat], p.ohneLage ? 12.5 : 15.5); openProject(p); } }
  });
  document.addEventListener('submit', e => {
    if (e.target.id !== 'cform') return;
    e.preventDefault();
    const R = S.R[S.reg], f = e.target, lon = +f.dataset.lon, lat = +f.dataset.lat, loc = locate(R, lon, lat);
    const o = { id: 'eigen-' + Date.now().toString(36), src: 'custom', typ: $('c_typ').value, preis: +$('c_preis').value, flaeche: +$('c_fl').value, zimmer: +$('c_zi').value, baujahr: +$('c_bj').value || null, etage: +$('c_et').value, zustand: $('c_zu').value, ausst: +$('c_au').value, neubau: $('c_neu').value === '1', datum: todayStr(), status: 'aktiv', lon, lat, ...loc, quart: loc.kreis || loc.gem || '', dups: [] };
    o.ppm = o.preis / o.flaeche; o.mic = micro(R, lon, lat); o.adresse = nearestAddr(R, lon, lat)?.s || 'Eigene Eingabe';
    (S.custom ||= {})[o.id] = o;
    $('cres').innerHTML = valHtml(R, o) + `<button class="btn acc sm" data-cmp="${o.id}">Zum Vergleich</button>`;
  });
  $('detail').addEventListener('input', e => { const k = e.target.dataset.w; if (!k) return; S.W[k] = +e.target.value; e.target.nextElementSibling.textContent = e.target.value; clearTimeout(bind.w); bind.w = setTimeout(() => reval('w_' + k), 200); });
  $('detail').addEventListener('click', e => { if (e.target.id === 'wreset') { S.W = { ...W0 }; reval('wreset'); } });
  $('detail').addEventListener('toggle', e => { if (e.target.id === 'wbox') S.wOpen = e.target.open; }, true);
  $('regsel').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.r !== S.reg) switchRegion(b.dataset.r); });
  document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; for (const x of document.querySelectorAll('.tabs [data-t]')) x.setAttribute('aria-selected', x === b); $('pf').hidden = b.dataset.t !== 'f'; $('pl').hidden = b.dataset.t !== 'l'; });
  $('pf').addEventListener('input', e => { if (e.target.id === 'f_radius' && S.circle) drawGeo(); clearTimeout(bind.t); bind.t = setTimeout(applyFilters, 180); });
  $('pf').addEventListener('change', e => { if (e.target.id === 'f_ohne') S.q.ohne = e.target.checked; applyFilters(); });
  $('pl').addEventListener('change', e => { const k = e.target.dataset.l; if (!k) return; L[k] = e.target.checked; applyLayerVis(); saveHot(); });
  $('b_box').onclick = () => setMode('box'); $('b_rad').onclick = () => setMode('rad'); $('modex').onclick = () => setMode(null);
  $('b_reset').onclick = () => { for (const id of FIELDS) { const e = $(id); if (e.type === 'checkbox') e.checked = ['f_dup', 'f_out', 'f_mfh'].includes(id); else if (id === 'f_radius') e.value = 1000; else e.value = id === 'f_fj' ? '2020' : ''; } for (const id of ['f_typ', 'f_zust', 'f_pst']) for (const i of $(id).querySelectorAll('input')) i.checked = i.value !== 'vergeben'; Object.assign(S.q, { ort: '', p0: '', p1: '', z: [], ohne: false }); S.nurMerk = false; $('f_ohne').checked = false; S.pick = null; qSync(); for (const i of $('f_stat').querySelectorAll('input')) i.checked = i.value === 'aktiv'; S.box = S.circle = S.poly = null; drawGeo(); applyFilters(); };
  $('b_poly').onclick = () => setMode('poly');
  $('modeok').onclick = () => { S.poly = [...S.polyDraft]; setMode(null); applyFilters(); openArea(); };
  $('geoinfo').addEventListener('click', e => { if (e.target.id === 'b_area') openArea(); });
  $('heatbar').addEventListener('click', e => { const b = e.target.closest('[data-heat]'); if (!b) return; S.heat = b.dataset.heat; updateHeat(); saveHot(); });
  $('kaufj').oninput = e => { S.kaufj = +e.target.value; updateHeat(); };
  $('heatadj').onchange = e => { S.heatAdj = e.target.checked; updateHeat(); saveHot(); };
  $('dclose').onclick = closePanel;
  $('comp').addEventListener('click', async e => { if (e.target.id === 'cmpmerk') { S.cmp = S.merk.slice(0, 4); cmpN(); renderComp(); saveHot(); } if (e.target.id === 'cmpcopy') { const t = [...$('compc').querySelectorAll('table tr')].map(r => [...r.cells].map(c => (c.firstChild?.nodeType === 3 && c.querySelector('button') ? c.firstChild.textContent : c.innerText).replace(/\s+/g, ' ').trim()).join('\t')).join('\n'); try { await navigator.clipboard.writeText(t); e.target.textContent = 'Kopiert'; } catch (er) { e.target.textContent = 'Kopieren nicht erlaubt'; } } });
  $('pickx').onclick = () => { S.pick = null; if (S.Lalt) { Object.assign(L, S.Lalt); S.Lalt = null; buildLayerUIChecks(); applyLayerVis(); } applyFilters(); };
  $('lbar').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const k = b.dataset.lb; if (!k) return;
    if (k === 'heat') { S.heat = S.heat === 'kauf' ? 'aus' : 'kauf'; updateHeat(); layerBar(); saveHot(); return; }
    if (k === 'umg') { const an = !UMG.every(x => L[x]); for (const x of UMG) L[x] = an; buildLayerUIChecks(); applyLayerVis(); if (an && map.getZoom() < 14) map.easeTo({ zoom: 14 }); saveHot(); return; } L[k] = !L[k]; const c = document.querySelector(`[data-l=${k}]`); if (c) c.checked = L[k]; applyLayerVis(); saveHot();
  });
  bindList(); bindAnf(); bindNeu();
  addEventListener('resize', () => { clearTimeout(bind.rs); bind.rs = setTimeout(() => { mapPad(); if (S.view === 'projekte' && !mobil()) route(); }, 150); });
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (S.fp) closeFp(); else if ($('side').classList.contains('open')) $('side').classList.remove('open'); else if (S.mode) setMode(null); else closePanel(); $('qres').style.display = 'none'; } });
  addEventListener('hashchange', route);
  $('q').addEventListener('focus', () => { const R = S.R[S.reg]; if (R) ensureAdr(R).then(() => { if ($('q').value) { qResults = search($('q').value); showResults(); } }); });
  $('q').addEventListener('input', () => { qResults = search($('q').value); showResults(); });
  $('q').addEventListener('keydown', e => { if (e.key === 'Enter' && qResults[0]) { goResult(qResults[0]); $('q').blur(); } });
  $('qres').addEventListener('click', e => { const b = e.target.closest('button'); if (b) goResult(qResults[+b.dataset.i]); });
  document.addEventListener('click', e => { if (!e.target.closest('#search')) $('qres').style.display = 'none'; });
  // Daten-Ansicht
  $('data').addEventListener('click', async e => {
    if (e.target.id === 'b_tpl') { try { await navigator.clipboard.writeText(TEMPLATE); $('implog').textContent = 'Vorlage kopiert.'; } catch (er) { $('imp_t').value = TEMPLATE; $('implog').textContent = 'Kopieren nicht erlaubt – Vorlage ins Feld eingesetzt.'; } }
    if (e.target.id === 'b_csv') { const t = csvOf(FL); try { await navigator.clipboard.writeText(t); $('csvok').textContent = `${FL.length} Zeilen kopiert.`; } catch (er) { $('csvok').textContent = 'Kopieren nicht erlaubt.'; } }
    if (e.target.id === 'b_impclr') { S.imports = []; persistImports(); for (const R of Object.values(S.R)) { R.listings = R.listings.filter(x => x.src !== 'import'); R.projects = R.projects.filter(p => p.src !== 'import'); prepListings(R); } applyFilters(); renderData(); }
    if (e.target.id === 'b_imp') { const t = $('imp_t').value.trim(); if (t) runImport(t, $('imp_q').value || 'Eingefügte Tabelle'); }
  });
  $('data').addEventListener('change', e => { if (e.target.id === 'ffile' && e.target.files[0]) readFile(e.target.files[0]); });
  $('data').addEventListener('dragover', e => { if (e.target.closest('#drop')) e.preventDefault(); });
  $('data').addEventListener('drop', e => { if (!e.target.closest('#drop')) return; e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) readFile(f); });
  addEventListener('claude:export', e => e.detail?.setRows?.('#tbl', FL.map(x => ({ Objekt: `${x.zimmer} Zi. ${TYP[x.typ]}`, Adresse: `${x.adresse}, ${x.plz} ${x.ort}`, Preis: x.preis, 'Fläche m²': x.flaeche, 'CHF/m²': Math.round(x.ppm), Baujahr: x.baujahr, Zustand: x.zustand, Mikrolage: x.mic.score, Status: x.status, Daten: x.quelle }))));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', restyle);
  new MutationObserver(restyle).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}
function reval(focus) { const b = $('valbox'); if (!b || !S.valObj) return; b.innerHTML = valInner(S.R[S.reg], S.valObj); $(focus)?.focus(); saveHot(); }
function restyle() { const R = S.R[S.reg]; if (!R || !map) return; const c = map.getCenter(), z = map.getZoom(); initMap(R); map.jumpTo({ center: c, zoom: z }); }
function readFile(f) {
  const r = new FileReader();
  r.onload = () => runImport(String(r.result), $('imp_q').value || f.name);
  r.readAsText(f);
}
async function runImport(text, quelle) {
  $('implog').textContent = 'Import läuft …';
  let rows;
  try { const t = text.trim(); rows = t.startsWith('[') || t.startsWith('{') ? [].concat(JSON.parse(t)).map(o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.toLowerCase(), v == null ? '' : String(v)]))) : parseCSV(t); }
  catch (e) { $('implog').textContent = 'Datei nicht lesbar: ' + e.message; return; }
  const log = await importRows(rows, quelle, $('imp_z').value);
  renderData();
  $('implog').innerHTML = `<b>${log.ok} Inserate, ${log.prj} Projekte importiert.</b> ${log.geo} über Adresse verortet. ${log.dups} als Dublette erkannt.${log.fail.length ? '<br>Nicht übernommen:<br>' + log.fail.slice(0, 10).map(esc).join('<br>') : ''}`;
}

/* ---------- Start ---------- */
async function start(hot) {
  S.ls = { ...LS0 };
  buildLayerUI(); bind();
  try { const u = JSON.parse(localStorage.getItem('immoatlas.ui.v3') || 'null'); if (u) { if (u.ly === 4) { Object.assign(L, u.L || {}); Object.assign(S.q, u.q); S.merk = u.merk || []; S.rk = u.rk || {}; S.lsort = u.lsort || 'preis'; } S.cmp = u.cmp || []; S.W = { ...W0, ...u.W }; if (u.heat) S.heat = u.heat; if (u.heatAdj != null) S.heatAdj = u.heatAdj; S.reg = u.reg || 'zh'; if (u.ls) S.ls = lsOf(u.ls); } } catch (e) { }
  try { S.imports = JSON.parse(localStorage.getItem('immoatlas.imports.v1') || '[]'); } catch (e) { S.imports = []; }
  if (hot && hot.reg) { S.reg = hot.reg; S.cmp = hot.cmp || S.cmp; if (hot.v === 4) { Object.assign(L, hot.L || {}); Object.assign(S.q, hot.q); S.merk = hot.merk || []; S.rk = hot.rk || {}; S.lsort = hot.lsort || 'preis'; S.ls = lsOf(hot.ls || {}); S.restoreF = hot.f; } S.pendingSel = hot.sel; if (hot.view && !location.hash) location.hash = hot.view; }
  buildLayerUI();
  cmpN();
  try {
    S.meta = await getJSON('data/meta.json', 'Start');
    S.projects = (await getJSON('data/projects.json', 'Projekte')).map(p => ({ ...p, src: 'recherche' }));
    { const ids = new Set([...S.projects, ...S.imports].map(x => x.id)); S.cmp = S.cmp.filter(id => ids.has(id)); cmpN(); }
    S.infra = await getJSON('data/infra.json', 'Infrastruktur');
    await switchRegion(S.reg, true);
    if (hot) { S.box = hot.box || null; S.circle = hot.circle || null; S.poly = hot.poly || null; drawGeo(); applyFilters(); }
    route(); if (!S.q.art) openStart();
    if (hot?.anf) openAnf(hot.anf.id, hot.anf);
  } catch (e) {
    console.error(e);
    prog('Daten konnten nicht geladen werden', String(e.message || e));
  }
  window.claude?.hot?.snapshot?.(() => S.hotState);
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? null);
}