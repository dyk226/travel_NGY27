// 페이지 파일을 폰에 저장해 두고, 인터넷이 없거나 느리면 저장본을 보여 줘요.
const CACHE='ngy-v1';
const SDK=['app','auth','firestore'].map(n=>`https://www.gstatic.com/firebasejs/10.14.1/firebase-${n}-compat.js`);
const CORE=['index.html','config.js',...SDK];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE)
    .then(c=>Promise.all(CORE.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{}))))
    .then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys()
    .then(ks=>Promise.all(ks.filter(k=>k.startsWith('ngy-')&&k!==CACHE).map(k=>caches.delete(k))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  // 버전이 고정된 라이브러리·글꼴: 저장본 먼저
  if((u.hostname==='www.gstatic.com'&&u.pathname.startsWith('/firebasejs/'))||u.hostname==='fonts.gstatic.com'||u.hostname==='fonts.googleapis.com'){
    e.respondWith(caches.match(r,{ignoreVary:true}).then(hit=>hit||fetch(r).then(res=>{
      if(res.ok||res.type==='opaque'){const copy=res.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(r,copy)))}
      return res;
    })));
    return;
  }
  // 로그인·데이터 요청 등 다른 곳은 건드리지 않아요
  if(u.origin!==self.location.origin||!u.pathname.startsWith(new URL('./',self.location.href).pathname))return;
  // 내 페이지 파일: 새 버전 먼저, 3초 안에 못 받으면 저장본
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    const key=r.mode==='navigate'?'index.html':r;
    const hit=await c.match(key,{ignoreSearch:true,ignoreVary:true});
    const net=fetch(r,{cache:'no-cache'}).then(res=>{if(res.ok)c.put(key,res.clone());return res});
    if(!hit)return net;
    return Promise.race([
      net.then(res=>res.ok?res:hit).catch(()=>hit),
      new Promise(done=>setTimeout(()=>done(hit),3000))
    ]);
  })());
});
