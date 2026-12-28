// Only the app shell is cached. Pairing and transfers never enter the cache.
let offline=false, probe
function setMode(value){
  offline=value
  $('scanSend').hidden=!!paired||!value
  $('showReceive').hidden=!value
  $('network').hidden=!value
  document.querySelector('.tip').hidden=value
  $('onlineFields').hidden=value
  $('code').disabled=value
  $('scan').className=value?'primary':'scan-link'
  $('generate').firstChild.nodeValue=paired?(textMode?'Send text ':'Send files '):value?'Show offline QR ':'Get share code '
}
async function checkNetwork(){
  probe?.abort()
  const request=probe=new AbortController()
  if(!navigator.onLine&&!localSite)return setMode(true)
  const timer=setTimeout(()=>request.abort(),4000)
  try{
    const response=await fetch('/icon.svg?network',{cache:'no-store',signal:request.signal})
    if(request===probe)setMode(!response.headers.get('Content-Type')?.includes('image/svg'))
  }catch{if(request===probe)setMode(true)}
  finally{clearTimeout(timer)}
}
function setupOffline(){
  $('showReceive').onclick=()=>transfer(null,null,false,true,true,true)
  $('scan').onclick=()=>transfer(null,null,false,true,true)
  if(!isSecureContext){
    $('scan').hidden=true
    return
  }
  if('serviceWorker' in navigator){
    const old=navigator.serviceWorker.controller
    if(old)navigator.serviceWorker.addEventListener('controllerchange',()=>{
      if(!paired&&!pairing&&!recovery&&!files.length&&!$('note').value&&!$('code').value&&!$('join').hidden&&!$('compose').hidden&&!location.hash){
        location.reload()
      }else{
        delete $('ready').dataset.state
        $('ready').textContent='Update ready. Refresh after your transfer.'
      }
    },{once:true})
    navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready)
      .then(()=>{
        if(!$('ready').textContent){
          $('ready').textContent='Ready for offline use'
          $('ready').dataset.state='ready'
        }
      })
      .catch(()=>{$('ready').textContent='Offline storage unavailable. Keep this tab open.'})
  }else $('ready').textContent='Offline storage unavailable. Keep this tab open.'
  for(const event of ['online','offline','pageshow'])window.addEventListener(event,checkNetwork)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkNetwork()})
  setInterval(()=>{if(!document.hidden && $('join').hidden===false && $('compose').hidden===false)checkNetwork()},30000)
  checkNetwork()
}

// A compact, single data-channel description keeps the QR readable on phones.
// Only local host UDP addresses are accepted, never arbitrary SDP from a QR.
function packQR(sdp,kind,token,secret){
  const field=name=>sdp.match(new RegExp('^a='+name+':([^\\r\\n]+)','m'))?.[1]
  const hosts=sdp.split('\r\n').filter(l=>l.startsWith('a=candidate:')&&nearbyCandidate(l))
    .map(l=>l.split(/\s+/)).filter(f=>f[2].toLowerCase()==='udp' && f[1]==='1')
    .map(f=>[f[4],Number(f[5])])
  if(!hosts.length)throw Error('No usable Wi-Fi address. Allow local network access and try again.')
  const fingerprint=field('fingerprint')?.match(/^sha-256 (.+)$/i)?.[1]
  if(!fingerprint)throw Error('Unsupported browser fingerprint.')
  const fields=[field('ice-ufrag'),field('ice-pwd'),fingerprint.replaceAll(':',''),field('mid'),
    field('setup'),Number(field('sctp-port')),Number(field('max-message-size')??65536),hosts.slice(0,8)]
  if(secret)fields.push(secret,1)
  return 'AP1'+kind+token+JSON.stringify(fields)
}
function unpackQR(raw,kind,token){
  if(!raw.startsWith('AP1'+kind)||raw.length>1800)return
  const session=raw.slice(4,20)
  if(!/^[0-9a-f]{16}$/.test(session)||token && token!==session)return
  const fields=JSON.parse(raw.slice(20))
  if(!Array.isArray(fields))return
  const [user,pwd,hash,mid,role,port,max,hosts]=fields
  const validPort=n=>Number.isInteger(n)&&n>0&&n<=65535
  if(![user,pwd,hash,mid,role].every(x=>typeof x==='string')||
    ![user,pwd].every(x=>/^[a-zA-Z0-9+/_-]{4,256}$/.test(x))||!(/^[a-f0-9]{64}$/i.test(hash))||
    !/^[\w-]{1,32}$/.test(mid)||!(kind!=='A'?role==='actpass':['active','passive'].includes(role))||
    !validPort(port)||!Number.isSafeInteger(max)||max<0||!Array.isArray(hosts)||!hosts.length||hosts.length>8)return
  const lines=['v=0','o=- 123456789 2 IN IP4 127.0.0.1','s=-','t=0 0','a=group:BUNDLE '+mid,
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel','c=IN IP4 0.0.0.0','a=ice-ufrag:'+user,
    'a=ice-pwd:'+pwd,'a=fingerprint:sha-256 '+hash.match(/../g).join(':'),'a=setup:'+role,
    'a=mid:'+mid,'a=sctp-port:'+port,'a=max-message-size:'+max]
  for(const [ip,p] of hosts){
    if(typeof ip!=='string'||!validPort(p))return
    const local=privateHost(ip)&&(/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)||/^[a-f0-9:]+$/i.test(ip))
    if(!local&&!/^[a-z0-9-]{1,63}\.local$/i.test(ip))return
    lines.push('a=candidate:'+lines.length+' 1 udp '+(2122260223-lines.length)+' '+ip+' '+p+' typ host')
  }
  const secret=typeof fields[8]==='string'&&/^[a-f0-9]{32}$/.test(fields[8])?fields[8]:null
  return {session,secret,compact:fields[9]===1,sdp:lines.join('\r\n')+'\r\na=end-of-candidates\r\n'}
}
function drawQR(canvas,data){
  const qr=new QRCode(-1,1)
  qr.addData(data)
  qr.make()
  canvas.className='offline-qr'
  canvas.width=canvas.height=(qr.moduleCount+8)*6
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='white'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle='#191831'
  qr.modules.forEach((row,y)=>row.forEach((dark,x)=>{
    if(dark)ctx.fillRect((x+4)*6,(y+4)*6,6,6)
  }))
}
function scanQR(panel,kind,token,signal){
  return new Promise((resolve,reject)=>{
    const video=document.createElement('video'),status=document.createElement('p')
    video.muted=true
    video.playsInline=true
    video.hidden=true
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
    const file=document.createElement('input')
    file.type='file'
    file.accept='image/*'
    file.hidden=true
    const control=(label,action)=>{
      const b=document.createElement('button')
      b.textContent=label
      b.className='scan-link'
      b.onclick=action
      panel.append(b)
      return b
    }
    let done=false,stream,timer,attempt=0
    const release=media=>media?.getTracks().forEach(track=>track.stop())
    function close(){
      done=true
      release(stream)
      video.srcObject=null
      clearTimeout(timer)
      signal.removeEventListener('abort',abort)
    }
    function abort(){close();reject(Error('Scan cancelled'))}
    signal.addEventListener('abort',abort,{once:true})
    function decode(source,w,h){
      const scale=Math.min(1,1100/Math.max(w,h))
      canvas.width=Math.round(w*scale)
      canvas.height=Math.round(h*scale)
      const {width,height}=canvas
      ctx.drawImage(source,0,0,width,height)
      const code=jsQR(ctx.getImageData(0,0,width,height).data,width,height,{inversionAttempts:'dontInvert'})
      if(!code)return false
      let result
      try{result=unpackQR(code.data,kind,token)}catch{}
      if(!result){status.textContent='Use the matching offline QR from the other screen.';return true}
      close()
      resolve(result)
      return true
    }
    function frame(){
      if(done)return
      try{if(video.readyState>=2)decode(video,video.videoWidth,video.videoHeight)}catch{}
      if(!done)timer=setTimeout(frame,180)
    }
    async function start(facing){
      const current=++attempt
      clearTimeout(timer)
      release(stream)
      video.hidden=true
      status.textContent='Allow camera access or choose a QR photo.'
      try{
        const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:1280}},audio:false})
        if(done||current!==attempt)return release(media)
        stream=media
        video.srcObject=stream
        video.hidden=false
        await video.play()
        if(done||current!==attempt)return
        status.textContent='Fit the entire QR inside the camera view.'
        frame()
      }catch{
        if(current!==attempt)return
        release(stream)
        video.hidden=true
        status.textContent='Camera unavailable. Allow camera access or choose a photo.'
      }
    }
    panel.append(video,status,file)
    let back=true
    control('Switch camera',()=>{back=!back;start(back?'environment':'user')})
    control('Choose QR photo',()=>file.click())
    file.onchange=async()=>{
      const image=file.files[0]
      if(!image)return
      file.value=''
      try{
        const bitmap=await createImageBitmap(image)
        if(!done&&!decode(bitmap,bitmap.width,bitmap.height))status.textContent='QR not found. Try a clearer photo.'
        bitmap.close()
      }catch{status.textContent='Could not read this photo. Try another.'}
    }
    start('environment')
  })
}
