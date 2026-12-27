// Cloudflare Pages answers byte-range requests with the whole file, and Safari on iPhone
// refuses to play a video served that way. This answers the ranges for the opening films.
// public/_routes.json limits it to those two files and /api, so every other request stays static.
export async function onRequest({ request, env, next }) {
  if (new URL(request.url).pathname.startsWith("/api/")) return next(); // accounts, orders and admin: see server/app.js
  const wanted = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") || "");
  const headers = new Headers(request.headers);
  headers.delete("Range");
  const file = await env.ASSETS.fetch(new Request(request.url, { method: request.method, headers }));

  const out = new Headers(file.headers);
  out.set("Accept-Ranges", "bytes");
  if (file.status !== 200) return new Response(file.body, { status: file.status, headers: out });

  const size = Number(file.headers.get("Content-Length"));
  if (request.method !== "GET" || !wanted || (!wanted[1] && !wanted[2])) {
    return new Response(file.body, { status: 200, headers: out });
  }

  // The start of the film with no end asked for can stream straight through
  if (wanted[1] === "0" && !wanted[2] && size) {
    out.set("Content-Range", `bytes 0-${size - 1}/${size}`);
    return new Response(file.body, { status: 206, headers: out });
  }

  const film = await file.arrayBuffer();
  const total = film.byteLength;
  const start = wanted[1] ? Number(wanted[1]) : Math.max(0, total - Number(wanted[2]));
  const end = wanted[1] && wanted[2] ? Math.min(Number(wanted[2]), total - 1) : total - 1;
  if (start >= total || start > end) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
  }
  out.set("Content-Range", `bytes ${start}-${end}/${total}`);
  out.set("Content-Length", String(end - start + 1));
  return new Response(film.slice(start, end + 1), { status: 206, headers: out });
}
