const C='td-v16',F=['./','index.html','manifest.webmanifest','icon.png','ocr.js','vocab.js','imp.js','xlsx.mini.min.js','tesseract.min.js','worker.min.js','tesseract-core-simd-lstm.wasm.js','vie.traineddata.gz'];
// tải từng file: thiếu một file thì các file còn lại vẫn dùng offline được
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>Promise.allSettled(F.map(u=>c.add(new Request(u,{cache:'reload'}))))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  if((await(await caches.open(C)).keys()).length>=F.length)for(const n of await caches.keys())if(n.startsWith('td-')&&n!=C)await caches.delete(n);
  await clients.claim()})()));
self.addEventListener('fetch',e=>{if(e.request.method!='GET')return;e.respondWith((async()=>{
  const c=await caches.open(C),o={ignoreSearch:true},hit=await c.match(e.request,o)||await caches.match(e.request,o);
  if(hit)return hit;
  const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r})())});
