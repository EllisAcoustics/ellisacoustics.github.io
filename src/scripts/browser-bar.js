// A phone's browser bar takes the colour of whatever fills the window: the page, the menu's blue,
// or that of an animation
(() => {
  const tags = document.querySelectorAll('meta[name="theme-color"]');
  let filled = null; // the custom property with the colour that fills the window for now

  site.browserBar = {
    paint() {
      const colour = site.css(filled ?? (site.root.classList.contains('menu-open') ? '--contour-2' : '--paper'));
      tags.forEach((tag) => (tag.content = colour));
    },
    fill(colour) {
      filled = colour;
      this.paint();
    },
    release() {
      this.fill(null);
    },
  };

  new MutationObserver(() => site.browserBar.paint()).observe(site.root, { attributeFilter: ['data-theme'] });
  site.browserBar.paint();
})();
