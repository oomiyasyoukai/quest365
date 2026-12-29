const VERSION='0.8.9',CACHE='quest365-'+VERSION;
const ASSETS=['./','./index.html','./engine.js?v=089-pages-1','./materials.js','./manifest.webmanifest','./pwa.js?v=089-pages-1'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(ASSETS.map(path=>new Request(new URL(path,self.location.href),{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message',event=>{
 if(event.data?.type==='SKIP_WAITING')self.skipWaiting();
 if(event.data?.type==='STATUS')event.waitUntil((async()=>{const cache=await caches.open(CACHE);const ready=(await Promise.all(ASSETS.map(p=>cache.match(new URL(p,self.location.href).href)))).every(Boolean);if(ready)event.source?.postMessage({type:'READY',version:VERSION});})());
});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url),scope=new URL('./',self.location.href);
 if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 event.respondWith((async()=>{
 const cache=await caches.open(CACHE);
 if(event.request.mode==='navigate'){const page=await cache.match(new URL('./index.html',scope).href);if(page)return page;}
 const hit=await cache.match(event.request);if(hit)return hit;
 return fetch(event.request);
 })());
});
