import { ReconnectRooms } from './reconnect.mjs'
import http from 'node:http'
import { readFileSync } from 'node:fs'
import { randomInt, randomUUID } from 'node:crypto'

const assets = new Map(['pair-input.js','pair-sound.js','offline.js','jsQR.js','sw.js','index.html','style.css','qr.js','app.js','icon.svg','robots.txt','sitemap.xml','phone-to-computer.html','send-large-videos.html'].map(name =>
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
const server = http.createServer(async (req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
  const fail = status=>{res.writeHead(status);res.end()}
  if(req.url==='/icon.svg?network')req.url='/icon.svg'
  if(req.method==='GET' && assets.has(req.url)){
    res.setHeader('Content-Type',({'/':'text/html','/phone-to-computer':'text/html','/send-large-videos':'text/html','/robots.txt':'text/plain','/sitemap.xml':'application/xml','/icon.svg':'image/svg+xml','/pair-input.js':'text/javascript','/pair-sound.js':'text/javascript','/offline.js':'text/javascript','/jsQR.js':'text/javascript','/sw.js':'text/javascript','/app.js':'text/javascript','/qr.js':'text/javascript','/style.css':'text/css'})[req.url]+'; charset=utf-8')
    return res.end(assets.get(req.url))
  }
  if(req.method!=='POST'||req.headers['content-type']!=='application/json') return fail(404)
  try {
    let body=''
    req.setEncoding('utf8')
    for await(const part of req){body+=part;if(body.length>65536)return fail(413)}
    const data=JSON.parse(body)
    if(req.url==='/resume'){
      const {status,...result}=await reconnect.exchange(data)
      res.writeHead(status,{'Content-Type':'application/json'})
      return res.end(JSON.stringify(result))
    }
    const {id,key,sdp,lan}=data
    if(req.url==='/create'){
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
    if(req.url==='/join'){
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
    if(req.url==='/join' && !room.receiver){
      if(room.lan && !lan)return res.end(JSON.stringify({lan:true}))
      clearTimeout(room.timer)
      room.receiver=res
      room.timer=setTimeout(()=>remove(room),30000)
      res.on('close',()=>remove(room))
      room.sender.write(JSON.stringify({sdp})+'\n')
      return
    }
    if(req.url==='/answer' && room.receiver && room.key===key){
      const receiver=room.receiver
      room.receiver=null
      receiver.end(JSON.stringify({sdp}))
      res.end('{}')
      return remove(room)
    }
    fail(409)
  }catch{fail(400)}
})
server.listen(Number(process.env.PORT||4173), process.env.HOST||'127.0.0.1',()=>console.log('Airparcel listening on',server.address()))
