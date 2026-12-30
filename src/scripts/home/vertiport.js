// The vertiport: a button to pause it, and it rests while it is scrolled out of sight
(() => {
  const scene = document.querySelector('.finished');
  const button = document.querySelector('.pause');

  // On a slow connection the propellers wait for the aircraft they belong to
  for (const craft of scene.querySelectorAll('.craft')) {
    const picture = craft.querySelector('img');
    if (picture.complete) continue;
    craft.style.visibility = 'hidden';
    const show = () => (craft.style.visibility = '');
    picture.addEventListener('load', show, { once: true });
    picture.addEventListener('error', show, { once: true });
  }
  if (site.calm.matches) return;

  button.hidden = false;
  button.addEventListener('click', () => {
    const paused = scene.classList.toggle('paused');
    button.classList.toggle('paused', paused);
    button.setAttribute('aria-label', paused ? 'Play the animation' : 'Pause the animation');
  });

  // The contour was pressed on Home: behind the blue the loop goes back to where both aircraft are
  // on the move, so that is how they are uncovered
  addEventListener('home:again', () => {
    if (scene.classList.contains('paused')) return;
    for (const animation of document.getAnimations()) {
      const flight = animation.animationName?.match(/^(?:under-)?(taxi|drone)$/);
      if (flight)
        animation.currentTime = animation.effect.getComputedTiming().delay + (flight[1] === 'drone' ? 2600 : 1800);
    }
  });

  // Not during the opening: Chrome takes what is still behind the blueprint to be out of sight, and
  // would hold it still until it is uncovered
  const watch = () => {
    new IntersectionObserver((seen) => scene.classList.toggle('away', !seen.at(-1).isIntersecting)).observe(scene);
  };
  if (site.root.classList.contains('opening')) addEventListener('opened', watch, { once: true });
  else watch();
})();
