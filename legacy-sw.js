// Retire the former root cache without touching the new /airparcel/ scope.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys()){
    if(!name.startsWith('airparcel-shell-'))continue
    const cache=await caches.open(name)
    if(await cache.match('/'))await caches.delete(name)
  }
  await self.registration.unregister()
})()))
