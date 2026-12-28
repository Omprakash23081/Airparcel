const CACHE='airparcel-shell-1'
const shell=['/','/app.js','/pair-input.js','/pair-sound.js','/offline.js','/qr.js','/jsQR.js','/style.css','/icon.svg','/phone-to-computer','/send-large-videos']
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
    if(!cached)return fetch(req)
    if(req.mode!=='navigate')return cached
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),3000)
    try{
      const response=await fetch(req,{signal:controller.signal})
      return response.ok && response.headers.get('Content-Type')?.includes('text/html')?response:cached
    }catch{return cached}
    finally{clearTimeout(timer)}
  })())
})
