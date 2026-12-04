const enc = new TextEncoder();
const buildPath = "/downloads/CardsAndClans-Windows.zip";
const buildKey = "v0.6.0/CardsAndClans-Windows.zip";
const privateHeaders = {
  "Cache-Control": "private, no-store",
  "Vary": "Authorization",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer"
};
const reply = (status, msg, headers = {}) =>
  new Response(msg, { status, headers: { ...privateHeaders, ...headers } });
async function authorized(request, password) {
  const match = /^Basic ([A-Za-z0-9+/=]{1,2048})$/i.exec(request.headers.get("Authorization") || "");
  if (!match) return false;
  let actual;
  try { actual = atob(match[1]); } catch { return false; }
  const [a,b] = await Promise.all([
    crypto.subtle.digest("SHA-256", Uint8Array.from(actual, c => c.charCodeAt(0))),
    crypto.subtle.digest("SHA-256", enc.encode("tester:" + password))
  ]);
  if (typeof crypto.subtle.timingSafeEqual === "function") return crypto.subtle.timingSafeEqual(a,b);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}
function parseRange(value, size) {
  if (value === null) return null;
  let m = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!m || (!m[1] && !m[2])) return false;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) return false;
  return { offset: start, length: end - start + 1 };
}
export default { async fetch(request, env) {
  if (!env.TESTER_PASSWORD || env.TESTER_PASSWORD.length < 20) return reply(503, "Tester access is not configured.");
  if (!await authorized(request, env.TESTER_PASSWORD)) return reply(401, "Tester password required.", {
    "WWW-Authenticate": 'Basic realm="Cards and Clans Testers", charset="UTF-8"'
  });
  if (!["HEAD", "GET"].includes(request.method)) return reply(405, null, { Allow:"GET, HEAD" });
  const url = new URL(request.url);
  if (url.pathname === buildPath) {
    const meta = await env.BUILDS.head(buildKey);
    if (!meta) return reply(404, "Build unavailable.");
    const ifRange = request.headers.get("If-Range");
    const range = parseRange(!ifRange || ifRange === meta.httpEtag ? request.headers.get("Range") : null, meta.size);
    if (range === false) return reply(416, null, { "Content-Range": "bytes */" + meta.size });
    const h = {
      "Accept-Ranges": "bytes", "Content-Type": "application/zip", "ETag": meta.httpEtag,
      "Content-Length": String(range ? range.length : meta.size),
      "Content-Disposition": 'attachment; filename="CardsAndClans-Windows.zip"'
    };
    if (range) h["Content-Range"] = `bytes ${range.offset}-${range.offset+range.length-1}/${meta.size}`;
    const object = request.method === "HEAD" ? null : await env.BUILDS.get(buildKey, range ? { range } : undefined);
    if (request.method !== "HEAD" && !object) return reply(404, "Build unavailable.");
    return reply(range ? 206 : 200, object?.body ?? null, h);
  }
  if (url.pathname === "/") url.pathname = "/index.html";
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete("Authorization");
  const asset = await env.ASSETS.fetch(new Request(url, { method: request.method, headers: requestHeaders }));
  const headers = new Headers(asset.headers);
  for (const [k,v] of Object.entries(privateHeaders)) headers.set(k,v);
  return new Response(asset.body,{status:asset.status,headers});
} };
