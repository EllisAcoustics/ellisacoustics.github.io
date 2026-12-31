// The Prediction icon: its dots light up in no order, about twelve a second. A dot is never followed
// by itself, by one close to it, or by one that is still lit, so it never looks like a sweep. It
// rests while out of sight, and for less motion
(() => {
  if (site.calm.matches) return;
  const icon = document.querySelector('.scatter-plot');
  const dots = [...icon.querySelectorAll('.dot')].map((dot) => {
    const [ring, off, on] = dot.children;
    return { on, ring, x: off.cx.baseVal.value, y: off.cy.baseVal.value };
  });
  let lit = []; // the latest first
  let timer;

  const lightOne = () => {
    const [latest] = lit;
    const isFree = (dot) => !lit.includes(dot) && !(latest && Math.hypot(dot.x - latest.x, dot.y - latest.y) < 6);
    const free = dots.filter(isFree);
    const dot = free[Math.floor(Math.random() * free.length)];
    lit = [dot, ...lit].slice(0, 19);
    dot.on.animate([{ opacity: 0 }, { opacity: 1, offset: 0.13 }, { opacity: 1, offset: 0.53 }, { opacity: 0 }], 1190);
    dot.ring.animate(
      [
        { opacity: 0, transform: 'scale(.39)' },
        { opacity: 0.9, offset: 0.25 },
        { opacity: 0, transform: 'scale(1)' },
      ],
      { duration: 590, easing: 'ease-out' },
    );
    timer = setTimeout(lightOne, 59 + Math.random() * 55);
  };

  let seen = false;
  new IntersectionObserver((entries) => {
    const { isIntersecting } = entries.at(-1);
    if (isIntersecting === seen) return;
    seen = isIntersecting;
    clearTimeout(timer);
    if (seen) lightOne();
  }).observe(icon);
})();
