// The animated icons rest while they are out of sight, so nothing is drawn that nobody sees, and
// stand still for less motion
(() => {
  const rest = (icon, resting) => {
    icon.classList.toggle('rest', resting);
    if (resting)
      icon.pauseAnimations(); // those inside the SVG, which CSS can't reach
    else icon.unpauseAnimations();
  };
  const icons = document.querySelectorAll('svg.icon');
  if (site.calm.matches) {
    icons.forEach((icon) => rest(icon, true));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => entries.forEach(({ target, isIntersecting }) => rest(target, !isIntersecting)),
    { rootMargin: '80px' },
  );
  icons.forEach((icon) => observer.observe(icon));
})();
