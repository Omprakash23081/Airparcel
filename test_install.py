"""Exercise browser install events without installing anything on the host."""
import os
from playwright.sync_api import sync_playwright

url = os.getenv('AIRPARCEL_URL', 'http://127.0.0.1:4214').rstrip('/') + '/'
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(**pw.devices['Pixel 5'])
    page.set_default_timeout(45000)
    page.goto(url)
    button = page.locator('#installApp')
    hint = page.locator('#installHint')

    def offer(outcome):
        assert page.evaluate("""outcome=>{
          window.calls=0
          const event=new Event('beforeinstallprompt',{cancelable:true})
          event.prompt=async()=>{window.calls++}
          event.userChoice=Promise.resolve({outcome})
          return !dispatchEvent(event)
        }""", outcome)
        assert button.is_visible() and not hint.is_visible()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')

    offer('dismissed')
    button.click()
    assert page.evaluate('window.calls')==1 and hint.is_visible()
    offer('accepted')
    button.click()
    assert page.evaluate('window.calls')==1 and not button.is_visible()
    page.reload()
    assert not button.is_visible() and not hint.is_visible()
    offer('accepted')
    page.evaluate("dispatchEvent(new Event('appinstalled'))")
    assert not button.is_visible() and not hint.is_visible()
    print('Mobile prompt, cancel, accept, reload, reinstall and appinstalled passed')
    browser.close()
