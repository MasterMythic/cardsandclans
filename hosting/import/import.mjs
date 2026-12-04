const key = 'v0.6.0/CardsAndClans-Windows.zip';
const lock = 'internal/cards-and-clans-import-lease';
const source = 'https://github.com/MasterMythic/cardsandclans/releases/download/v0.6.0/CardsAndClans-Windows.zip';
const length = 1405406446, step = 67108864;
async function transfer(env) {
  if ((await env.BUILDS.head(key))?.size === length) return;
  const old = await env.BUILDS.head(lock);
  if (old && Date.now() - old.uploaded.getTime() < 30 * 60 * 1000) return;
  const onlyIf = new Headers(old ? {'if-match': old.httpEtag} : {'if-none-match': '*'});
  const lease = await env.BUILDS.put(lock, crypto.randomUUID(), {onlyIf});
  if (!lease) return;
  let upload;
  try {
    upload = await env.BUILDS.createMultipartUpload(key, {httpMetadata:{contentType:'application/zip'}});
    const parts = [];
    for (let n = 1; n <= Math.ceil(length/step); n++) {
      const first=(n-1)*step, last=Math.min(length, n*step)-1;
      const expected='bytes '+first+'-'+last+'/'+length;
      const upstream=await fetch(source, {headers: {Range:'bytes='+first+'-'+last},cache:'no-store'});
      const host = new URL(upstream.url).hostname;
      if (host !== 'release-assets.githubusercontent.com' || upstream.status !== 206 ||
          upstream.headers.get('Content-Range') !== expected || !upstream.body) {
        if (upstream.body) await upstream.body.cancel();
        throw new Error('Source range unavailable for part '+n+' (status '+upstream.status+')');
      }
      const stream = new FixedLengthStream(last-first+1);
      const [part] = await Promise.all([upload.uploadPart(n,stream.readable),upstream.body.pipeTo(stream.writable)]);
      parts.push(part);
    }
    const result = await upload.complete(parts);
    if (result.size !== length) throw new Error('Archive size mismatch');
    console.log('Private archive imported:', result.size);
  } catch (e) {
    if (upload) { try { await upload.abort(); } catch {} }
    throw e;
  } finally { await env.BUILDS.delete(lock); }
}
export default { scheduled(event,env,ctx) { ctx.waitUntil(transfer(env)); } };
