"""Checks every page without a browser: well-formed HTML, unique ids, links and files that exist, headings in order, a description
for every picture, and no class that nothing uses. Prints what it finds and fails if there is anything.

    python3 tools/qa/html_lint.py
"""

import glob
import os
import re
import sys
from html.parser import HTMLParser
from urllib.parse import unquote, urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
CLOSES_ITSELF = {'p', 'li', 'option', 'tr', 'td', 'th', 'thead', 'tbody', 'dt', 'dd'}


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.open = []  # the elements this place is inside: name, attributes, line
        self.problems = []
        self.ids = {}
        self.classes = {}
        self.references = []
        self.headings = []
        self.feed(source)
        self.problems += [f'line {line}: <{name}> is never closed' for name, _, line in self.open]

    def report(self, what):
        self.problems.append(f'line {self.getpos()[0]}: {what}')

    def handle_starttag(self, name, attributes):
        self.element(name, dict(attributes))
        if name not in VOID:
            self.open.append((name, dict(attributes), self.getpos()[0]))

    def handle_startendtag(self, name, attributes):
        self.element(name, dict(attributes))

    def handle_endtag(self, name):
        if name not in [opened for opened, _, _ in self.open]:
            self.report(f'</{name}> closes nothing')
            return
        while (last := self.open.pop())[0] != name:
            if last[0] not in CLOSES_ITSELF:
                self.report(f'</{name}> comes before </{last[0]}> (line {last[2]})')

    def element(self, name, attributes):
        line = self.getpos()[0]
        if 'id' in attributes:
            if attributes['id'] in self.ids:
                self.report(f'id {attributes["id"]} is taken (line {self.ids[attributes["id"]]})')
            self.ids[attributes['id']] = line
        for word in (attributes.get('class') or '').split():
            self.classes.setdefault(word, line)
        for key in ('href', 'src', 'poster'):
            if attributes.get(key):
                self.references.append((attributes[key], line))
        self.references += [(part.split()[0], line) for part in attributes.get('srcset', '').split(',') if part.strip()]
        self.references += [(f'#{i}', line) for i in attributes.get('aria-labelledby', '').split()]
        self.references += [(f'#{i}', line) for i in attributes.get('aria-describedby', '').split()]
        if re.fullmatch('h[1-6]', name):
            level = int(name[1])
            if level > (self.headings[-1] if self.headings else 0) + 1:
                self.report(f'<{name}> skips a level')
            self.headings.append(level)
        if name in ('img', 'svg'):
            self.picture(name, attributes)

    def picture(self, name, attributes):
        """Every picture says what it shows, or is part of one that does, or says that it only decorates"""
        around = [opened for _, opened, _ in self.open]
        if any(opened.get('role') == 'img' or opened.get('aria-hidden') == 'true' for opened in around):
            return
        if name == 'img':
            if not attributes.get('alt'):
                self.report(f'{attributes.get("src")} has no description')
            if not {'width', 'height'} <= attributes.keys():
                self.report(f'{attributes.get("src")} has no width and height')
        elif attributes.get('aria-hidden') != 'true':
            if attributes.get('role') not in ('img', 'group') or not attributes.get('aria-label'):
                self.report('a drawing has no description')


def exists(address):
    """Whether something on this site is there; None for addresses elsewhere"""
    parts = urlparse(address)
    if parts.scheme or parts.netloc:
        return None
    path = os.path.normpath(os.path.join(ROOT, unquote(parts.path).lstrip('/')))
    return any(map(os.path.isfile, (path, f'{path}.html', os.path.join(path, 'index.html'))))


def check(source):
    page = Page(source)
    problems = page.problems
    if page.headings.count(1) != 1:
        problems.append(f'{page.headings.count(1)} main headings')
    for address, line in page.references:
        if address.startswith('#'):
            if address[1:] and address[1:] not in page.ids:
                problems.append(f'line {line}: nothing has the id {address[1:]}')
        elif exists(address) is False:
            problems.append(f'line {line}: {address} does not exist')
    code = ' '.join(re.findall(r'<(?:script|style)>(.*?)</(?:script|style)>', source, re.S))
    for name, line in page.classes.items():
        if not re.search(rf'(?<![\w-]){re.escape(name)}(?![\w-])', code) and not re.search(
            rf'(?<![\w-]){re.escape(name.rsplit("-", 1)[0])}-\$\{{', code
        ):
            problems.append(f'line {line}: nothing uses the class {name}')
    return problems


def main():
    found = 0
    for path in sorted(glob.glob(os.path.join(ROOT, '*.html'))):
        with open(path, encoding='utf-8') as f:
            for problem in check(f.read()):
                print(f'{os.path.basename(path)}, {problem}')
                found += 1
    print(f'html: {found} problems')
    return min(found, 1)


if __name__ == '__main__':
    sys.exit(main())
