import os
from playwright.sync_api import sync_playwright
url=os.getenv('AIRPARCEL_URL','http://127.0.0.1:4214')
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={'width':375,'height':812},has_touch=True,is_mobile=True)
    page.set_default_timeout(12000)
    if url.startswith('http://127.'):
        page.add_init_script("Object.defineProperty(navigator,'onLine',{get:()=>true})")
    page.goto(url,timeout=60000)
    for width in [320,390,740,375]:
        page.set_viewport_size({'width':width,'height':812})
        assert not page.is_visible('main>h1')
        assert page.is_visible('.brand')
        assert page.is_visible('#help svg') and not page.is_visible('#help span')
        assert page.get_by_role('button',name='How it works').is_visible()
        for direction in ['receive','send']:
            page.tap('#'+direction+'Tab')
            page.wait_for_timeout(300)
            assert page.is_visible('#'+direction+'Panel')
            assert page.locator('.cards section:visible').count()==1
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if width==375 and os.getenv('MOBILE_PREVIEW'):
                page.screenshot(path=direction+'-preview.png')
    page.tap('#help')
    assert page.locator('dialog').evaluate('el=>el.scrollTop===0')
    page.tap('#close')
    page.tap('#textTab')
    page.fill('#note','check code layout')
    page.tap('#generate')
    page.locator('#sending canvas').wait_for()
    assert page.locator('.code-row button').evaluate('el=>el.clientWidth>=el.scrollWidth && el.offsetWidth>=60')
    page.tap('#sending .secondary')
    page.tap('#files')
    touch=page.context.new_cdp_session(page)
    def swipe(selector,dx,dy=0):
        rect=page.locator(selector).bounding_box()
        x=rect['x']+rect['width']/2-dx/2
        y=rect['y']+rect['height']/2
        original=page.locator('#sendPanel').bounding_box()['x']
        for i in range(7):
            page.wait_for_timeout(35)
            touch.send('Input.dispatchTouchEvent',dict(type='touchStart' if i==0 else 'touchMove',
                       touchPoints=[dict(x=x+dx*i/6,y=y+dy*i/6)]))
            if i==4 and selector in ['#direction','#drop'] and abs(dy)<20:
                page.wait_for_timeout(50)
                left=page.locator('#sendPanel').bounding_box()
                right=page.locator('#receivePanel').bounding_box()
                assert abs(left['x']-original-dx*i/6)<4
                assert abs(right['x']-left['x']-left['width']-18)<2
                assert page.is_visible('#receivePanel')
                if dx==-130 and os.getenv('MOBILE_PREVIEW'):page.screenshot(path='drag-preview.png')
        touch.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        page.wait_for_timeout(300)
        active=page.locator('.cards section:visible')
        assert active.count()==1
        assert abs(active.bounding_box()['x']-page.locator('#panels').bounding_box()['x'])<1
    dialogs=[]
    page.on('filechooser',lambda chooser:dialogs.append(chooser))
    swipe('#drop',-130,10)
    assert page.is_visible('#receivePanel') and not dialogs
    swipe('#code',110)
    assert page.is_visible('#receivePanel')
    swipe('#direction',130)
    assert page.is_visible('#sendPanel')
    swipe('#drop',-30)
    assert page.is_visible('#sendPanel') and not dialogs
    page.set_viewport_size({'width':375,'height':520})
    swipe('#drop',-65,-120)
    assert page.is_visible('#sendPanel')
    page.wait_for_timeout(500)
    assert page.evaluate('window.scrollY>0')
    page.evaluate('window.scrollTo(0,0)')
    page.wait_for_timeout(300)
    page.set_viewport_size({'width':375,'height':812})
    print('Left, right, input, short and vertical gestures passed')
    page.tap('#textTab')
    page.fill('#note','keep this text')
    swipe('#note',-120)
    assert page.is_visible('#note')
    page.tap('#receiveTab')
    page.fill('#code','12')
    page.tap('#sendTab')
    assert page.input_value('#note')=='keep this text'
    page.tap('#receiveTab')
    assert page.input_value('#code')=='12'
    page.tap('#sendTab')
    page.set_viewport_size({'width':1200,'height':800})
    assert not page.is_visible('#direction')
    assert page.is_visible('main>h1') and page.is_visible('#help span')
    assert page.locator('.cards section:visible').count()==2
    page.set_viewport_size({'width':375,'height':812})
    sender=browser.new_page()
    sender.goto(url,timeout=60000)
    sender.click('#textTab')
    sender.fill('#note','mobile QR')
    sender.click('#generate')
    code=sender.input_value('#sending input')
    page.goto(url+'/#'+code)
    assert page.input_value('#receiving textarea')=='mobile QR'
    assert page.is_visible('#receivePanel')
    assert page.locator('#devices').evaluate('el=>el.open')
    assert page.is_visible('#disconnect')
    print('Mobile panels, draft, partial code, desktop resize and QR auto-receive passed')
    page.tap('#sendTab')
    page.tap('#files')
    assert page.evaluate('document.querySelector("#devices").getBoundingClientRect().top < document.querySelector("#direction").getBoundingClientRect().top')
    with page.expect_file_chooser() as other:
        page.tap('#otherFiles')
    assert other.value.element.get_attribute('accept') is None
    other.value.set_files([])
    for _ in range(2):
        with page.expect_file_chooser() as pick:
            page.tap('#drop')
        assert pick.value.element.get_attribute('accept')=='image/*,video/*'
        pick.value.set_files(dict(name='sample.jpg',mimeType='image/jpeg',buffer=b'photo'))
        with sender.expect_download(timeout=30000) as download:
            page.tap('#generate')
        assert download.value.path().read_bytes()==b'photo'
        page.locator('#sentStatus').wait_for()
        assert page.is_visible('#drop') and not page.is_visible('#sending')
        assert page.evaluate('files.length===0&&!document.querySelector("#mediaPicker").value')
        assert page.evaluate('document.querySelector("#generate").getBoundingClientRect().top-document.querySelector("#drop").getBoundingClientRect().bottom<=54')
        assert page.locator('#sendPanel').bounding_box()['height']<410
    print('Mobile media and general file pickers, automatic reset and repeat send passed')
    browser.close()
