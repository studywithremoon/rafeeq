const V="rafeeq-v21",CORE=["./?v=21","index.html?v=21","app.js?v=21","theme.js?v=21","style.css?v=21","config.js?v=21","reviews.js?v=21","manifest.webmanifest","icon-192.png","icon-512.png"];
const NET=/^(navigate)$/;
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);if(u.origin!==location.origin||r.headers.has("range"))return;
const fresh=r.mode==="navigate"||/\.(js|css|json|webmanifest)$/.test(u.pathname);
if(fresh){e.respondWith(fetch(r).then(x=>{if(x&&x.ok){const cl=x.clone();caches.open(V).then(c=>c.put(r,cl))}return x}).catch(async()=>{const c=await caches.open(V);return (await c.match(r,{ignoreSearch:true}))||(await c.match("./"))||Response.error()}))}
else{e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(r,{ignoreSearch:true});const net=fetch(r).then(x=>{if(x&&x.ok)c.put(r,x.clone());return x}).catch(()=>null);return hit?(e.waitUntil(net),hit):(await net)||(await c.match("./"))||Response.error()}))}});
