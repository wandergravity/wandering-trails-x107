// Scope-specific cache. Other apps served by this origin own their caches.
const ROOT = self.registration.scope;
const PREFIX = 'wandering-trails:'+ROOT+':';
const KEY = PREFIX+'wt-0.14.52-d1c3f5b9735b';
const FILES = ["./", "index.html", "game.js", "game.css", "licenses.txt", "app.webmanifest", "icon192.png", "icon512.png", "icon.svg", "assets/hangarA.jpg", "assets/hangarB.jpg", "assets/mark.wti", "assets/airfield.bin", "assets/cityA.bin", "assets/cityB.bin", "assets/engineA.bin", "assets/engineB.bin", "assets/extra.bin", "assets/flight.wasm", "assets/jet.bin", "assets/sky.bin", "assets/terrain.bin"].map(name=>new URL(name,ROOT).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const store=await caches.open(KEY);
  // Reuse HTTP-cached startup assets on the first visit. Later releases
  // revalidate every asset before switching to the new offline snapshot.
  const upgrade=(await caches.keys()).some(k=>k.startsWith(PREFIX)&&k!==KEY);
  const cache=upgrade?'no-cache':'default';
  // Finish the small flight shell first and leave bandwidth for a pilot
  // starting an actual flight. A failed partial download never becomes active.
  const ordered=FILES.slice().sort((a,b)=>Number(/engine[AB]\.bin$/.test(a))-Number(/engine[AB]\.bin$/.test(b)));
  for(let i=0;i<ordered.length;i+=2){
    await Promise.all(ordered.slice(i,i+2).map(async url=>{
      if(await store.match(url))return;
      await store.add(new Request(url,{cache}));
    }));
  }
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==KEY)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const {request}=event;
  if(request.method!=='GET')return;
  const url=new URL(request.url);url.search='';url.hash='';
  if(!FILES.includes(url.href))return;
  event.respondWith((async()=>{
    const store=await caches.open(KEY);
    return await store.match(url.href)||fetch(request);
  })());
});