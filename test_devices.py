import os
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

url = os.getenv('AIRPARCEL_URL', 'http://127.0.0.1:4214').rstrip('/') + '/'
def wait(page,condition):
    for i in range(450):
        if page.evaluate(condition):return
        page.wait_for_timeout(100)
    raise AssertionError((condition,page.locator('body').inner_text()[:450]))

with TemporaryDirectory() as root, sync_playwright() as p:
    def launch(name):
        ctx = p.chromium.launch_persistent_context(os.path.join(root,name))
        page = ctx.pages[0]
        page.set_default_timeout(45000)
        page.on('pageerror',lambda e:print('ERROR',e))
        page.on('dialog',lambda d:d.accept(name) if d.type=='prompt' else d.accept())
        page.goto(url)
        return page

    a,b = launch('Phone'),launch('Laptop')
    a.click('#textTab')
    a.fill('#note','pair')
    a.click('#generate')
    b.fill('#code',a.input_value('#sending input'))
    b.get_by_role('button',name='Close text',exact=True).click()
    a.click('#devices summary')
    a.click('#trust')
    wait(b,'!!paired.invited')
    assert not b.evaluate('savedDevices().length')
    b.click('#skipTrust')
    wait(a,'!paired.choice')
    assert not a.evaluate('savedDevices().length')
    a.click('#trust')
    b.click('#acceptTrust')
    assert not b.is_visible('#invite')
    for page in (a,b):
        wait(page,'savedDevices().length===1')
        assert page.evaluate("""async()=>{
          const t=paired.ticket
          const signed=await trustedDescription(t,'offer','v=0')
          try{await trustedDescription(t,'offer','changed'+signed,true);return false}
          catch{return true}
        }""")
    print('Mutual save and rejection of altered description passed')
    for page in (a,b):page.context.close()
    a=launch('Phone')
    wait(a,'!!navigator.serviceWorker.controller')
    with a.expect_navigation():
        a.evaluate("""()=>{
          const form=document.createElement('form')
          form.method='POST';form.enctype='multipart/form-data';form.action='share-target'
          const input=document.createElement('input'),dt=new DataTransfer()
          input.type='file';input.name='files';input.multiple=true
          for(const name of ['one.jpg','two.jpg'])dt.items.add(new File(['sample'],name,{type:'image/jpeg'}))
          input.files=dt.files;form.append(input);document.body.append(form);form.submit()
        }""")
    wait(a,'files.length===2')
    assert a.evaluate('files[1].text()')=='sample'
    print('Gallery multipart handoff passed')
    b=launch('Laptop')
    for page in (a,b):wait(page,'paired?.ticket.trusted')
    assert a.evaluate('files.length===2&&!paired.active.compose')
    print('Restart reconnect without auto-send passed')
    b.click('#textTab')
    b.fill('#note','second')
    b.click('#generate')
    a.locator('#receiving textarea').wait_for()
    assert a.input_value('#receiving textarea')=='second'
    a.click('#devices summary')
    assert a.get_attribute('#devices','data-state')=='online'
    a.click('#disconnect')
    for page in (a,b):page.locator('#devices[data-state=offline]').wait_for()
    a.get_by_role('button',name='Forget',exact=True).click()
    b.click('#devices summary')
    b.get_by_role('button',name='Forget',exact=True).click()
    for page in (a,b):
        wait(page,'!paired&&!savedDevices().length')
        page.context.close()
    print('Return transfer and forget passed')
