/* Following a link to another page of the site: that page's colour covers this one, but only once
   the page itself is here. If it is slow to come, this page stays in view and the browser shows
   that it is loading, instead of a blank colour. Pressing the contour on Home plays Home's
   animation again, on the page that is already there. */
(() => {
  const { root, page, calm, pageChange, prefetch } = site;
  const { wait } = pageChange;
  let trip = null; // the page being gone to: { href, timers, decided }

  const stay = () => {
    if (!trip) return;
    trip.timers.forEach(clearTimeout);
    trip = null;
    if (!root.classList.contains('leaving')) return;
    root.classList.remove('leaving');
    site.browserBar.release();
  };

  const goTo = (link) => {
    stay(); // changed their mind: only the last link pressed counts
    const current = { href: link.href, timers: [], decided: false };
    trip = current;
    const later = (action, ms) => current.timers.push(setTimeout(action, ms));
    const decide = (isHere) => {
      if (trip !== current || current.decided) return;
      current.decided = true;
      if (!isHere) {
        trip = null; // what has come of it so far is not lost: the browser carries on from there
        location.href = current.href;
        return;
      }
      pageChange.fill(site.pageAt(link));
      root.classList.add('leaving');
      later(() => (location.href = current.href), wait(170));
      later(stay, 2700); // it never came after all: this page comes back
    };
    prefetch.load(current.href).then(decide);
    later(() => decide(false), 100);
  };

  const homeAgain = (link) => {
    const byKeyboard = link.matches(':focus-visible');
    const toTop = () => {
      dispatchEvent(new Event('home:again')); // the menu shuts, and the aircraft go back to where they are both on the move
      scrollTo({ left: 0, top: 0, behavior: 'instant' });
    };
    if (pageChange.playing) return;
    if (calm.matches) {
      toTop();
      return;
    }
    pageChange.playing = true;
    pageChange.fill(page);
    root.classList.add('leaving');
    const free = site.lockInput();
    setTimeout(() => {
      toTop();
      pageChange.arrive({ free, done: () => byKeyboard && link.focus({ preventScroll: true }) });
      root.classList.remove('leaving');
    }, wait(190));
  };

  addEventListener('click', (event) => {
    const link = event.target.closest?.('a[href]');
    const plain = !event.button && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
    if (!link || !plain || event.defaultPrevented || link.target || link.hasAttribute('download') || link.hash) return;
    const to = site.pageAt(link);
    if (!to) return;
    if (to === page) {
      if (page !== 'index') return;
      event.preventDefault();
      stay();
      homeAgain(link);
    } else if (!calm.matches) {
      event.preventDefault();
      if (trip?.href !== link.href) goTo(link); // pressed twice: already on its way
    }
  });
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape') stay(); // Escape stops the browser loading the next page, so this one comes back
  });
  // The browser may keep this page and show it again on the way back: it is put away as it should
  // be found
  addEventListener('pagehide', stay);
  addEventListener('pageshow', (event) => event.persisted && stay());
})();
