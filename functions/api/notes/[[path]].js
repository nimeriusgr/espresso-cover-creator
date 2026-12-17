// Σημειώσεις: shared notes of the Studio, kept in the D1 database "espresso-notes" (binding NOTES, schema db/notes.sql).
// Only people logged in to the Studio (the same login as the Social page) can read or change them;
// the login is checked on every call with the publishing service, and its user name is stored as the author.
//   GET    /api/notes          → { notes: [...], me }
//   POST   /api/notes          { text, color? }                → { note }
//   PATCH  /api/notes/:id      { text?, pinned?, done?, color? } → { note }
//   DELETE /api/notes/:id                                     → { ok }
const BACKEND = "https://socialista.nimeriusgr.workers.dev";
const OWN_ORIGIN = /^https:\/\/([a-z0-9-]+\.)?espresso-covers\.pages\.dev$|^http:\/\/localhost(:\d+)?$/;
const COLORS = ["", "yellow", "red", "blue", "green"];
const MAX = 20000;

const out = (x, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });
const noteOut = r => ({ id: r.id, text: r.text, pinned: !!r.pinned, done: !!r.done, color: r.color,
  createdBy: r.created_by, createdAt: r.created_at, updatedBy: r.updated_by, updatedAt: r.updated_at });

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

export async function onRequest({ request, params, env }) {
  const method = request.method, id = [].concat(params.path || []).join("/");
  if (id && !/^[a-z0-9-]{8,40}$/.test(id)) return out({ error: "Η σημείωση δεν βρέθηκε." }, 404);
  if (method !== "GET") {
    const o = request.headers.get("origin");
    if (o && !OWN_ORIGIN.test(o)) return out({ error: "Μη επιτρεπτή προέλευση." }, 403);
  }
  const me = await whoIs(request);
  if (!me) return out({ error: "Συνδέσου πρώτα (όπως στο Social).", login: true }, 401);
  const db = env.NOTES, now = new Date().toISOString();
  const body = method === "POST" || method === "PATCH" ? await request.json().catch(() => ({})) : {};
  const text = v => String(v ?? "").slice(0, MAX);
  const color = v => COLORS.includes(v) ? v : "";

  if (method === "GET" && !id) {
    const { results } = await db.prepare("SELECT * FROM notes ORDER BY pinned DESC, done ASC, updated_at DESC LIMIT 500").all();
    return out({ notes: results.map(noteOut), me });
  }
  if (method === "POST" && !id) {
    const nid = crypto.randomUUID();
    await db.prepare("INSERT INTO notes (id, text, color, created_by, created_at, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(nid, text(body.text), color(body.color), me, now, me, now).run();
    return out({ note: noteOut(await db.prepare("SELECT * FROM notes WHERE id = ?").bind(nid).first()) });
  }
  if (method === "PATCH" && id) {
    const row = await db.prepare("SELECT * FROM notes WHERE id = ?").bind(id).first();
    if (!row) return out({ error: "Η σημείωση δεν βρέθηκε. Ίσως τη έσβησε κάποιος άλλος." }, 404);
    const n = {
      text: "text" in body ? text(body.text) : row.text,
      pinned: "pinned" in body ? (body.pinned ? 1 : 0) : row.pinned,
      done: "done" in body ? (body.done ? 1 : 0) : row.done,
      color: "color" in body ? color(body.color) : row.color,
    };
    await db.prepare("UPDATE notes SET text = ?, pinned = ?, done = ?, color = ?, updated_by = ?, updated_at = ? WHERE id = ?")
      .bind(n.text, n.pinned, n.done, n.color, me, now, id).run();
    return out({ note: noteOut({ ...row, ...n, updated_by: me, updated_at: now }) });
  }
  if (method === "DELETE" && id) {
    await db.prepare("DELETE FROM notes WHERE id = ?").bind(id).run();
    return out({ ok: true });
  }
  return out({ error: "Δεν επιτρέπεται." }, 405);
}
