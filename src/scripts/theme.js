// Light or dark: the visitor's own choice from the menu wins, otherwise their device decides. This
// runs before anything is drawn, so a page never flashes in the wrong colours
(() => {
  const device = matchMedia('(prefers-color-scheme: dark)');
  let chosen = null;

  const apply = () => {
    site.root.dataset.theme = chosen ?? (device.matches ? 'dark' : 'light');
  };

  site.theme = {
    /** 'light', 'dark' or 'system' */
    get choice() {
      return chosen ?? 'system';
    },
    choose(mode) {
      chosen = mode === 'system' ? null : mode;
      try {
        if (chosen) localStorage.setItem('theme', chosen);
        else localStorage.removeItem('theme');
      } catch {
        // storage is blocked: the choice lasts until the page is left
      }
      apply();
    },
    /** Take over a choice made on another page or in another tab */
    read() {
      try {
        const saved = localStorage.getItem('theme');
        chosen = saved === 'light' || saved === 'dark' ? saved : null;
      } catch {
        // storage is blocked: follow the device
      }
      apply();
    },
  };

  device.addEventListener('change', apply);
  site.theme.read();
})();
