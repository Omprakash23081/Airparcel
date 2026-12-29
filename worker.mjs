import { ReconnectRooms } from './reconnect.mjs'
import { DurableObject } from 'cloudflare:workers'

// Keep existing root clients and the Hub's Airparcel app in the same pairing rooms.
const pairingPath = request => new URL(request.url).pathname.replace(/^\/airparcel\//, '/')
const headers = {'Cache-Control':'no-store','Content-Type':'application/json'}
const reply = (status, body=null) => new Response(body,{status,headers})

export default {
  async fetch(request, env) {
    const path = pairingPath(request)
    if (request.method !== 'POST' || !['/create','/join','/answer','/resume'].includes(path)) return reply(404)
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return reply(415)
    const size = Number(request.headers.get('Content-Length'))
    if (!size || size > 65536) return reply(413)
    const pairing = env.PAIRING.getByName('airparcel-v1')
    try {
      return await pairing.fetch(request)
    } catch {
      return reply(503)
    }
  }
}

// Only active handshakes live in memory. Files and messages stay on WebRTC.
export class Pairing extends DurableObject {
  reconnect = new ReconnectRooms()
  rooms = new Map()
  misses = new Map()
  window = 0
  failures = 0

  async fetch(req) {
    const path = pairingPath(req)
    let data
    try { data = await req.json() } catch { return reply(400) }
    if (!data || typeof data !== 'object') return reply(400)
    if(path==='/resume'){
      const {status,...result}=await this.reconnect.exchange(data)
      return reply(status,JSON.stringify(result))
    }
    if (path === '/create') return this.create(data.lan===true)
    const {id,key,sdp} = data
    const room = this.rooms.get(id)
    if (path === '/join') {
      const minute = Math.floor(Date.now()/60000)
      if (minute !== this.window) {
        this.window = minute
        this.misses.clear()
        this.failures = 0
      }
      const ip = req.headers.get('CF-Connecting-IP') || 'local'
      const count = this.misses.get(ip) || 0
      if (count >= 5 || this.failures >= 50) return reply(429)
      if (!room || room.resolve || typeof sdp !== 'string') {
        this.misses.set(ip,count+1)
        this.failures++
        return reply(404)
      }
      if(room.lan && !data.lan) return reply(200,JSON.stringify({lan:true}))
      clearTimeout(room.timer)
      room.timer = setTimeout(()=>this.remove(room),30000)
      const answer = new Promise(resolve=>{room.resolve=resolve})
      room.write({sdp})
      return answer
    }
    if (!room?.resolve || key !== room.key || typeof sdp !== 'string') return reply(409)
    room.resolve(reply(200,JSON.stringify({sdp})))
    room.resolve = null
    this.remove(room)
    return reply(200,'{}')
  }

  create(lan) {
    if (this.rooms.size >= 1000) return reply(503)
    let id
    do {
      id = String(crypto.getRandomValues(new Uint32Array(1))[0]%10000).padStart(4,'0')
    } while (this.rooms.has(id))
    const room = {id,lan,key:crypto.randomUUID()}
    this.rooms.set(id,room)
    const stream = new ReadableStream({
      start: controller=>{
        const encoder = new TextEncoder()
        room.write = data=>controller.enqueue(encoder.encode((data ? JSON.stringify(data) : '')+'\n'))
        room.close = ()=>controller.close()
        room.write({id,key:room.key})
        room.ping = setInterval(()=>room.write(),15000)
        room.timer = setTimeout(()=>this.remove(room),300000)
      },
      cancel: ()=>this.remove(room,true)
    })
    return new Response(stream,{headers:{'Content-Type':'application/x-ndjson','Cache-Control':'no-store, no-transform'}})
  }

  remove(room,cancelled=false) {
    if (this.rooms.get(room.id)!==room) return
    this.rooms.delete(room.id)
    clearInterval(room.ping)
    clearTimeout(room.timer)
    room.resolve?.(reply(410))
    if (!cancelled) room.close()
  }
}
