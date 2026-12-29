import { ReconnectRooms } from './reconnect.mjs'
import http from 'node:http'
import { readFileSync } from 'node:fs'
import { randomInt, randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'

const assets = new Map(['devices.js','manifest.webmanifest','airparcel-192.png','airparcel-512.png','pair-input.js','pair-sound.js','offline.js','jsQR.js','sw.js','index.html','style.css','qr.js','app.js','icon.svg','robots.txt','sitemap.xml','phone-to-computer.html','send-large-videos.html'].map(name =>
  [name==='index.html'?'/':'/'+name.replace(/\.html$/,''), readFileSync(new URL(name, import.meta.url))]))
const reconnect=new ReconnectRooms()
const rooms = new Map()
const code = () => String(randomInt(10000)).padStart(4,'0')
// Bound failed guesses across the single service instance as well as per client.
const misses = new Map()
let totalMisses = 0
setInterval(()=>{ misses.clear(); totalMisses=0 },60000).unref()
function remove(room) {
  if (rooms.get(room.id)!==room) return
  rooms.delete(room.id)
  clearTimeout(room.timer)
  room.sender.end()
  if(room.receiver) { room.receiver.writeHead(410); room.receiver.end() }
}
export async function handleAirparcel(req,res,urlPath=req.url){
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
  const fail = status=>{res.writeHead(status);res.end()}
  if(urlPath==='/icon.svg?network')urlPath='/icon.svg'
  if(req.method==='GET' && assets.has(urlPath)){
    res.setHeader('Content-Type',({'/':'text/html','/phone-to-computer':'text/html','/send-large-videos':'text/html','/robots.txt':'text/plain','/sitemap.xml':'application/xml','/icon.svg':'image/svg+xml','/devices.js':'text/javascript','/manifest.webmanifest':'application/manifest+json','/airparcel-192.png':'image/png','/airparcel-512.png':'image/png','/pair-input.js':'text/javascript','/pair-sound.js':'text/javascript','/offline.js':'text/javascript','/jsQR.js':'text/javascript','/sw.js':'text/javascript','/app.js':'text/javascript','/qr.js':'text/javascript','/style.css':'text/css'})[urlPath]+'; charset=utf-8')
    return res.end(assets.get(urlPath))
  }
  if(req.method!=='POST'||req.headers['content-type']!=='application/json') return fail(404)
  try {
    let body=''
    req.setEncoding('utf8')
    for await(const part of req){body+=part;if(body.length>65536)return fail(413)}
    const data=JSON.parse(body)
    if(urlPath==='/resume'){
      const {status,...result}=await reconnect.exchange(data)
      res.writeHead(status,{'Content-Type':'application/json'})
      return res.end(JSON.stringify(result))
    }
    const {id,key,sdp,lan}=data
    if(urlPath==='/create'){
      if(rooms.size>=1000)return fail(503)
      let id=code()
      while(rooms.has(id)) id=code()
      const room={id,lan:lan===true,key:randomUUID(),sender:res}
      rooms.set(id,room)
      room.timer=setTimeout(()=>remove(room),300000)
      res.writeHead(200,{'Content-Type':'application/x-ndjson','X-Accel-Buffering':'no'})
      res.write(JSON.stringify({id,key:room.key})+'\n')
      const ping=setInterval(()=>res.write('\n'),15000)
      res.on('close',()=>{clearInterval(ping); remove(room)})
      return
    }
    const room=rooms.get(id)
    if(urlPath==='/join'){
      const client=req.headers['x-forwarded-for']?.split(',').at(-1).trim() || req.socket.remoteAddress
      const count=misses.get(client)||0
      if(count>=5 || totalMisses>=50)return fail(429)
      if(!room || room.receiver || typeof sdp!=='string'){
        misses.set(client,count+1)
        totalMisses++
        return fail(404)
      }
    }
    if(!room || typeof sdp!=='string')return fail(404)
    if(urlPath==='/join' && !room.receiver){
      if(room.lan && !lan)return res.end(JSON.stringify({lan:true}))
      clearTimeout(room.timer)
      room.receiver=res
      room.timer=setTimeout(()=>remove(room),30000)
      res.on('close',()=>remove(room))
      room.sender.write(JSON.stringify({sdp})+'\n')
      return
    }
    if(urlPath==='/answer' && room.receiver && room.key===key){
      const receiver=room.receiver
      room.receiver=null
      receiver.end(JSON.stringify({sdp}))
      res.end('{}')
      return remove(room)
    }
    fail(409)
  }catch{fail(400)}
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const server = http.createServer((req,res)=>handleAirparcel(req,res))
  server.listen(Number(process.env.PORT||4173), process.env.HOST||'127.0.0.1',()=>console.log('Airparcel listening on',server.address()))
}
