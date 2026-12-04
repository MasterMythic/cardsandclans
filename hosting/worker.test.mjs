import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";
const path = "/downloads/CardsAndClans-Windows.zip";
const pass = "test-fixture-not-a-production-password";
const ask = (p, init, pwd) => new Request("https://cardsandclans.com"+p, {
  ...init, headers:{ ...init?.headers, ...(pwd ? {Authorization:"Basic "+btoa("tester:"+pwd)} : {}) }
});
const environment = (password = pass) => ({
  TESTER_PASSWORD: password,
  ASSETS: { fetch(r) {
    assert.equal(r.headers.has("Authorization"),false);
    return new Response(r.method === "HEAD" ? null : "site", { headers: {"Cache-Control":"public"} });
  } },
  BUILDS: {
    head: async () => ({ size:10, httpEtag:'"fixture"' }),
    get: async (key, opts) => ({ body: "0123456789".substr(opts?.range.offset ?? 0,opts?.range.length ?? 10) })
  }
});
test("fails closed when password not configured", async()=>assert.equal((await worker.fetch(ask("/"), environment(""))).status,503));
test("blocks home, asset, pitch, and download without credentials", async()=>{
   for (const p of ["/","/index.html","/assets/img/emblem.webp","/pitch/index.html",path]) {
     for (const method of ["GET","HEAD"]) {
       assert.equal((await worker.fetch(ask(p,{method}),{})).status,503);
       assert.equal((await worker.fetch(ask(p,{method}),environment())).status,401);
     }
   }
});
test("rejects incorrect password; successful site response is not cached", async()=>{
   assert.equal((await worker.fetch(ask("/",{},'wrong'),environment())).status,401);
   const asset = await worker.fetch(ask("/",{},pass),environment());
   assert.equal(await asset.text(),"site");
   assert.equal(asset.headers.get("cache-control"),"private, no-store");
});
test("authorized download, range, HEAD and invalid range", async()=>{
   const all=await worker.fetch(ask(path,{},pass),environment());
   assert.equal(await all.text(),"0123456789");
   const range=await worker.fetch(ask(path,{headers:{Range:"bytes=4-6"}},pass),environment());
   assert.equal(range.status,206);
   assert.equal(range.headers.get("content-range"),"bytes 4-6/10");
   assert.equal(await range.text(),"456");
   assert.equal((await worker.fetch(ask(path,{method:"HEAD"},pass),environment())).headers.get("content-length"),"10");
   assert.equal((await worker.fetch(ask(path,{headers:{Range:"bytes=24-"}},pass),environment())).status,416);
});
