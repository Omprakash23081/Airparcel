import os
from playwright.sync_api import sync_playwright
url=os.getenv('AIRPARCEL_URL','http://127.0.0.1:4201')
with sync_playwright() as p:
    browser=p.chromium.launch()
    s=browser.new_page(viewport={'width':1366,'height':654})
    r=browser.new_page(viewport={'width':375,'height':800})
    for page in (s,r):
        page.goto(url,timeout=60000)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert s.locator('#lan').count()==0
    payload=bytes(range(251))*18617
    s.set_input_files('#picker',dict(name='local.bin',mimeType='application/octet-stream',buffer=payload))
    s.click('#generate')
    code=s.input_value('#sending input')
    assert s.inner_text('#sending h3')=='Local network code'
    requests=[]
    r.on('request',lambda req: requests.append(req) if req.method=='POST' else None)
    r.click('#receiveTab')
    with r.expect_download(timeout=60000) as d:
        r.fill('#code',code)
    assert d.value.path().read_bytes()==payload
    r.locator('#receivedStatus').wait_for()
    assert r.evaluate('paired.lan')
    assert 'Sent' in s.inner_text('#sentStatus')
    assert requests[-1].post_data_json['lan'] is True
    offers=[line for line in requests[-1].post_data_json['sdp'].splitlines() if line.startswith('a=candidate:')]
    assert offers and all(' typ host' in line for line in offers)
    print('LAN code, host-only offer, received bytes and route labels passed')
    print('Receiver HTTP pairing payload:',sum(len(x.post_data) for x in requests),'bytes for',len(payload),'file bytes')
    assert r.is_visible('#waiting') and not r.is_visible('#receiving')
    s.wait_for_selector('#compose:not([hidden])',state='attached')
    s.click('#textTab')
    s.fill('#note','Local QR test')
    s.click('#generate')
    assert s.locator('#sending canvas').count()==0
    assert r.input_value('#receiving textarea')=='Local QR test'
    print('Reused LAN link passed')
    browser.close()
