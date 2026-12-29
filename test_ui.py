import os
url=os.getenv("AIRPARCEL_URL","http://127.0.0.1:4173")
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch()
 s=b.new_page()
 r=b.new_page()
 for page in [s,r]:
  page.on('pageerror',lambda err: print(err))
  page.set_default_timeout(30000)
  page.goto(url)
 def join():
  s.click('#generate')
  code=s.input_value('#sending input')
  r.fill('#code',code)
  assert len(code)==4 and code.isdigit()
  return code
 s.click('#textTab')
 s.fill('#note','Hello नमस्ते 🌎')
 code=join()
 assert r.input_value('#receiving textarea')=='Hello नमस्ते 🌎'
 r.get_by_role('button',name='Close text',exact=True).click()
 s.wait_for_selector('#compose:not([hidden])',state='attached')
 r.click('#devices summary')
 r.click('#disconnect')
 s.locator('#devices[data-state=online]').wait_for(state='hidden')
 print('text passed')
 r.fill('#code',code)
 r.wait_for_selector('text=Code unavailable',state='visible')
 r.click('text=Start over')
 print('replay rejected')
 s.click('#files')
 data=bytes(range(256))*24577
 s.set_input_files('#picker',[dict(name='sample.bin',mimeType='application/octet-stream',buffer=data),dict(name='empty.txt',mimeType='text/plain',buffer=b'')])
 downloads=[]
 r.on('download',lambda download:downloads.append(download))
 join()
 r.locator('#receivedStatus').wait_for()
 assert r.locator('#downloadLinks a').count()==2
 for d in downloads:
  assert d.path().read_bytes()=={'sample.bin':data,'empty.txt':b''}[d.suggested_filename]
 assert any(d.suggested_filename=='sample.bin' for d in downloads)
 print('automatic downloads',len(downloads))
 assert r.is_visible('#waiting') and not r.is_visible('#receiving')
 r.click('#recentFiles summary')
 with r.expect_download() as retry:
  r.locator('#downloadLinks a').first.click()
 assert retry.value.path().read_bytes()==data
 print('files, automatic reset and download retry passed')
 r.set_viewport_size(dict(width=375,height=800))
 if url.startswith('https:'):
  b.close()
  exit()
 assert r.evaluate('document.documentElement.scrollWidth')==375
 r.click('#receiveTab')
 s.wait_for_selector('#compose:not([hidden])',state='attached')
 r.evaluate("""() => {window.showSaveFilePicker=async ({suggestedName})=>{
   const root=await navigator.storage.getDirectory()
   return root.getFileHandle(suggestedName,{create:true})
 }}""")
 s.evaluate("() => {const d=new DataTransfer();d.items.add(new File([new Uint8Array(67108864)],'stream.bin'));const p=document.querySelector('#picker');p.files=d.files;p.dispatchEvent(new Event('change'))}")
 data=bytes(67108864)
 s.click('#generate')
 r.click('text=Save file')
 r.locator('#receivedStatus').wait_for()
 import hashlib
 assert r.evaluate("""async () => {
   const root=await navigator.storage.getDirectory()
   const f=await (await root.getFileHandle('stream.bin')).getFile()
   return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('')
 }""")==hashlib.sha256(data).hexdigest()
 print('disk stream passed')
 s.wait_for_selector('#compose:not([hidden])',state='attached')
 s.evaluate("() => {const d=new DataTransfer();d.items.add(new File([new Uint8Array(67108864)],'next.bin'));const p=document.querySelector('#picker');p.files=d.files;p.dispatchEvent(new Event('change'))}")
 s.click('#generate')
 r.wait_for_selector('text=Save file')
 s.close()
 r.wait_for_selector('text=Transfer stopped')
 print('disconnect passed')
 b.close()
