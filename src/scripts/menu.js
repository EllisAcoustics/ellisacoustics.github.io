/* The menu: five sheets in the logo's colours drop over the page, then the links rise into place
   (styles/navigation.css). It closes with its button, on Escape, or by following a link. Meanwhile
   the page behind can't be reached. */
(() => {
  const { root } = site;
  const button = document.querySelector('.menu-btn');
  const nav = button.closest('nav');
  const links = document.getElementById('menu');
  const behind = document.querySelectorAll('main, footer, .skip');

  // Each sheet: a colour of the contour, and how long after the first it sets off
  const SHEETS = [
    [5, '0s'],
    [4, '0.08s'],
    [3, '0.145s'],
    [1, '0.345s'],
    [2, '0.48s'],
  ];
  const drop = document.createElement('div');
  drop.className = 'drop';
  drop.hidden = true;
  drop.setAttribute('aria-hidden', 'true');
  drop.innerHTML = SHEETS.map(([n, delay]) => `<i style="--colour: var(--contour-${n}); --delay: ${delay}"></i>`).join(
    '',
  );
  nav.before(drop);

  links.querySelectorAll('.menu-group').forEach((group, g) => {
    group.querySelectorAll('.menu-title, a, button').forEach((item, i) => {
      item.classList.add('rises');
      item.style.setProperty('--i', i + 2 * g);
    });
  });

  const isOpen = () => button.getAttribute('aria-expanded') === 'true';

  // The sheets lie over the window wherever the page is scrolled to, and go away once they have
  // lifted
  let lifting;
  const cover = () => {
    clearTimeout(lifting);
    drop.hidden = false;
    drop.style.left = drop.style.top = '0px';
    const { left, top } = drop.getBoundingClientRect();
    drop.style.left = `${-left}px`;
    drop.style.top = `${-top - (parseFloat(site.css('--past')) || 0)}px`;
  };
  // What the scroll bar takes from the page's width, to a fraction of a pixel: innerWidth and
  // clientWidth are rounded, which shows when the page is zoomed. Nothing, where the bar floats
  // over the page or the page fits the window
  const scrollBar = () => {
    const before = root.style.overflowY;
    const width = (overflow) => {
      root.style.overflowY = overflow;
      return document.body.getBoundingClientRect().width;
    };
    const taken = -width('auto') + width('hidden');
    root.style.overflowY = before;
    return `${taken}px`;
  };

  const toggle = (open) => {
    if (open === isOpen()) return;
    root.style.setProperty('--scroll-bar', open ? scrollBar() : '0px'); // nothing shifts when the scroll bar goes
    button.setAttribute('aria-expanded', open);
    if (open) {
      cover();
      drop.offsetHeight; // drawn up there first, so that the sheets have somewhere to drop from
    } else {
      lifting = setTimeout(() => (drop.hidden = true), 520);
    }
    nav.classList.toggle('open', open);
    drop.classList.toggle('open', open);
    root.classList.toggle('menu-open', open);
    behind.forEach((element) => (element.inert = open));
    if (open) links.scrollTop = 0;
    else if (links.contains(document.activeElement)) button.focus({ preventScroll: true });
    site.browserBar.paint();
  };

  button.addEventListener('click', () => toggle(!isOpen()));
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !isOpen()) return;
    toggle(false);
    button.focus();
  });
  links.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (link && (link.hasAttribute('download') || link.protocol === 'mailto:' || link.pathname === location.pathname))
      toggle(false); // every other link leaves the page
  });

  // The window may change size while the menu is open, and with it where the page is scrolled to
  addEventListener('resize', () => {
    if (!isOpen()) return;
    root.style.setProperty('--scroll-bar', scrollBar());
    cover();
  });
  addEventListener('scroll', () => isOpen() && cover(), { passive: true });

  // Left through the menu: the browser may show this page again on the way back, and then the menu
  // is simply shut. The same when the contour is pressed on Home with the menu open: it is shut
  // behind the colour
  const shut = () => {
    if (drop.hidden) return;
    root.classList.add('at-once');
    toggle(false);
    clearTimeout(lifting);
    drop.hidden = true;
    nav.offsetWidth; // drawn shut before anything may move again
    root.classList.remove('at-once');
  };
  addEventListener('pagehide', shut);
  addEventListener('home:again', shut);
})();
