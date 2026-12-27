import http from 'node:http'
import { readFileSync } from 'node:fs'
import { randomInt, randomUUID } from 'node:crypto'

const assets = new Map(['index.html','style.css','qr.js','app.js'].map(name =>
  [name==='index.html'?'/':'/'+name, readFileSync(new URL(name, import.meta.url))]))
const rooms = new Map()
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code = () => Array.from({length:10},()=>alphabet[randomInt(alphabet.length)]).join('')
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
  if(req.method==='GET' && assets.has(req.url)){
    res.setHeader('Content-Type',({'/':'text/html','/app.js':'text/javascript','/qr.js':'text/javascript','/style.css':'text/css'})[req.url]+'; charset=utf-8')
    return res.end(assets.get(req.url))
  }
  if(req.method!=='POST'||req.headers['content-type']!=='application/json') return fail(404)
  try {
    let body=''
    req.setEncoding('utf8')
    for await(const part of req){body+=part;if(body.length>65536)return fail(413)}
    const {id,key,sdp}=JSON.parse(body)
    if(req.url==='/create'){
      let id=code()
      while(rooms.has(id)) id=code()
      const room={id,key:randomUUID(),sender:res}
      rooms.set(id,room)
      res.writeHead(200,{'Content-Type':'application/x-ndjson','X-Accel-Buffering':'no'})
      res.write(JSON.stringify({id,key:room.key})+'\n')
      const ping=setInterval(()=>res.write('\n'),15000)
      res.on('close',()=>{clearInterval(ping); remove(room)})
      return
    }
    const room=rooms.get(id)
    if(!room || typeof sdp!=='string')return fail(404)
    if(req.url==='/join' && !room.receiver){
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

