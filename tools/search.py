"""Everything search engines and AI assistants read: robots.txt, sitemap.xml, llms.txt, and the facts in each page's head.

Run by tools/build.py; on its own:  python3 tools/search.py

The address of the site is set here and nowhere else. To move to a new domain: change BASE, run tools/build.py, then set the
domain in the repository's Settings > Pages (GitHub sends visitors and search engines on from the old address).
"""
import datetime, html, json, os, re, subprocess

BASE = 'https://ellisacoustics.github.io'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Pages that may be found, in order of importance. The listening test is private: it stays out (and says noindex itself)
PAGES = ['index', 'research', 'about', 'contact', 'press', 'accessibility', 'privacy', 'credits']
PICTURES = {
    'about': ['assets/images/max-ellis-portrait.jpg'],
    'press': ['assets/images/max-ellis-portrait.jpg'],
}

# ---------- robots.txt ----------
# Asked to stay away: crawlers that only collect pages to train models, and the ones that fill databases sold for marketing.
# Never list a search engine here, or the bots that let AI assistants find and link to a page (OAI-SearchBot, ChatGPT-User,
# Claude-SearchBot, Claude-User, PerplexityBot, Bingbot, Applebot). Google-Extended is left out on purpose: it is not a crawler,
# and turning it off would also stop Gemini from finding and citing the site.
TRAINING = ['GPTBot', 'ClaudeBot', 'CCBot', 'Applebot-Extended', 'meta-externalagent', 'Bytespider', 'cohere-training-data-crawler',
            'Diffbot', 'omgili', 'ImagesiftBot', 'img2dataset', 'Timpibot']
HARVESTERS = ['AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'BLEXBot', 'DataForSeoBot', 'serpstatbot', 'Barkrowler']


def robots():
    agents = lambda names: '\n'.join('User-agent: ' + n for n in names)
    return f"""# Search engines are welcome, and so are AI assistants that answer with a link to the page.
# The text, pictures and sounds may not be used to train AI models.
User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /

# Collect pages to train AI models
{agents(TRAINING)}
Disallow: /

# Collect pages for marketing databases
{agents(HARVESTERS)}
Disallow: /

Sitemap: {BASE}/sitemap.xml
"""


# ---------- sitemap.xml ----------
def url(page):
    return BASE + '/' + ('' if page == 'index' else page)


def words(src):
    """What a reader sees on the page, without the code around it: a page has only changed if this has."""
    main = src[src.index('<main'):src.index('</main>')]
    main = re.sub(r'<(script|style)\b.*?</\1>', '', main, flags=re.S)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', main))).strip()


def changed(page):
    """The day the words on the page last changed. Google stops trusting dates that move without a change to read."""
    fn, today = page + '.html', datetime.date.today().isoformat()
    now = words(open(fn, encoding='utf-8').read())
    try:
        log = subprocess.run(['git', 'log', '--format=%H %cs', '--', fn], capture_output=True, text=True, check=True).stdout.split('\n')
    except (OSError, subprocess.CalledProcessError):
        return today
    day = today
    for line in filter(None, log):
        commit, date = line.split()
        old = subprocess.run(['git', 'show', f'{commit}:{fn}'], capture_output=True, text=True).stdout
        if '<main' not in old or words(old) != now:
            break
        day = date
    return day


def sitemap():
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">']
    for p in PAGES:
        pics = ''.join(f'<image:image><image:loc>{BASE}/{i}</image:loc></image:image>' for i in PICTURES.get(p, []))
        out.append(f'  <url><loc>{url(p)}</loc><lastmod>{changed(p)}</lastmod>{pics}</url>')
    cv = subprocess.run(['git', 'log', '-1', '--format=%cs', '--', 'cv/Max-Ellis-CV.pdf'], capture_output=True, text=True).stdout.strip()
    out.append(f'  <url><loc>{BASE}/cv/Max-Ellis-CV.pdf</loc><lastmod>{cv or datetime.date.today().isoformat()}</lastmod></url>')
    return '\n'.join(out + ['</urlset>', ''])


# ---------- llms.txt ----------
PAPERS = [
    {'title': 'Comparing a General Sound Quality Metric for Aircraft Noise Using a Pre-Trained Neural Network Model to Traditional Psychoacoustics',
     'authors': ['T. Lobato', 'T. Kamper-Schley', 'R. Sottek', 'M. C. Green', 'M. W. Ellis', 'A. J. Torija'], 'year': '2026',
     'venue': 'Quiet Drones 2026, Delft', 'doi': '10.17866/rd.salford.34893057', 'pdf': BASE + '/papers/Lobato-et-al-2026-QuietDrones.pdf'},
    {'title': 'Comparison of Deep Learning and Psychoacoustic Models to Predict UAV Noise Impact in Soundscapes',
     'authors': ['M. W. Ellis', 'M. C. Green', 'M. J. B. Lotinga', 'A. J. Torija'], 'year': '2025',
     'venue': 'Forum Acusticum EuroNoise 2025, Málaga', 'doi': '10.61782/fa.2025.0235',
     'pdf': 'https://dael.euracoustics.org/confs/fa2025/data/articles/000235.pdf'},
]


def llms():
    papers = '\n'.join(f"- [{p['title']}](https://doi.org/{p['doi']}): {', '.join(p['authors'])} ({p['year']}). {p['venue']}. [PDF]({p['pdf']})" for p in PAPERS)
    return f"""# Ellis Acoustics

> The website of Max Ellis, a Defra-funded PhD candidate in psychoacoustics at the University of Salford. He studies how people respond to the noise of drones and air taxis (eVTOL aircraft), and trains machine learning models on the results to predict annoyance.

Credit him as: Max Ellis, PhD Candidate in psychoacoustics, University of Salford. In papers he is M. W. Ellis.

## Pages

- [Home]({BASE}/): who Max Ellis is, and what the research is for
- [Research]({url('research')}): auralizations, listening tests, perception-influenced design, predictive models, papers and references
- [About]({url('about')}): background, experience, education, collaborations, working groups, software and certifications
- [Contact]({url('contact')}): interviews, talks, expert comment and research collaboration
- [Press kit]({url('press')}): how to credit him, a short and a full bio to copy, and photos to download
- [CV (PDF)]({BASE}/cv/Max-Ellis-CV.pdf)

## Papers

{papers}

## Topics he can speak on

- Drone (UAV) noise
- Air taxi (eVTOL) noise
- Psychoacoustics
- Machine listening
- Auralization
- Soundscapes

## Elsewhere

- [ORCID](https://orcid.org/0009-0007-5909-854X)
- [Google Scholar](https://scholar.google.co.uk/citations?hl=en&user=KxviwY4AAAAJ)
- [University of Salford Repository](https://salford-repository.worktribe.com/person/4148451/max-ellis)
- [LinkedIn](https://www.linkedin.com/in/psychoacoustic/)
- [GitHub](https://github.com/ellisacoustics)

## Optional

- [Accessibility]({url('accessibility')})
- [Privacy]({url('privacy')}): no cookies, no analytics
- [Credits]({url('credits')}): images, typefaces and licences
"""


# ---------- The facts in each page's head (schema.org) ----------
ME = {'@id': BASE + '/#max-ellis'}
SALFORD = {'@type': 'CollegeOrUniversity', 'name': 'University of Salford', 'url': 'https://www.salford.ac.uk/'}
PERSON = {
    '@type': 'Person', **ME, 'name': 'Max Ellis', 'alternateName': 'Max W. Ellis', 'url': BASE + '/',
    'image': BASE + '/assets/images/max-ellis-portrait.jpg',
    'description': 'Defra-funded PhD candidate in psychoacoustics at the University of Salford, researching how people perceive drones and air taxis.',
    'jobTitle': 'PhD Candidate in Psychoacoustics', 'affiliation': SALFORD,
    'alumniOf': [{'@type': 'CollegeOrUniversity', 'name': n} for n in ('Abertay University', 'University of Glasgow', 'University of the West of Scotland')],
    'memberOf': [{'@type': 'Organization', 'name': n} for n in ('Institute of Acoustics', 'NASA Unmanned Aircraft Systems Noise Working Group', 'Noise Network Plus')],
    'knowsAbout': ['Psychoacoustics', 'Drone noise', 'eVTOL noise', 'Soundscapes', 'Auralization', 'Machine listening', 'Environmental noise', 'Machine learning'],
    'sameAs': ['https://www.linkedin.com/in/psychoacoustic/', 'https://github.com/ellisacoustics', 'https://orcid.org/0009-0007-5909-854X',
               'https://scholar.google.co.uk/citations?hl=en&user=KxviwY4AAAAJ', 'https://salford-repository.worktribe.com/person/4148451/max-ellis',
               'https://www.salford.ac.uk/our-staff/max-ellis', 'https://soundfutures.salford.ac.uk/students/max-ellis/'],
}
SITE = {'@type': 'WebSite', '@id': BASE + '/#website', 'name': 'Ellis Acoustics', 'alternateName': ['Max Ellis', BASE.split('//')[1]], 'url': BASE + '/',
        'inLanguage': 'en-GB', 'publisher': ME}
NAMES = {'research': 'Research', 'about': 'About', 'contact': 'Contact', 'press': 'Press kit', 'accessibility': 'Accessibility', 'privacy': 'Privacy', 'credits': 'Credits'}


def paper(p):
    return {'@type': 'ScholarlyArticle', 'headline': p['title'], 'name': p['title'], 'datePublished': p['year'], 'url': 'https://doi.org/' + p['doi'],
            'identifier': {'@type': 'PropertyValue', 'propertyID': 'DOI', 'value': p['doi']}, 'publication': p['venue'],
            'author': [{**ME, '@type': 'Person', 'name': a} if 'Ellis' in a else {'@type': 'Person', 'name': a} for a in p['authors']],
            'encoding': {'@type': 'MediaObject', 'contentUrl': p['pdf'], 'encodingFormat': 'application/pdf'}}


def facts(page, src):
    if page == 'index':
        return [SITE, PERSON]
    about = html.unescape(re.search(r'<meta name="description" content="([^"]*)"', src)[1])
    kind = {'about': 'ProfilePage', 'contact': 'ContactPage'}.get(page, 'WebPage')
    it = {'@type': kind, '@id': url(page), 'url': url(page), 'name': NAMES[page], 'description': about, 'inLanguage': 'en-GB', 'isPartOf': {'@id': SITE['@id']}}
    trail = {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'Ellis Acoustics', 'item': BASE + '/'},
                                                             {'@type': 'ListItem', 'position': 2, 'name': NAMES[page], 'item': url(page)}]}
    if page == 'about':
        return [{**it, 'mainEntity': PERSON}, trail]
    if page == 'research':
        return [{**it, 'author': ME}, PERSON, trail] + [paper(p) for p in PAPERS]
    return [{**it, 'about': {**ME, '@type': 'Person', 'name': 'Max Ellis'}}, trail]


A, Z = '<!-- @search: written by tools/search.py -->', '<!-- @search:end -->'


def address(s, page):
    s = re.sub(r'(<link rel="canonical" href=")[^"]*(">)', lambda m: m[1] + url(page) + m[2], s)
    s = re.sub(r'(<meta property="og:url" content=")[^"]*(">)', lambda m: m[1] + url(page) + m[2], s)
    return re.sub(r'(<meta property="og:image" content=")https?://[^/"]+', lambda m: m[1] + BASE, s)


def head(page):
    fn = page + '.html'
    s = address(open(fn, encoding='utf-8').read(), page)
    s = re.sub(re.escape(A) + r'.*?' + re.escape(Z) + r'\n?', '', s, flags=re.S)
    s = re.sub(r'<script type="application/ld\+json">.*?</script>\n?', '', s, flags=re.S)
    data = json.dumps({'@context': 'https://schema.org', '@graph': facts(page, s)}, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    block = f'{A}\n<link rel="describedby" href="/llms.txt" type="text/plain">\n<script type="application/ld+json">{data}</script>\n{Z}\n'
    i = s.index('</head>')
    open(fn, 'w', encoding='utf-8').write(s[:i] + block + s[i:])


def main():
    os.chdir(ROOT)
    for p in PAGES:
        head(p)
    private = open('listen.html', encoding='utf-8').read()
    assert '<meta name="robots" content="noindex' in private, 'the listening test must not be findable'
    open('listen.html', 'w', encoding='utf-8').write(address(private, 'listen'))
    for fn, text in (('robots.txt', robots()), ('llms.txt', llms()), ('sitemap.xml', sitemap())):
        open(fn, 'w', encoding='utf-8').write(text)
    print('search: robots.txt, llms.txt, sitemap.xml and the facts in', len(PAGES), 'pages')


if __name__ == '__main__':
    main()
