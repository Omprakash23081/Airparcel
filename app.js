const $=id=>document.getElementById(id)
const show=(id,visible)=>$(id).hidden=!visible
const getSavedTheme=()=>{try{return localStorage.getItem('airparcel-theme')}catch{return null}}
const saveTheme=t=>{try{localStorage.setItem('airparcel-theme',t)}catch{}}
function applyTheme(theme){
  const dark=theme==='dark'
  document.documentElement.dataset.theme=dark?'dark':'light'
  const btn=$('themeToggle')
  if(btn){
    btn.setAttribute('aria-pressed',dark)
    btn.setAttribute('aria-label',dark?'Switch to light mode':'Switch to night mode')
    btn.title=dark?'Light mode':'Night mode'
  }
  const meta=document.querySelector('meta[name="theme-color"]')
  if(meta)meta.content=dark?'#070b14':'#ffffff'
}
applyTheme(getSavedTheme())
if($('themeToggle'))$('themeToggle').onclick=()=>{
  const next=document.documentElement.dataset.theme==='dark'?'light':'dark'
  saveTheme(next)
  applyTheme(next)
}
function bytes(n){
  const units=['B','KB','MB','GB','TB','PB']
  const i=Math.min(units.length-1,Math.floor(Math.log2(Math.max(n,1))/10))
  return (n/1024**i).toFixed(i===0?0:i>=3?2:1)+' '+units[i]
}
$('help').onclick=()=>{
  const dialog=document.querySelector('dialog')
  dialog.querySelector('details').open=false
  dialog.showModal()
  dialog.scrollTop=0
}
$('close').onclick=()=>document.querySelector('dialog').close()
let files=[], textMode=false
function selectDirection(receive){
  $('sendTab').setAttribute('aria-pressed',!receive)
  $('receiveTab').setAttribute('aria-pressed',receive)
  $('panels').dataset.direction=receive?'receive':'send'
  $('direction').classList.toggle('receive',receive)
  if(receive)$('receiveTab').classList.remove('unread')
}
if($('direction')){
  $('sendTab').onclick=()=>selectDirection(false)
  $('receiveTab').onclick=()=>selectDirection(true)
  selectDirection(false)
  $('direction').hidden=false
  const mobile=matchMedia('(max-width:740px)')
  const main=document.querySelector('main')
  const panels=$('panels'),direction=$('direction')
  let start
  function settle(){
    start=null
    panels.classList.remove('dragging')
    direction.classList.remove('dragging')
    panels.style.removeProperty('--drag')
    direction.style.removeProperty('--progress')
  }
  mobile.addEventListener('change',settle)
  main.addEventListener('touchstart',event=>{
    if(start)settle()
    if(!mobile.matches || event.touches.length!==1 ||
      !event.target.closest('#panels,#direction') ||
      event.target.closest('input,textarea,a,video,[contenteditable]') ||
      window.getSelection()?.isCollapsed===false)return
    const touch=event.touches[0]
    if(touch.clientX<24 || touch.clientX>innerWidth-24)return
    start={x:touch.clientX,y:touch.clientY,id:touch.identifier,
      width:panels.clientWidth+18,receive:panels.dataset.direction==='receive',
      lastX:touch.clientX,lastTime:event.timeStamp,velocity:0}
  },{passive:true})
  main.addEventListener('touchmove',event=>{
    if(!start)return
    const touch=event.touches[0]
    if(event.touches.length!==1 || touch.identifier!==start.id)return settle()
    const dx=touch.clientX-start.x,dy=touch.clientY-start.y
    if(!start.dragging){
      if(Math.max(Math.abs(dx),Math.abs(dy))<9)return
      if(Math.abs(dx)<1.35*Math.abs(dy)||!event.cancelable)return settle()
      start.dragging=true
      panels.classList.add('dragging')
      direction.classList.add('dragging')
    }
    if(event.cancelable)event.preventDefault()
    const elapsed=event.timeStamp-start.lastTime
    if(elapsed>0){
      start.velocity=(touch.clientX-start.lastX)/elapsed
      start.lastTime=event.timeStamp
      start.lastX=touch.clientX
    }
    const distance=Math.max(0,Math.min(start.width,start.receive?dx:-dx))
    const progress=start.receive?1-distance/start.width:distance/start.width
    panels.style.setProperty('--drag',(start.receive?distance:-distance)+'px')
    direction.style.setProperty('--progress',progress*100+'%')
  },{passive:false})
  main.addEventListener('touchcancel',settle,{passive:true})
  main.addEventListener('touchend',event=>{
    const from=start
    if(!from)return
    if(!from.dragging || event.touches.length || !mobile.matches)return settle()
    if(event.cancelable)event.preventDefault()
    const sign=from.receive?1:-1
    const distance=sign*(event.changedTouches[0].clientX-from.x)
    const flick=event.timeStamp-from.lastTime<100 && sign*from.velocity>.55
    const change=distance>from.width*.27 || (distance>=45 && flick)
    settle()
    if(change)selectDirection(!from.receive)
  },{passive:false})
}
function selectText(on){
  textMode=on
  if(paired)setMode(offline)
  $('files').setAttribute('aria-pressed',!on)
  $('textTab').setAttribute('aria-pressed',on)
  show('note',on)
  show('drop',!on)
  updatePicker()
  if(on)$('note').focus()
}
$('files').onclick=()=>selectText(false)
$('textTab').onclick=()=>selectText(true)
const mobilePicker=matchMedia('(max-width:740px) and (pointer:coarse), (pointer:coarse) and (hover:none)')
function updatePicker(){
  const media=mobilePicker.matches
  show('otherFiles',media&&!textMode)
  if(files.length)return
  $('choose').innerHTML=media?'Choose <span>photos or videos</span>':'Drop files here or <span>browse</span>'
  $('detail').textContent=media?'Original quality':'Any file type · Original quality'
}
mobilePicker.addEventListener('change',updatePicker)
updatePicker()
let sentTimer
function select(list){
  if(!list.length)return
  show('sentStatus',false)
  files=Array.from(list)
  $('choose').textContent=files.length===1?files[0].name:files.length+' files selected'
  $('detail').textContent=bytes(files.reduce((n,f)=>n+f.size,0))+' · Change selection'
}
$('drop').onclick=()=>$(mobilePicker.matches?'mediaPicker':'picker').click()
$('otherFiles').onclick=()=>$('picker').click()
$('mediaPicker').onchange=$('picker').onchange=e=>{
  select(e.target.files)
  e.target.value=''
}
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over')}
$('drop').ondragleave=()=>$('drop').classList.remove('over')
$('drop').ondrop=e=>{e.preventDefault();$('drop').ondragleave();select(e.dataTransfer.files)}
$('generate').onclick=()=>sendSelection(false)
$('scanSend').onclick=()=>sendSelection(true)
function sendSelection(scanToSend){
  if(paired?.active.compose)return
  if(!textMode&&!files.length)return $('drop').click()
  if(textMode&&!$('note').value)return $('note').focus()
  const selection=textMode?[new File([$('note').value],'message.txt')]:files
  if(paired)return transfer(selection,null,textMode,paired.lan,false,false,paired)
  transfer(selection,null,textMode,localSite,scanToSend||offline,!scanToSend)
}
$('join').onsubmit=e=>{
  e.preventDefault()
  if(paired||$('join').hidden)return
  const id=$('code').value.trim()
  if(!/^[0-9]{4}$/.test(id))return $('code').reportValidity()
  transfer(null,id)
}
$('code').oninput=()=>{
  const input=$('code')
  // Accept a code copied with spaces, but never truncate a longer code.
  const cleaned=input.value.replace(/\s/g,'')
  if(input.value!==cleaned)input.value=cleaned
  const valid=/^[0-9]{4}$/.test(input.value)
  input.setCustomValidity(valid?'':'Enter the 4-digit code.')
  if(valid)$('join').requestSubmit()
}
// Host candidates may be hidden behind browser-generated mDNS names.
function privateHost(address=''){
  return /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|169\.254\.|127\.|f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:|::1$)/i.test(address)
}
function nearbyCandidate(line){
  const fields=line.split(/\s+/)
  return fields[7]==='host' && (privateHost(fields[4]) || fields[4].endsWith('.local'))
}
class MissingLocalAddress extends Error {}
function localDescription(sdp){
  const lines=sdp.split('\r\n').filter(line=>{
    if(!line.startsWith('a=candidate:'))return true
    return nearbyCandidate(line)
  })
  if(!lines.some(line=>line.startsWith('a=candidate:')))throw new MissingLocalAddress('Join the same Wi-Fi or hotspot on both devices, then try again.')
  return lines.join('\r\n')
}
// Pairing establishes one peer connection. Each subsequent batch uses its
// own ordered data channel so sending and receiving can progress independently.
let paired=null, pairing=null
const completed={}
let receiptTimer,downloadTimer
function clearDownloads(){
  clearTimeout(downloadTimer)
  for(const link of $('downloadLinks').children)URL.revokeObjectURL(link.href)
  $('downloadLinks').replaceChildren()
  $('recentFiles').open=false
  $('recentFiles').hidden=true
}
function showReceipt(links,size,time){
  clearDownloads()
  if(links.length){
    // A browser may block automatic downloads. Keep the last batch briefly.
    $('downloadLinks').append(...links)
    $('recentFiles').hidden=false
    downloadTimer=setTimeout(clearDownloads,5*60*1000)
  }
  const status=$('receivedStatus')
  status.textContent='✓ Received · '+bytes(size)+' · '+bytes(size*1000/time)+'/s avg'
  status.hidden=false
  clearTimeout(receiptTimer)
  receiptTimer=setTimeout(()=>{status.hidden=true},6000)
}
// Keep credentials inside this tab. Only an actual reload or a broken link
// may use them, never an ordinary visit or a link with a new pairing code.
const resumeKey='airparcel-rejoin-v1'
const resumeTTL=90000
let recovery=null
function remember(ticket){
  try{
    if(ticket)sessionStorage.setItem(resumeKey,JSON.stringify(ticket))
    else sessionStorage.removeItem(resumeKey)
  }catch{}
}
function savedTicket(){
  try{
    const ticket=JSON.parse(sessionStorage.getItem(resumeKey))
    if(ticket && /^[a-f0-9]{64}$/.test(ticket.token) && ticket.until>Date.now() && (!ticket.trusted||savedDevice(ticket.token)))return ticket
  }catch{}
}
function sessionNonce(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
}
function unlockPairing(){
  document.body.classList.remove('recovering')
  $('join').inert=false
  $('generate').disabled=false
  $('scanSend').disabled=false
}
// These references live only in the original tabs. Never store file contents,
// writers, or an instruction to resend a file in the reconnect ticket.
const held={}
function discardHeld(){
  for(const task of Object.values(held))task.fail(Error('Transfer interrupted. Send the unfinished file again.'))
}
function resumeTransfers(link){
  // The receiver announces its saved batch only after any disk write settles.
  // Its peer opens a fresh channel for that exact file and waits for the offset.
  link.first.addEventListener('message',event=>{
    const task=held.compose
    if(paired!==link||!task||event.data!=='continue:'+task.id||task.token!==link.ticket.token)return
    try{task.attach(link,link.pc.createDataChannel('parcel-resume:'+task.id))}
    catch(err){task.fail(err)}
  })
  for(const task of Object.values(held)){
    if(task.token!==link.ticket.token){task.fail(Error('Pairing changed. Please send again.'));continue}
    link.active[task.form]=task.fail
    task.link=link
    task.retry=setInterval(()=>{
      if(paired!==link||held[task.form]!==task)return
      if(task.form==='join'&&task.ready&&link.first.readyState==='open')link.first.send('continue:'+task.id)
    },400)
    task.expiry=setTimeout(()=>{
      if(held[task.form]===task)task.fail(Error('The other tab lost its file or transfer state. Send the unfinished file again.'))
    },12000)
  }
}
function releaseTask(form,fail){
  const task=held[form]
  if(task?.fail!==fail)return
  clearInterval(task.retry)
  clearTimeout(task.expiry)
  if(task.link?.active[form]===fail)delete task.link.active[form]
  delete held[form]
}
function cancelRecovery(){
  discardHeld()
  if(!recovery)return
  if(recovery.trusted&&!autoPaused)autoTimer=setTimeout(autoConnect,15000)
  recovery.abort()
  recovery=null
  showDevices()
  remember(null)
  unlockPairing()
  $('disconnect').hidden=true
  $('disconnect').onclick=null
  $('connectionState').textContent='Disconnected'
}
function delay(ms,signal){
  return new Promise(resolve=>{
    const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',finish);resolve()}
    const timer=setTimeout(finish,ms)
    signal.addEventListener('abort',finish,{once:true})
    if(signal.aborted)finish()
  })
}
async function restoreLink(ticket){
  if(!ticket || recovery || paired || pairing)return
  stopListening()
  remember(ticket)
  const job=recovery=new AbortController()
  const {signal}=job
  const expiry=setTimeout(cancelRecovery,Math.max(0,ticket.until-Date.now()))
  job.token=ticket.token
  job.trusted=!!ticket.trusted
  job.passive=job.trusted&&!Object.keys(held).length
  showDevices()
  if(!job.passive){
    document.body.classList.add('recovering')
    $('join').inert=true
    $('generate').disabled=true
    $('scanSend').disabled=true
  }
  $('disconnect').hidden=false
  $('disconnect').textContent='Cancel retry'
  $('disconnect').onclick=()=>{autoPaused=true;cancelRecovery()}
  async function exchange(step,sdp,round){
    if(sdp)sdp=await trustedDescription(ticket,step,sdp)
    const response=await fetch('resume',{method:'POST',signal,headers:{'Content-Type':'application/json'},
      body:JSON.stringify({token:ticket.token,step,sdp,round})})
    if(!response.ok)throw Error('Waiting for the other tab')
    return response.json()
  }
  // Do not wait for an unreachable STUN server on a working LAN.
  // After a failed short negotiation retry with the full discovery budget.
  let quick=true
  try{
    while(!signal.aborted && ticket.until>Date.now()){
      $('connectionState').textContent=offline&&!localSite?'Waiting for internet to reconnect…':'Reconnecting to your device…'
      if(offline&&!localSite){
        await delay(3000,signal)
        if(!signal.aborted)await checkNetwork()
        continue
      }
      const peer=new RTCPeerConnection({iceServers:ticket.lan?[]:[{urls:'stun:stun.l.google.com:19302'}]})
      let channel,shortened=false,negotiated=false
      const close=()=>peer.close()
      signal.addEventListener('abort',close,{once:true})
      const description=async type=>{
        await peer.setLocalDescription(type==='offer'?await peer.createOffer():await peer.createAnswer())
        for(let i=0;i<80 && peer.iceGatheringState!=='complete'&&!signal.aborted;i++){
          if(quick&&i>=7&&/^a=candidate:\S+ \d+ udp .* typ host\b/im.test(peer.localDescription.sdp)){
            shortened=true
            break
          }
          await delay(50,signal)
        }
        const sdp=peer.localDescription.sdp
        return ticket.lan?localDescription(sdp):sdp
      }
      const remote=async(type,sdp)=>{
        sdp=await trustedDescription(ticket,type,sdp,true)
        return peer.setRemoteDescription({type,sdp:ticket.lan?localDescription(sdp):sdp})
      }
      try{
        if(ticket.caller){
          channel=peer.createDataChannel('parcel-control')
          const answer=await exchange('offer',await description('offer'))
          await remote('answer',answer.sdp)
        }else{
          peer.ondatachannel=e=>{if(e.channel.label==='parcel-control')channel=e.channel}
          const offer=await exchange('wait')
          await remote('offer',offer.sdp)
          await exchange('answer',await description('answer'),offer.round)
        }
        negotiated=true
        const limit=shortened?60:240
        for(let i=0;i<limit&&!signal.aborted&&channel?.readyState!=='open';i++){
          if(peer.connectionState==='failed'||channel?.readyState==='closed')break
          await delay(50,signal)
        }
        if(!signal.aborted && channel?.readyState==='open'){
          signal.removeEventListener('abort',close)
          recovery=null
          unlockPairing()
          resumeTransfers(keepConnection(peer,channel,ticket.lan,ticket))
          return
        }
      }catch{}
      signal.removeEventListener('abort',close)
      peer.close()
      const fallback=quick&&shortened&&negotiated
      if(fallback)quick=false
      await delay(fallback?250:1000,signal)
    }
  }finally{
    clearTimeout(expiry)
    if(recovery===job)cancelRecovery()
  }
}
function keepConnection(pc,first,lan,ticket){
  const link={pc,first,lan,ticket,active:{}}
  function renew(){
    if(ticket){
      ticket.until=Date.now()+resumeTTL
      remember(ticket)
    }
  }
  renew()
  link.renew=setInterval(renew,30000)
  paired=link
  pairing=null
  document.body.classList.add('paired')
  $('connectionState').textContent='Connected'
  $('disconnect').hidden=false
  $('disconnect').textContent='Disconnect'
  $('disconnect').onclick=()=>disconnect(link)
  setMode(offline)
  pc.ondatachannel=({channel})=>{
    if(paired===link&&channel.label==='parcel-trust-v1')return trustChannel(link,channel)
    const task=held.join
    if(paired===link && task?.link===link && task.ready && channel.label==='parcel-resume:'+task.id){
      task.attach(link,channel)
      return
    }
    if(paired!==link || channel.label!=='parcel-next' || link.active.join){
      channel.close()
      return
    }
    transfer(null,null,false,lan,false,false,link,channel)
  }
  pc.onconnectionstatechange=()=>{
    if(paired!==link)return
    if(['closed','failed'].includes(pc.connectionState))disconnect(link,'lost')
    if(pc.connectionState==='disconnected'){
      $('devices').dataset.state='retry'
      $('connectionState').textContent='Reconnecting…'
      clearTimeout(link.grace)
      link.grace=setTimeout(()=>{if(pc.connectionState==='disconnected')disconnect(link,'lost')},15000)
    }else if(pc.connectionState==='connected'){
      $('devices').dataset.state='online'
      $('connectionState').textContent='Connected'
    }
  }
  first.addEventListener('message',event=>{
    if(event.data==='forget-device'&&paired===link&&ticket?.trusted)forgetDevice(ticket.token,true)
    if(event.data==='leave')disconnect(link,'remote')
  })
  first.addEventListener('close',()=>disconnect(link,'lost'),{once:true})
  autoPaused=false
  startTrust(link)
  return link
}
function disconnect(link,reason='manual'){
  if(!link||paired!==link)return
  paired=null
  if(reason==='manual'||reason==='remote')autoPaused=true
  deviceMessage('')
  if(reason!=='lost'||!link.ticket)showDevices()
  clearInterval(link.renew)
  clearTimeout(link.grace)
  const ticket=(reason==='lost'||reason==='reload')&&link.ticket
  if(ticket)ticket.until=Date.now()+resumeTTL
  remember(ticket)
  if(reason==='manual'&&link.first.readyState==='open'){
    try{link.first.send('leave')}catch{}
  }
  document.body.classList.remove('paired')
  $('connectionState').textContent='Disconnected'
  $('disconnect').hidden=true
  $('disconnect').onclick=null
  link.pc.ondatachannel=null
  link.pc.onconnectionstatechange=null
  for(const cancel of Object.values(link.active)){
    if(reason==='lost'&&ticket&&cancel.pause?.())continue
    cancel(Error('Connection interrupted. Send the unfinished file again after pairing.'))
  }
  link.first.close()
  if(reason==='manual')setTimeout(()=>link.pc.close(),400)
  else link.pc.close()
  $('code').value=''
  $('code').setCustomValidity('')
  setMode(offline)
  if(reason==='reload')return
  checkNetwork()
  if(ticket)restoreLink(ticket)
  else if(reason==='manual'||reason==='remote')listenForPeer(link.ticket)
}
window.addEventListener('pagehide',()=>{
  stopListening()
  disconnect(paired,'reload')
  if(recovery){
    const saved=savedTicket()
    cancelRecovery()
    remember(saved)
  }
})
window.addEventListener('pageshow',e=>{if(e.persisted)restoreLink(savedTicket())})
const localSite=privateHost(location.hostname)||location.hostname==='localhost'
if(localSite)document.querySelector('.tip').lastChild.textContent='Offline pairing is active. Open this same local address on both devices and keep both tabs open.'
setupOffline()
async function transfer(items,id,message,lan=localSite,qrOnly=offline && !id,showOffer=!!items,session=null,incoming=null){
  if(recovery?.passive){autoPaused=true;cancelRecovery()}
  if(recovery)return
  if(!session && (paired||pairing)){
    if(pairing)selectDirection(pairing==='join')
    return
  }
  if(!session){
    stopListening()
    pairing=items?'compose':'join'
    showDevices()
  }
  if($('direction') && (!incoming || (!session.active.compose && !files.length && !$('note').value)))selectDirection(!items)
  if(incoming && $('panels').dataset.direction==='send')$('receiveTab').classList.add('unread')
  if(qrOnly)lan=true
  const panel=$(items?'sending':'receiving'), form=items?'compose':'join'
  completed[form]?.()
  if(session)session.active[form]=fail
  const controller=new AbortController()
  let pc,dc,timer,meterTimer,ended=false,writer,playback
  const route=document.createElement('small')
  route.className='route'
  const localError='Local connection failed. Use the same Wi-Fi, allow local network access and avoid guest networks.'
  // Give host-to-host checks a head start. Keep the original ICE credentials
  // and add the other candidates to this same connection if LAN doesn't work.
  async function setPeer(type,sdp){
    if(lan){
      await pc.setRemoteDescription({type,sdp:localDescription(sdp)})
      return
    }
    const lines=sdp.split('\r\n')
    const candidates=lines.filter(line=>line.startsWith('a=candidate:'))
    const deferred=candidates.filter(line=>!nearbyCandidate(line))
    if(!deferred.length || deferred.length===candidates.length || !lines.some(line=>/^a=ice-options:.*\btrickle\b/.test(line))){
      await pc.setRemoteDescription({type,sdp})
      return
    }
    const first=lines.filter(line=>!deferred.includes(line)&&line!=='a=end-of-candidates')
    await pc.setRemoteDescription({type,sdp:first.join('\r\n')})
    return async ()=>{
      // This application negotiates one data channel and no media tracks.
      if(ended || dc?.readyState==='open')return
      for(const line of deferred){
        if(ended || dc?.readyState==='open')return
        await pc.addIceCandidate({candidate:line.slice(2),sdpMLineIndex:0})
      }
      if(!ended)await pc.addIceCandidate(null)
    }
  }
  function allowFallback(resume){
    if(!resume || ended)return
    const delay=setTimeout(()=>resume().catch(fail),1000)
    controller.signal.addEventListener('abort',()=>clearTimeout(delay),{once:true})
  }
  let localRoute=lan
  async function updateRoute(){
    let local=false
    try{
      const stats=await pc.getStats()
      const transport=[...stats.values()].find(s=>s.type==='transport' && s.selectedCandidatePairId)
      const pair=stats.get(transport?.selectedCandidatePairId)
      const remote=stats.get(pair?.remoteCandidateId)
      const here=stats.get(pair?.localCandidateId)
      local=here?.candidateType==='host' && remote?.candidateType==='host' &&
        (privateHost(remote.address||remote.ip)||remote.address?.endsWith('.local'))
    }catch{}
    localRoute=lan||!!local
    route.className='route'+(lan||local?' local':'')
    route.textContent=lan?'Local network only':local?'Local network':'Direct WebRTC'
  }
  const downloads=[]
  if(items)show('sentStatus',false)
  else show('receivedStatus',false)
  show(form,false)
  panel.hidden=false
  function add(tag,value){
    const el=document.createElement(tag)
    el.textContent=value
    panel.append(el)
    return el
  }
  function button(label,action,style='primary'){
    const el=add('button',label)
    el.className=style
    el.onclick=action
    return el
  }
  function reset(){
    if(completed[form]===reset)delete completed[form]
    if(!ended)stop()
    for(const link of downloads)URL.revokeObjectURL(link.href)
    if(!items){
      $('receiveTab').classList.remove('unread')
      $('code').value=''
      $('code').setCustomValidity('')
    }
    panel.replaceChildren()
    panel.hidden=true
    show(form,true)
  }
  function screen(title,description,active=true){
    clearInterval(meterTimer)
    panel.classList.remove('share-code')
    panel.replaceChildren()
    add('h3',title).setAttribute('role','status')
    if(description)add('p',description)
    for(const link of downloads)panel.append(link)
    if(route.textContent)panel.append(route)
    if(active)button('Cancel',reset,'secondary')
  }
  function stop(){
    releaseTask(form,fail)
    ended=true
    clearInterval(meterTimer)
    clearTimeout(timer)
    playback?.abort()
    controller.abort()
    if(session){
      delete session.active[form]
      if(dc===session.first)disconnect(session)
      else dc?.close()
    }else{
      pairing=null
      showDevices()
      pc?.close()
    }
    writer?.abort().catch(()=>{})
  }
  function fail(err){
    if(ended)return
    stop()
    screen('Transfer stopped',err?.message||(lan?localError:null)||'The other device disconnected. Get a new code and try again.',false)
    completed[form]=reset
    button('Start over',reset)
  }
  function timeout(){
    timer=setTimeout(()=>fail(Error(lan?localError:'Could not connect directly. Try the same Wi-Fi network and a new code.')),35000)
  }
  async function post(path,data){
    let r
    const request=new AbortController()
    controller.signal.addEventListener('abort',()=>request.abort(),{once:true})
    const limit=path==='create'?setTimeout(()=>request.abort(),7000):null
    try{r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:request.signal})}
    catch(err){
      if(!ended && isSecureContext && path!=='answer' && !localSite){
        setMode(true)
        throw Error('Pairing server unreachable. Start over to pair with offline QR.')
      }
      throw err
    }
    finally{clearTimeout(limit)}
    if(ended)throw Error('Transfer cancelled.')
    if(r.status===429)throw Error('Too many incorrect codes. Wait a minute and try again.')
    if(r.status===503)throw Error('Server busy. Try again in a minute.')
    if(!r.ok)throw Error('Code unavailable. Check it or ask for a new one.')
    return r
  }
  async function describe(description){
    const hosts=new Set()
    if(qrOnly)pc.onicecandidate=({candidate})=>{
      if(candidate?.candidate && nearbyCandidate('a='+candidate.candidate))hosts.add('a='+candidate.candidate)
    }
    await pc.setLocalDescription(description)
    if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
      const wait=setTimeout(resolve,qrOnly?8000:3000)
      pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(wait);resolve()}}
    })
    const sdp=pc.localDescription.sdp
    if(qrOnly){
      pc.onicecandidate=null
      for(const line of sdp.split('\r\n'))if(line.startsWith('a=candidate:')&&nearbyCandidate(line))hosts.add(line)
      const udp=[...hosts].filter(line=>line.split(/\s+/)[2].toLowerCase()==='udp')
      if(!udp.length)throw new MissingLocalAddress()
      return sdp.split('\r\n').filter(line=>line&&!line.startsWith('a=candidate:')&&line!=='a=end-of-candidates')
        .concat(udp,'').join('\r\n')
    }
    return lan?localDescription(sdp):sdp
  }
  function copy(value){
    const btn=button('Copy',async()=>{
      try{await navigator.clipboard.writeText(value);btn.textContent='Copied!'}
      catch{
        const target=panel.querySelector('input,textarea')
        if(target){target.select();btn.textContent='Selected'}
      }
    })
    return btn
  }
  window.addEventListener('pagehide',stop,{signal:controller.signal})
  function channel(c){
    dc=c
    c.binaryType='arraybuffer'
    let index=0,info,offset,chunks,ack=0,started,totalBytes=0,totalTime=0,paused=false
    const send=obj=>{
      if(paused||ended)return
      if(c.readyState!=='open'){
        if(session && session.first.readyState!=='open')disconnect(session,'lost')
        return
      }
      c.send(JSON.stringify(obj))
    }
    const nonce=sessionNonce()
    function retain(other){
      if(session || ended || paired)return
      const ticket=typeof other==='string'&&/^[0-9a-f]{32}$/.test(other)
        ? {token:items?nonce+other:other+nonce,caller:!!items,lan}:null
      session=keepConnection(pc,c,lan,ticket)
      session.active[form]=fail
    }
    function finishBatch(){
      ended=true
      clearInterval(meterTimer)
      controller.abort()
      c.onmessage=c.onopen=c.onclose=null
      if(session)delete session.active[form]
      if(items){
        if(message)$('note').value=''
        else{
          files=[]
          updatePicker()
        }
        reset()
        const status=$('sentStatus')
        status.textContent='✓ Sent · '+bytes(totalBytes)+' · '+bytes(totalBytes*1000/totalTime)+'/s avg'
        status.hidden=false
        clearTimeout(sentTimer)
        sentTimer=setTimeout(()=>{status.hidden=true},6000)
      }else{
        completed[form]=reset
        if(c!==session.first)c.close()
      }
    }
    const offer=()=>{
      const file=items[index]
      send({name:file.name,size:file.size,message:!!message,last:index===items.length-1,repeat:true,nonce,fileNo:index})
      screen('Connected','Preparing '+file.name)
    }
    function opened(){
      c.onopen=null
      if(ended)return
      playback?.abort()
      clearTimeout(timer)
      route.textContent=lan?'Local network only':'Direct WebRTC'
      updateRoute()
      const ice=pc.sctp?.transport?.iceTransport
      ice?.addEventListener('selectedcandidatepairchange',updateRoute,{signal:controller.signal})
      if(items)offer()
      else screen('Connected','Preparing transfer…')
    }
    c.onopen=opened
    if(c.readyState==='open')opened()
    function begin(file,position=null){
      offset=ack=position??0
      const title=items?'Sending':'Receiving'
      screen(position===null?title:title+' · Resumed',file.name,false)
      const meter=add('div','')
      meter.className='meter'
      const percent=add('strong','')
      const speed=add('span','')
      const bar=add('progress','')
      bar.setAttribute('aria-label','File transfer progress')
      bar.max=file.size||1
      const amount=add('small','')
      meter.append(percent,speed,bar,amount)
      button('Cancel',reset,'secondary')
      if(position===null)started=performance.now()
      const samples=[[performance.now(),offset]]
      function refresh(){
        const now=performance.now()
        const count=items?ack:offset
        samples.push([now,count])
        while(samples.length>2 && samples[1][0]<=now-2000)samples.shift()
        const [time,previous]=samples[0]
        const rate=(count-previous)*1000/Math.max(1,now-time)
        bar.value=count
        percent.textContent=(Math.floor(count*1000/bar.max)/10)+'%'
        speed.textContent=bytes(rate)+'/s'
        amount.textContent=bytes(count)+' of '+bytes(file.size)+(items?' sent':' received')
      }
      refresh()
      meterTimer=setInterval(refresh,250)
    }
    function finishFile(size){
      clearInterval(meterTimer)
      totalBytes+=size
      totalTime+=Math.max(1,performance.now()-started)
    }
    function summary(){
      const avg=bytes(totalBytes*1000/totalTime)
      add('p','100% · '+bytes(totalBytes)+(items?' sent':' received')+' · '+avg+'/s average').className='summary'
    }
    // Read in batches, but respect the negotiated WebRTC message size.
    const MiB=1024*1024
    const writeBatch=MiB
    const readBatch=2*MiB
    let pumping=false
    const windowBytes=8*MiB
    function waitForDrain(pipe){
      return new Promise((resolve,reject)=>{
        function cleanup(){
          pipe.removeEventListener('bufferedamountlow',resume)
          pipe.removeEventListener('close',closed)
          controller.signal.removeEventListener('abort',closed)
        }
        function resume(){cleanup();resolve()}
        function closed(){cleanup();reject(Error('Transfer stopped.'))}
        pipe.addEventListener('bufferedamountlow',resume)
        pipe.addEventListener('close',closed)
        controller.signal.addEventListener('abort',closed)
      })
    }
    async function pump(){
      // Keep one reader active. ACKs can advance the window while it waits
      // for disk or channel capacity, without queuing duplicate reads.
      if(pumping || ended || paused)return
      const pipe=c
      const stale=()=>ended||paused||c!==pipe||pipe.readyState!=='open'
      pumping=true
      try{
        const file=items[index]
        const packet=Math.min(localRoute?256*1024:65536,pc.sctp?.maxMessageSize||16384)
        // Overlap one local disk read with channel drain, within the ACK window.
        let pending
        while(!stale() && offset<file.size){
          const end=Math.min(file.size,offset+readBatch)
          if(end>ack+windowBytes)return
          const batch=await (pending||file.slice(offset,end).arrayBuffer())
          if(stale())return
          if(!batch||batch.byteLength!==end-offset)throw Error('The selected file could not be read.')
          const next=Math.min(file.size,end+readBatch)
          pending=localRoute && end<next && next<=ack+windowBytes
            ? file.slice(end,next).arrayBuffer().catch(()=>null) : null
          for(let i=0;i<batch.byteLength;i+=packet){
            if(stale())return
            if(c.bufferedAmount>=2*MiB)await waitForDrain(pipe)
            if(stale())return
            const chunk=new Uint8Array(batch,i,Math.min(packet,batch.byteLength-i))
            c.send(chunk)
            offset+=chunk.byteLength
          }
        }
        if(!stale())send({end:true})
      }catch(err){
        if(!stale())throw err
      }finally{if(c===pipe)pumping=false}
    }
    async function accept(stream=false){
      if(state!=='pending')return
      state='choosing'
      try{
        if(stream){
          const handle=await showSaveFilePicker({suggestedName:info.name.replace(/[\\/:*?"<>|]/g,'_')})
          if(ended)return
          writer=await handle.createWritable()
          if(ended)return writer.abort()
        }
        chunks=[]
        state='data'
        begin(info)
        if(info.repeat===true)retain(info.nonce)
        send({ready:true,repeat:!!session,nonce})
      }catch(err){if(err.name==='AbortError')state='pending';else fail(err)}
    }
    let state=items?'ready':'offer'
    async function handle(data){
      if(ended)return
      if(typeof data!=='string'){
        if(items||state!=='data'||offset+data.byteLength>info.size)throw Error('Unexpected file data.')
        chunks.push(data)
        offset+=data.byteLength
        if(offset-ack>=writeBatch || offset===info.size){
          if(writer){
            await writer.write(new Blob(chunks))
            chunks=[]
          }
          ack=offset
          if(ack<info.size)send({ack})
        }
        return
      }
      const m=JSON.parse(data)
      if(items){
        if(state==='resuming'&&Number.isSafeInteger(m.resumeAt)&&m.resumeAt>=ack&&m.resumeAt<=offset){
          state='sending'
          begin(items[index],m.resumeAt)
          pump().catch(fail)
        }else if(state==='ready'&&m.ready){
          if(m.repeat===true)retain(m.nonce)
          state='sending'
          begin(items[index])
          pump().catch(fail)
        }else if(state==='sending'&&Number.isSafeInteger(m.ack)&&m.ack>ack&&m.ack<=offset){
          ack=m.ack
          if(offset<items[index].size)pump().catch(fail)
        }else if(state==='sending'&&m.saved&&offset===items[index].size){
          finishFile(items[index].size)
          if(++index===items.length){
            send({done:true})
            finishBatch()
            if(!session){
              pairing=null
              showDevices()
              c.onclose=()=>pc.close()
            }
          }
          else {state='ready';offer()}
        }else throw Error('Unexpected response.')
      }else if(state==='offer'&&typeof m.name==='string'&&Number.isSafeInteger(m.size)&&m.size>=0){
        info=m
        state='pending'
        // Keep large transfers out of RAM when direct disk writes are available.
        if(!m.message && m.size>=64*1024*1024 && window.showSaveFilePicker){
          screen('Choose a save location',m.name+' · '+bytes(m.size))
          button('Save file',()=>accept(true))
        }else await accept()
      }else if(state==='data'&&m.end&&offset===info.size){
        state='saving'
        const buffered=!writer
        if(writer){await writer.close();writer=null}
        finishFile(info.size)
        state=info.last?'done':'offer'
        const saved=()=>send({saved:true})
        if(buffered){
          const blob=new Blob(chunks,{type:'application/octet-stream'})
          chunks=[]
          if(info.message){
            const value=await blob.text()
            screen('Text received','',false)
            const received=add('textarea',value)
            received.readOnly=true
            received.setAttribute('aria-label','Received text')
            copy(value)
            saved()
          }else{
            screen('File received','If the download did not start, use the link below.',false)
            const a=add('a','Download '+info.name)
            a.href=URL.createObjectURL(blob)
            a.download=info.name
            a.style.display='block'
            downloads.push(a)
            a.click()
            saved()
          }
        }else{
          screen('File saved',info.name,false)
          saved()
        }
      }else if(state==='done'&&m.done){
        if(session)finishBatch()
        else stop()
        if(info.message){
          summary()
          button('Close text',reset,'secondary')
        }else{
          const unread=$('receiveTab').classList.contains('unread')
          const links=downloads.splice(0)
          reset()
          showReceipt(links,totalBytes,totalTime)
          if(unread)$('receiveTab').classList.add('unread')
        }
      }else throw Error('Incomplete or invalid transfer.')
    }
    let queue=Promise.resolve()
    function wire(pipe){
      pipe.binaryType='arraybuffer'
      pipe.bufferedAmountLowThreshold=MiB
      pipe.onmessage=e=>{
        queue=queue.then(()=>{
          if(!paused && c===pipe)return handle(e.data)
        }).catch(fail)
      }
      pipe.onclose=()=>{
        if(ended||paused||pipe!==c)return
        if(session && (pipe===session.first||session.first.readyState!=='open'||['closed','failed','disconnected'].includes(pc.connectionState))){
          disconnect(session,'lost')
        }else{
          // A secondary channel may close just before the control channel.
          setTimeout(()=>{if(!ended&&!paused&&pipe===c)fail()},250)
        }
      }
    }
    fail.pause=()=>{
      if(ended||!session?.ticket||!['sending','data','resuming'].includes(state))return false
      const id=items?nonce+'-'+index:info.nonce+'-'+info.fileNo
      if(!/^[a-f0-9]{32}-[0-9]+$/.test(id))return false
      releaseTask(form,fail)
      paused=true
      pumping=false
      clearInterval(meterTimer)
      clearTimeout(timer)
      c.onmessage=c.onclose=c.onopen=null
      const saved=items?ack:offset
      screen('Transfer paused',bytes(saved)+' confirmed · Waiting to reconnect…',false)
      const task=held[form]={id,form,token:session.ticket.token,fail,attach,ready:false}
      queue.then(()=>{task.ready=true})
      return true
    }
    function attach(link,pipe){
      if(held[form]?.fail!==fail||ended||!paused){pipe.close();return}
      releaseTask(form,fail)
      session=link
      session.active[form]=fail
      pc=link.pc
      dc=c=pipe
      paused=false
      if(items)state='resuming'
      wire(pipe)
      updateRoute()
      if(!items){
        const ready=()=>{
          if(ended||paused||c!==pipe)return
          pipe.onopen=null
          begin(info,offset)
          send({resumeAt:offset})
        }
        pipe.onopen=ready
        if(pipe.readyState==='open')ready()
      }
    }
    wire(c)
  }
  function newPeer(){
    const peer=new RTCPeerConnection({iceCandidatePoolSize:lan?0:1,iceServers:lan?[]:[{urls:'stun:stun.l.google.com:19302'}]})
    peer.onconnectionstatechange=()=>{
      if(peer!==pc)return
      if(peer.connectionState==='failed')fail()
      if(peer.connectionState==='disconnected'){
        setTimeout(()=>{if(peer===pc&&peer.connectionState==='disconnected')fail()},7000)
      }
    }
    return peer
  }
  // Keep the scanned offer while recreating ICE after the phone changes network.
  async function localPair(offer){
    for(let attempt=0;!ended;attempt++){
      screen('Checking Wi-Fi…',attempt?'Trying your local network again.':'Both devices need the same Wi-Fi or hotspot.')
      pc=newPeer()
      try{
        if(offer){
          pc.ondatachannel=e=>channel(e.channel)
          await setPeer('offer',offer.sdp)
          return await describe(await pc.createAnswer())
        }
        channel(pc.createDataChannel('parcel'))
        return await describe(await pc.createOffer())
      }catch(err){
        if(ended)return
        if(!(err instanceof MissingLocalAddress))throw err
        pc.onconnectionstatechange=null
        if(dc)dc.onclose=null
        pc.close()
        if(!attempt){
          await new Promise(resolve=>setTimeout(resolve,1200))
          continue
        }
        screen('Wi-Fi address unavailable',offer?'QR scanned. Keep the other screen open.':'Your browser could not find a local Wi-Fi address.',false)
        add('p','Connect both devices to the same Wi-Fi. If the phone is hosting the hotspot, try joining a laptop hotspot or router instead. Stay connected even without internet.')
        add('p','Allow local network access if prompted. If the laptop changes networks, create a fresh QR and scan again.')
        await new Promise(resolve=>{
          function resume(){
            controller.signal.removeEventListener('abort',resume)
            resolve()
          }
          controller.signal.addEventListener('abort',resume,{once:true})
          button('Check Wi-Fi again',resume)
          button('Cancel',reset,'secondary')
        })
      }
    }
  }
  try{
    if(session){
      pc=session.pc
      screen('Connected','Preparing transfer…')
      channel(incoming||pc.createDataChannel('parcel-next'))
      return
    }
    screen(items?'Creating code…':'Connecting…','Keep this page open.')
    if(qrOnly){
      const scan=async(kind,token)=>{
        const promise=scanQR(panel,kind,token,controller.signal)
        button('Cancel',reset,'secondary')
        return promise
      }
      timer=setTimeout(()=>fail(Error('Offline QR expired. Start again on both devices.')),300000)
      if(showOffer){
        const hex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('')
        const token=hex(8),secret=hex(16)
        const sdp=await localPair()
        if(ended)return
        const data=packQR(sdp,items?'O':'R',token,secret)
        screen('Scan this QR with your phone',items?'On your phone, choose Scan offline QR under Receive.':'On your phone, select files or text and tap Scan to send.',false)
        drawQR(add('canvas',''),data)
        const hint=add('p','')
        hint.setAttribute('role','status')
        let stopMic,connecting=false,attempt=0
        async function connect(answer){
          if(ended||connecting)return
          connecting=true
          stopMic?.()
          screen('Connecting…','Keep both devices on the same Wi-Fi.')
          clearTimeout(timer)
          timeout()
          try{await setPeer('answer',answer.sdp)}catch(err){fail(err)}
        }
        const micButton=button('Listen for sound',toggleListening)
        function toggleListening(){
          if(stopMic){
            attempt++
            stopMic()
            update('Mic off. Listen again or scan the reply QR.',false)
            return
          }
          update('Allow the mic for local pairing. Listening stops after 45 seconds.',true)
          const current=++attempt
          stopMic=listenForReply(secret,token,controller.signal,
            answer=>current===attempt&&connect(answer),
            (text,active)=>{if(current===attempt)update(text,active)})
        }
        function update(text,listening){
          hint.textContent=text
          micButton.textContent=listening?'Stop listening':'Listen for sound'
          if(!listening)stopMic=null
        }
        toggleListening()
        button('Scan reply QR',async()=>{
          attempt++
          stopMic?.()
          try{
            screen('Scan the reply','Point this camera at the phone’s reply QR.',false)
            await connect(await scan('A',token))
          }catch(err){fail(err)}
        },'scan-link')
        button('Cancel',reset,'secondary')
      }else{
        const speaker=prepareSpeaker(controller.signal)
        screen('Scan offline QR',items?'Scan the receiving laptop’s QR to send your selection.':'Scan the sending device’s QR.',false)
        add('p','Pairing sound plays automatically after scanning. Hold the phone near the laptop mic at moderate volume.')
        const offer=await scan(items?'R':'O')
        if(ended)return
        const sdp=await localPair(offer)
        if(ended)return
        const data=packQR(sdp,'A',offer.session)
        screen('Send the pairing reply','',false)
        if(offer.secret){
          const hint=add('p','Starting the pairing sound…')
          playback=new AbortController()
          const play=button('Play pairing sound',()=>playReply(data,offer,playback.signal,play,hint))
          playReply(data,offer,playback.signal,play,hint,speaker)
        }else speaker?.close().catch(()=>{})
        add('p','Backup · On the other device, tap Scan reply QR and scan this code.')
        drawQR(add('canvas',''),data)
        button('Cancel',reset,'secondary')
      }
      return
    }
    pc=newPeer()
    if(items){
      pc.ondatachannel=e=>channel(e.channel)
      const reader=(await post('create',{lan})).body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer='',key
      while(!ended){
        const part=await reader.read()
        if(ended)return
        if(part.done)throw Error('The code expired. Generate a new one.')
        buffer+=part.value
        const lines=buffer.split('\n')
        buffer=lines.pop()
        for(const line of lines.filter(Boolean)){
          const m=JSON.parse(line)
          if(m.id){
            id=m.id;key=m.key
            screen(lan?'Local network code':'Your share code','Expires in 5 minutes. Share only with someone you trust.',false)
            panel.classList.add('share-code')
            const row=add('div','')
            row.className='code-row'
            const input=add('input','')
            input.readOnly=true
            input.value=id
            input.setAttribute('aria-label','Your 4-digit share code')
            const copyCode=copy(input.value)
            row.append(input,copyCode)
            const qr=new QRCode(-1,0)
            qr.addData(location.origin+location.pathname+'#'+id)
            qr.make()
            const canvas=add('canvas','')
            canvas.setAttribute('aria-label','Scan to receive')
            canvas.width=canvas.height=(qr.moduleCount+8)*5
            const ctx=canvas.getContext('2d')
            ctx.fillStyle='white'
            ctx.fillRect(0,0,canvas.width,canvas.height)
            ctx.fillStyle='#191831'
            qr.modules.forEach((row,y)=>row.forEach((dark,x)=>{
              if(dark)ctx.fillRect((x+4)*5,(y+4)*5,5,5)
            }))
            add('p',['localhost','127.0.0.1'].includes(location.hostname)?
              'Local preview only. For phone scanning, run Start-LAN.cmd and open the Wi-Fi address before creating a code.':
              'Scan to pair and share in both directions.')
            const actions=add('div','')
            actions.className='pair-actions'
            if(!lan)actions.append(button('Create offline QR',()=>{
              stop()
              transfer(items,null,message,true,true)
            },'scan-link'))
            actions.append(button('Cancel',reset,'secondary'))
          }else{
            timeout()
            screen('Connecting…','Keep this page open.')
            const resume=await setPeer('offer',m.sdp)
            await post('answer',{id,key,sdp:await describe(await pc.createAnswer())})
            allowFallback(resume)
            return
          }
        }
      }
    }else{
      timeout()
      channel(pc.createDataChannel('parcel'))
      const answer=await (await post('join',{id,lan,sdp:await describe(await pc.createOffer())})).json()
      if(answer.lan && !lan){
        stop()
        return transfer(null,id,false,true)
      }
      allowFallback(await setPeer('answer',answer.sdp))
    }
  }catch(err){
    if(!ended && items && !qrOnly && offline && !id){
      stop()
      return transfer(items,null,message,true,true)
    }
    fail(err)
  }
}
function receiveLink(){
  const link=/^#(lan-)?([0-9]{4})$/.exec(location.hash)
  if(!link || paired || pairing || $('join').hidden)return
  $('code').value=link[2]
  $('code').setCustomValidity('')
  history.replaceState(null,'',location.pathname)
  transfer(null,link[2],false,!!link[1]||localSite)
  $('receiving').scrollIntoView({block:'center'})
}
window.addEventListener('hashchange',receiveLink)
const previous=performance.getEntriesByType('navigation')[0]?.type==='reload'&&!location.hash?savedTicket():null
initDevices()
if(previous)restoreLink(previous)
else {
  remember(null)
  if(location.hash.startsWith('#share-'))takeShare()
  else receiveLink()
  autoConnect()
}
