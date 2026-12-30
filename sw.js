const CACHE='airparcel-shell-12'
const base=new URL('./',self.location).pathname
const shell=['','app.js','devices.js','manifest.webmanifest','airparcel-192.png','airparcel-512.png','pair-input.js','pair-sound.js','offline.js','qr.js','jsQR.js','style.css','icon.svg','phone-to-computer','send-large-videos'].map(p=>base+p)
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
  if(req.method==='POST'&&url.origin===location.origin&&url.pathname===base+'share-target'){
    receiveShare(event)
    return
  }
  if(req.method!=='GET'||url.origin!==location.origin||url.search==='?network'||req.cache==='no-store'||!shell.includes(url.pathname))return
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE)
    const cached=await cache.match(url.pathname)
    // Serve HTML and scripts from the same installed release. The browser
    // checks for a new worker in parallel on navigation, even on a slow LAN.
    return cached || fetch(req)
  })())
})

// Hand off Android's multipart share to the new window once, without disk storage.
const inbox=new Map()
function receiveShare(event){
  const id=crypto.randomUUID()
  let release,timer
  event.waitUntil(new Promise(resolve=>{release=resolve}))
  function finish(){
    clearTimeout(timer)
    inbox.delete(id)
    release()
  }
  const redirect=value=>Response.redirect(new URL(base+'#share-'+value,self.location),303)
  event.respondWith((async()=>{
    try{
      const form=await event.request.formData()
      const files=form.getAll('files').filter(f=>f instanceof File)
      const text=['title','text','url'].map(k=>form.get(k)).filter(v=>typeof v==='string'&&v).join('\n')
      inbox.set(id,{files,text,finish})
      timer=setTimeout(finish,60000)
      return redirect(id)
    }catch{
      finish()
      return redirect('error')
    }
  })())
}
self.addEventListener('message',event=>{
  if(event.data?.type!=='take-share'||!event.ports[0])return
  const item=inbox.get(event.data.id)
  event.ports[0].postMessage(item?{files:item.files,text:item.text}:null)
  item?.finish()
})
