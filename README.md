<div align="center">

# ellisacoustics.com

**The personal site and living CV of Max Ellis, psychoacoustician.**

[**ellisacoustics.com**](https://ellisacoustics.com) · [Download the CV (PDF)](cv/Max-Ellis-CV.pdf)

![Hosted on GitHub Pages](https://img.shields.io/badge/hosted_on-GitHub_Pages-222?logo=github)
![Dependencies](https://img.shields.io/badge/runtime_dependencies-0-2a9d8f)
![Tracking](https://img.shields.io/badge/cookies_%26_tracking-none-2a9d8f)
![WCAG 2.2 AA](https://img.shields.io/badge/accessibility-WCAG_2.2_AA-3b528b)

<img src="docs/images/home-light.webp" alt="Home page in light mode: the question What does the future sound like, an air taxi and a drone above their landing pads, and four places to go next" width="49%"> <img src="docs/images/home-dark.webp" alt="The same page in dark mode" width="49%">

</div>

## What this is

A hand-built, framework-free website that doubles as a CV for a PhD candidate studying how people
perceive the sounds of drones and air taxis. It is deliberately small:
plain HTML, one stylesheet, one script, no bundler, no runtime dependencies and no third-party requests.

| Page | Purpose |
| --- | --- |
| [`index.html`](index.html) | Landing page: one question, who Max is and where to go next. It opens with the question put together piece by piece around a small window, which then grows into the page |
| [`research.html`](research.html) | Research statement, method, interactive diagrams, publications, references |
| [`about.html`](about.html) | Background, experience, education, collaborations, memberships, software, certificates |
| [`listen.html`](listen.html) | Password-protected listening test, kept out of search engines; ratings stay in the browser until exported as CSV |
| [`press.html`](press.html) | Press and media resources |
| [`contact.html`](contact.html) | Contact routes and the topics Max can speak on |
| [`accessibility.html`](accessibility.html), [`privacy.html`](privacy.html), [`credits.html`](credits.html) | Accessibility statement, privacy notice, credits and licences |

## Design principles

- **Fast.** The build inlines CSS and JS so the HTML is the only blocking request, and subsets the
  serif typeface to the characters each page actually uses (about 9 KB per face, WOFF2, preloaded).
- **Accessible.** WCAG 2.2 AA contrast in light and dark mode, semantic landmarks, visible focus,
  keyboard-operable controls, and every animation respects `prefers-reduced-motion`.
- **One set of text styles.** Sizes, weights and colours of text are set in `assets/css/type.css` and nowhere else: titles and
  names in black or white, everything that is read in grey, links in blue. `tools/qa/type.py` checks every word on every page.
- **The whole screen of a phone.** Safari colours the strips behind the clock and its own buttons itself; `tools/qa/strips.py`
  follows its rule through every animation, so they always match and fade with the page.
- **An opening that never shifts.** On Home the words and the blueprints of both aircraft appear exactly where the finished page has them,
  and fly on the same clock; `tools/qa/exact.js` compares the two pixel by pixel in three browser engines.
- **Colour-blind safe.** All data colours come from the viridis family.
- **Private by default.** No cookies, analytics or third-party hosts. The light/dark choice and any
  listening-test progress are kept in `localStorage` on the visitor's device.
- **Themeable.** One set of CSS custom properties drives light and dark mode, including every inline SVG illustration.

## Repository layout

```text
.
├── index.html, research.html, … Pages, served from the site root so URLs stay stable
├── assets/
│   ├── css/                    site.css (tokens, layout), sections.css (CV components),
│   │                           system.css (the design system) and type.css (every text style, loaded last)
│   ├── js/site.js              Menu, scroll-up bar, theme choices, heading balancer
│   ├── js/pass.js              The contour between pages, one animation for each page
│   ├── fonts/                  Sourcerer source fonts and per-page WOFF2 subsets (generated)
│   ├── images/                 Photographs and the social-share card
│   ├── lt/                     Encrypted listening-test audio
│   └── logos/                  Organisation and software marks (light and dark)
├── cv/                         The CV as a PDF, typeset from tools/cv.html
├── papers/                     Open-access copy of the publication
├── design/logo/                The Ellis Acoustics logo: horizontal, stacked, mark and one-colour versions (SVG)
├── design/aircraft/            The 3D model behind the landing page’s air taxi and drone, and the scripts that draw them and the blueprint
├── design/originals/           Unmodified source artwork that the logos were derived from
├── docs/                       Asset licences and README screenshots
├── tools/
│   ├── build.py                Inlines CSS/JS and subsets fonts into each page
│   ├── search.py               What search engines read; the site’s address is set here
│   ├── cv.html                 The CV itself: a two-page A4 document, written separately from the website
│   ├── make_cv.py              Typesets the CV and lists anything on the site that it is missing
│   ├── make_card.py            Renders the link-preview card (assets/images/og-card.png)
│   └── qa/                     HTML lint, browser smoke test, contrast audit, text styles, next-page links, the opening, the way home
├── favicon*, apple-touch-icon.png
├── robots.txt, sitemap.xml, llms.txt   For search engines and AI assistants (generated)
└── Makefile                    Shortcuts for the commands below
```

## Working on it

Requirements: Python 3.10+, plus `pip install fonttools playwright` and `playwright install chromium`
for the build, CV and browser checks. Viewing the site needs nothing but a browser.

```bash
make serve    # preview at http://localhost:8765
make build    # re-inline CSS/JS and re-subset fonts after editing assets/css or assets/js
make cv       # typeset cv/Max-Ellis-CV.pdf from tools/cv.html, and check it against the site
make card     # regenerate the link-preview card from tools/og-card.html (needs `make serve` running)
make check    # HTML lint, browser smoke test and contrast audit (needs `make serve` running)
```

Edit the readable sources in `assets/css` and `assets/js`, then run `make build`; the build rewrites
the marked blocks in each page in place, so it is safe to run repeatedly. Pushing to `main`
publishes the site through GitHub Pages.

## Credits and licence

- Source code (HTML, CSS, JavaScript, build scripts): [MIT](LICENSE).
- Text, photographs, the CV and the publication PDF are © Max Ellis, all rights reserved.
- Third-party logos remain the property of their owners; fonts and icon sets and their licences are listed in
  [`docs/asset-credits.md`](docs/asset-credits.md) and on the [credits page](https://ellisacoustics.com/credits.html).
