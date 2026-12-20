const cacheName='atable-'+self.registration.scope+'-13'
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(['./','index.html','main.js?v=13','style.css','manifest.webmanifest','icon-192.png','icon-512.png'].map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(cacheName).then(c=>c.match(e.request,{ignoreSearch:e.request.mode==='navigate'})).then(r=>r||fetch(e.request)))
})
