// Short-lived rendezvous for two tabs that already paired over WebRTC.
// A random session token is never accepted as a public four-digit code.
export class ReconnectRooms {
  pending=new Map()
  // A disconnected saved pair may listen, but listeners never initiate a room.
  listeners=new Map()
  listen(token,side){
    if(!['offer','wait'].includes(side))return {status:400}
    const room=this.pending.get(token)
    const other=side==='offer'?'wait':'offer'
    if(room?.[other]&&!room.sent)return {status:200,requested:true}
    const key=token+side
    if(this.listeners.has(key))return {status:409}
    if(this.listeners.size>=800)return {status:503}
    return new Promise(resolve=>{
      const finish=requested=>{
        clearTimeout(timer)
        this.listeners.delete(key)
        resolve({status:200,requested})
      }
      const timer=setTimeout(()=>finish(false),25000)
      this.listeners.set(key,finish)
    })
  }
  async exchange({token,step,sdp,round,side}){
    if(typeof token!=='string'||!/^[0-9a-f]{64}$/.test(token))return {status:400}
    if(step==='listen')return this.listen(token,side)
    if(!['wait','offer','answer'].includes(step))return {status:400}
    if(step!=='wait' && (typeof sdp!=='string'||!sdp.startsWith('v=0')||sdp.length>30000))return {status:400}
    let room=this.pending.get(token)
    const finish=status=>{
      clearTimeout(room.timer)
      this.pending.delete(token)
      room.wait?.({status})
      room.offer?.({status})
    }
    if(step==='answer'){
      if(!room?.sent||round!==room.round)return {status:409}
      room.offer({status:200,sdp})
      finish(409)
      return {status:200}
    }
    if(!room){
      if(this.pending.size>=400)return {status:503}
      room={round:crypto.randomUUID()}
      this.pending.set(token,room)
      room.timer=setTimeout(()=>finish(408),18000)
    }
    if(room[step]||room.sent)return {status:409}
    if(step==='offer')room.sdp=sdp
    return new Promise(resolve=>{
      room[step]=resolve
      this.listeners.get(token+step)?.(false)
      this.listeners.get(token+(step==='offer'?'wait':'offer'))?.(true)
      if(room.wait&&room.offer){
        room.sent=true
        room.wait({status:200,sdp:room.sdp,round:room.round})
      }
    })
  }
}
