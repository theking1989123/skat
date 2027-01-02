/* Skat Masters Hamburg: merkt sich die App auf dem Gerät, damit sie ohne oder mit schlechtem Netz startet.
   Die Spiellisten selbst liegen nicht hier, darum kümmert sich Firestore. */
const PRE="skat-masters-",CACHE=PRE+"offline-1";
/* Muss dieselbe Version sein wie in index.html */
const SDK="https://www.gstatic.com/firebasejs/13.1.0/";
const FONT="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&display=swap";
const HOME=new URL("./",self.location).href;
const EXTRA=["manifest.webmanifest","icon-192.png","icon-maskable.png"].map(f=>HOME+f);
const LIBS=["app","auth","firestore"].map(m=>SDK+"firebase-"+m+".js");
/* So lange wird bei schlechtem Netz auf die neueste Fassung gewartet, danach kommt die gemerkte. */
const PATIENCE=2500;

async function keep(cache,url){
  const r=await fetch(url,{cache:"no-cache"});
  if(!r.ok)throw Error(url);
  await cache.put(url,r.clone());
  return r;
}
self.addEventListener("install",e=>{
  self.skipWaiting();
  e.waitUntil((async()=>{
    const c=await caches.open(CACHE);
    await Promise.all([HOME,...LIBS].map(u=>keep(c,u)));
    await Promise.allSettled(EXTRA.map(u=>keep(c,u)));
    try{
      const css=await (await keep(c,FONT)).text();
      const files=[...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m=>m[1]))];
      await Promise.allSettled(files.map(u=>keep(c,u)));
    }catch(err){}
  })());
});
self.addEventListener("activate",e=>{
  e.waitUntil((async()=>{
    for(const k of await caches.keys())if(k.startsWith(PRE)&&k!==CACHE)await caches.delete(k);
    await self.clients.claim();
  })());
});

/* Neueste Fassung aus dem Netz. Dauert das zu lange oder klappt nicht, die gemerkte. */
async function fresh(e,url){
  const c=await caches.open(CACHE),net=keep(c,url);
  e.waitUntil(net.catch(()=>{}));
  const old=await c.match(url);
  if(!old)return net;
  const slow=new Promise(r=>setTimeout(()=>r(null),PATIENCE));
  return (await Promise.race([net.catch(()=>null),slow]))||old;
}
/* Dateien, die sich nie ändern: einmal laden, dann immer vom Gerät. */
async function fixed(url){
  const c=await caches.open(CACHE);
  return (await c.match(url))||keep(c,url);
}
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET")return;
  const u=new URL(r.url),plain=u.origin+u.pathname;
  if(r.mode==="navigate"){if(plain===HOME||plain===HOME+"index.html")e.respondWith(fresh(e,HOME));return}
  if(EXTRA.includes(plain))return e.respondWith(fresh(e,plain));
if(r.url.startsWith("https://www.gstatic.com/firebasejs/")||u.hostname==="fonts.gstatic.com"||r.url===FONT)e.respondWith(fixed(r.url));
});

/* Tippen auf die Geber-Anzeige öffnet die App. Die Anzeige bleibt dabei stehen. */
self.addEventListener("notificationclick",e=>{
  if(e.notification.tag!=="skat-geber")return;
  e.waitUntil((async()=>{
    const open=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const app=open.find(c=>{const u=new URL(c.url),p=u.origin+u.pathname;return p===HOME||p===HOME+"index.html"});
    return app?app.focus():self.clients.openWindow(HOME);
  })());
});

