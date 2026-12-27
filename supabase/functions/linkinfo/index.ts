// Supabase Edge Function "linkinfo": liest aus einem Google-Maps-Link oder Shop-Link die Daten für ein Formular.
// Shop-Links brauchen keinen Schlüssel. Für Google Maps liefert das Secret GOOGLE_MAPS_KEY (Places API New)
// Bewertung, Preis, Küche und Foto; ohne Schlüssel kommen nur Name und Ort aus dem Link.
// Nur angemeldete Personen. Den Google-Schlüssel nutzen nur E-Mails aus ALLOWED_EMAILS.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const HEAD = { "User-Agent": UA, "Accept-Language": "de-CH,de;q=0.9,en;q=0.6", Accept: "text/html,application/xhtml+xml,*/*;q=0.8" };

/* ---------- Sicher abrufen: nur öffentliche Webadressen, jede Weiterleitung wird geprüft ---------- */
function safeUrl(v: string, base?: string): URL | null {
  try {
    const u = new URL(v, base), h = u.hostname.toLowerCase();
    if (!/^https?:$/.test(u.protocol) || u.port || u.username || u.password) return null;
    if (!h.includes(".") || h.startsWith("[") || /^[\d.]+$/.test(h) || /(^|\.)(localhost|local|internal|lan|home|arpa)$/.test(h)) return null;
    return u;
  } catch { return null; }
}
const PRIVATE = /^(0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^(::1?$|f[cd]|fe80|::ffff:)/i;
async function publicHost(h: string) {
  for (const t of ["A", "AAAA"] as const) {
    let ips: string[] = [];
    try { ips = await Deno.resolveDns(h, t); } catch { /* nicht verfügbar oder kein Eintrag */ }
    if (ips.some((ip) => PRIVATE.test(ip))) return false;
  }
  return true;
}
const isGoogle = (u: URL) => /(^|\.)(google\.[a-z]{2,3}(\.[a-z]{2})?|goo\.gl|g\.co|share\.google)$/.test(u.hostname.toLowerCase());

async function follow(start: URL, headers: Record<string, string>, stop?: (u: URL) => boolean, only?: (u: URL) => boolean) {
  let u = start;
  for (let i = 0; i < 7; i++) {
    if (/^consent\.google\./.test(u.hostname)) { const c = safeUrl(u.searchParams.get("continue") ?? ""); if (c) u = c; }
    if (only && !only(u)) return { url: u, res: null };
    if (stop?.(u)) return { url: u, res: null };
    if (!(await publicHost(u.hostname))) return { url: u, res: null };
    const res = await fetch(u, { headers, redirect: "manual", signal: AbortSignal.timeout(9000) });
    const loc = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
    if (!loc) return { url: u, res };
    await res.body?.cancel();
    const n = safeUrl(loc, u.href);
    if (!n) return { url: u, res: null };
    u = n;
  }
  return { url: u, res: null };
}
async function readCapped(res: Response, max: number): Promise<Uint8Array> {
  const out: Uint8Array[] = []; let n = 0;
  if (!res.body) return new Uint8Array();
  const rd = res.body.getReader();
  while (n < max) { const { done, value } = await rd.read(); if (done) break; out.push(value); n += value.length; }
  if (n >= max) await rd.cancel();
  const all = new Uint8Array(n); let o = 0;
  for (const c of out) { all.set(c, o); o += c.length; }
  return all;
}
async function image(src: string, base?: string, headers: Record<string, string> = HEAD): Promise<string> {
  const u = safeUrl(src, base); if (!u) return "";
  try {
    const { res } = await follow(u, { ...headers, Accept: "image/jpeg,image/png,image/webp" });
    const type = (res?.headers.get("content-type") ?? "").split(";")[0].trim();
    if (!res?.ok || !/^image\/(jpeg|png|webp|gif)$/.test(type)) return "";
    const max = 5_000_000, b = await readCapped(res, max);
    if (!b.length || b.length >= max) return "";
    let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
    return `data:${type};base64,${btoa(s)}`;
  } catch { return ""; }
}

/* ---------- Text und HTML ---------- */
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", uuml: "ü", ouml: "ö", auml: "ä", Uuml: "Ü", Ouml: "Ö", Auml: "Ä", szlig: "ß", eacute: "é", egrave: "è", ndash: "–", mdash: "—", reg: "®", trade: "™" };
export const decode = (v: string) => v.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
  if (e[0] !== "#") return ENT[e] ?? m;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
}).replace(/\s+/g, " ").trim();
function attrs(tag: string) {
  const o: Record<string, string> = {};
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) o[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? "");
  return o;
}
export function metas(html: string) {
  const o: Record<string, string> = {};
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(m[0]), k = (a.property || a.name || a.itemprop || "").toLowerCase();
    if (k && a.content && !(k in o)) o[k] = a.content;
  }
  return o;
}

/* ---------- Shop-Seite ---------- */
// deno-lint-ignore no-explicit-any
type Any = any;
function products(html: string): Any[] {
  const out: Any[] = [];
  const walk = (x: Any, d = 0) => {
    if (!x || typeof x !== "object" || d > 8) return;
    if (Array.isArray(x)) { x.forEach((y) => walk(y, d + 1)); return; }
    if ([x["@type"]].flat().some((t) => /^(Product|ProductGroup|IndividualProduct)$/i.test(String(t).split("/").pop() ?? ""))) out.push(x);
    for (const k of ["@graph", "mainEntity", "hasVariant", "itemOffered"]) walk(x[k], d + 1);
  };
  for (const m of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1].trim().replace(/^<!--|-->$/g, ""))); } catch { /* fehlerhaftes JSON */ }
  }
  return out;
}
const imgOf = (v: Any): string => Array.isArray(v) ? imgOf(v[0]) : typeof v === "string" ? v : v && typeof v === "object" ? String(v.contentUrl ?? v.url ?? "") : "";
export function parseShop(html: string) {
  const m = metas(html), ps = products(html), p = ps[0] ?? {};
  const offer = ps.flatMap((x) => [x.offers].flat()).flatMap((o: Any) => [o, ...[o?.offers].flat()]).filter(Boolean)
    .map((o: Any) => { const s = [o.priceSpecification].flat()[0] ?? {}; return { price: o.price ?? o.lowPrice ?? s.price, cur: o.priceCurrency ?? s.priceCurrency }; })
    .find((o: Any) => o.price != null && o.price !== "" && Number(String(o.price).replace(",", ".")) !== 0);
  const site = m["og:site_name"] ?? "";
  let title = decode(String(p.name ?? "")) || m["og:title"] || m["twitter:title"] || decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) ?? [])[1] ?? "");
  if (!p.name) title = title.split(/\s+[|–—]\s+/).filter((t, i) => i === 0 || !site || !t.toLowerCase().includes(site.toLowerCase()))[0] ?? title;
  const brand = decode(String(typeof p.brand === "string" ? p.brand : p.brand?.name ?? ""));
  const blocked = /captcha|access denied|just a moment|attention required|robot check|are you a human/i.test(title);
  return {
    title: blocked ? "" : title.slice(0, 120), brand: brand.slice(0, 60),
    price: String(offer?.price ?? m["product:price:amount"] ?? m["og:price:amount"] ?? m["price"] ?? ""),
    currency: String(offer?.cur ?? m["product:price:currency"] ?? m["og:price:currency"] ?? m["pricecurrency"] ?? "").toUpperCase().slice(0, 3),
    image: blocked ? "" : decode(imgOf(p.image)) || m["og:image:secure_url"] || m["og:image"] || m["twitter:image"] || "",
  };
}
async function product(start: URL) {
  const { url, res } = await follow(start, HEAD);
  if (!res) return { ok: false, error: "unreachable" };
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !/html/i.test(type)) { await res.body?.cancel(); return { ok: false, error: res.ok ? "no_page" : "blocked" }; }
  const cs = (type.match(/charset=["']?([\w-]+)/i) ?? [])[1] ?? "utf-8";
  const bytes = await readCapped(res, 4_000_000);
  let html: string; try { html = new TextDecoder(cs).decode(bytes); } catch { html = new TextDecoder().decode(bytes); }
  const d = parseShop(html);
  if (!d.title) return { ok: false, error: "blocked" };
  return { ok: true, ...d, image: d.image ? await image(d.image, url.href, { ...HEAD, Referer: url.origin + "/" }) : "" };
}

/* ---------- Weinkeller: Seite und Bild im Rohzustand, ausgewertet wird im Keller ---------- */
export function schlank(html: string) {
  return html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(style|svg|noscript|template)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<script\b(?![^>]*application\/ld\+json)[\s\S]*?<\/script>/gi, "").replace(/\s(class|style|on\w+)=("[^"]*"|'[^']*')/gi, "").replace(/[ \t\r\n]{2,}/g, " ").slice(0, 700_000);
}
async function seite(start: URL) {
  const { url, res } = await follow(start, HEAD);
  if (!res) return { ok: false, error: "unreachable" };
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !/html/i.test(type)) { await res.body?.cancel(); return { ok: false, error: res.ok ? "no_page" : "blocked" }; }
  const cs = (type.match(/charset=["']?([\w-]+)/i) ?? [])[1] ?? "utf-8", bytes = await readCapped(res, 4_000_000);
  let html: string; try { html = new TextDecoder(cs).decode(bytes); } catch { html = new TextDecoder().decode(bytes); }
  return { ok: true, url: url.href, html: schlank(html) };
}
async function bild(u: URL) {
  const b = await image(u.href, undefined, { ...HEAD, Referer: u.origin + "/" });
  return b ? { ok: true, bild: b } : { ok: false, error: "image" };
}

/* ---------- Google Maps ---------- */
const plus = (v: string) => { try { return decodeURIComponent(v.replace(/\+/g, " ")).trim(); } catch { return v.replace(/\+/g, " ").trim(); } };
export function parseMaps(u: URL) {
  const path = u.pathname, p = path.match(/\/maps\/place\/([^/@]+)/);
  let text = p ? plus(p[1]) : "";
  if (!text || /^-?\d+(\.\d+)?,/.test(text)) text = u.searchParams.get("q") ?? u.searchParams.get("query") ?? "";
  if (/^(cid:|-?\d+(\.\d+)?,\s*-?\d)/.test(text)) text = "";
  const pin = u.href.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) ?? path.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  const parts = text.split(",").map((s) => s.trim()).filter(Boolean);
  const plz = parts.map((s) => s.match(/^(?:[A-Z]{1,2}-)?\d{4,5}\s+(.+)$/)).find(Boolean);
  return { text, name: parts[0] ?? "", city: plz ? plz[1].replace(/\s+\d+$/, "") : "", lat: pin ? +pin[1] : null, lng: pin ? +pin[2] : null };
}
const TYPES: [RegExp, string][] = [
  [/fine_dining/, "Fine Dine"], [/pizza/, "Pizza"], [/hamburger|burger/, "Burger"], [/steak/, "Steak"], [/barbecue|grill/, "Grill"], [/italian/, "Italienisch"], [/japanese|sushi|ramen/, "Japanisch"],
  [/vietnamese/, "Vietnamesisch"], [/chinese/, "Chinesisch"], [/thai/, "Thailändisch"], [/korean/, "Koreanisch"], [/indian/, "Indisch"], [/indonesian|asian/, "Asiatisch"], [/french/, "Französisch"], [/spanish|tapas/, "Spanisch"],
  [/greek/, "Griechisch"], [/turkish|kebab/, "Türkisch"], [/lebanese|middle_eastern/, "Orientalisch"], [/mexican/, "Mexikanisch"], [/american/, "Amerikanisch"], [/mediterranean/, "Mediterran"], [/german|bavarian/, "Deutsch"], [/austrian/, "Österreichisch"], [/swiss|fondue/, "Schweizerisch"],
  [/seafood/, "Fisch"], [/vegan|vegetarian/, "Vegetarisch"], [/food_court/, "Food-Court"], [/brunch|breakfast|coffee|cafe|tea_house/, "Café"], [/bakery|dessert|ice_cream|confectionery/, "Café"], [/wine_bar/, "Weinbar"], [/beer|brewery|brewpub/, "Bierbar"], [/pub/, "Pub"], [/night_club/, "Club"], [/bar/, "Bar"],
];
export function placeOut(p: Any) {
  const type = String(p.primaryType ?? ""), all = [type, ...(p.types ?? [])];
  let cuisine = ""; for (const t of all) { cuisine = TYPES.find(([r]) => r.test(t))?.[1] ?? ""; if (cuisine) break; }
  const comp = (k: string) => (p.addressComponents ?? []).find((c: Any) => c.types?.includes(k))?.longText ?? "";
  const r = p.priceRange, a = r?.startPrice?.units, b = r?.endPrice?.units, cur = r?.startPrice?.currencyCode ?? r?.endPrice?.currencyCode ?? "";
  const lvl: Record<string, string> = { PRICE_LEVEL_INEXPENSIVE: "€", PRICE_LEVEL_MODERATE: "€€", PRICE_LEVEL_EXPENSIVE: "€€€", PRICE_LEVEL_VERY_EXPENSIVE: "€€€€" };
  return {
    name: p.displayName?.text ?? "", city: comp("locality") || comp("postal_town") || comp("administrative_area_level_1"), cuisine,
    kind: /(^|_)(bar|pub|night_club|brewpub|beer_garden)$/.test(type) ? "bar" : /restaurant|steak_house|food_court|diner/.test(type) ? "rest" : "",
    rating: p.rating ?? "", price: a && b ? `${a}–${b} ${cur}` : a ? `ab ${a} ${cur}` : lvl[p.priceLevel] ?? "",
    note: p.businessStatus === "CLOSED_PERMANENTLY" ? "Dauerhaft geschlossen" : p.businessStatus === "CLOSED_TEMPORARILY" ? "Vorübergehend geschlossen" : "",
  };
}
async function place(start: URL, original: string, key: string) {
  if (!isGoogle(start)) return { ok: false, error: "no_maps" };
  const done = (u: URL) => { const q = parseMaps(u); return (/\/maps/.test(u.pathname) || /^maps\.google\./.test(u.hostname)) && !!q.text; };
  const { url, res } = await follow(start, HEAD, done, isGoogle);
  let q = parseMaps(url);
  if (res) {
    const html = new TextDecoder().decode(await readCapped(res, 1_500_000));
    if (!q.text) { const t = (metas(html)["og:title"] ?? "").split(" · "); if (t[0] && !/^google maps$/i.test(t[0])) q = { ...q, text: t.join(", "), name: t[0] }; }
  }
  const plain = { ok: !!q.name, full: false, name: q.name, city: q.city, mapsUrl: original };
  if (!key || !q.text) return q.name ? plain : { ok: false, error: "not_found" };
  const body: Any = { textQuery: q.text, languageCode: "de", pageSize: 1 };
  if (q.lat != null && q.lng != null) body.locationBias = { circle: { center: { latitude: q.lat, longitude: q.lng }, radius: 300 } };
  const F = ["id", "displayName", "addressComponents", "rating", "priceLevel", "priceRange", "primaryType", "types", "photos", "businessStatus"].map((f) => "places." + f).join(",");
  const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST", signal: AbortSignal.timeout(9000), headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": F }, body: JSON.stringify(body),
  });
  if (!r.ok) { console.error("Places", r.status, (await r.text()).slice(0, 400)); return { ...plain, warn: "google_key" }; }
  const p = (await r.json()).places?.[0];
  if (!p) return plain;
  let photo = ""; const ph = p.photos?.[0]?.name;
  if (ph) {
    const m = await fetch(`https://places.googleapis.com/v1/${ph}/media?maxWidthPx=800&skipHttpRedirect=true`, { headers: { "X-Goog-Api-Key": key }, signal: AbortSignal.timeout(9000) }).then((x) => x.ok ? x.json() : null).catch(() => null);
    if (m?.photoUri) photo = await image(m.photoUri);
  }
  return { ok: true, full: true, ...placeOut(p), photo, mapsUrl: original };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  const auth = req.headers.get("Authorization") ?? "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  if (!user) return json({ ok: false, error: "not_signed_in" }, 401);
  let body: Any; try { body = await req.json(); } catch { return json({ ok: false, error: "bad_json" }, 400); }
  const url = safeUrl(String(body?.url ?? "").slice(0, 2000));
  if (!url) return json({ ok: false, error: "bad_url" }, 400);
  const allowed = (Deno.env.get("ALLOWED_EMAILS") ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  const key = allowed.includes((user.email ?? "").toLowerCase()) ? Deno.env.get("GOOGLE_MAPS_KEY") ?? "" : "";
  try { return json(body.kind === "place" ? await place(url, url.href, key) : body.kind === "seite" ? await seite(url) : body.kind === "bild" ? await bild(url) : await product(url)); }
  catch (e) { console.error("linkinfo", String(e)); return json({ ok: false, error: "unreachable" }); }
});
