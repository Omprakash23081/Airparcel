"""Run against Student Hub with RESUME_URL pointing at /resume-builder/."""
import os
import re
from playwright.sync_api import sync_playwright

url = os.getenv("RESUME_URL", "http://127.0.0.1:43571/resume-builder/")
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    tab = browser.new_page(viewport={"width": 1366, "height": 740})
    errors = []
    tab.on("pageerror", lambda error: errors.append(str(error)))
    tab.set_default_timeout(12000)
    tab.goto(url)
    tab.wait_for_selector("#paper h1")
    tab.fill("#name", "Test User")
    tab.reload()
    assert tab.input_value("#name") == "Test User"

    # Simulate a resume created with the original, single-field link editor.
    tab.evaluate("""() => {
      const key='student-hub-resume-v1'
      const draft=JSON.parse(localStorage.getItem(key))
      draft.links='github.com/testprofile · https://www.linkedin.com/in/testprofile'
      localStorage.setItem(key,JSON.stringify(draft))
    }""")
    tab.reload()
    assert tab.locator('#paper a').all_text_contents() == ['GitHub','LinkedIn']
    tab.click('#addProfile')
    target = tab.locator('#profiles input[type=url]').last
    target.fill('javascript:alert(1)')
    tab.wait_for_selector('#profiles small:not([hidden])')
    assert tab.locator('#paper a').count() == 2
    target.fill('leetcode.com/u/testprofile/')
    tab.wait_for_selector('#paper a[href*="leetcode.com"]')
    tab.reload()
    profiles = {
        'GitHub':'https://github.com/testprofile',
        'LinkedIn':'https://www.linkedin.com/in/testprofile',
        'LeetCode':'https://leetcode.com/u/testprofile/'
    }
    def check_pdf():
        count = tab.locator("#paper .sheet").count()
        pdf = tab.pdf(prefer_css_page_size=True)
        assert count == len(re.findall(rb"/Type /Page\b", pdf))
        assert pdf.count(b'/Subtype /Link') >= 3
        for label, href in profiles.items():
            assert tab.locator(f'#paper a[href="{href}"]').text_content() == label
            assert b'/URI (' + href.encode() + b')' in pdf, label
        assert tab.locator("#paper .paper").evaluate_all(
            "els => els.every(e => e.scrollWidth <= 794 && e.scrollHeight <= 1123)")
        return count

    tab.set_viewport_size({"width": 360, "height": 760})
    tab.click('button[data-sec="format"]')
    for key, value in dict(fontPt='16', leading='1.8', space='200', ink='#792020', accent='#0a7951').items():
        tab.fill('#' + key, value)
    tab.reload()
    tab.click('button[data-sec="format"]')
    assert tab.input_value('#fontPt') == '16'
    assert tab.input_value('#space') == '200'
    assert tab.input_value('#leading') == '1.8'
    assert check_pdf() > 1
    before = tab.text_content('#paper')
    tab.click('#autoFit')
    assert check_pdf() == 1
    assert tab.locator('#paper h1').evaluate('e=>getComputedStyle(e).color') == 'rgb(121, 32, 32)'
    assert tab.locator('#paper h3').first.evaluate('e=>getComputedStyle(e).color') == 'rgb(10, 121, 81)'
    assert 'Campus Notes Search' in before and 'Campus Notes Search' in tab.text_content('#paper')
    tab.click('#resetStyle')
    assert tab.input_value('#accent') != '#0a7951'
    tab.set_viewport_size({"width": 1366, "height": 740})
    print('Mobile formatting, restore, fit, colors and reset passed')
    for i in range(10):
        tab.click("#templatesBtn")
        tab.locator(".tpl-card").nth(i).click()
        assert tab.text_content("#paper h1") == "Test User", i
        assert check_pdf() == 1
        assert tab.locator("#paper .paper").evaluate("""p=>{
          const rect=p.getBoundingClientRect()
          const end=Math.max(...Array.from(p.querySelectorAll('.r-section'),e=>e.getBoundingClientRect().bottom))
          return (end-rect.top)/rect.height > .85
        }"""), i
    print("Ten A4 layouts and draft retention passed")
    tab.click("#templatesBtn")
    tab.get_by_role("button", name="Two columns", exact=True).click()
    assert tab.locator(".tpl-card:visible").count() == 4
    tab.locator(".tpl-card:visible").first.click()
    tab.fill("#achievements", "\n".join(f"Award number {i} for research." for i in range(75)))
    tab.wait_for_selector("#paper .sheet:nth-child(2)")
    assert check_pdf() > 1
    assert "Award number 74" in tab.inner_text("#paper")
    assert "Too long" in tab.inner_text("#fitStatus")
    tab.click("#templatesBtn")
    tab.locator(".tpl-card").first.click()
    assert check_pdf() > 1
    for width in (1024, 820, 390, 320):
        tab.set_viewport_size({"width": width, "height": 740})
        assert tab.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        tab.click("#previewBtn")
        tab.wait_for_selector("#modalPaper .sheet")
        assert tab.locator("#modalPaperWrap").evaluate("e=>e.scrollWidth<=e.clientWidth+1"), width
        tab.click("#fullZoom [data-step='1']")
        assert tab.locator("#modalPaperWrap").evaluate("e=>e.scrollWidth>e.clientWidth")
        tab.click("#fullZoom [data-step='0']")
        assert tab.locator('#modalPaper .sheet').first.evaluate('e=>e.offsetHeight <= e.closest(".viewport").clientHeight')
        tab.click("#readBtn")
        assert "Award number 74" in tab.inner_text("#reading")
        tab.click("#readBtn")
        tab.click("#closePreview")
    tab.set_viewport_size({"width": 1366, "height": 740})
    tab.reload()
    assert abs(tab.locator('.preview-wrap').bounding_box()['y'] - tab.locator('.editor-tools').bounding_box()['y']) < 4
    tab.click('#hideStyle')
    tab.reload()
    assert tab.is_hidden('#styleCard')
    tab.click('button[data-sec="format"]')
    assert tab.is_visible('#styleCard')
    tab.click('#addSection')
    tab.fill('.custom-section.active-sec input', 'Coding Profiles')
    tab.fill('.custom-section.active-sec textarea', 'LeetCode\nCodeforces')
    tab.click('#organize')
    rows = tab.locator('.order-row')
    rows.last.locator('.grip').drag_to(rows.first, target_position={'x': 65, 'y': 4})
    assert rows.first.locator('strong').text_content() == 'Coding Profiles'
    tab.click('#doneOrder')
    tab.reload()
    assert tab.locator('#paper h3').first.text_content() == 'Coding Profiles'
    tab.set_viewport_size({"width": 360, "height": 760})
    tab.click('#organize')
    tab.click('#addCustom')
    tab.fill('.custom-section.active-sec input','Open Source')
    tab.fill('.custom-section.active-sec textarea','Reviewed a pull request')
    tab.click('#organize')
    tab.get_by_role('button',name='Move Open Source up').click()
    assert rows.nth(-2).locator('strong').text_content() == 'Open Source'
    tab.click('#doneOrder')
    tab.click('#templatesBtn')
    tab.locator('.tpl-card').filter(has_text='Harbor').click()
    tab.click('#organize')
    tab.get_by_role('button',name='Move Coding Profiles to sidebar').click()
    tab.click('#doneOrder')
    tab.reload()
    assert 'Coding Profiles' in ' '.join(tab.locator('#paper .r-side').all_text_contents())
    assert 'Open Source' in ' '.join(tab.locator('#paper .r-main').all_text_contents())
    assert check_pdf() > 1
    print('Drag, mobile custom sections, sidebar placement and saved visibility passed')
    assert not errors, errors
    print("Multi-page PDF, mobile reading, zoom and fit passed")
    browser.close()
