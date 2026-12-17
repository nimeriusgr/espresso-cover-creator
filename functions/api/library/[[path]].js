// Βιβλιοθήκη: the team's shared files (logos, outros, photos, videos, sounds).
// Files in R2 (binding LIBRARY): f/<id> the file, t/<id> a small JPEG preview made by the browser when uploading.
// The list in D1 (binding NOTES, table assets, schema db/library.sql). Everyone logged in to the Studio sees the same library.
//   GET    /api/library                 → { items, me }
//   POST   /api/library                 multipart: file, thumb?, name?, kind?, width?, height?, duration? → { item }
//   GET    /api/library/:id/file[?dl=1] → the file (supports Range, so videos can be played and scrubbed)
//   GET    /api/library/:id/thumb       → the preview picture
//   PATCH  /api/library/:id             { name?, kind? } → { item }
//   DELETE /api/library/:id             → { ok }
const BACKEND = "https://socialista.nimeriusgr.workers.dev";
const OWN_ORIGIN = /^https:\/\/([a-z0-9-]+\.)?espresso-covers\.pages\.dev$|^http:\/\/localhost(:\d+)?$/;
const KINDS = ["logo", "outro", "photo", "video", "audio", "other"];
const MAX_BYTES = 100 * 1024 * 1024;

const out = (x, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });
const itemOut = r => ({ id: r.id, name: r.name, kind: r.kind, mime: r.mime, size: r.size, width: r.width, height: r.height,
  duration: r.duration, thumb: !!r.has_thumb, by: r.uploaded_by, at: r.created_at });
const cleanName = v => String(v ?? "").replace(/[\u0000-\u001f\\/]+/g, " ").trim().slice(0, 160);
const num = v => (v === null || v === undefined || v === "" || !isFinite(+v)) ? null : +v;

async function whoIs(request) {
  const cookie = request.headers.get("cookie");
  if (!cookie) return null;
  try {
    const r = await fetch(`${BACKEND}/api/me`, { headers: { cookie, accept: "application/json" } });
    if (!r.ok) return null;
    const j = await r.json();
    return j.loggedIn && j.user ? (j.user.name || j.user.email || "—") : null;
  } catch { return null; }
}

// the file name for a download, in both forms browsers understand (Greek names included)
function disposition(kind, name) {
  const ascii = name.replace(/[^\x20-\x7e]+/g, "_").replace(/"/g, "");
  return `${kind}; filename="${ascii || "file"}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

export async function onRequest({ request, params, env }) {
  const method = request.method, parts = [].concat(params.path || []);
  const [id, sub] = parts;
  if (parts.length > 2 || (id && !/^[a-z0-9-]{8,40}$/.test(id)) || (sub && !["file", "thumb"].includes(sub))) return out({ error: "Δεν βρέθηκε." }, 404);
  if (method !== "GET") {
    const o = request.headers.get("origin");
    if (o && !OWN_ORIGIN.test(o)) return out({ error: "Μη επιτρεπτή προέλευση." }, 403);
  }
  const me = await whoIs(request);
  if (!me) return out({ error: "Συνδέσου πρώτα (όπως στο Social).", login: true }, 401);
  const db = env.NOTES, bucket = env.LIBRARY;

  if (method === "GET" && !id) {
    const { results } = await db.prepare("SELECT * FROM assets ORDER BY created_at DESC LIMIT 2000").all();
    return out({ items: results.map(itemOut), me });
  }

  if (method === "POST" && !id) {
    const len = +request.headers.get("content-length") || 0;
    if (len > MAX_BYTES + 2 * 1024 * 1024) return out({ error: "Το αρχείο είναι πάνω από 100 MB." }, 413);
    let form;
    try { form = await request.formData(); } catch { return out({ error: "Δεν ήρθε αρχείο." }, 400); }
    const file = form.get("file");
    if (!file || typeof file === "string" || !file.size) return out({ error: "Δεν ήρθε αρχείο." }, 400);
    if (file.size > MAX_BYTES) return out({ error: "Το αρχείο είναι πάνω από 100 MB." }, 413);
    const nid = crypto.randomUUID(), mime = file.type || "application/octet-stream";
    const name = cleanName(form.get("name")) || cleanName(file.name) || "αρχείο";
    const kind = KINDS.includes(form.get("kind")) ? form.get("kind") : "other";
    await bucket.put(`f/${nid}`, file.stream(), { httpMetadata: { contentType: mime } });
    const thumb = form.get("thumb");
    let hasThumb = 0;
    if (thumb && typeof thumb !== "string" && thumb.size && thumb.size < 2 * 1024 * 1024) {
      await bucket.put(`t/${nid}`, thumb.stream(), { httpMetadata: { contentType: "image/jpeg" } }); hasThumb = 1;
    }
    const row = { id: nid, name, kind, mime, size: file.size, width: num(form.get("width")), height: num(form.get("height")),
      duration: num(form.get("duration")), has_thumb: hasThumb, uploaded_by: me, created_at: new Date().toISOString() };
    await db.prepare("INSERT INTO assets (id, name, kind, mime, size, width, height, duration, has_thumb, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(row.id, row.name, row.kind, row.mime, row.size, row.width, row.height, row.duration, row.has_thumb, row.uploaded_by, row.created_at).run();
    return out({ item: itemOut(row) });
  }

  const row = id ? await db.prepare("SELECT * FROM assets WHERE id = ?").bind(id).first() : null;
  if (!row) return out({ error: "Το αρχείο δεν βρέθηκε. Ίσως το έσβησε κάποιος άλλος." }, 404);

  if (method === "GET" && sub) {
    const key = `${sub === "file" ? "f" : "t"}/${id}`;
    const obj = await bucket.get(key, { range: request.headers, onlyIf: request.headers });
    if (!obj) return out({ error: "Δεν βρέθηκε." }, 404);
    const h = new Headers();
    obj.writeHttpMetadata(h);
    h.set("etag", obj.httpEtag);
    h.set("accept-ranges", "bytes");
    h.set("cache-control", "private, max-age=86400");
    if (sub === "file") h.set("content-disposition", disposition(new URL(request.url).searchParams.has("dl") ? "attachment" : "inline", row.name));
    if (!("body" in obj)) return new Response(null, { status: 304, headers: h });   // unchanged (If-None-Match)
    if (obj.range && request.headers.has("range")) {
      const off = obj.range.offset ?? 0, len = obj.range.length ?? (obj.size - off);
      h.set("content-range", `bytes ${off}-${off + len - 1}/${obj.size}`);
      h.set("content-length", String(len));
      return new Response(obj.body, { status: 206, headers: h });
    }
    h.set("content-length", String(obj.size));
    return new Response(obj.body, { headers: h });
  }

  if (method === "PATCH" && !sub) {
    const body = await request.json().catch(() => ({}));
    const name = "name" in body ? (cleanName(body.name) || row.name) : row.name;
    const kind = "kind" in body && KINDS.includes(body.kind) ? body.kind : row.kind;
    await db.prepare("UPDATE assets SET name = ?, kind = ? WHERE id = ?").bind(name, kind, id).run();
    return out({ item: itemOut({ ...row, name, kind }) });
  }

  if (method === "DELETE" && !sub) {
    await bucket.delete([`f/${id}`, `t/${id}`]);
    await db.prepare("DELETE FROM assets WHERE id = ?").bind(id).run();
    return out({ ok: true });
  }
  return out({ error: "Δεν επιτρέπεται." }, 405);
}
