/* The bar: once the top of the page is out of sight, scrolling back up brings the navigation down
   with you. It shows the section you are in (press it for the others) and the page that comes next.
   It is the navigation itself, not a copy: at the top it settles back into the page
   (styles/navigation.css). On every page but Home. */
(() => {
  const nav = document.querySelector('.topnav');
  const home = nav.querySelector('.home');
  const sections = [...document.querySelectorAll('[data-bar]')];
  const title = document.querySelector('h1').textContent.trim();
  const TOP = 170; // how far down the page the top is out of sight

  // Where you are: a button with the other sections behind it, or just the name of a page that has
  // only one
  const where = document.createElement('div');
  where.className = 'where-am';
  where.innerHTML =
    sections.length > 1
      ? `<button type="button" aria-label="Sections of this page" aria-expanded="false" aria-controls="page-sections">
          <span></span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 4l4.5 4.5L10.5 4"/></svg>
        </button>
        <ul id="page-sections" hidden></ul>`
      : `<span>${title}</span>`;
  home.after(where);

  // The next page in the menu, if there is one: the same link as at the foot of this page
  const menu = [...nav.querySelectorAll('.main a')];
  const here = menu.findIndex((link) => link.hasAttribute('aria-current'));
  if (here >= 0 && menu[here + 1]) {
    const next = document.querySelector('.onward').cloneNode(true);
    next.className = 'up-next';
    where.after(next);
  }

  const button = where.querySelector('button');
  const list = where.querySelector('ul');
  const unfold = (open) => {
    if (!button) return;
    button.setAttribute('aria-expanded', open);
    list.hidden = !open;
  };
  if (button) {
    list.append(
      ...sections.map((section) => {
        const item = document.createElement('li');
        item.innerHTML = `<a href="#${section.id}">${section.dataset.bar}</a>`;
        return item;
      }),
    );
    button.addEventListener('click', () => unfold(list.hidden));
    list.addEventListener('click', () => unfold(false));
    where.addEventListener('focusout', (event) => {
      if (event.relatedTarget && !where.contains(event.relatedTarget)) unfold(false);
    });
    document.addEventListener('pointerdown', (event) => {
      if (!where.contains(event.target)) unfold(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || list.hidden) return;
      unfold(false);
      button.focus();
    });
  }

  let current;
  const label = () => {
    if (!button) return;
    // The last section can be too short to reach the top
    const atEnd = scrollY > TOP && scrollY + innerHeight >= site.root.scrollHeight - 2;
    const now = atEnd
      ? sections.at(-1)
      : sections.filter((section) => section.getBoundingClientRect().top < 130).at(-1);
    if (now === current && button.firstElementChild.textContent) return;
    current = now;
    const long = now?.dataset.bar ?? title;
    const short = now?.dataset.barShort;
    button.setAttribute('aria-label', `${long}, sections of this page`);
    button.firstElementChild.innerHTML = short
      ? `<span class="long">${long}</span><span class="short">${short}</span>`
      : long;
    list.querySelectorAll('a').forEach((link, i) => {
      if (sections[i] === now) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };

  let last = scrollY;
  let turned = last; // where the scrolling last changed direction
  let rising = false;
  const scrolled = () => {
    // An iPhone scrolls past both ends
    const y = Math.max(0, Math.min(scrollY, site.root.scrollHeight - innerHeight));
    if (site.root.classList.contains('menu-open')) {
      last = turned = y;
      return;
    }
    if (y === last) return;
    if (y < last !== rising) {
      turned = last;
      rising = !rising;
    }
    if (y <= 6) {
      nav.classList.remove('bar', 'show');
      unfold(false);
    } else if (y > TOP && !nav.classList.contains('bar')) {
      nav.style.transition = 'none'; // it is out of sight: it goes up there at once
      nav.classList.add('bar');
      nav.offsetTop;
      nav.style.transition = '';
    }
    if (nav.classList.contains('bar')) {
      if (rising && turned - y > 8) {
        nav.classList.add('show');
      } else if (!rising && y - turned > 8 && y > TOP) {
        nav.classList.remove('show'); // near the top it stays: its place on the page is still in view, and would be empty
        unfold(false);
      }
      label();
    }
    last = y;
  };
  addEventListener('scroll', scrolled, { passive: true });
  addEventListener('resize', label);
  nav.addEventListener('focusin', (event) => {
    if (nav.classList.contains('bar') && event.target.matches(':focus-visible')) nav.classList.add('show');
  });
  label();
})();
