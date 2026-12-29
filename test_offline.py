import os
from playwright.sync_api import sync_playwright
url='http://127.0.0.1:4211'
import subprocess,time
server=subprocess.Popen(['node','server.mjs'],env={**os.environ,'HOST':'127.0.0.1','PORT':'4211'})
import atexit
atexit.register(server.terminate)
time.sleep(.35)
with sync_playwright() as p:
    browser=p.chromium.launch()
    s=browser.new_page(viewport={'width':1366,'height':654})
    r=browser.new_page(viewport={'width':375,'height':800})
    posts=[]
    for page in (s,r):
        page.set_default_timeout(12000)
        page.on('pageerror',lambda err: print('Page error',err))
        page.goto(url,timeout=60000)
        page.get_by_text('Ready for offline use',exact=True).wait_for()
        page.context.set_offline(True)
        page.on('request',lambda req: posts.append(req.url) if req.method=='POST' else None)
        page.reload()
        if page==r: page.click('#receiveTab')
        page.locator('#network').wait_for()
        assert not page.is_visible('#code')
    print('Offline reload passed')
    server.terminate()
    server.wait()
    for page in (s,r):
        page.context.set_offline(False)
        page.wait_for_timeout(400)
        page.locator('#network').wait_for()
    def scan(source,target):
        pixels=source.locator('canvas').screenshot()
        assert source.evaluate('document.documentElement.scrollWidth <= innerWidth')
        target.set_input_files('section input[accept="image/*"]',dict(name='scan.png',mimeType='image/png',buffer=pixels))
    # Feed the reply QR to a simulated camera. The first scan uses the photo picker.
    s.evaluate("""() => {
        const canvas=document.createElement('canvas')
        canvas.width=canvas.height=640
        window.cameraCanvas=canvas
        navigator.mediaDevices.getUserMedia=async options=>{
            if(options.audio)throw new DOMException('Permission denied','NotAllowedError')
            return canvas.captureStream(10)
        }
    }""")
    try:
        payload=bytes(range(251))*4096
        s.set_input_files('#picker',dict(name='offline.bin',mimeType='application/octet-stream',buffer=payload))
        s.click('#generate')
        # Simulate a phone with Wi-Fi off, then restore candidate gathering.
        r.evaluate("""()=>{
            const Peer=window.RTCPeerConnection
            window.attempts=0
            window.RTCPeerConnection=class extends Peer {
                constructor(...args){ super(...args); window.attempts++ }
                get localDescription(){
                    return window.wifiOn?super.localDescription:{sdp:"v=0"}
                }
                set onicecandidate(handler){super.onicecandidate=window.wifiOn?handler:null}
            }
        }""")
        r.click('#scan')
        scan(s,r)
        retry=r.get_by_role('button',name='Check Wi-Fi again')
        retry.wait_for()
        assert r.evaluate('window.attempts')==2
        r.evaluate('window.wifiOn=true')
        retry.click()
        r.locator('#receiving canvas').wait_for()
        print('Wi-Fi restored after automatic retry, original scan retained')
        s.get_by_text('Mic access blocked',exact=False).wait_for()
        s.get_by_role('button',name='Scan reply QR').click()
        with r.expect_download(timeout=30000) as d:
            reply=r.locator('canvas').screenshot()
            import base64
            s.evaluate("""async url=>{
                const bytes=Uint8Array.from(atob(url),c=>c.charCodeAt(0))
                const img=await createImageBitmap(new Blob([bytes],{type:'image/png'}))
                const ctx=cameraCanvas.getContext('2d')
                ctx.drawImage(img,0,0,640,640)
            }""",base64.b64encode(reply).decode())
        assert d.value.path().read_bytes()==payload
        assert not posts
        print('Two QR scans, exact file and zero pairing requests passed')
        for page in (s,r):
            page.locator('#devices[data-state=online]').wait_for()
            page.evaluate("window.initialPeer=paired.pc")
        r.click('#sendTab')
        r.click('#textTab')
        r.fill('#note','Sending back from phone')
        r.click('#generate')
        assert s.input_value('#receiving textarea')=='Sending back from phone'
        r.wait_for_selector('#compose:not([hidden])',state='attached')
        r.click('#files')
        r.set_input_files('#picker',dict(name='reply.bin',mimeType='application/octet-stream',buffer=payload))
        with s.expect_download(timeout=30000) as second:
            r.click('#generate')
        assert second.value.path().read_bytes()==payload
        s.wait_for_selector('#compose:not([hidden])',state='attached')
        s.click('#textTab')
        s.fill('#note','Still connected')
        s.click('#generate')
        assert r.input_value('#receiving textarea')=='Still connected'
        for page in (s,r):
            assert page.evaluate("paired.pc===window.initialPeer")
        assert not posts
        print('Same offline connection reused in both directions for 4 transfers')
        # Each endpoint can also send while a large incoming transfer awaits saving.
        s.wait_for_selector('#compose:not([hidden])',state='attached')
        r.click('#sendTab')
        r.wait_for_selector('#compose:not([hidden])',state='attached')
        s.click('#files')
        s.evaluate('''()=>{
            const d=new DataTransfer()
            d.items.add(new File([new Uint8Array(67108864)],'large.bin'))
            const el=document.querySelector('#picker')
            el.files=d.files
            el.dispatchEvent(new Event('change'))
        }''')
        r.evaluate('window.showSaveFilePicker=async()=>{}')
        s.click('#generate')
        r.get_by_role('button',name='Save file').wait_for()
        r.click('#sendTab')
        r.click('#textTab')
        r.fill('#note','Simultaneous reply')
        r.click('#generate')
        s.get_by_role('button',name='Close text',exact=True).wait_for()
        assert s.input_value('#receiving textarea')=='Simultaneous reply'
        assert s.is_visible('#sending')
        print('Reverse text while a large file awaits save passed')
        r.click('#devices summary')
        r.click('#disconnect')
        s.locator('#devices[data-state=online]').wait_for(state='hidden')
        assert s.evaluate('paired===null') and r.evaluate('paired===null')
        print('Disconnect propagated to both tabs')
    except Exception:
        for page in (s,r):print(page.inner_text('section:has(#receiving)')[:380],page.inner_text('section:has(#sending)')[:380])
        raise
    browser.close()
