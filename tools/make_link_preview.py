"""Draws assets/images/ellis-acoustics-link-preview.png, the picture shown when a page of the site is shared.

    python3 tools/make_link_preview.py        (no server needed)

It is laid out in tools/link-preview.html, at 1200 x 630. Social networks keep the picture they have seen under one address,
so after a change give the file a new name, here and in src/layout/base.html."""

import os

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width': 1200, 'height': 630})
    page.goto(f'file://{ROOT}/tools/link-preview.html')
    page.evaluate('document.fonts.ready')
    page.screenshot(path=os.path.join(ROOT, 'assets/images/ellis-acoustics-link-preview.png'))
    browser.close()
