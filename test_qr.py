import os
url=os.getenv("AIRPARCEL_URL","http://127.0.0.1:4173")
from playwright.sync_api import sync_playwright
import numpy as np, cv2
with sync_playwright() as p:
 b=p.chromium.launch()
 s=b.new_page()
 r=b.new_page()
 s.on('pageerror',lambda e: print(e))
 s.goto(url)
 s.click('#textTab')
 local=s.is_checked('#lan')
 s.fill('#note','QR demo')
 s.click('#generate')
 pixels=s.locator('canvas').screenshot(timeout=5000)
 link=cv2.QRCodeDetector().detectAndDecode(cv2.imdecode(np.frombuffer(pixels,np.uint8),0))[0]
 assert link==url+'/#'+('lan-' if local else '')+s.input_value('#sending input').replace('-','')
 r.goto(link)
 assert r.input_value('#receiving textarea')=='QR demo'
 print('QR decoded and text received')
 b.close()
