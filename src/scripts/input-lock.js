// The opening on Home and the contour between pages are always seen to their end: until then
// nothing on the page can be pressed, typed at or scrolled. Left alone are the browser's own
// shortcuts, Escape, zooming and the right button
(() => {
  const PRESSED = ['touchstart', 'pointerdown', 'mousedown'];
  const LET_GO = ['touchend', 'pointerup', 'mouseup'];
  const KINDS = [...PRESSED, ...LET_GO, 'touchmove', 'wheel', 'click', 'auxclick', 'dblclick', 'keydown'];
  const OPTIONS = { capture: true, passive: false };

  const isBrowsers = (event) => {
    if (event.type === 'keydown')
      return event.ctrlKey || event.metaKey || event.altKey || event.key === 'Escape' || /^F\d+$/.test(event.key);
    if (event.type === 'wheel') return event.ctrlKey;
    if (event.touches) return event.touches.length > 1;
    return event.button === 2;
  };
  const swallow = (event) => {
    if (event.cancelable) event.preventDefault();
    event.stopImmediatePropagation();
  };

  /** Locks the page, and returns what sets it free again */
  site.lockInput = () => {
    let locked = true;
    let down = false;
    const stop = (event) => {
      if (isBrowsers(event)) return;
      if (PRESSED.includes(event.type)) down = true;
      if (LET_GO.includes(event.type)) down = false;
      swallow(event);
    };
    // by dragging the scroll bar, say
    const stayAtTop = () => {
      if (scrollX || scrollY) scrollTo({ left: 0, top: 0, behavior: 'instant' });
    };
    KINDS.forEach((kind) => addEventListener(kind, stop, OPTIONS));
    addEventListener('scroll', stayAtTop);

    return () => {
      if (!locked) return;
      locked = false;
      KINDS.forEach((kind) => removeEventListener(kind, stop, OPTIONS));
      removeEventListener('scroll', stayAtTop);
      if (!down) return;
      // Still pressed as it ends: letting go must not press what has just been uncovered
      const enough = () => removeEventListener('click', swallow, true);
      addEventListener('click', swallow, true);
      addEventListener('pointerup', () => setTimeout(enough, 60), { capture: true, once: true });
      setTimeout(enough, 1000);
    };
  };
})();
