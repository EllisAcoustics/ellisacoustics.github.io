"""Render assets/images/og-card.png, the picture shown when the site is shared.

The card is drawn in tools/og-card.html at 1200 x 630. Run from the repo root
after editing it:
    python3 -m http.server 8765 &   # then
    python3 tools/make_card.py
then raise the ?v= number on the og:image line of each page so previews refresh."""
import asyncio
from playwright.async_api import async_playwright


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1200, 'height': 630}, device_scale_factor=1)
        await pg.goto('http://localhost:8765/tools/og-card.html')
        await pg.evaluate('document.fonts.ready')
        await pg.wait_for_timeout(300)
        await pg.screenshot(path='assets/images/og-card.png', clip={'x': 0, 'y': 0, 'width': 1200, 'height': 630})
        await b.close()

asyncio.run(main())
