"""Joins the stylesheets of one page and leaves out what that page does not use.

A rule stays if every class, id and element in one of its selectors is named somewhere in the page or its scripts. Then go the
animations that no remaining rule plays, and the variables that nothing remaining reads. It only ever looks at names, so a rule
is never dropped because of a state the page happens not to be in. A script that puts a name together may do so as `layer-${n}`:
everything that starts with layer- is then kept.
"""

import re

import tinycss2
from tinycss2.ast import FunctionBlock, HashToken, IdentToken, LiteralToken, SquareBracketsBlock

GROUPS = {'media', 'supports', 'container'}  # at-rules that hold other rules
ANY_OF = {'is', 'where', 'has'}


def bundle(css, page):
    """The rules in `css` that `page` (its HTML, scripts included) can use, one declaration to a line."""
    names = Names(page)
    rules = [_rule(node) for node in tinycss2.parse_stylesheet(css, skip_comments=True, skip_whitespace=True)]
    rules = _keep(rules, lambda rule: _prune(rule, names))
    # Without one variable or animation, another may have nothing left that reads it
    while (kept := _keep(rules, _is_read_in(_text(rules) + page))) != rules:
        rules = kept
    return _text(rules)


class Names:
    """Every name that the page or one of its scripts mentions"""

    def __init__(self, page):
        scripts = ' '.join(re.findall(r'<script\b(?![^>]*json)[^>]*>(.*?)</script>', page, re.S))
        scripts = re.sub(r'/\*.*?\*/|(?<![:\'"])//[^\n]*', '', scripts, flags=re.S)
        attributes = ' '.join(re.findall(r'\b(?:class|id)="([^"]*)"', page))
        self.words = set(re.findall(r'[A-Za-z_][\w-]*', f'{attributes} {scripts}'))
        self.beginnings = tuple(_beginnings(scripts))
        self.elements = {'html', 'body', 'from', 'to'}
        self.elements |= {name.lower() for name in re.findall(r'<([A-Za-z][\w-]*)', page)}
        self.elements |= set(re.findall(r"(?:createElement|make)\('([\w-]+)'", scripts))

    def has(self, name):
        return name in self.words or name.startswith(self.beginnings)


def _beginnings(text):
    """What comes before the number in names like `layer-${n}`"""
    return set(re.findall(r'([\w-]+-)\$\{', text))


# ---------- Reading ----------
def _rule(node):
    """A rule as a dictionary: its selectors and declarations, or, for an at-rule, its head and the rules or declarations in it"""
    if node.type == 'error':
        raise ValueError(f'line {node.source_line}: {node.message}')
    if node.type == 'qualified-rule':
        return {'selectors': _split(node.prelude), 'declarations': _declarations(node.content)}
    name = node.at_keyword
    head = f'@{name} {tinycss2.serialize(node.prelude).strip()}'.strip()
    if name in GROUPS or name == 'keyframes':
        inner = tinycss2.parse_rule_list(node.content, skip_comments=True, skip_whitespace=True)
        return {'head': head, 'rules': [_rule(rule) for rule in inner]}
    return {'head': head, 'declarations': _declarations(node.content)}


def _declarations(content):
    declarations = []
    for item in tinycss2.parse_declaration_list(content, skip_comments=True, skip_whitespace=True):
        if item.type == 'error':
            raise ValueError(f'line {item.source_line}: {item.message}')
        value = re.sub(r'\s+', ' ', tinycss2.serialize(item.value)).strip()
        declarations.append((item.name, f'{value} !important' if item.important else value))
    return declarations


def _split(tokens):
    """A list of selectors, at its commas"""
    parts = [[]]
    for token in tokens:
        if isinstance(token, LiteralToken) and token.value == ',':
            parts.append([])
        elif token.type != 'comment':
            parts[-1].append(token)
    return parts


# ---------- Leaving out ----------
def _keep(rules, choose):
    """The rules that `choose` leaves something of"""
    return [rule for rule in map(choose, rules) if rule]


def _is_keyframes(rule):
    return rule.get('head', '').startswith('@keyframes')


def _prune(rule, names):
    """The rule without the selectors that match nothing on the page"""
    if 'rules' in rule and not _is_keyframes(rule):
        rules = _keep(rule['rules'], lambda inner: _prune(inner, names))
        return rules and {**rule, 'rules': rules}
    if 'selectors' in rule:
        selectors = [selector for selector in rule['selectors'] if _is_possible(selector, names)]
        return selectors and rule['declarations'] and {**rule, 'selectors': selectors}
    return rule


def _is_possible(selector, names):
    before = None  # the punctuation in front of the name
    for token in selector:
        if isinstance(token, HashToken) and not names.has(token.value):
            return False
        if isinstance(token, IdentToken):
            if before == '.' and not names.has(token.value):
                return False
            if before not in ('.', ':') and token.value.lower() not in names.elements:
                return False
        if isinstance(token, FunctionBlock) and token.lower_name in ANY_OF:
            if not any(_is_possible(option, names) for option in _split(token.arguments)):
                return False
        if not isinstance(token, SquareBracketsBlock):
            before = token.value if isinstance(token, LiteralToken) else None
    return True


def _is_read_in(text):
    """A choice of the rules that something in `text` still plays or reads"""
    variables = set(re.findall(r'var\((--[\w-]+)', text)) | set(re.findall(r'[\'"](--[\w-]+)[\'"]', text))
    beginnings = tuple(b for b in _beginnings(text) if b.startswith('--'))
    is_read = lambda name: not name.startswith('--') or name in variables or name.startswith(beginnings)

    def choose(rule):
        if _is_keyframes(rule):
            name = re.escape(rule['head'].split()[1])
            return rule if re.search(rf'(?<!@keyframes )(?<![\w-]){name}(?![\w-])', text) else None
        if 'rules' in rule:
            rules = _keep(rule['rules'], choose)
            return rules and {**rule, 'rules': rules}
        if 'selectors' in rule:
            declarations = [declaration for declaration in rule['declarations'] if is_read(declaration[0])]
            return declarations and {**rule, 'declarations': declarations}
        return rule

    return choose


# ---------- Writing ----------
def _text(rules, depth=0):
    pad = '  ' * depth
    out = []
    for rule in rules:
        if 'rules' in rule:
            out.append(f'{pad}{rule["head"]} {{\n{_text(rule["rules"], depth + 1)}{pad}}}\n')
            continue
        head = rule.get('head') or f',\n{pad}'.join(
            re.sub(r'\s+', ' ', tinycss2.serialize(selector)).strip() for selector in rule['selectors']
        )
        lines = ''.join(f'{pad}  {name}: {value};\n' for name, value in rule['declarations'])
        out.append(f'{pad}{head} {{\n{lines}{pad}}}\n')
    return ''.join(out)
