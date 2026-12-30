// A page on a screen of a given density: open('chromium', [390, 844, 3], 'dark') gives [browser, page, width, height].
// Chrome and Firefox round positions differently when a denser screen is only emulated, so each gets a window that really is
// that dense. Firefox decides its size roughly: go by the width and height that come back.
const pw = require('playwright');
module.exports = async (n, [w, h, d], colorScheme) => {
  const b = await pw[n].launch(
    n === 'chromium'
      ? { args: ['--force-device-scale-factor=' + d, `--window-size=${w},${h}`] }
      : n === 'firefox'
        ? {
            firefoxUserPrefs: { 'layout.css.devPixelsPerPx': String(d) },
            env: {
              ...process.env,
              MOZ_HEADLESS_WIDTH: String(Math.round(w * d)),
              MOZ_HEADLESS_HEIGHT: String(Math.round((h + 86) * d)),
            },
          }
        : {},
  );
  const p = await (
    await b.newContext(
      n === 'webkit'
        ? { viewport: { width: w, height: h }, deviceScaleFactor: d, colorScheme }
        : { viewport: null, colorScheme },
    )
  ).newPage();
  await p.goto('about:blank');
  return [b, p, ...(await p.evaluate(() => [innerWidth, innerHeight]))];
};
