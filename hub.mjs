import http from 'node:http'
import { readFileSync } from 'node:fs'
import { handleAirparcel } from './server.mjs'

const hubAssets=new Map([
  ['/','hub/index.html'],
  ['/favicon.ico','hub/icon.svg'],
  ['/hub/icon.svg','hub/icon.svg'],
  ['/hub/style.css','hub/style.css'],
  ['/hub/app.js','hub/app.js'],
  ['/hub/apps.json','hub/apps.json'],
  ['/notes/','notes/index.html'],
  ['/notes/style.css','notes/style.css'],
  ['/notes/app.js','notes/app.js'],
  ['/resume-builder/','resume-builder/index.html'],
  ['/resume-builder/icon.svg','resume-builder/icon.svg'],
  ['/resume-builder/style.css','resume-builder/style.css'],
  ['/resume-builder/app.js','resume-builder/app.js']
].map(([route,file])=>[route,readFileSync(new URL(file,import.meta.url))]))

const mime={
  '.html':'text/html; charset=utf-8',
  '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8',
  '.svg':'image/svg+xml; charset=utf-8'
}

const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1')
  const pathname=url.pathname

  if(pathname==='/airparcel'){
    res.writeHead(302,{Location:'/airparcel/'+(url.search||'')})
    return res.end()
  }
  if(pathname==='/resume-builder'||pathname==='/notes'){
    res.writeHead(302,{Location:pathname+'/'+(url.search||'')})
    return res.end()
  }
  if(pathname.startsWith('/airparcel/')){
    const subPath=pathname.slice('/airparcel'.length)+(url.search||'')
    return handleAirparcel(req,res,subPath)
  }

  if(req.method==='GET' && hubAssets.has(pathname)){
    const ext=pathname==='/'||pathname.endsWith('/')?'.html':pathname==='/favicon.ico'?'.svg':pathname.slice(pathname.lastIndexOf('.'))
    res.writeHead(200,{
      'Content-Type':mime[ext]||'application/octet-stream',
      'Cache-Control':'no-store',
      'Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'"
    })
    return res.end(hubAssets.get(pathname))
  }

  res.writeHead(404)
  res.end('Not found')
})

const host=process.env.HOST||'127.0.0.1'
const preferredPort=Number(process.env.PORT||80)

server.on('error',err=>{
  if(!process.env.PORT && preferredPort===80 && (err.code==='EACCES'||err.code==='EADDRINUSE')){
    console.warn(`Port 80 unavailable (${err.code}), falling back to port 4173...`)
    server.listen(4173,host)
    return
  }
  throw err
})

server.listen(preferredPort,host,()=>{
  const {address,port}=server.address()
  const base=`http://${address}${port===80?'':':'+port}`
  console.log(`Student Hub listening on ${base}`)
  console.log(`  - Hub:       ${base}/`)
  console.log(`  - Airparcel: ${base}/airparcel/`)
})
