"""Break a real peer connection mid-file. Verify the sender seeks and bytes match."""
import hashlib,os
from playwright.sync_api import sync_playwright
url=os.getenv('AIRPARCEL_URL','http://127.0.0.1:4214')
with sync_playwright() as p:
    browser=p.chromium.launch()
    a,b=browser.new_page(),browser.new_page()
    for page in (a,b):
        page.set_default_timeout(65000)
        page.on('pageerror',lambda error:print('Page error:',error))
        page.goto(url)
        assert page.evaluate("typeof resumeTransfers")=="function","Site version missing resume support"
        page.evaluate("""()=>{
          window.positions=[]
          window.cuts=[]
          const send=RTCDataChannel.prototype.send
          RTCDataChannel.prototype.send=function(data){
            if(typeof data==='string'&&data.startsWith('{')){
              const msg=JSON.parse(data)
              if(msg.resumeAt!==undefined)positions.push(msg.resumeAt)
              if(cuts.length&&msg.ack>=cuts[0]){
                cuts.shift()
                paired.pc.close()
                return
              }
            }
            return send.call(this,data)
          }
          const slice=File.prototype.slice
          window.reads=[]
          File.prototype.slice=function(start,...rest){
            reads.push(start)
            return slice.call(this,start,...rest)
          }
        }""")
    def choose(sender,size):
        sender.evaluate("""size=>{
          const data=new Uint8Array(size)
          for(let i=0;i<size;i++)data[i]=i%251
          const t=new DataTransfer()
          t.items.add(new File([data],'sample.bin'))
          const el=document.querySelector('#picker')
          el.files=t.files
          el.dispatchEvent(new Event('change'))
        }""",size)
        sender.click('#generate')
    def check(sender,receiver,size,digest):
        cuts=receiver.evaluate('window.positions')
        reads=sender.evaluate('window.reads')
        assert cuts and all(0<n<size and n in reads for n in cuts),(cuts,reads)
        assert reads.count(0)==1,reads
        assert digest==hashlib.sha256((bytes(range(251))*(size//251+1))[:size]).hexdigest()
        print('Resume offsets',cuts,'verified',size,'bytes, no restart')
    try:
        size=14*1024**2+351
        b.evaluate('window.cuts=[2097152,7340032]')
        choose(a,size)
        with b.expect_download(timeout=65000) as download:
            b.fill('#code',a.input_value('#sending input'))
        assert len(b.evaluate('window.positions'))==2
        check(a,b,size,hashlib.sha256(download.value.path().read_bytes()).hexdigest())
        b.get_by_role('button',name='Done',exact=True).click()
        a.wait_for_selector('#compose:not([hidden])',state='attached')
        size=64*1024**2+97
        a.evaluate("""()=>{
          window.cuts=[3145728]
          window.showSaveFilePicker=async()=>{const root=await navigator.storage.getDirectory()
            return root.getFileHandle('stream-resume.bin',{create:true})}
        }""")
        choose(b,size)
        a.get_by_role('button',name='Save file',exact=True).click()
        a.get_by_role('button',name='Done',exact=True).wait_for()
        digest=a.evaluate("""async()=>{
          const root=await navigator.storage.getDirectory()
          const handle=await root.getFileHandle('stream-resume.bin')
          const data=await (await handle.getFile()).arrayBuffer()
          return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('')
        }""")
        check(b,a,size,digest)
        a.get_by_role('button',name='Done',exact=True).click()
        b.wait_for_selector('#compose:not([hidden])',state='attached')
        b.evaluate('window.cuts=[1048576]')
        # Keep the retry open long enough to cancel it on both sides.
        for page in (a,b):
            page.route('**/resume',lambda route:route.abort())
        choose(a,8*1024**2)
        for page in (a,b):
            page.get_by_role('button',name='Cancel retry').click()
            page.get_by_text('Transfer stopped',exact=True).wait_for()
            assert page.evaluate('!paired && !recovery && !Object.keys(held).length && !savedTicket()')
        print('Cancel retry cleared both paused transfers')
    except Exception:
        for page in (a,b):
            print(page.inner_text('#connection'),page.inner_text('#sending'),page.inner_text('#receiving'),page.evaluate('[window.cuts,window.positions,window.reads]'))
        raise
    browser.close()
