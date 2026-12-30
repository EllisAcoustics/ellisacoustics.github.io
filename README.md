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
perceive the sounds of drones and air taxis. What a visitor gets is plain HTML with its own CSS and
JavaScript in it: no framework, no runtime dependencies and no third-party requests. It is put together
from small, readable files in [`src/`](src) by one Python script.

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

- **Fast.** Each page carries its styles and scripts, so the HTML is the only blocking request. The build leaves out
  every CSS rule that a page has no use for, and cuts the typefaces down to the characters on the site.
- **Accessible.** WCAG 2.2 AA contrast in light and dark mode, semantic landmarks, visible focus,
  keyboard-operable controls, and every animation respects `prefers-reduced-motion`. Every photo, icon, logo and
  diagram is described for screen readers, and `tools/qa/html_lint.py` fails if one is not.
- **One place for everything.** Colours, sizes and timings are in `src/styles/tokens.css`, and the size, weight and colour of
  text in `src/styles/text.css`: titles and names in black or white, everything that is read in grey, links in blue.
  `tools/qa/type.py` checks every word on every page.
- **The whole screen of a phone.** Safari colours the strips behind the clock and its own buttons itself; `tools/qa/strips.py`
  follows its rule through every animation, so they always match and fade with the page.
- **An opening that never shifts.** On Home the words and the blueprints of both aircraft appear exactly where the finished page
  has them, and fly on the same clock; `tools/qa/exact.js` compares the two pixel by pixel in three browser engines.
- **Colour-blind safe.** All data colours come from the viridis family.
- **Private by default.** No cookies, analytics or third-party hosts. The light/dark choice and any
  listening-test progress are kept in `localStorage` on the visitor's device.
- **Themeable.** One set of CSS custom properties drives light and dark mode, including every inline SVG illustration.

## Repository layout

```text
.
├── index.html, research.html, …   The finished pages, written by the build: edit src/ instead
├── src/
│   ├── pages/                  One template a page: its title, description and words
│   ├── layout/                 What pages share: the frame, the menu, the footer, and macros for logos and links
│   ├── drawings/               Every icon, logo and diagram that is drawn in a page (SVG), and Home's vertiport
│   ├── styles/                 The stylesheets: tokens.css first, text.css last, and pages/ for what one page needs
│   └── scripts/                The scripts, one job to a file
├── assets/
│   ├── fonts/                  The typefaces, and in sub/ the parts of them that the site uses (generated)
│   ├── images/                 Photographs, the two aircraft and the link preview
│   ├── logos/                  Organisations and software (light and dark)
│   ├── badges/                 Certificates
│   └── lt/                     Encrypted listening-test audio
├── cv/                         The CV as a PDF, typeset from tools/cv.html
├── papers/                     Open-access copy of the publication
├── design/
│   ├── logo/, banner/          The Ellis Acoustics logo: horizontal, stacked, mark and one-colour versions (SVG)
│   ├── aircraft/               The 3D model behind Home's air taxi and drone, and the scripts that draw them and the blueprint
│   └── originals/              Unmodified source artwork that the logos were derived from
├── docs/                       Asset licences and README screenshots
├── tools/
│   ├── build.py                Builds the pages from src/
│   ├── stylesheet.py           Joins the stylesheets of a page and leaves out what it does not use
│   ├── search.py               What search engines read; the site's address is set here
│   ├── cv.html, make_cv.py     The CV, a two-page A4 document, and the script that typesets it and compares it with the site
│   ├── link-preview.html, make_link_preview.py   The picture shown when a page is shared
│   └── qa/                     The checks: HTML, contrast, text styles, interactions, the opening to the pixel, and more
├── ellis-acoustics-icon*       The icon in browser tabs and on phones
├── robots.txt, sitemap.xml, llms.txt   For search engines and AI assistants (generated)
└── Makefile                    Shortcuts for the commands below
```

## Working on it

Viewing the site needs nothing but a browser. Building it needs Python 3.10+ and `pip install -r tools/requirements.txt`;
the CV and the browser checks also need `pip install playwright pypdf` and `playwright install`.

```bash
make serve    # preview at http://localhost:8765
make build    # build the pages from src/
make format   # one code style for the CSS, JavaScript and Python (Prettier and Black)
make cv       # typeset cv/Max-Ellis-CV.pdf from tools/cv.html, and compare it with the site
make preview  # draw the link preview from tools/link-preview.html
make check    # HTML, browser smoke test, contrast, text styles and phone strips (needs `make serve` running)
```

Edit the files in `src/`, run `make build`, and commit the pages along with them. Pushing to `main`
publishes the site through GitHub Pages.

## Credits and licence

- Source code (HTML, CSS, JavaScript, build scripts): [MIT](LICENSE).
- Text, photographs, the CV and the publication PDF are © Max Ellis, all rights reserved.
- Third-party logos remain the property of their owners; fonts and icon sets and their licences are listed in
  [`docs/asset-credits.md`](docs/asset-credits.md) and on the [credits page](https://ellisacoustics.com/credits.html).
