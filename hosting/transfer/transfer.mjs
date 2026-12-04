const key = 'v0.6.0/CardsAndClans-Windows.zip';
const response = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control':'no-store' } });
export default { async fetch(r,e) {
  const s = r.headers.get('Authorization') ?? '';
  if (!e.TRANSFER_TOKEN || s.length !== 7 + e.TRANSFER_TOKEN.length ||
    !crypto.subtle.timingSafeEqual(
       new TextEncoder().encode(s),new TextEncoder().encode('Bearer '+e.TRANSFER_TOKEN))) return response(null,404);
  const u = new URL(r.url);
  if (r.method === 'POST' && u.pathname === '/start') {
     const { uploadId } = await e.BUILDS.createMultipartUpload(key, {httpMetadata:{contentType:'application/zip'}});
     return response({uploadId});
  }
  const id = u.searchParams.get('id');
  if (!id || id.length > 1024) return response(null,400);
  const m = e.BUILDS.resumeMultipartUpload(key,id);
  if (r.method === 'PUT' && u.pathname === '/part') {
    const n = Number(u.searchParams.get('n')), size = Number(r.headers.get('Content-Length'));
    if (!Number.isInteger(n) || n < 1 || n > 24 || size < 5242880 || size > 67108864 || !r.body) return response(null,400);
    const stream = new FixedLengthStream(size);
    const [part] = await Promise.all([m.uploadPart(n,stream.readable),r.body.pipeTo(stream.writable)]);
    return response(part);
  }
  if (r.method === 'POST' && u.pathname === '/finish') {
    const parts = await r.json();
    if (!Array.isArray(parts) || parts.length !== Math.ceil(1405406446 / 67108864)) return response(null,400);
    const obj = await m.complete(parts);
    return response({size:obj.size,etag:obj.etag});
  }
  if (r.method === 'DELETE' && u.pathname === '/abort') {
    await m.abort(); return response({});
  }
  return response(null,404);
} };
