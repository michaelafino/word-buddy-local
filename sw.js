const CACHE='word-buddy-shell-v6',MODEL='word-buddy-ocr-model-v4';
const FILES=['./','./index.html','./style.css?v=6','./app.js?v=6','./core.js','./ocr.js','./dictionary.js','./lexicon.js','./meanings.js','./eng.traineddata.gz','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./favicon.png','./icon-maskable-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('word-buddy-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 if(u.href===new URL('accurate/eng.traineddata.gz',self.registration.scope).href){e.respondWith(caches.open(MODEL).then(c=>c.match(u.href)).then(r=>r||new Response('Not downloaded',{status:404})));return;}
 e.respondWith(fetch(e.request).then(r=>{if(!r.ok)throw Error('Network response unavailable');return r;}).catch(async()=>{const c=await caches.open(CACHE);return await c.match(e.request)||await c.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'?await c.match(new URL('index.html',self.registration.scope).href):null)||new Response('Not available offline',{status:503});}));
});
