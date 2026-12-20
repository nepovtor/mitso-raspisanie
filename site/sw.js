const CACHE='mitso-shell-pages-v2', files=['./','./index.html','./style.css','./app.js','./data.mjs','./icon.svg','./manifest.webmanifest','./apple-touch-icon.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(files))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('mitso-shell-pages-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 let u=new URL(e.request.url), base=new URL(self.registration.scope);
 if(e.request.method!=='GET'||u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('./index.html')));return}
 if(!files.some(f=>new URL(f,base).href===u.href))return;
 e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));
});
