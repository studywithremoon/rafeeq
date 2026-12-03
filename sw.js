const V="rafeeq-v22",CORE=["./?v=22","index.html?v=22","app.js?v=22","theme.js?v=22","style.css?v=22","config.js?v=22","reviews.js?v=22","manifest.webmanifest","icon-192.png","icon-512.png"];
const FRESH=/\.(js|css|json|webmanifest)$/;
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);if(u.origin!==location.origin||r.headers.has("range"))return;
if(r.mode==="navigate"||FRESH.test(u.pathname)){e.respondWith(fetch(r,{cache:"reload"}).then(x=>{if(x&&x.ok){const cl=x.clone();caches.open(V).then(c=>c.put(r,cl))}return x}).catch(async()=>{const c=await caches.open(V);return (await c.match(r,{ignoreSearch:true}))||(await c.match("./"))||Response.error()}))}
else{e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(r,{ignoreSearch:true});const net=fetch(r).then(x=>{if(x&&x.ok)c.put(r,x.clone());return x}).catch(()=>null);return hit?(e.waitUntil(net),hit):(await net)||(await c.match("./"))||Response.error()}))}});
