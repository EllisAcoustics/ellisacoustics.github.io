// Pages are here before they are asked for. As soon as this one can be seen, the pages in the menu are
// fetched, with the typefaces and drawings that they start with, and so is the CV wherever there is
// a button for it. Any other page is fetched the moment its link is pointed at, pressed or focused.
// The browser keeps what it is given for ten minutes, so all of it opens at once
(() => {
  const FRESH = 540_000; // milliseconds: nine minutes
  const requests = new Map(); // address: { at, body }

  /** Fetches a file unless it is here already. Resolves to its text once all of it has come, or to nothing */
  const get = (href) => {
    const address = href.split('#')[0];
    const earlier = requests.get(address);
    if (earlier && Date.now() - earlier.at < FRESH) return earlier.body;
    const body = fetch(address, { priority: 'low' })
      .then((response) => (response.ok ? response.text() : Promise.reject(response.status)))
      .catch(() => void requests.delete(address));
    requests.set(address, { at: Date.now(), body });
    return body;
  };

  site.prefetch = {
    /** Fetches a page. Resolves to whether all of it has come */
    load: async (href) => Boolean(await get(href)),
  };

  const isCV = (link) => link.pathname.startsWith('/cv/');
  const warm = (link) => {
    if (!link) return;
    const page = site.pageAt(link);
    if (page ? page !== site.page : isCV(link)) return get(link.href);
  };
  for (const kind of ['pointerover', 'touchstart', 'focusin']) {
    document.addEventListener(kind, (event) => warm(event.target.closest?.('a[href]')), {
      passive: true,
      capture: true,
    });
  }

  const { saveData, effectiveType = '' } = navigator.connection ?? {};
  const spare = saveData || effectiveType.includes('2g');
  if (spare || site.page === 'listen') return; // never beside the listening test's own sounds

  const warmMenu = async () => {
    const links = [...document.querySelectorAll('.home, .links .main a')];
    const pages = await Promise.all(links.map(warm));
    const starts = pages.flatMap((page) => [...(page ?? '').matchAll(/<link rel="preload" href="([\w./-]+)"/g)]);
    await Promise.all(starts.map(([, file]) => get(new URL(file, location.origin).href)));
    warm(document.querySelector('main a[href$="CV.pdf"]'));
  };
  addEventListener('load', () => setTimeout(warmMenu, 100));
})();
