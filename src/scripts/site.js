// What the scripts share
const site = {
  root: document.documentElement,
  page: document.documentElement.dataset.page, // which page this is, as it is called in tools/build.py
  calm: matchMedia('(prefers-reduced-motion: reduce)'), // whether the visitor's device asks for less motion

  /** The page of this site that a link leads to; nothing if it leads to a file or to another site */
  pageAt(link) {
    const name = link.origin === location.origin && link.pathname.match(/^\/([\w-]*?)(?:\.html)?$/);
    return name ? name[1] || 'index' : undefined;
  },

  /** How the visitor got here: 'navigate', 'reload' or 'back_forward' */
  cameBy: () => performance.getEntriesByType('navigation')[0]?.type ?? 'navigate',

  /** The value a custom property has now */
  css: (name) => getComputedStyle(site.root).getPropertyValue(name).trim(),
};
