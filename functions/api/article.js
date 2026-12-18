// Cloudflare Pages Function: reads an espressonews.gr article for the Social page.
// POST { url } → { url, slug, title, description, image: { type, data (base64) } | null }
// Only espressonews.gr pages and photos are fetched.
const SITE = /^([a-z0-9-]+\.)*espressonews\.gr$/i;
const UA = "Mozilla/5.0 (compatible; EspressoStudio/1.0; +https://espresso-covers.pages.dev)";
const IMG_TYPES = ["image/jpeg", "image/png", "image/webp"];

const decode = s => String(s || "")
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&(quot|apos|amp|lt|gt|nbsp|laquo|raquo|hellip|ndash|mdash);/g, (_, n) =>
    ({ quot: '"', apos: "'", amp: "&", lt: "<", gt: ">", nbsp: " ", laquo: "«", raquo: "»", hellip: "…", ndash: "–", mdash: "—" })[n])
  .replace(/\s+/g, " ").trim();

// <meta property="og:title" content="…"> in either attribute order
function meta(html, key) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const k = /\b(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag);
    if (!k || k[1].toLowerCase() !== key) continue;
    const c = /\bcontent\s*=\s*"([^"]*)"|\bcontent\s*=\s*'([^']*)'/i.exec(tag);
    if (c) return decode(c[1] ?? c[2]);
  }
  return "";
}

function siteUrl(raw) {
  try { const u = new URL(raw); return /^https?:$/.test(u.protocol) && SITE.test(u.hostname) ? u : null; } catch { return null; }
}

function b64(buf) {
  const u8 = new Uint8Array(buf); let s = "";
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}

async function image(raw) {
  const u = siteUrl(raw); if (!u) return null;
  const r = await fetch(u, { headers: { "user-agent": UA, accept: "image/webp,image/jpeg,image/png,*/*;q=0.5" }, redirect: "follow" });
  if (!r.ok || !SITE.test(new URL(r.url).hostname)) return null;
  const type = (r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!IMG_TYPES.includes(type)) return null;
  const buf = await r.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > 15 * 1048576) return null;
  return { type, data: b64(buf) };
}

export async function onRequestPost({ request }) {
  const origin = request.headers.get("Origin") || "";
  // Only the Studio's own pages may call this: a browser always sends Origin with a POST, so a missing one is not a Studio page.
  if (!/^https:\/\/([a-z0-9-]+\.)?espresso-covers\.pages\.dev$/.test(origin) && !/^http:\/\/localhost(:\d+)?$/.test(origin))
    return Response.json({ error: "forbidden" }, { status: 403 });
  let body;
  try { body = await request.json(); } catch { return Response.json({ error: "bad json" }, { status: 400 }); }
  const u = siteUrl(body && body.url);
  if (!u) return Response.json({ error: "Μόνο άρθρα του espressonews.gr." }, { status: 400 });
  let res;
  try { res = await fetch(u, { headers: { "user-agent": UA, accept: "text/html" }, redirect: "follow" }); }
  catch { return Response.json({ error: "Το espressonews.gr δεν απάντησε." }, { status: 502 }); }
  if (!res.ok) return Response.json({ error: res.status === 404 ? "Δεν βρέθηκε άρθρο σε αυτό το link." : `Το espressonews.gr απάντησε ${res.status}.` }, { status: 502 });
  if (!SITE.test(new URL(res.url).hostname)) return Response.json({ error: "Το link δεν οδηγεί σε άρθρο του espressonews.gr." }, { status: 400 });
  const html = (await res.text()).slice(0, 600000);
  const title = meta(html, "og:title") || decode((/<title[^>]*>([^<]*)<\/title>/i.exec(html) || [])[1]);
  const description = meta(html, "og:description") || meta(html, "description");
  if (!title) return Response.json({ error: "Δεν βρέθηκε τίτλος άρθρου σε αυτή τη σελίδα." }, { status: 422 });
  const canon = siteUrl(meta(html, "og:url")) || new URL(res.url);
  let img = null;
  try { img = await image(meta(html, "og:image:secure_url") || meta(html, "og:image")); } catch {}
  const slug = canon.pathname.split("/").filter(Boolean).pop() || "arthro";
  return Response.json({ url: canon.href, slug, title, description, image: img });
}
