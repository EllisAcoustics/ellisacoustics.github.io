// The opening plays when someone arrives or reloads. It is skipped when they come here from another
// page of the site, use the back button, or ask their device for less motion. Without JavaScript
// the page is simply there
(() => {
  const { root, calm } = site;
  const how = site.cameBy();
  const fromHere = document.referrer.startsWith(`${location.origin}/`);
  if (calm.matches || how === 'back_forward' || (fromHere && how !== 'reload')) return;

  root.classList.add('opening', 'waiting'); // everything stands at its beginning until all of the page is here (opening.js)
  root.style.setProperty('--start', '.43s'); // the air taxi is just off its pad as it comes down over the blueprint
  history.scrollRestoration = 'manual'; // it opens from the top

  const free = site.lockInput();
  // The page is never left locked
  const inAnyCase = () => (document.hidden ? setTimeout(inAnyCase, 3000) : free());
  addEventListener('opened', free, { once: true });
  setTimeout(inAnyCase, 9500);
})();
