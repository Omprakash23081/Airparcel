const $=id=>document.getElementById(id)
const show=(id,visible)=>$(id).hidden=!visible
const bytes=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB'
$('help').onclick=()=>document.querySelector('dialog').showModal()
$('close').onclick=()=>document.querySelector('dialog').close()
let files=[], textMode=false
function selectText(on){
  textMode=on
  $('files').setAttribute('aria-pressed',!on)
  $('textTab').setAttribute('aria-pressed',on)
  show('note',on)
  show('drop',!on)
  if(on)$('note').focus()
}
$('files').onclick=()=>selectText(false)
$('textTab').onclick=()=>selectText(true)
function select(list){
  if(!list.length)return
  files=Array.from(list)
  $('choose').textContent=files.length===1?files[0].name:files.length+' files selected'
  $('detail').textContent=bytes(files.reduce((n,f)=>n+f.size,0))+' · Click to change'
}
$('drop').onclick=()=>$('picker').click()
$('picker').onchange=e=>select(e.target.files)
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over')}
$('drop').ondragleave=()=>$('drop').classList.remove('over')
$('drop').ondrop=e=>{e.preventDefault();$('drop').ondragleave();select(e.dataTransfer.files)}
$('generate').onclick=()=>{
  if(!textMode&&!files.length)return $('picker').click()
  if(textMode&&!$('note').value)return $('note').focus()
  transfer(textMode?[new File([$('note').value],'message.txt')]:files,null,textMode)
}
$('join').onsubmit=e=>{
  e.preventDefault()
  const id=$('code').value.trim()
  if(!/^[0-9]{4}$/.test(id))return $('code').reportValidity()
  transfer(null,id)
}
$('code').oninput=()=>{
  $('code').setCustomValidity(/^[0-9]{4}$/.test($('code').value.trim())?'':'Enter the 4-digit code.')
}
async function transfer(items,id,message){
  const panel=$(items?'sending':'receiving'), form=items?'compose':'join'
  const controller=new AbortController()
  let pc,dc,timer,ended=false,writer,url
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
    stop()
    if(url)URL.revokeObjectURL(url)
    panel.replaceChildren()
    panel.hidden=true
    show(form,true)
  }
  function screen(title,description,active=true){
    panel.replaceChildren()
    add('h3',title)
    if(description)add('p',description)
    if(active)button('Cancel',reset,'secondary')
  }
  function stop(){
    ended=true
    clearTimeout(timer)
    controller.abort()
    pc?.close()
    writer?.abort().catch(()=>{})
  }
  function fail(err){
    if(ended)return
    stop()
    screen('Transfer stopped',err?.message||'The other device disconnected. Get a new code and try again.',false)
    button('Start over',reset)
  }
  function timeout(){
    timer=setTimeout(()=>fail(Error('Could not connect directly. Try the same Wi-Fi network and a new code.')),35000)
  }
  async function post(path,data){
    const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:controller.signal})
    if(r.status===429)throw Error('Too many incorrect codes. Wait a minute and try again.')
    if(r.status===503)throw Error('Server busy. Try again in a minute.')
    if(!r.ok)throw Error('Code unavailable. Check it or ask for a new one.')
    return r
  }
  async function describe(description){
    await pc.setLocalDescription(description)
    if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
      const wait=setTimeout(resolve,3000)
      pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(wait);resolve()}}
    })
    return pc.localDescription.sdp
  }
  function copy(value){
    const btn=button('Copy',async()=>{
      try{await navigator.clipboard.writeText(value);btn.textContent='Copied!'}
      catch{panel.querySelector('input,textarea').select();btn.textContent='Selected — copy manually'}
    })
  }
  window.addEventListener('pagehide',stop,{signal:controller.signal})
  function channel(c){
    dc=c
    c.binaryType='arraybuffer'
    let index=0,info,offset,chunks,progress,ack=0
    const send=obj=>c.send(JSON.stringify(obj))
    const offer=()=>{
      const file=items[index]
      send({name:file.name,size:file.size,message:!!message,last:index===items.length-1})
      screen('Connected','Waiting for the receiver to accept '+file.name)
    }
    c.onopen=()=>{
      clearTimeout(timer)
      if(items){
        const words=['Mango','Panda','Sunset','River','Cactus','Tiger','Ocean','Apple','Lemon','Cloud','Forest','Rose','Peach','Rocket','Moon','Star']
        const word=words[crypto.getRandomValues(new Uint8Array(1))[0]%words.length]
        send({word})
        screen('Confirm receiver', 'Allow only if the receiver sees the same word.',false)
        add('h2',word)
        button('Allow',()=>{state='ready';offer()})
        button('Decline',reset,'secondary')
      }else screen('Connected','Waiting for confirmation…')
    }
    c.onclose=()=>fail()
    function begin(file){
      offset=ack=0
      screen(items?'Sending':'Receiving',file.name+' · '+bytes(file.size))
      progress=add('progress','')
      progress.max=file.size||1
      progress.value=0
    }
    async function pump(){
      const file=items[index]
      while(offset<file.size&&offset-ack<1048576){
        const chunk=await file.slice(offset,offset+16384).arrayBuffer()
        c.send(chunk)
        offset+=chunk.byteLength
      }
      if(offset===file.size)send({end:true})
    }
    async function accept(){
      if(state!=='pending')return
      state='choosing'
      try{
        if(url){URL.revokeObjectURL(url);url=null}
        if(!info.message&&window.showSaveFilePicker){
          const handle=await showSaveFilePicker({suggestedName:info.name.replace(/[\\/:*?"<>|]/g,'_')})
          if(ended)return
          writer=await handle.createWritable()
          if(ended)return writer.abort()
        }
        chunks=[]
        state='data'
        begin(info)
        send({ready:true})
      }catch(err){if(err.name==='AbortError')state='pending';else fail(err)}
    }
    let state=items?'approval':'verify'
    async function handle(data){
      if(ended)return
      if(typeof data!=='string'){
        if(items||state!=='data'||offset+data.byteLength>info.size)throw Error('Unexpected file data.')
        if(writer)await writer.write(data)
        else chunks.push(data)
        offset+=data.byteLength
        progress.value=offset
        if(offset-ack>=262144&&offset<info.size){ack=offset;send({ack})}
        return
      }
      const m=JSON.parse(data)
      if(items){
        if(state==='ready'&&m.ready){
          state='sending'
          begin(items[index])
          await pump()
        }else if(state==='sending'&&Number.isSafeInteger(m.ack)&&m.ack>ack&&m.ack<=offset){
          ack=progress.value=m.ack
          if(offset<items[index].size)await pump()
        }else if(state==='sending'&&m.saved&&offset===items[index].size){
          if(++index===items.length){
            send({done:true})
            screen('Transfer complete','You can close this tab.',false)
            button('Send again',reset)
            ended=true
            controller.abort()
            c.onclose=()=>pc.close()
          }
          else {state='ready';offer()}
        }else throw Error('Unexpected response.')
      }else if(state==='verify' && typeof m.word==='string'){
        state='offer'
        screen(m.word,'Tell the sender this word and ask them to tap Allow.')
      }else if(state==='offer'&&typeof m.name==='string'&&Number.isSafeInteger(m.size)&&m.size>=0){
        info=m
        state='pending'
        screen(m.message?'Incoming text':'Incoming file',m.name+' · '+bytes(m.size))
        if(!m.message&&!window.showSaveFilePicker)add('p','This browser buffers the file in memory. For large files use desktop Chrome or Edge on HTTPS.')
        button(m.message?'Show text':'Save file',accept)
      }else if(state==='data'&&m.end&&offset===info.size){
        const buffered=!writer
        if(writer){await writer.close();writer=null}
        state=info.last?'done':'offer'
        const saved=()=>send({saved:true})
        if(buffered){
          const blob=new Blob(chunks,{type:'application/octet-stream'})
          chunks=[]
          if(info.message){
            const value=await blob.text()
            screen('Text received','',false)
            add('textarea',value).readOnly=true
            copy(value)
            saved()
          }else{
            url=URL.createObjectURL(blob)
            screen('File received',info.name,false)
            const a=add('a','Download '+info.name)
            a.href=url;a.download=info.name
            if(info.last)saved()
            else button('Continue to next file',saved)
          }
        }else{
          screen('File saved',info.name,false)
          saved()
        }
      }else if(state==='done'&&m.done){
        stop()
        button('Receive again',reset,'secondary')
      }else throw Error('Incomplete or invalid transfer.')
    }
    let queue=Promise.resolve()
    c.onmessage=e=>{queue=queue.then(()=>handle(e.data)).catch(fail)}
  }
  try{
    screen(items?'Creating code…':'Connecting…','Keep this page open.')
    pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
    pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')fail()
      if(pc.connectionState==='disconnected'){
        setTimeout(()=>{if(pc.connectionState==='disconnected')fail()},7000)
      }}
    if(items){
      pc.ondatachannel=e=>channel(e.channel)
      const reader=(await post('create',{})).body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer='',key
      while(!ended){
        const part=await reader.read()
        if(part.done)throw Error('The code expired. Generate a new one.')
        buffer+=part.value
        const lines=buffer.split('\n')
        buffer=lines.pop()
        for(const line of lines.filter(Boolean)){
          const m=JSON.parse(line)
          if(m.id){
            id=m.id;key=m.key
            screen('Your share code','Use within 5 minutes. Keep this tab open.',false)
            const input=add('input','')
            input.readOnly=true
            input.value=id
            copy(input.value)
            const qr=new QRCode(-1,0)
            qr.addData(location.origin+'/#'+id)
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
              'Scan with your phone camera to receive.')
            button('Cancel',reset,'secondary')
          }else{
            timeout()
            screen('Connecting…','Keep this page open.')
            await pc.setRemoteDescription({type:'offer',sdp:m.sdp})
            await post('answer',{id,key,sdp:await describe(await pc.createAnswer())})
            return
          }
        }
      }
    }else{
      timeout()
      channel(pc.createDataChannel('parcel'))
      const answer=await (await post('join',{id,sdp:await describe(await pc.createOffer())})).json()
      await pc.setRemoteDescription({type:'answer',sdp:answer.sdp})
    }
  }catch(err){fail(err)}
}
function receiveLink(){
  if(!/^#[0-9]{4}$/.test(location.hash) || $('join').hidden)return
  $('code').value=location.hash.slice(1)
  $('code').setCustomValidity('')
  history.replaceState(null,'','/')
  $('join').requestSubmit()
  $('receiving').scrollIntoView({block:'center'})
}
window.addEventListener('hashchange',receiveLink)
receiveLink()
