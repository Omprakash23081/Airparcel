from playwright.sync_api import sync_playwright
from os import getenv

url = getenv("HUB_URL", "http://127.0.0.1:43479")
with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context()
    context.set_default_timeout(20000)
    context.on('response', lambda r: print('HTTP',r.status,r.url) if r.status >= 400 else None)
    context.on('page', lambda page: page.on('pageerror', lambda err: print('Script error',err)))
    tab = context.new_page()
    tab.goto(url)
    tab.click('a[href="/notes/"]')
    tab.wait_for_url(url+'/notes/',wait_until='load')
    tab.fill('#title', 'Physics')
    text = "नोट्स 📝\nF = ma\n<script>example</script>"
    tab.fill('#body', text)
    assert tab.inner_text('#status') == 'Saved in this browser'
    tab.close()
    tab = context.new_page()
    tab.goto(url + '/notes/')
    assert tab.input_value('#body') == text
    tab.click('#new')
    tab.fill('#title', 'Chemistry')
    tab.fill('#body', 'H2O')
    tab.reload()
    assert tab.input_value('#body') == 'H2O'
    tab.fill('#search', 'F = ma')
    tab.click('#list button')
    assert tab.input_value('#body') == text
    tab.fill('#search', '')
    other = context.new_page()
    other.goto(url + '/notes/')
    other.click('#list button:has-text("Physics")')
    tab.fill('#body', 'First tab')
    other.fill('#body', 'Second tab')
    tab.reload()
    assert tab.locator('#list button').count() == 3
    tab.on('dialog', lambda dialog: dialog.accept())
    tab.click('#remove')
    tab.reload()
    assert tab.locator('#list button').count() == 2
    tab.set_viewport_size({'width': 360, 'height': 760})
    tab.click('#browse')
    tab.click('#list button:has-text("Chemistry")')
    assert tab.input_value('#body') == 'H2O'
    assert tab.evaluate('document.documentElement.scrollWidth <= innerWidth')
    tab.click('#new')
    tab.fill('#body', 'Body without a title')
    tab.reload()
    assert tab.input_value('#body') == 'Body without a title'
    blocked = browser.new_page()
    blocked.add_init_script("Storage.prototype.setItem=()=>{throw new Error('full')}")
    blocked.goto(url + '/notes/')
    blocked.fill('#body', 'Keep me')
    assert 'Not saved' in blocked.inner_text('#status')
    blocked.click('#new')
    assert blocked.input_value('#body') == 'Keep me'
    print('PASS: Hub link, close/reopen, Unicode, search, concurrent tabs, delete, mobile and full storage')
    browser.close()
