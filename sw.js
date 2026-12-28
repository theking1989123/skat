const CACHE="skat-v3";
const FILES=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","icon-maskable.png"];
const SDK="https://www.gstatic.com/firebasejs/";
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
/* Zwischenspeicher älterer Fassungen entfernen */
const sweep=()=>caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("skat-")&&n!==CACHE).map(n=>caches.delete(n))));
self.addEventListener("activate",e=>{e.waitUntil(sweep().then(()=>self.clients.claim()))});
const saved=(req,o)=>caches.open(CACHE).then(c=>c.match(req,o));
const keep=(req,r)=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(req,copy))}return r};
self.addEventListener("fetch",e=>{
  const req=e.request;
  if(req.method!=="GET")return;
  /* Firebase-Programmteile ändern sich je Version nie: einmal laden, dann aus dem Speicher */
  if(req.url.startsWith(SDK)){e.respondWith(saved(req).then(r=>r||fetch(req).then(x=>keep(req,x))));return}
  /* Alles andere Fremde, vor allem die Vereinsdatenbank, bleibt unangetastet */
  if(new URL(req.url).origin!==self.location.origin)return;
  if(req.mode==="navigate")e.waitUntil(sweep());
  /* App: mit Internet die neueste Fassung, ohne Internet die gespeicherte */
  e.respondWith(fetch(req).then(r=>keep(req,r)).catch(()=>saved(req,{ignoreSearch:true}).then(r=>r||(req.mode==="navigate"?saved("index.html"):Response.error()))));
});
