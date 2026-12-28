// Six simultaneous 4-FSK bands. A new tone in each band every 24 ms.
// Each input bit selects a pair of coded bits (rate 1/2, constraint length 7).
const PairSound=(()=>{
  const seconds=.024, bands=6, limit=600
  const tone=i=>720+i*150
  const symbol=Array.from({length:128},(_,x)=>{
    const parity=n=>{let bit=0;while(n){bit^=n&1;n>>=1}return bit}
    return parity(x&0o171)*2+parity(x&0o133)
  })
  const sync=[0,3,1,2,1,0,3,2,0,2,3,1]
  const slots=n=>Math.ceil((8*n+6)/bands)
  function code(bytes){
    const out=[]
    let state=0
    for(let i=0;i<slots(bytes.length)*bands;i++){
      state=((state<<1)|((bytes[i>>3]>>(7-i%8))&1))&127
      out.push(symbol[state])
    }
    return out
  }
  // Soft-decision Viterbi decoding, terminating at the known zero state.
  function decode(rows,n){
    let score=new Float32Array(64).fill(-Infinity),next=new Float32Array(64)
    score[0]=0
    const trace=new Uint8Array(rows.length*64)
    for(let i=0;i<rows.length;i++){
      const power=rows[i]
      for(let j=0;j<64;j++){
        const a=j>>1,b=a+32
        const left=score[a]+power[symbol[j]],right=score[b]+power[symbol[j+64]]
        next[j]=Math.max(left,right)
        trace[i*64+j]=left>right?a:b
      }
      const temp=score;score=next;next=temp
    }
    const bytes=new Uint8Array(n)
    let state=0
    for(let i=rows.length-1;i>=0;i--){
      if(i<n*8)bytes[i>>3]|=(state&1)<<(7-i%8)
      state=trace[i*64+state]
    }
    return bytes
  }
  function render(bytes,rate){
    if(bytes.length>limit)throw Error('Use the reply QR for this network.')
    const data=code([bytes.length>>8,bytes.length&255]).concat(code(bytes))
    const step=rate*seconds,count=sync.length+data.length/bands
    const pcm=new Float32Array(Math.ceil((count+4)*step))
    for(let i=0;i<count;i++){
      const start=Math.round((i+2)*step),end=Math.round((i+3)*step)
      for(let b=0;b<bands;b++){
        const value=i<sync.length?(sync[i]+b)%4:data[(i-sync.length)*bands+(b+i)%bands]
        const omega=2*Math.PI*tone(4*b+value)/rate
        for(let j=start;j<end;j++){
          const gain=Math.min(1,(j-start)/(rate*.002),(end-j)/(rate*.002))
          pcm[j]+=.125*gain*Math.sin(omega*(j-start)+b*b)
        }
      }
    }
    return pcm
  }
  function receiver(rate,onPacket,onSync){
    const step=rate*seconds,coeff=Array.from({length:24},(_,i)=>2*Math.cos(2*Math.PI*tone(i)/rate))
    // Keep a short moving window, never a recording of the session.
    let buffer=new Float32Array(0),pos=0,locked=false,history=[],rows=[],length=0,index=0
    function measure(start){
      const lo=Math.round(start+.20*step),hi=Math.round(start+.93*step)
      const energy=coeff.map(k=>{
        let a=0,b=0
        for(let i=lo;i<hi;i++){const c=buffer[i]+k*a-b;b=a;a=c}
        return Math.sqrt(Math.max(0,a*a+b*b-k*a*b))
      })
      return Array.from({length:bands},(_,b)=>{
        const v=energy.slice(b*4,b*4+4)
        const peak=Math.max(.01,...v)
        return v.map(x=>x/peak)
      })
    }
    function match(offset){
      let quality=0
      for(let i=0;i<sync.length;i++){
        const row=history[offset+i*4]
        for(let b=0;b<bands;b++){
          const target=(sync[i]+b)%4
          const v=row[b]
          quality+=v[target]-Math.max(v[(target+1)%4],v[(target+2)%4],v[(target+3)%4])
        }
      }
      return quality/(sync.length*bands)
    }
    return chunk=>{
      const joined=new Float32Array(buffer.length+chunk.length)
      joined.set(buffer);joined.set(chunk,buffer.length);buffer=joined
      while(pos+step<=buffer.length){
        const row=measure(pos)
        if(!locked){
          history.push(row)
          pos+=step/4
          if(history.length<sync.length*4)continue
          const scores=[0,1,2,3].map(match),best=Math.max(...scores)
          if(best<.42){history.shift();continue}
          pos+=scores.indexOf(best)*step/4
          locked=true
          onSync()
          continue
        }
        for(let j=0;j<bands;j++)rows.push(row[(j-index%bands+bands)%bands])
        index++
        pos+=step
        if(!length && rows.length===slots(2)*bands){
          const header=decode(rows,2)
          length=header[0]*256+header[1]
          rows=[]
          if(!length||length>limit)return onPacket(null)
        }else if(length && rows.length===slots(length)*bands){
          return onPacket(decode(rows,length))
        }
      }
      const used=Math.min(buffer.length,Math.floor(pos))
      buffer=buffer.slice(used)
      pos-=used
    }
  }
  return {render,receiver}
})()

// A fresh QR-only secret authenticates the audible reply. Audio never contains
// file contents and a recording from a previous session cannot pair a new one.
async function soundKey(secret){
  const raw=Uint8Array.from(secret.match(/../g),pair=>parseInt(pair,16))
  return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
}
async function sealReply(data,secret){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const body=new TextEncoder().encode(data.slice(20))
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await soundKey(secret),body)
  return new Uint8Array([...iv,...new Uint8Array(encrypted)])
}
async function openReply(bytes,secret,token){
  const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},await soundKey(secret),bytes.slice(12))
  return unpackQR('AP1A'+token+new TextDecoder().decode(clear),'A',token)
}

function listenForReply(secret,token,signal,onAnswer,status){
  let context,stream,node,finished=false
  const stop=()=>{
    finished=true
    clearTimeout(timer)
    stream?.getTracks().forEach(track=>track.stop())
    node?.disconnect()
    context?.close().catch(()=>{})
    signal.removeEventListener('abort',stop)
  }
  const timer=setTimeout(()=>{
    stop()
    status('No reply heard. Listen again or scan the reply QR.',false)
  },45000)
  signal.addEventListener('abort',stop,{once:true})
  async function received(data){
    if(finished)return
    stop()
    let reply
    try{if(data)reply=await openReply(data,secret,token)}catch{}
    if(signal.aborted)return
    if(reply)onAnswer(reply)
    else status('Sound was unclear. Retry closer or scan the reply QR.',false)
  }
  async function start(){
    try{
      context=new AudioContext()
      await context.resume()
      if(finished)return
      await context.audioWorklet.addModule('/pair-input.js')
      if(finished)return
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false})
      if(finished){stream.getTracks().forEach(track=>track.stop());return}
      node=new AudioWorkletNode(context,'pair-input')
      const feed=PairSound.receiver(context.sampleRate,received,()=>status('Hearing the reply… Keep the phone close.',true))
      node.port.onmessage=e=>{if(!finished)feed(e.data)}
      context.createMediaStreamSource(stream).connect(node)
      node.connect(context.destination)
      status('Listening · Tap Play pairing sound on the phone now.',true)
    }catch{
      if(finished)return
      stop()
      status('Mic unavailable. Allow microphone access or scan the reply QR.',false)
    }
  }
  start()
  return stop
}
async function playReply(data,secret,signal,button,status){
  let context
  const close=()=>context?.close().catch(()=>{})
  button.disabled=true
  signal.addEventListener('abort',close,{once:true})
  try{
    context=new AudioContext()
    await context.resume()
    const bytes=await sealReply(data,secret)
    if(signal.aborted)return
    const pcm=PairSound.render(bytes,context.sampleRate)
    const buffer=context.createBuffer(1,pcm.length,context.sampleRate)
    buffer.copyToChannel(pcm,0)
    const source=context.createBufferSource()
    source.buffer=buffer
    source.connect(context.destination)
    status.textContent='Playing for '+Math.ceil(buffer.duration)+' seconds. Keep the speaker near the microphone.'
    await new Promise(resolve=>{
      source.onended=resolve
      signal.addEventListener('abort',resolve,{once:true})
      source.start()
    })
    status.textContent='Waiting for connection… If needed, listen again and replay or use this reply QR.'
    button.textContent='Replay pairing sound'
  }catch{
    status.textContent='Sound unavailable. Scan the reply QR on the other device.'
  }finally{
    signal.removeEventListener('abort',close)
    close()
    button.disabled=false
  }
}
