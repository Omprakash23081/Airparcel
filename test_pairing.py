import os,subprocess,time,atexit
from playwright.sync_api import sync_playwright
url=os.getenv('SOUND_URL')
if not url:
    url='http://127.0.0.1:4212'
    server=subprocess.Popen(['node','server.mjs'],env={**os.environ,'HOST':'127.0.0.1','PORT':'4212'})
    atexit.register(server.terminate)
    time.sleep(.4)
with sync_playwright() as p:
    browser=p.chromium.launch()
    pairs=[]
    for reverse in [False,True]:
        laptop=browser.new_page(viewport={'width':1366,'height':654})
        phone=browser.new_page(viewport={'width':375,'height':800})
        pairs.append((laptop,phone))
        for page in (laptop,phone):
            page.set_default_timeout(14000)
            page.on('pageerror',lambda err:print('Page error',err))
            page.goto(url,timeout=60000)
            page.get_by_text('Ready for offline use',exact=True).wait_for()
            page.context.set_offline(True)
            page.reload()
            if page==phone: page.click('#receiveTab')
            page.locator('#network').wait_for()
    if not os.getenv('SOUND_URL'):
        server.terminate()
        server.wait()
    for reverse,(laptop,phone) in enumerate(pairs):
        for page in (laptop,phone):
            # Allow WebRTC sockets while keeping pairing offline.
            page.evaluate("""()=>{
                const fetchOnline=window.fetch
                window.fetch=(url,...args)=>String(url).includes('network')?Promise.reject(Error('No WAN')):fetchOnline(url,...args)
            }""")
            page.context.set_offline(False)
            page.wait_for_timeout(350)
            page.locator('#network').wait_for()
        laptop.evaluate("""fallback=>{
            window.events=[]
            const load=AudioWorklet.prototype.addModule
            AudioWorklet.prototype.addModule=function(...args){
                events.push('module')
                if(fallback)throw Error('Offline worklet unavailable')
                return load.apply(this,args)
            }
            navigator.mediaDevices.getUserMedia=async ({audio})=>{
                events.push('mic')
                if(!audio)throw Error('No camera')
                return {getTracks:()=>[{stop:()=>window.stopped=true}]}
            }
            AudioContext.prototype.createMediaStreamSource=function(){
                window.mic=this.createBufferSource()
                return mic
            }
        }""",bool(reverse))
        phone.evaluate("""()=>{
            navigator.mediaDevices.getUserMedia=async()=>{throw Error('Simulated camera')}
            AudioBufferSourceNode.prototype.start=function(){
                const data=this.buffer.getChannelData(0)
                window.rate=this.buffer.sampleRate
                window.samples=Array.from(data,x=>Math.round(x*32767))
                this.onended()
            }
        }""")
        if reverse: phone.click('#sendTab')
        sender,receiver=(phone,laptop) if reverse else (laptop,phone)
        payload=bytes(range(251))*4096
        try:
            sender.set_input_files('#picker',dict(name='sound.bin',mimeType='application/octet-stream',buffer=payload))
            laptop.click('#showReceive' if reverse else '#generate')
            phone.click('#scanSend' if reverse else '#scan')
            pixels=laptop.locator('canvas').screenshot()
            phone.set_input_files('section input[accept="image/*"]',dict(name='scan.png',mimeType='image/png',buffer=pixels))
            laptop.get_by_text('Listening ·',exact=False).wait_for()
            assert laptop.evaluate('window.events')==['mic','module']
            phone.get_by_role('button',name='Replay pairing sound').wait_for()
            samples=phone.evaluate('window.samples')
            rate=phone.evaluate('window.rate')
            print('Speaker signal',round(len(samples)/rate,2),'seconds')
            with receiver.expect_download(timeout=29000) as d:
                laptop.evaluate("""([data,rate])=>{
                    const audio=mic.context.createBuffer(1,data.length,rate)
                    audio.copyToChannel(Float32Array.from(data,x=>x/32767),0)
                    mic.buffer=audio
                    mic.start()
                }""",[samples,rate])
            assert d.value.path().read_bytes()==payload
            assert laptop.evaluate('window.stopped')
            for device in (sender,receiver):
                device.locator('#devices[data-state=online]').wait_for()
                device.evaluate('window.originalConnection=paired.pc')
            if receiver==phone: phone.click('#sendTab')
            receiver.click('#textTab')
            receiver.fill('#note','Reply without another QR')
            receiver.click('#generate')
            assert sender.input_value('#receiving textarea')=='Reply without another QR'
            assert laptop.evaluate("window.events")==['mic','module']
            for device in (sender,receiver):
                assert device.evaluate('paired.pc===originalConnection')
            print('Return message without another scan or microphone request passed')
            print('Single QR, sound, byte match, microphone release passed', 'phone to laptop' if reverse else 'laptop to phone')
        except Exception:
            for page in (laptop,phone):print(page.inner_text('#sending'),page.inner_text('#receiving'))
            raise
    browser.close()
