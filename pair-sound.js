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
          if(history.length<sync.length*4+2)continue
          const scores=[0,1,2,3,4,5].map(match),best=Math.max(...scores)
          if(best<.42){history.shift();continue}
          // Wait two quarter-symbols beyond the first match so that a loud
          // leading edge does not lock the decoder ahead of the signal.
          if(scores.indexOf(best)>3){history.shift();continue}
          pos+=(scores.indexOf(best)-2)*step/4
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
// Compact common browser answers only when the peer advertises support.
// Keep the original JSON for older peers or unusual SDP fields.
function encodeAnswer(json,compact){
  const encoder=new TextEncoder()
  if(!compact)return encoder.encode(json)
  const [name,password,hash,mid,role,port,max,hosts]=JSON.parse(json)
  if(mid!=='0'||port!==5000||max!==262144||role!=='active'||name.length>255||password.length>255)return encoder.encode(json)
  const hex=s=>s.match(/../g).map(x=>parseInt(x,16))
  const bytes=[1,name.length,...encoder.encode(name),password.length,...encoder.encode(password),...hex(hash)]
  for(const [address,p] of hosts){
    bytes.push(p>>8,p&255)
    if(/^\d+\.\d+\.\d+\.\d+$/.test(address)){
      bytes.push(0,...address.split('.').map(Number))
    }else if(/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\.local$/i.test(address)){
      bytes.push(1,...hex(address.slice(0,-6).replaceAll('-','')))
    }else{
      if(address.length>255)return encoder.encode(json)
      bytes.push(address.length,...encoder.encode(address))
    }
  }
  return Uint8Array.from(bytes)
}
function decodeAnswer(bytes){
  const decoder=new TextDecoder()
  if(bytes[0]!==1)return decoder.decode(bytes)
  let i=1
  function take(n){
    if(!Number.isInteger(n)||i+n>bytes.length)throw Error('Incomplete sound reply')
    const part=bytes.subarray(i,i+n)
    i+=n
    return part
  }
  const hex=n=>Array.from(take(n),x=>x.toString(16).padStart(2,'0')).join('')
  const name=decoder.decode(take(bytes[i++])),pwd=decoder.decode(take(bytes[i++])),hash=hex(32)
  const hosts=[]
  while(i<bytes.length){
    const [high,low,type]=take(3)
    let address
    if(type===0)address=take(4).join('.')
    else if(type===1)address=[4,2,2,2,6].map(hex).join('-')+'.local'
    else address=decoder.decode(take(type))
    hosts.push([address,high*256+low])
  }
  return JSON.stringify([name,pwd,hash,'0','active',5000,262144,hosts])
}
async function sealReply(data,secret,compact){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const body=encodeAnswer(data.slice(20),compact)
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await soundKey(secret),body)
  return new Uint8Array([...iv,...new Uint8Array(encrypted)])
}
async function openReply(bytes,secret,token){
  const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},await soundKey(secret),bytes.slice(12))
  return unpackQR('AP1A'+token+decodeAnswer(new Uint8Array(clear)),'A',token)
}

function listenForReply(secret,token,signal,onAnswer,status){
  let context,stream,node,finished=false,feed
  const reader=()=>PairSound.receiver(context.sampleRate,received,()=>status('Hearing the reply… Keep the phone close.',true))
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
    if(finished||!feed)return
    feed=null
    let reply
    try{if(data)reply=await openReply(data,secret,token)}catch{}
    if(finished||signal.aborted)return
    if(reply){
      stop()
      onAnswer(reply)
    }else{
      feed=reader()
      status('Still listening. Move closer and replay the sound, or scan the reply QR.',true)
    }
  }
  function unavailable(message){
    if(finished)return
    stop()
    status(message,false)
  }
  async function start(){
    if(!isSecureContext || !navigator.mediaDevices?.getUserMedia){
      return unavailable('Open https://studysharp.in in your browser to use the microphone, or scan the reply QR.')
    }
    try{
      // Request the input directly from the tap, before loading any audio module.
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false})
    }catch(error){
      const reasons={
        NotAllowedError:'Mic access blocked. Allow Microphone in this site’s settings and your device settings, then try again.',
        NotSupportedError:'Mic input is unavailable in this browser. Open the site in Chrome or Edge, or scan the reply QR.',
        SecurityError:'This browser blocks microphone access. Open Airparcel directly in a normal browser tab.',
        NotFoundError:'No microphone detected. Connect a mic or scan the reply QR.',
        NotReadableError:'Microphone could not start. Close other apps using it and try again.',
        AbortError:'Microphone access was interrupted. Tap Listen for sound again.'
      }
      return unavailable(reasons[error.name]||'Mic unavailable. Check your input device or scan the reply QR.')
    }
    if(finished){stream.getTracks().forEach(track=>track.stop());return}
    try{
      const track=stream.getTracks()[0]
      track?.addEventListener?.('ended',()=>unavailable('Microphone disconnected. Reconnect it and try again.'),{once:true})
      context=new AudioContext()
      await context.resume()
      if(finished)return
      feed=reader()
      try{
        await context.audioWorklet.addModule('/pair-input.js')
        if(finished)return
        node=new AudioWorkletNode(context,'pair-input')
        node.port.onmessage=e=>{if(!finished&&feed)feed(e.data)}
        node.onprocessorerror=()=>unavailable('Sound reader stopped. Try again or scan the reply QR.')
      }catch{
        if(finished)return
        // Some browsers cannot load a worklet from the offline cache.
        node=context.createScriptProcessor(8192,1,1)
        node.onaudioprocess=e=>{if(!finished&&feed)feed(e.inputBuffer.getChannelData(0))}
      }
      context.createMediaStreamSource(stream).connect(node)
      node.connect(context.destination)
      status('Listening · Scan this QR on your phone. Keep the speaker nearby.',true)
    }catch{
      unavailable('Mic allowed, but the sound reader could not start. Refresh online or scan the reply QR.')
    }
  }
  start()
  return finished?null:stop
}
// Start the audio context inside the Scan tap. No sound is emitted until
// the scanned offer is valid and the local answer is ready.
function prepareSpeaker(signal){
  try{
    const context=new AudioContext()
    context.resume().catch(()=>{})
    signal.addEventListener('abort',()=>{
      if(context.state!=='closed')context.close().catch(()=>{})
    },{once:true})
    return context
  }catch{return null}
}
async function playReply(data,offer,signal,button,status,prepared){
  let context,source,finish
  const replay=button.onclick
  function stop(){
    if(source){
      source.onended=null
      source.disconnect()
      source.stop()
      source=null
    }
    context?.close().catch(()=>{})
    context=null
    finish?.()
  }
  let cancelled=false,started=false,resumeTimer
  button.textContent='Stop sound'
  button.onclick=()=>{
    cancelled=true
    stop()
    status.textContent='Sound stopped. Replay from the start when the other device is listening.'
  }
  signal.addEventListener('abort',stop,{once:true})
  try{
    context=prepared||new AudioContext()
    await Promise.race([context.resume(),new Promise(resolve=>{resumeTimer=setTimeout(resolve,1200)})])
    if(cancelled||signal.aborted)return
    if(context.state!=='running')throw Error('Playback paused')
    const bytes=await sealReply(data,offer.secret,offer.compact)
    if(cancelled||signal.aborted)return
    const pcm=PairSound.render(bytes,context.sampleRate)
    const buffer=context.createBuffer(1,pcm.length,context.sampleRate)
    buffer.copyToChannel(pcm,0)
    source=context.createBufferSource()
    source.buffer=buffer
    source.connect(context.destination)
    status.textContent='Playing for '+Math.ceil(buffer.duration)+' seconds. Keep the speaker near the microphone.'
    await new Promise(resolve=>{
      finish=resolve
      source.onended=resolve
      source.start()
      started=true
    })
    if(!cancelled&&!signal.aborted)status.textContent='Waiting for connection… If needed, listen again and replay or use this reply QR.'
  }catch{
    if(!cancelled&&!signal.aborted)status.textContent='Tap Play pairing sound to start audio, or use the reply QR below.'
  }finally{
    clearTimeout(resumeTimer)
    signal.removeEventListener('abort',stop)
    if(!cancelled&&!signal.aborted){
      source?.disconnect()
      context?.close().catch(()=>{})
    }
    button.onclick=replay
    button.textContent=started||cancelled?'Replay pairing sound':'Play pairing sound'
  }
}
