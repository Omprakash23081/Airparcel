from playwright.sync_api import sync_playwright
import os
url=os.getenv('AIRPARCEL_URL','http://127.0.0.1:4214')
with sync_playwright() as p:
    b=p.chromium.launch()
    s,r=b.new_page(),b.new_page()
    for page in [s,r]:
        page.on('pageerror',lambda err:print('ERROR',err))
        page.set_default_timeout(26000)
        page.goto(url)
    def status():
        for page in [s,r]:
            page.locator('body.paired').wait_for()
            assert page.evaluate('paired.first.readyState')=='open'
    def send(a,b,msg):
        a.click('#textTab')
        a.fill('#note',msg)
        a.click('#generate')
        b.locator('#receiving textarea').wait_for()
        assert b.input_value('#receiving textarea')==msg
        b.locator('#receiving .secondary').wait_for()
        b.click('#receiving .secondary')
        a.wait_for_selector('#compose:not([hidden])',state='attached')
    try:
        s.click('#textTab')
        s.fill('#note','pair')
        s.click('#generate')
        r.fill('#code',s.input_value('#sending input'))
        status()
        r.get_by_role('button',name='Close text',exact=True).click()
        s.wait_for_selector('#compose:not([hidden])',state='attached')
        for page,other in [(s,r),(r,s)]:
            page.reload()
            status()
            send(page,other,'after refresh')
            print('Reload and return text passed')
        s.evaluate('paired.pc.close()')
        status()
        send(r,s,'after broken link')
        print('Broken link recovered')
        r.click('#devices summary')
        r.click('#disconnect')
        for page in [s,r]:
            page.locator('#devices[data-state=online]').wait_for(state='hidden')
            assert not page.evaluate('savedTicket()')
            page.reload()
            assert not page.evaluate('paired||recovery')
        print('Disconnect prevents re-pairing')
    except Exception:
        for page in [s,r]:print(page.inner_text('#connection'),page.inner_text('#sending'),page.inner_text('#receiving'))
        raise
    b.close()
