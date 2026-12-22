// Social: the Studio talks to the publishing service through this server-side proxy,
// so the browser only ever sees espresso-covers.pages.dev. The user's login session (cookie)
// is the publishing service's own; we pass it through unchanged and allow only the calls the Social page needs.
const BACKEND = "https://socialista.nimeriusgr.workers.dev";
const ALLOWED = [
  ["GET", /^me$/], ["POST", /^login$/], ["POST", /^logout$/], ["GET", /^state$/],
  ["POST", /^media$/], ["POST", /^posts$/], ["POST", /^posts\/[a-z0-9-]+\/publish$/], ["POST", /^posts\/[a-z0-9-]+\/check$/], ["DELETE", /^posts\/[a-z0-9-]+$/],
  ["DELETE", /^media\/[a-z0-9]+\.[a-z0-9]+$/], ["GET", /^tiktok\/creator$/],
];
const OWN_ORIGIN = /^https:\/\/([a-z0-9-]+\.)?espresso-covers\.pages\.dev$|^http:\/\/localhost(:\d+)?$/;

export async function onRequest({ request, params, env }) {
  const path = [].concat(params.path || []).join("/");
  const method = request.method;
  if (!ALLOWED.some(([m, re]) => m === method && re.test(path))) return Response.json({ error: "Δεν επιτρέπεται." }, { status: 404 });
  // Only our own pages may make changes (CSRF).
  if (method !== "GET") {
    const o = request.headers.get("origin");
    if (o && !OWN_ORIGIN.test(o)) return Response.json({ error: "Μη επιτρεπτή προέλευση." }, { status: 403 });
  }
  const headers = new Headers();
  for (const h of ["content-type", "cookie", "accept"]) { const v = request.headers.get(h); if (v) headers.set(h, v); }
  headers.set("origin", BACKEND);   // the service accepts changes only from its own origin
  const qs = method === "GET" ? new URL(request.url).search : "";
  // The service counts wrong passwords per visitor address. Called over the internet it sees one Cloudflare address for
  // every Studio user (a single shared counter: eight wrong passwords by anyone would lock the login for everybody),
  // so the call goes straight to the service (service binding SOCIALISTA) and carries the visitor's own address.
  // Only the login goes that way: uploads of big videos through the binding stalled, so every other call stays on the public address.
  let call = fetch;
  if (env && env.SOCIALISTA && path === "login") {
    call = (u, init) => env.SOCIALISTA.fetch(u, init);
    const ip = request.headers.get("cf-connecting-ip");
    if (ip) headers.set("cf-connecting-ip", ip);
  }
  const res = await call(`${BACKEND}/api/${path}${qs}`, {
    method, headers,
    body: method === "GET" ? undefined : request.body,
    redirect: "manual",
  });
  const out = new Headers();
  for (const h of ["content-type", "cache-control"]) { const v = res.headers.get(h); if (v) out.set(h, v); }
  for (const c of res.headers.getSetCookie ? res.headers.getSetCookie() : []) out.append("set-cookie", c);
  out.set("cache-control", "no-store");
  return new Response(res.body, { status: res.status, headers: out });
}
