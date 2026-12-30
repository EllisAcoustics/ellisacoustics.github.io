"""Builds the site: src/ goes in, the pages at the top of the repository come out.

    pip install -r tools/requirements.txt
    python3 tools/build.py

  src/pages/      one template a page: its title, description and words
  src/layout/     what pages share: the frame, the menu, the footer, and macros for logos, arrows and links
  src/drawings/   every icon, logo and diagram that is drawn in the page itself (SVG)
  src/styles/     the stylesheets, in the order of STYLES below; src/styles/pages/ holds what only one page needs
  src/scripts/    the scripts, one job to a file

Each page carries its own styles and scripts, so it is the only thing the browser has to wait for. It gets no rule it does not
use (stylesheet.py). The typefaces are cut down to the characters the site shows, and served from here so that every device
shows the same ones. Then robots.txt, sitemap.xml and llms.txt are written (search.py, where the site's address is set).
"""

import hashlib
import html
import os
import re

import jinja2
from fontTools import subset

import search
import stylesheet

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')

# Every page: its name in menus and search results, and the page its last link leads to
PAGES = {
    'index': ('Home', None),
    'research': ('Research', 'about'),
    'about': ('About', 'listen'),
    'listen': ('Listen', 'contact'),
    'contact': ('Contact', 'index'),
    'press': ('Press kit', 'contact'),
    'privacy': ('Privacy', 'accessibility'),
    'accessibility': ('Accessibility', 'credits'),
    'credits': ('Image credits', 'index'),
    '404': ('Page not found', None),
}
NAMES = {page: name for page, (name, _) in PAGES.items()}

# The stylesheets every page starts from, and those that come after its own. Later ones win
STYLES = ['tokens', 'base', 'navigation', 'page-change', 'sections']
LAST = ['text', 'print']

# ---------- Typefaces ----------
FONTS = 'assets/fonts/sub'
SANS = {
    'sans': ('inter-variable.woff2', 'Inter', 'normal'),
    'sans-italic': ('inter-variable-italic.woff2', 'Inter', 'italic'),
    'mono': ('geist-mono-variable.woff2', 'Geist Mono', 'normal'),
}
SERIF = {
    'serif': ('sourcerer-regular.woff', 400, 'normal'),
    'serif-italic': ('sourcerer-italic.woff', 400, 'italic'),
    'serif-bold': ('sourcerer-bold.woff', 700, 'normal'),
}
# Fetched along with the page, because they are in its first screen. Home's opening waits for its headline's typeface
PRELOAD = {'index': ['sans', 'sans-italic'], 'research': ['sans', *SERIF]}
# Fonts every device has, stretched to the size of ours, so that text barely moves in the moment before ours arrive
STAND_INS = {
    'Inter': '''@font-face {
  font-family: "Inter fallback";
  src: local("Arial"), local("ArialMT"), local("Liberation Sans"), local("Arimo"), local("Helvetica");
  size-adjust: 107.4%;
  ascent-override: 90.2%;
  descent-override: 22.5%;
  line-gap-override: 0%;
}
''',
    'Sourcerer': '''@font-face {
  font-family: "Sourcerer fallback";
  src: local("Times New Roman"), local("TimesNewRomanPSMT"), local("Liberation Serif"), local("Tinos");
  size-adjust: 111.1%;
  ascent-override: 72%;
  descent-override: 18%;
  line-gap-override: 0%;
}
''',
}
ALWAYS = {chr(c) for c in range(0x20, 0x7F)} | set('–—‘’“”…·×→←↗↘↑↓°±²³µ€£©®™−≈≤≥✓')
SANS_FEATURES = 'kern liga calt ccmp locl mark mkmk rvrn case tnum lnum pnum frac numr dnom sups subs'.split()
SERIF_FEATURES = 'kern liga calt onum lnum tnum case'.split()


def cut(name, source, characters, features, names=()):
    """A typeface with only these characters. Its address changes with its content, so browsers may keep it for good."""
    options = subset.Options(flavor='woff2', hinting=False, desubroutinize=True, notdef_outline=True)
    options.layout_features, options.name_IDs = features, list(names)
    options.drop_tables += ['meta']
    font = subset.load_font(os.path.join(ROOT, 'assets/fonts', source), options)
    cutter = subset.Subsetter(options)
    cutter.populate(text=''.join(sorted(characters)))
    cutter.subset(font)
    draft = os.path.join(ROOT, FONTS, name + '.draft')
    subset.save_font(font, draft, options)
    with open(draft, 'rb') as f:
        digest = hashlib.sha1(f.read()).hexdigest()[:8]
    path = f'{FONTS}/{name}.{digest}.woff2'
    os.replace(draft, os.path.join(ROOT, path))
    return path


def font_face(family, path, weight, style):
    return (
        f'@font-face {{\n  font-family: "{family}";\n  src: url("{path}") format("woff2");\n'
        f'  font-weight: {weight};\n  font-style: {style};\n  font-display: swap;\n}}\n'
    )


# ---------- Pages ----------
def read(*path):
    with open(os.path.join(SRC, *path), encoding='utf-8') as f:
        return f.read()


LINE = 'fill="none" stroke="currentColor"'
UNSTYLED = {  # what the parts of a diagram look like where there is no stylesheet
    'flow': LINE,
    'axis': LINE,
    'rim': LINE,
    'guide': 'fill="none" stroke="#8886"',
    'outline': LINE,
    'disc': 'fill="none"',
    'blank': 'fill="none"',
    'stage': 'fill="currentColor" font-size="20" font-weight="700"',
    'branch': 'fill="currentColor" font-size="15"',
    'corner': 'fill="currentColor" font-size="16"',
    'formula': 'fill="currentColor" font-size="15"',
}
STEPS = {'purple': '#7a75bf', 'teal': '#1f9296', 'green': '#3a9d47', 'gold': '#a79401'}  # clear on white and on black


def unstyled(svg):
    """A reading mode keeps a diagram but not its styles, and turns it into black boxes. So its parts also say what they look like
    themselves; wherever the stylesheet is read, it has the last word"""
    for part, look in UNSTYLED.items():
        svg = re.sub(rf'(<\w+ class="{part}\b[^"]*")', rf'\1 {look}', svg)
    for colour, line in STEPS.items():
        svg = re.sub(
            rf'(<g class="step {colour}\b[^>]*>\s*<desc>[^<]*</desc>\s*<(?:rect|path))',
            rf'\1 fill="none" stroke="{line}" stroke-width="1.3"',
            svg,
        )
    svg = re.sub(r'(<g class="terminal"[^>]*>\s*<rect)', rf'\1 {LINE}', svg)
    return re.sub(r'<text(?![^>]* fill=)', '<text fill="currentColor" font-size="16"', svg)


def drawing(name, label='', classes=''):
    """A drawing from src/drawings, in the page. With a label it is a picture with that description; without, it is decoration."""
    head, rest = read('drawings', name + '.svg').strip().split('>', 1)
    diagram = name.startswith('diagrams/')
    if diagram:
        rest = unstyled(rest)
    if (label or diagram) and ' height=' not in head:
        x, y, w, h = map(float, re.search(r'viewBox="([^"]+)"', head)[1].split())
        width = {'icon': 44, 'icon small': 28}.get(classes, w)  # until the stylesheet gives it another
        head += f' width="{width:.0f}" height="{width * h / w:.0f}"'
    if classes:
        head = (
            head.replace('class="', f'class="{classes} ')
            if 'class="' in head
            else head.replace('<svg', f'<svg class="{classes}"')
        )
    if label:
        head += f' role="img" aria-label="{html.escape(label)}"'
    elif 'role=' not in head:
        head += ' aria-hidden="true"'
    return f'{head}>{rest}'


def script(names):
    """Scripts from src/scripts, one after another"""
    return '<script>\n' + '\n\n'.join(read('scripts', name + '.js').strip() for name in names) + '\n</script>'


BLOCKS = {
    'html',
    'head',
    'body',
    'header',
    'nav',
    'main',
    'section',
    'footer',
    'div',
    'ul',
    'ol',
    'li',
    'figure',
    'form',
    'fieldset',
    'table',
    'thead',
    'tbody',
    'tr',
    'a',
    'p',
    'button',
    'svg',
    'g',
    'defs',
}


def indent(page):
    """Two spaces for every element a line is inside. The insides of styles and scripts keep their own shape."""
    out, depth, inside, shift = [], 0, None, ''
    for line in page.split('\n'):
        text = line.strip()
        if inside:
            if text.startswith(f'</{inside}>'):
                inside, line = None, shift + text
            out.append(line.rstrip() if inside is None or not text else shift + '  ' + line.rstrip())
            continue
        tags = re.findall(r'<(/?)([a-zA-Z][\w-]*)(?:"[^"]*"|\'[^\']*\'|[^>"\'])*?(/?)>', text)
        closing = 0
        for end, name, _ in tags:
            if not end or name not in BLOCKS:
                break
            closing += 1
        level = max(0, depth - closing)
        out.append('  ' * level + text if text else '')
        depth += sum((-1 if end else 0 if empty else 1) for end, name, empty in tags if name in BLOCKS)
        opened = re.fullmatch(r'<(script|style)\b[^>]*>', text)
        if opened:
            inside, shift = opened[1], '  ' * level
    return re.sub(r'\n{3,}', '\n\n', '\n'.join(out)).strip() + '\n'


def render(env):
    """Every page with its words in place, but without its typefaces and styles: those follow from the words"""
    for page, (_, following) in PAGES.items():
        context = {'page': page, 'next': following, 'url': search.url(page), 'css': '@css@', 'preload': ['@preload@']}
        module = env.get_template(f'pages/{page}.html').make_module(context)
        yield page, str(module), module.styles


def typefaces(pages):
    """Cuts the typefaces to the characters on the pages, and returns their files"""
    everything = {c for text in pages.values() for c in html.unescape(text) if c >= ' '} | ALWAYS
    in_serif = {c for c in html.unescape(pages['research']) if c >= ' '}
    before = set(os.listdir(FONTS))
    files = {k: cut(k, source, everything, SANS_FEATURES, range(7)) for k, (source, _, _) in SANS.items()}
    files |= {k: cut(k, source, in_serif, SERIF_FEATURES) for k, (source, _, _) in SERIF.items()}
    for old in before - {os.path.basename(path) for path in files.values()}:
        os.remove(os.path.join(FONTS, old))
    return files


def styles(page, text, own, files):
    """The page's own stylesheet: the typefaces, and every rule it uses"""
    faces = STAND_INS['Inter'] + ''.join(
        font_face(family, files[k], '100 900', style) for k, (_, family, style) in SANS.items()
    )
    if page == 'research':
        faces += STAND_INS['Sourcerer']
        faces += ''.join(font_face('Sourcerer', files[k], weight, style) for k, (_, weight, style) in SERIF.items())
    sheets = [*STYLES, *(f'pages/{name}' for name in own), *LAST]
    return faces + stylesheet.bundle('\n'.join(read('styles', f'{name}.css') for name in sheets), text)


def main():
    os.chdir(ROOT)
    env = jinja2.Environment(
        loader=jinja2.FileSystemLoader([os.path.join(SRC, 'layout'), SRC]),
        trim_blocks=True,
        lstrip_blocks=True,
        keep_trailing_newline=True,
        undefined=jinja2.StrictUndefined,
    )
    env.globals.update(
        drawing=drawing, script=script, facts=search.facts, NAMES=NAMES, FOUND=search.PAGES, BASE=search.BASE
    )
    env.globals['ui'] = env.get_template('macros.html').module

    drafts = {page: (text, own) for page, text, own in render(env)}
    files = typefaces({page: text for page, (text, _) in drafts.items()})
    for page, (text, own) in drafts.items():
        if page == '404':  # shown at any address, however deep
            files = {k: '/' + path for k, path in files.items()}
        preload = re.search(r'^.*@preload@.*\n', text, re.M)[0]
        fetched = ''.join(preload.replace('@preload@', files[k]) for k in PRELOAD.get(page, ['sans']))
        text = text.replace(preload, fetched).replace('@css@', styles(page, text, own, files).rstrip())
        with open(f'{page}.html', 'w', encoding='utf-8') as f:
            f.write(indent(text))
        print(f'{page}.html: {len(text.encode()) / 1024:.0f} KB')
    search.write()


if __name__ == '__main__':
    main()
