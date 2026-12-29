// Only a mutual choice on an established WebRTC connection creates a saved pair.
// The pairing service sees a room id and signed SDP, never the signing secret.
const deviceStore='airparcel-devices-v1'
let autoTimer, autoPaused=false
function savedDevices(){
  try{
    const list=JSON.parse(localStorage.getItem(deviceStore)||'[]')
    return list.filter(d=>/^[a-f0-9]{64}$/.test(d.token)&&/^[a-f0-9]{64}$/.test(d.secret)&&typeof d.name==='string')
  }catch{return []}
}
function savedDevice(token){return savedDevices().find(d=>d.token===token)}
function writeDevices(list){
  try{
    localStorage.setItem(deviceStore,JSON.stringify(list))
    return true
  }catch{
    deviceMessage('Could not update saved devices. Check browser storage.')
    return false
  }
}
function deviceMessage(message){
  $('deviceMessage').textContent=message
  $('deviceMessage').hidden=!message
}
// After Disconnect, stay idle until the saved peer explicitly starts a handshake.
// A notification only wakes the usual authenticated SDP exchange.
let listener
function stopListening(){
  listener?.abort()
  listener=null
}
async function listenForPeer(ticket){
  stopListening()
  if(!ticket?.trusted||!savedDevice(ticket.token))return
  const job=listener=new AbortController()
  const {signal}=job
  const {token,caller}=ticket
  job.token=token
  const body=JSON.stringify({token,step:'listen',side:caller?'offer':'wait'})
  while(!signal.aborted&&!paired&&!pairing&&!recovery&&savedDevice(token)){
    let backoff=3000
    if(navigator.onLine||localSite){
      try{
        const response=await fetch('resume',{method:'POST',signal,headers:{'Content-Type':'application/json'},body})
        if(response.ok){
          const {requested}=await response.json()
          if(signal.aborted)return
          const device=savedDevice(token)
          if(requested&&device&&!paired&&!pairing&&!recovery){
            reconnectDevice(device)
            return
          }
          backoff=250
        }
      }catch{}
    }
    await delay(backoff,signal)
  }
}
function reconnectDevice(device){
  if(paired||pairing||recovery&&!recovery.passive||!savedDevice(device.token))return
  if(recovery)cancelRecovery()
  autoPaused=false
  const {token,caller,lan}=device
  restoreLink({token,caller,lan,trusted:true,until:Date.now()+resumeTTL})
}
function forgetDevice(token,remote=false){
  if(!writeDevices(savedDevices().filter(d=>d.token!==token)))return
  if(listener?.token===token)stopListening()
  if(savedTicket()?.token===token)remember(null)
  if(recovery?.token===token)cancelRecovery()
  if(paired?.ticket?.token===token){
    if(!remote && paired.first.readyState==='open')paired.first.send('forget-device')
    disconnect(paired,remote?'remote':'manual')
  }
  autoPaused=true
  deviceMessage('Device forgotten. Pair again with a new code to share.')
  showDevices()
}
function showDevices(){
  const list=savedDevices()
  const link=paired
  const button=$('trust')
  button.hidden=!link?.ticket||!crypto.subtle||!!savedDevice(link.ticket.token)
  $('invite').hidden=!link?.invited||!!link.choice||button.hidden
  button.disabled=!!link?.choice
  button.textContent=link?.choice?'Request sent':link?.invited?'Accept & remember':'Remember device'
  const menu=$('devices')
  menu.hidden=!list.length&&!link&&!recovery
  if(menu.hidden)menu.open=false
  else if((link||recovery)&&matchMedia('(max-width:740px)').matches)menu.open=true
  $('connection').hidden=!link&&!recovery
  menu.dataset.state=recovery?'retry':link?'online':'offline'
  if(!link&&!recovery)$('connectionState').textContent='Disconnected'
  $('deviceRows').replaceChildren()
  for(const device of list){
    const row=document.createElement('div')
    const label=document.createElement('strong')
    label.textContent=device.name
    const connect=document.createElement('button')
    const current=link?.ticket?.token===device.token
    const trying=recovery?.token===device.token
    connect.textContent=current?'Connected':trying?'Connecting…':'Connect'
    connect.disabled=!!link||!!pairing||!!(recovery&&!recovery.passive)||trying
    connect.onclick=()=>reconnectDevice(device)
    const forget=document.createElement('button')
    forget.textContent='Forget'
    forget.onclick=()=>{
      if(confirm('Forget '+device.name+' and stop reconnecting to it?'))forgetDevice(device.token)
    }
    row.append(label,connect,forget)
    $('deviceRows').append(row)
  }
}
function trustChannel(link,channel){
  if(link.trustChannel||!link.ticket||link.ticket.trusted||!crypto.subtle)return channel.close()
  link.trustChannel=channel
  channel.onopen=()=>{if(link.choice)channel.send(link.choice)}
  channel.onmessage=e=>{
    if(paired!==link||link.ticket.trusted)return
    if(e.data==='decline'&&link.choice){
      link.choice=null
      deviceMessage('Request declined. You can still send files.')
      showDevices()
      return
    }
    if(typeof e.data!=='string'||link.invited||!/^[a-f0-9]{32}$/.test(e.data))return
    link.invited=e.data
    finishTrust(link)
  }
  channel.onclose=()=>{
    if(paired===link&&!link.ticket.trusted){
      link.choice=link.invited=link.trustChannel=null
      showDevices()
    }
  }
}
function finishTrust(link){
  if(link.choice&&link.invited&&!link.ticket.trusted){
    const {token,caller,lan}=link.ticket
    const secret=caller?link.choice+link.invited:link.invited+link.choice
    const saved={token,caller,lan,secret,name:link.deviceName}
    if(writeDevices([saved,...savedDevices().filter(d=>d.token!==token)])){
      link.ticket.trusted=true
      remember(link.ticket)
      deviceMessage('Saved for automatic reconnect.')
      $('connectionState').textContent='Connected to '+saved.name
      $('devices').open=matchMedia('(max-width:740px)').matches
    }
  }
  showDevices()
}
function requestTrust(){
  const link=paired
  if(!link?.ticket||link.choice||link.ticket.trusted)return
  const name=prompt('Name the other device. Only trust a private device you control. Both browsers will reconnect and accept files automatically when Airparcel is open.','My device')
  if(!name?.trim()||paired!==link)return
  link.deviceName=name.trim().slice(0,50)
  link.choice=sessionNonce()
  if(link.trustChannel?.readyState==='open')link.trustChannel.send(link.choice)
  deviceMessage('On the other device, tap “Accept & remember” and confirm the name.')
  finishTrust(link)
}
function startTrust(link){
  deviceMessage('')
  if(link.ticket?.trusted){
    const device=savedDevice(link.ticket.token)
    if(device){
      writeDevices([device,...savedDevices().filter(d=>d.token!==device.token)])
      $('connectionState').textContent='Connected to '+device.name
    }
  }else if(link.ticket?.caller&&crypto.subtle){
    const channel=link.pc.createDataChannel('parcel-trust-v1')
    trustChannel(link,channel)
  }
  showDevices()
}
async function trustedDescription(ticket,type,sdp,verify=false){
  if(!ticket.trusted)return sdp
  const record=savedDevice(ticket.token)
  if(!record)throw Error('Pairing removed')
  const enc=new TextEncoder()
  const key=await crypto.subtle.importKey('raw',enc.encode(record.secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
  const marker='\na=airparcel-proof:'
  const at=sdp.lastIndexOf(marker)
  const plain=verify?sdp.slice(0,at):sdp
  const payload=enc.encode(ticket.token+'|'+type+'|'+plain)
  if(!verify){
    const signature=await crypto.subtle.sign('HMAC',key,payload)
    return sdp+marker+btoa(String.fromCharCode(...new Uint8Array(signature)))
  }
  if(at<0)throw Error('Missing device proof')
  const signature=Uint8Array.from(atob(sdp.slice(at+marker.length)),c=>c.charCodeAt(0))
  if(!await crypto.subtle.verify('HMAC',key,signature,payload))throw Error('Unknown device')
  return plain
}
function autoConnect(){
  clearTimeout(autoTimer)
  const last=savedDevices()[0]
  if(!last||autoPaused||paired||pairing||recovery||location.hash||document.hidden||offline&&!localSite)return
  reconnectDevice(last)
}
function initDevices(){
  $('trust').onclick=requestTrust
  $('acceptTrust').onclick=requestTrust
  $('skipTrust').onclick=()=>{
    if(!paired?.invited||paired.choice)return
    if(paired.trustChannel?.readyState==='open')paired.trustChannel.send('decline')
    paired.invited=null
    showDevices()
  }
  showDevices()
  addEventListener('storage',event=>{
    if(event.key!==null&&event.key!==deviceStore)return
    if(listener&&!savedDevice(listener.token))stopListening()
    if(paired?.ticket?.trusted&&!savedDevice(paired.ticket.token))disconnect(paired)
    if(recovery?.trusted&&!savedDevice(recovery.token))cancelRecovery()
    showDevices()
  })
  addEventListener('online',()=>setTimeout(autoConnect,1200))
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)autoConnect()})
}

function setupMobileInstall(){
  if(!/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)&&!navigator.userAgentData?.mobile)return
  const button=document.getElementById('installApp')
  const hint=document.getElementById('installHint')
  const standalone=matchMedia('(display-mode: standalone)')
  const key='airparcel-installed'
  let pending,installed=false
  try{installed=localStorage.getItem(key)==='yes'}catch{}
  if(navigator.standalone||standalone.matches)installed=true
  if(/iPhone|iPad|iPod/i.test(navigator.userAgent)){
    hint.textContent='In Safari, tap Share → Add to Home Screen to install Airparcel.'
  }
  function render(){
    button.hidden=installed||!pending
    hint.hidden=installed||!!pending
  }
  function complete(){
    pending=null
    installed=true
    try{localStorage.setItem(key,'yes')}catch{}
    render()
  }
  window.addEventListener('appinstalled',complete)
  window.addEventListener('storage',event=>{
    if(event.key===key&&event.newValue==='yes')complete()
  })
  standalone.addEventListener?.('change',()=>{if(standalone.matches)complete()})
  window.addEventListener('beforeinstallprompt',event=>{
    if(standalone.matches||navigator.standalone||typeof event.prompt!=='function')return
    event.preventDefault()
    // A fresh browser offer also covers reinstalling after an uninstall.
    installed=false
    pending=event
    render()
  })
  button.onclick=async()=>{
    const offer=pending
    if(!offer)return
    pending=null
    button.disabled=true
    try{
      await offer.prompt()
      if((await offer.userChoice).outcome==='accepted')complete()
    }catch{
      // The browser can withdraw the offer. Keep manual instructions available.
    }finally{
      button.disabled=false
      render()
    }
  }
  render()
}
setupMobileInstall()

async function takeShare(){
  const id=location.hash.slice(7)
  history.replaceState(null,'',location.pathname)
  const status=$('shareStatus')
  status.hidden=false
  status.textContent='Opening shared items…'
  const channel=new MessageChannel()
  try{
    const item=await new Promise((resolve,reject)=>{
      const timer=setTimeout(reject,8000)
      channel.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data)}
      navigator.serviceWorker.controller.postMessage({type:'take-share',id},[channel.port2])
    })
    if(!item?.files?.length&&!item?.text)throw Error()
    selectDirection(false)
    selectText(!item.files.length)
    if(item.files.length)select(item.files)
    else $('note').value=item.text
    status.textContent='Ready to share. Check the receiving device before sending.'
    $('generate').addEventListener('click',()=>{status.hidden=true},{once:true})
  }catch{
    status.textContent='Could not open the share. Share again or choose the files below.'
  }finally{channel.port1.close()}
}
