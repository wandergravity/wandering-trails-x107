// Scope-specific cache. Other apps served by this origin own their caches.
const ROOT = self.registration.scope;
const PREFIX = 'wandering-trails:'+ROOT+':';
const KEY = PREFIX+'wt-0.14.52-0f3d4758c866';
const FILES = ["./", "index.html", "game.js", "game.css", "licenses.txt", "app.webmanifest", "icon192.png", "icon512.png", "icon.svg", "assets/hangarA.jpg", "assets/hangarB.jpg", "assets/mark.wti", "assets/airfield.bin", "assets/cityA.bin", "assets/cityB.bin", "assets/engineA.bin", "assets/engineB.bin", "assets/extra.bin", "assets/flight.wasm", "assets/jet.bin", "assets/sky.bin", "assets/terrain.bin", "assets/trimB.bin"].map(name=>new URL(name,ROOT).href);
const DIGESTS = {"assets/hangarA.jpg":"ccf350e91dd119882974f03a77a3ebe9f7bf6d29a8efcdf60c28d8806798174d","assets/hangarB.jpg":"58f3a3c8228ca7d9bdddedc0f246735b2db0892330253b24a948a2ae793261a2","assets/mark.wti":"4411ee309f24154775aeefebc293779d3ca5311ffe5d2e0c7a87c5b732c64b2d","assets/airfield.bin":"8b3367a46185c26f5c29307f2073ddcb629c488c65c8aee7664abcd09f79c939","assets/cityA.bin":"cd8bd76d9c98c8b809585e3cabcfd70df0ae8b8a4c260d626b5f550abb5196a8","assets/cityB.bin":"fb8a2442f577ca634da49db991cfd0b4c94b454317405c2542120b4b8d27b15c","assets/engineA.bin":"c22db5dbaccd07af0c60d485d2a72ab9d608e35b799b1cf6f011aee91bfa18ba","assets/engineB.bin":"a212d0f05d303d53fcf0ec994d81d020bd5140f85ac9cbd411075f6f0ad1600d","assets/extra.bin":"2b4cc9f7bd8608a2aa803280764196109dd4d0d93d9b17572313a82a91ec5acf","assets/flight.wasm":"e044960e5a427c80dce79d3a44971bc49a296d2b971ee4ea8d3c440a653c14d1","assets/jet.bin":"255fc0443f08f111e7a1512eec6ae4414e63fd10f45e3ef968ad2dd4002f9c19","assets/sky.bin":"dbf938e4bbd8251915fe91bbaee10b3418ab53b17f9bc35fa2bc91ee2cc6daff","assets/terrain.bin":"12a821049be47753cedd7a013255f9ac8f9e6d20d1681a85968844b84ee6e113","assets/trimB.bin":"3deebe6ccdcbb6c5e4f527901aae27d842510d3ad2095611c22cb59f108c1624"};
const VERSIONS = {"game.js":"aa135bfb35ee","game.css":"2e60daac473f","assets/jet.bin":"255fc0443f08"};
async function sameAsset(response,expected) {
  if(!response.ok || !expected || !self.crypto?.subtle)return false;
  const sum=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
  return Array.from(new Uint8Array(sum),v=>v.toString(16).padStart(2,'0')).join('')===expected;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const store=await caches.open(KEY);
  // Carry over unchanged packs without downloading both maps again. Only
  // take over open tabs when each old pack is still readable by that client.
  const previous=(await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==KEY);
  const prior=previous.length===1 ? await caches.open(previous[0]) : null;
  const oldPacks=prior ? (await prior.keys()).filter(r=>r.url.startsWith(ROOT+'assets/')) : [];
  let retained=0;
  // HD2's XJ01 reader walks the chunk table and ignores the two appended
  // material channels. A running flight can safely finish on the old JS.
  const fromHD2=previous.length===1 && previous[0]===PREFIX+'wt-0.14.52-f337a4b5542f';
  let compatibleJet=false;
  const cache=previous.length?'no-cache':'default';
  // Finish the small flight shell first and leave bandwidth for a pilot
  // starting an actual flight. A failed partial download never becomes active.
  const ordered=FILES.slice().sort((a,b)=>Number(/engine[AB]\.bin$/.test(a))-Number(/engine[AB]\.bin$/.test(b)));
  for(let i=0;i<ordered.length;i+=2){
    await Promise.all(ordered.slice(i,i+2).map(async url=>{
      const name=url.slice(ROOT.length);
      if(prior&&DIGESTS[name]){
        const found=await prior.match(url);
        if(found&&await sameAsset(found,DIGESTS[name])){
          await store.put(url,found);
          retained++;
          return;
        }
      }
      const version=VERSIONS[name];
      const jet=name==='assets/jet.bin';
      if(!jet && await store.match(url))return;
      const req=new Request(version ? url+'?v='+version : url,{cache});
      const response=await fetch(req);
      if(!response.ok)throw Error('HTTP '+response.status);
      if(jet){
        if(!await sameAsset(response,DIGESTS[name]))throw Error('X-107 upgrade incomplete');
        compatibleJet=fromHD2&&oldPacks.some(r=>r.url===url);
      }
      await store.put(url,response);
    }));
  }
  if(oldPacks.length && retained+Number(compatibleJet)===oldPacks.length)await self.skipWaiting();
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