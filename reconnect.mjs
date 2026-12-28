// Short-lived rendezvous for two tabs that already paired over WebRTC.
// A random session token is never accepted as a public four-digit code.
export class ReconnectRooms {
  pending=new Map()
  async exchange({token,step,sdp,round}){
    if(typeof token!=='string'||!/^[0-9a-f]{64}$/.test(token))return {status:400}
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
      if(room.wait&&room.offer){
        room.sent=true
        room.wait({status:200,sdp:room.sdp,round:room.round})
      }
    })
  }
}
