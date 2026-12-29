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

    def check_pdf():
        count = tab.locator("#paper .sheet").count()
        assert count == len(re.findall(rb"/Type /Page\b", tab.pdf(prefer_css_page_size=True)))
        assert tab.locator("#paper .paper").evaluate_all(
            "els => els.every(e => e.scrollWidth <= 794 && e.scrollHeight <= 1123)")
        return count

    for i in range(9):
        tab.click("#templatesBtn")
        tab.locator(".tpl-card").nth(i).click()
        assert tab.text_content("#paper h1") == "Test User", i
        assert check_pdf() == 1
    print("Nine A4 layouts and draft retention passed")
    tab.click("#templatesBtn")
    tab.get_by_role("button", name="Two columns", exact=True).click()
    assert tab.locator(".tpl-card:visible").count() == 4
    tab.locator(".tpl-card:visible").first.click()
    tab.fill("#achievements", "\n".join(f"Award number {i} for research." for i in range(75)))
    tab.wait_for_selector("#paper .sheet:nth-child(2)")
    assert check_pdf() > 1
    assert "Award number 74" in tab.inner_text("#paper")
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
        tab.click("#readBtn")
        assert "Award number 74" in tab.inner_text("#reading")
        tab.click("#readBtn")
        tab.click("#closePreview")
    assert not errors, errors
    print("Multi-page PDF, mobile reading, zoom and fit passed")
    browser.close()
