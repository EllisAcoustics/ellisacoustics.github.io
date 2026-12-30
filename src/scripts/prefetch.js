// A page of the site starts loading the moment its link is pointed at, pressed or focused, and once
// this page has settled, so do the pages in the menu, one after another. The browser keeps what it
// is given for ten minutes, so a page fetched here opens at once
(() => {
  const FRESH = 540_000; // milliseconds: nine minutes
  const requests = new Map(); // address: { at, done, page, abort }

  site.prefetch = {
    /** Fetches a page unless it is here already. Resolves to whether all of it has come */
    load(href) {
      const address = href.split('#')[0];
      const earlier = requests.get(address);
      if (earlier && Date.now() - earlier.at < FRESH) return earlier.page;
      const controller = new AbortController();
      const request = { at: Date.now(), done: false, abort: () => controller.abort() };
      request.page = fetch(address, { signal: controller.signal, priority: 'low' })
        .then((response) => (response.ok ? response.text() : Promise.reject(response.status)))
        .then(() => (request.done = true))
        .catch(() => {
          requests.delete(address);
          return false;
        });
      requests.set(address, request);
      return request.page;
    },
    /** Gives up on a page that is still on its way */
    cancel(href) {
      const request = requests.get(href.split('#')[0]);
      if (request && !request.done) request.abort();
    },
  };

  const warm = (link) => {
    const page = link && site.pageAt(link);
    return page && page !== site.page ? site.prefetch.load(link.href) : undefined;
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
  addEventListener('load', () => {
    setTimeout(async () => {
      for (const link of document.querySelectorAll('.home, .links .main a')) await warm(link);
    }, 1200);
  });
})();
