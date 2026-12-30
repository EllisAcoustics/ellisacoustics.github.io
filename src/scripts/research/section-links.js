// Links to a part of this page scroll there, and leave the address as it was
(() => {
  const cleanAddress = () => {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  };

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: site.calm.matches ? 'auto' : 'smooth' });
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    cleanAddress();
  });

  // Arriving from another page at a part of this one
  const arrival = location.hash && document.getElementById(location.hash.slice(1));
  cleanAddress();
  if (arrival) addEventListener('load', () => arrival.scrollIntoView());
})();
