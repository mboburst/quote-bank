// The page itself: newest version first, the saved copy when there is no connection.
// Fixed-version libraries and fonts: the saved copy first. Your own data never passes through here.
const CACHE='quotebank-1',LIBS=['cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'];
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url),own=u.origin===location.origin,lib=LIBS.includes(u.hostname);if(e.request.method!=='GET'||!(own||lib)||own&&/\/(punct\/m|tex\/p\/|fix\/(bert|enc|dec|t5)\.)/.test(u.pathname))return; // the language models and LaTeX packs keep their own copy
  e.respondWith((async()=>{const c=await caches.open(CACHE),old=()=>c.match(e.request,{ignoreSearch:own});if(lib){const hit=await old();if(hit)return hit}
    try{const r=await fetch(e.request,own?{cache:'no-cache'}:{});if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r}catch(x){const hit=await old();if(hit)return hit;throw x}})())});
