import os
from playwright.sync_api import sync_playwright
url=os.getenv('AIRPARCEL_URL','http://127.0.0.1:4214')
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={'width':375,'height':812},has_touch=True,is_mobile=True)
    page.set_default_timeout(12000)
    page.goto(url,timeout=60000)
    for width in [320,390,740,375]:
        page.set_viewport_size({'width':width,'height':812})
        for direction in ['receive','send']:
            page.tap('#'+direction+'Tab')
            page.wait_for_timeout(250)
            assert page.is_visible('#'+direction+'Panel')
            assert page.locator('.cards section:visible').count()==1
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if width==375 and os.getenv('MOBILE_PREVIEW'):
                page.screenshot(path=direction+'-preview.png')
    touch=page.context.new_cdp_session(page)
    def swipe(selector,dx,dy=0):
        rect=page.locator(selector).bounding_box()
        x=rect['x']+rect['width']/2-dx/2
        y=rect['y']+rect['height']/2
        for i in range(7):
            page.wait_for_timeout(35)
            touch.send('Input.dispatchTouchEvent',dict(type='touchStart' if i==0 else 'touchMove',
                       touchPoints=[dict(x=x+dx*i/6,y=y+dy*i/6)]))
        touch.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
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
    swipe('#drop',-65,-120)
    assert page.is_visible('#sendPanel')
    page.wait_for_timeout(500)
    assert page.evaluate('window.scrollY>0')
    page.evaluate('window.scrollTo(0,0)')
    page.wait_for_timeout(300)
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
    print('Mobile panels, draft, partial code, desktop resize and QR auto-receive passed')
    browser.close()
