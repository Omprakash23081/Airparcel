const CACHE='airparcel-shell-5'
const base=new URL('./',self.location).pathname
const shell=['','app.js','pair-input.js','pair-sound.js','offline.js','qr.js','jsQR.js','style.css','icon.svg','phone-to-computer','send-large-videos'].map(p=>base+p)
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE)
  await cache.addAll(shell.map(path=>new Request(path,{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys()){
    if(name.startsWith('airparcel-shell-')&&name!==CACHE)await caches.delete(name)
  }
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url)
  if(req.method!=='GET'||url.origin!==location.origin||url.search==='?network'||req.cache==='no-store'||!shell.includes(url.pathname))return
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE)
    const cached=await cache.match(url.pathname)
    // Serve HTML and scripts from the same installed release. The browser
    // checks for a new worker in parallel on navigation, even on a slow LAN.
    return cached || fetch(req)
  })())
})
