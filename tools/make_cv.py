"""Typeset cv/Max-Ellis-CV.pdf from tools/cv.html, the CV's own document.

    python3 tools/make_cv.py        (no server needed)

The CV is written separately from the website. So that the two don't drift apart, this also compares
them: any job, date, degree, course, program, paper or contact detail on the site that the CV
doesn't have is listed at the end."""
import datetime, html, os, re, sys, tempfile

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'cv', 'Max-Ellis-CV.pdf')
FONTS = os.path.join(ROOT, 'assets', 'fonts')

# On the About page but left out of the CV on purpose: study before the first degree
LEFT_OUT = {'BTEC Level 3 Digital Synthesis and Sampling', 'SCQF Level 6 Sound Production'}


def font_faces(folder):
    """Fixed weights cut from the site's variable Inter, so the PDF embeds real fonts, not outlines."""
    faces = []
    for name, weight, src, opsz, wght in (('CV Sans', 400, 'inter-variable.woff2', 14, 400),
                                          ('CV Sans', 600, 'inter-variable.woff2', 14, 620),
                                          ('CV Display', 600, 'inter-variable.woff2', 32, 650)):
        font = instancer.instantiateVariableFont(TTFont(os.path.join(FONTS, src)), {'opsz': opsz, 'wght': wght})
        font.flavor = None
        label = f'{name.replace(" ", "")}-{weight}'
        for record in font['name'].names:
            if record.nameID in (1, 4, 6, 16):
                record.string = label
        path = os.path.join(folder, label + '.ttf')
        font.save(path)
        faces.append((name, weight, 'normal', path))
    for weight, style, src in ((400, 'normal', 'regular'), (600, 'normal', 'bold'), (400, 'italic', 'italic')):
        faces.append(('CV Serif', weight, style, os.path.join(FONTS, f'sourcerer-{src}.woff')))
    return ''.join(f'@font-face {{ font-family: "{n}"; font-weight: {w}; font-style: {s}; src: url("file://{p}"); }}\n'
                   for n, w, s, p in faces)


def words(markup):
    text = html.unescape(re.sub(r'<[^>]+>', ' ', re.sub(r'<(script|style)\b.*?</\1>', '', markup, flags=re.S)))
    return re.sub(r'\s+', ' ', text.replace('\u00a0', ' ')).strip()


def differences(cv):
    """What the site says that the CV doesn't."""
    def page(name):
        with open(os.path.join(ROOT, name), encoding='utf8') as f:
            return f.read()

    def squash(text):
        return re.sub(r'[\s,.()|]+', '', text).lower()

    about, research, contact, have = page('about.html'), page('research.html'), page('contact.html'), squash(words(cv))
    missing = []

    def need(kind, text):
        if text not in LEFT_OUT and squash(text) not in have:
            missing.append(f'{kind}: {text}')

    for entry in re.findall(r'<span class="date">(.*?)</span>\s*<h3>(.*?)</h3>', about):
        date, title = map(words, entry)
        need('Role or degree', title)
        if title not in LEFT_OUT:
            need(f'Dates of {title}', date)
    certs = about[about.index('id="certificates"'):]
    for title in re.findall(r'<h3>(.*?)</h3>', certs[:certs.index('</section>')]):
        need('Course', words(title))
    software = about[about.index('id="software"'):]
    for name in re.findall(r'<li[^>]*>\s*<(?:img|svg)[^>]*?(?:alt|aria-label)="([^"]+)"', software[:software.index('</section>')]):
        need('Software', html.unescape(name))
    for doi in re.findall(r'doi:(10\.[^<\s]+)</a>', research[research.index('id="publications"'):research.index('id="references"')]):
        need('Paper', doi)
    for detail in re.findall(r'href="(?:mailto:|https://orcid\.org/)([^"]+)"', contact) + re.findall(r'>(\+44[^<]+)<', contact):
        need('Contact', words(detail))
    return missing


def main():
    with open(os.path.join(ROOT, 'tools', 'cv.html'), encoding='utf8') as f:
        source = f.read()
    today = datetime.date.today().strftime('%B %Y')
    with tempfile.TemporaryDirectory() as folder:
        page_html = (source.replace("/* @fonts: make_cv.py puts the CV's fonts here */", font_faces(folder))
                     .replace('{{date}}', today)
                     .replace('src="../', f'src="file://{ROOT}/'))
        path = os.path.join(folder, 'cv.html')
        with open(path, 'w', encoding='utf8') as f:
            f.write(page_html)
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page()
            page.goto('file://' + path)
            page.evaluate('Promise.all([...document.fonts].map((font) => font.load()))')
            page.wait_for_timeout(200)
            page.pdf(path=OUT, prefer_css_page_size=True, print_background=True, tagged=True, outline=True)
            browser.close()
    try:                                    # author and subject, for library and reference software
        import pypdf
        writer = pypdf.PdfWriter(clone_from=OUT)
        writer.add_metadata({'/Title': 'Max Ellis: Curriculum Vitae', '/Author': 'Max Ellis',
                             '/Subject': 'Academic CV: psychoacoustics, drone and air taxi noise, machine learning'})
        writer.write(OUT)
        pages = len(writer.pages)
    except ImportError:
        pages = '?'
    print(f'cv/Max-Ellis-CV.pdf: {pages} pages, {os.path.getsize(OUT) // 1024} KB, dated {today}')
    missing = differences(source)
    if missing:
        print('On the site but not in the CV:')
        print('\n'.join('  ' + line for line in missing))
    else:
        print('The CV matches the About, Research and Contact pages.')
    return 1 if missing else 0


if __name__ == '__main__':
    sys.exit(main())
