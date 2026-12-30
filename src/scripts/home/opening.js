/* The opening of Home: how it looks and moves is in styles/pages/opening.css. This finds out where
   the page's words and aircraft are, to a fraction of a pixel, and lays the words of the opening,
   its window and its blueprint exactly on them. It starts when all of the page is here, and tidies
   up when it is over. */
(() => {
  const { root } = site;
  if (!root.classList.contains('opening')) return;

  const sheet = document.querySelector('.sheet');
  const scene = document.querySelector('.scene');
  const vertiport = document.querySelector('.finished');
  const blueprint = document.querySelector('.blueprint');
  const title = document.querySelector('h1');
  const px = (value) => `${value.toFixed(3)}px`;
  const set = (name, value) => root.style.setProperty(name, value);

  /* ---------- The words: the question four times over, each copy showing one piece of it ---------- */
  const [what, theFuture, soundLike] = title.children;
  theFuture.innerHTML = theFuture.textContent.replace(/\S+/g, '<span>$&</span>');
  const [the, future] = theFuture.children;
  const words = [what, the, future, soundLike];

  const field = document.createElement('div');
  field.className = 'field';
  field.setAttribute('aria-hidden', 'true');
  const pieces = [0, 1, 1, 2].map((turn, n) => {
    words[n].className = 'shown';
    const piece = document.createElement('div');
    piece.className = 'piece';
    piece.style.setProperty('--turn', turn);
    piece.innerHTML = `<div class="question">${title.innerHTML}</div>`;
    words[n].removeAttribute('class');
    return piece;
  });
  field.append(...pieces);
  sheet.before(field);

  // The page's own type
  const TYPE = [
    'fontFamily',
    'fontSize',
    'fontWeight',
    'fontStretch',
    'fontKerning',
    'fontFeatureSettings',
    'fontVariationSettings',
    'fontOpticalSizing',
    'letterSpacing',
    'textRendering',
  ];
  const setType = () => {
    const type = getComputedStyle(title);
    for (const property of TYPE) if (type[property]) field.style[property] = type[property];
    // as a ratio, the way the stylesheet has it: Safari rounds the same height in pixels
    // differently
    field.style.lineHeight = +(parseFloat(type.lineHeight) / parseFloat(type.fontSize)).toFixed(4) || type.lineHeight;
    return parseFloat(type.fontSize);
  };

  /* ---------- Where things are, measured without touching the animations, however far they have got ---------- */
  // The boxes of an element's letters, line by line, on the page rather than in the window
  const range = document.createRange();
  const letters = (element) => {
    range.selectNodeContents(element);
    return [...range.getClientRects()].map(({ left, right, top, bottom }) => ({
      left,
      right,
      top: top + scrollY,
      bottom: bottom + scrollY,
    }));
  };
  const least = (boxes, side) => Math.min(...boxes.map((box) => box[side]));
  const most = (boxes, side) => Math.max(...boxes.map((box) => box[side]));

  // The vertiport's box, from its style: while it flies nothing else about it stands still
  const aircraft = () => {
    const style = getComputedStyle(vertiport);
    const box = scene.getBoundingClientRect();
    const width = parseFloat(style.width);
    const height = parseFloat(style.height);
    const border = box.height - scene.clientHeight;
    const left = box.right - parseFloat(style.right) - width;
    const top = box.bottom + scrollY - parseFloat(style.bottom) - height - border;
    return { left, top, width, height, right: left + width, bottom: top + height };
  };

  // The window: round the aircraft with an even margin, but clear of the words and of the edges of
  // the screen
  const windowRound = (port, size) => {
    const across = root.clientWidth;
    const margin = Math.min(44, Math.max(14, 0.026 * across));
    const clear = 0.2 * size;
    const hole = {
      left: port.left - Math.min(margin, port.left / 2),
      right: port.right + Math.min(margin, (across - port.right) / 2),
      top: Math.max(port.top - 1.4 * margin, margin / 2),
      bottom: Math.min(port.bottom + margin, innerHeight - margin / 2),
    };
    for (const line of [...title.children].flatMap(letters)) {
      // A line of type has some above and below its letters
      const air = (line.bottom - line.top - size) / 2;
      const word = {
        left: line.left - clear,
        right: line.right + clear,
        top: line.top + air + 0.1 * size - clear,
        bottom: line.bottom - air - 0.12 * size + clear,
      };
      const apart =
        word.right <= hole.left || word.left >= hole.right || word.bottom <= hole.top || word.top >= hole.bottom;
      if (apart) continue;
      const fromAbove = word.bottom - hole.top;
      const fromTheSide = word.right - hole.left;
      if (word.bottom <= port.top + 2 && (fromAbove <= fromTheSide || word.right > port.left)) hole.top = word.bottom;
      else if (word.right <= port.left + 2) hole.left = word.right;
    }
    return hole;
  };

  // Which way each word comes. Every one has a clear way in, never through another word or behind
  // the window: down from the top, in from the side its line is open on, or up from below
  const directions = (hole, size) => {
    const boxes = words.map(letters);
    const [whatAt, theAt, futureAt, soundAt] = boxes;
    const sameLine = (a, b) => Math.abs(a.at(-1).top - b[0].top) < size / 2;
    const fromLeft = (n) => [-most(boxes[n], 'right') - 0.2 * size, 0];
    const fromRight = (n) => [root.clientWidth - least(boxes[n], 'left') + 0.2 * size, 0];
    const fromTop = (n) => [0, -most(boxes[n], 'bottom')];
    const fromBelow = (n) => [0, innerHeight - least(boxes[n], 'top')];

    const together = sameLine(theAt, futureAt); // side by side, the and future arrive as one
    const oneLine = sameLine(whatAt, theAt) && together; // What does the future, on a tablet
    const onOneSide = oneLine ? fromRight(1) : fromLeft(2);
    // The window lies under sound like? on a phone and a tablet, and beside it on a computer
    const windowBelow = soundAt.some((line) => line.right > hole.left && line.left < hole.right);
    return [
      fromTop(0),
      together ? onOneSide : fromRight(1),
      together ? onOneSide : fromLeft(2),
      windowBelow ? (oneLine ? fromLeft(3) : fromRight(3)) : fromBelow(3),
    ];
  };

  // The opening fills the whole window, but the page in it is laid out from the start with room for
  // the scroll bar that comes when it is over, so nothing moves on that last frame. No room is
  // needed if the bar floats or the page fits
  const leaveRoomForScrollBar = () => {
    set('--scroll-bar', '0px');
    if (sheet.offsetHeight <= innerHeight) return;
    const box = document.createElement('div');
    box.style.cssText = 'position: fixed; visibility: hidden; width: 100px; height: 100px; overflow: scroll';
    box.innerHTML = '<div></div>';
    document.body.append(box);
    set('--scroll-bar', `${100 - box.firstElementChild.getBoundingClientRect().width}px`);
    box.remove();
  };

  // The blueprint's faint grid, a line every 2 m, without any that would run along the window's
  // edge and look like a border
  const drawGrid = (hole, port) => {
    const grid = blueprint.querySelector('.grid');
    const [x, y, across] = grid.ownerSVGElement.getAttribute('viewBox').split(' ').map(Number);
    const unit = port.width / across;
    const every2m = Array.from({ length: 35 }, (_, i) => 2 * i - 30);
    const clearOf = (from, ...edges) =>
      every2m.filter((v) => edges.every((edge) => Math.abs((v - from) * unit - edge) > 5));
    const upright = clearOf(x, hole.left - port.left, hole.right - port.left).map((v) => `M${v}-40V40`);
    const level = clearOf(y, hole.top - port.top, hole.bottom - port.top).map((v) => `M-40 ${v}H50`);
    grid.setAttribute('d', [...upright, ...level].join(''));
  };

  const layOut = () => {
    leaveRoomForScrollBar();
    set('--view', px(innerHeight));
    const size = setType();
    const box = title.getBoundingClientRect();
    const port = aircraft();
    const hole = windowRound(port, size);

    directions(hole, size).forEach(([x, y], n) => {
      const copy = pieces[n].firstElementChild;
      Object.assign(copy.style, { left: `${box.left}px`, top: `${box.top + scrollY}px`, width: `${box.width}px` });
      pieces[n].style.setProperty('--from-x', `${x.toFixed(1)}px`);
      pieces[n].style.setProperty('--from-y', `${y.toFixed(1)}px`);
    });
    for (const side of ['left', 'right', 'top', 'bottom']) {
      set(`--window-${side}`, px(hole[side]));
      set(`--sheet-${side}`, px(hole[side] - (side === 'left' || side === 'right' ? port.left : port.top)));
    }
    set('--horizon', `${Math.round(scene.getBoundingClientRect().bottom + scrollY)}px`);
    drawGrid(hole, port);
  };

  /* ---------- The blueprint, to the pixel ----------
     Browsers round every picture to whole pixels of the screen, each part of a drawing by itself:
     up to half a pixel from the finished aircraft. So each part gets a box of whole pixels to begin
     with, and what is in it is set right by as much as its box has changed. */
  const parts = [...blueprint.querySelectorAll('.part')].map((part) => ({
    part,
    // where it is in its aircraft's box, and how far off it starts, as shares; and the piece of the
    // drawing it shows
    box: ['left', 'top', 'width', 'height'].map((side) => parseFloat(part.style[side]) / 100),
    from: ['--x', '--y'].map((name) => parseFloat(part.style.getPropertyValue(name)) / 100),
    view: part.getAttribute('viewBox').split(' ').map(Number),
  }));
  const sharpen = () => {
    const pixel = 1 / (devicePixelRatio || 1);
    set('--pixel', `${pixel}px`);
    const sizes = new Map(
      [...blueprint.querySelectorAll('.lines')].map((lines) => {
        const { width, height } = getComputedStyle(lines);
        return [lines, [parseFloat(width) / pixel, parseFloat(height) / pixel]];
      }),
    );
    for (const { part, box, from, view } of parts) {
      const [across, down] = sizes.get(part.parentNode);
      const [left, top, width, height] = [box[0] * across, box[1] * down, box[2] * across, box[3] * down];
      const [x0, y0] = [Math.floor(left), Math.floor(top)];
      const [x1, y1] = [Math.ceil(left + width), Math.ceil(top + height)];
      const [unitX, unitY] = [view[2] / width, view[3] / height];
      const shown = [view[0] + (x0 - left) * unitX, view[1] + (y0 - top) * unitY, (x1 - x0) * unitX, (y1 - y0) * unitY];
      part.setAttribute('viewBox', shown.map((v) => v.toFixed(3)).join(' '));
      Object.assign(part.style, {
        left: `${x0 * pixel}px`,
        top: `${y0 * pixel}px`,
        width: `${(x1 - x0) * pixel}px`,
        height: `${(y1 - y0) * pixel}px`,
      });
      part.style.setProperty('--x', `${from[0] * width * pixel}px`);
      part.style.setProperty('--y', `${from[1] * height * pixel}px`);
    }
  };

  /* ---------- Playing it ---------- */
  // One clock: a part of the page that arrived late over a slow line, or was shown again by a
  // change of size, joins in where the rest have got to. The flights too: drawing and aircraft must
  // be at the same height on every frame
  const synchronise = () => {
    if (root.classList.contains('waiting')) return;
    const animations = document
      .getAnimations()
      .filter(({ animationName, playState }) => animationName && playState !== 'paused')
      .filter(({ animationName }) => !['turn', 'lamps'].includes(animationName));
    const first = Math.min(...animations.map((animation) => animation.startTime ?? Infinity));
    if (first === Infinity) return;
    for (const animation of animations) if (animation.startTime !== first) animation.startTime = first;
  };
  const fit = () => {
    sharpen();
    layOut();
    synchronise();
  };

  let over = false;
  let deadline;
  const end = () => {
    if (over) return;
    over = true;
    clearTimeout(deadline);
    removeEventListener('pagehide', end);
    removeEventListener('beforeprint', end);
    removeEventListener('resize', fit);
    root.classList.remove('opening', 'waiting');
    root.style.removeProperty('--scroll-bar');
    field.remove();
    blueprint.remove();
    history.scrollRestoration = 'auto';
    site.browserBar.release();
    dispatchEvent(new Event('opened'));
  };
  scene.addEventListener('animationend', (event) => {
    if (event.animationName === 'draw-back') end();
  });
  addEventListener('pagehide', end);
  addEventListener('beforeprint', end);
  addEventListener('resize', fit);

  site.browserBar.fill('--contour-1');
  if (scrollY) scrollTo(0, 0); // the browser may put a reloaded page back where it was scrolled to
  fit();
  addEventListener('DOMContentLoaded', () => over || fit());
  document.fonts.ready.then(() => over || layOut());

  // It begins when the page is looked at (it may open in a background tab), all of it has arrived
  // (the footer decides how much room the picture has) and the headline's typeface is here, or is
  // late: in a stand-in the lines break in other places
  const FACES = ['400 40px Inter', 'italic 400 40px Inter'];
  const begin = () => {
    if (over) return;
    root.classList.remove('waiting');
    fit();
    deadline = setTimeout(end, 7000); // whatever happens, the page is never left hidden
  };
  const once = (target, event) => new Promise((resolve) => target.addEventListener(event, resolve, { once: true }));
  const isParsed = document.readyState !== 'loading';
  if (isParsed && !document.hidden && FACES.every((face) => document.fonts.check(face, 'What sound'))) {
    begin();
    return;
  }
  const typeface = Promise.all(FACES.map((face) => document.fonts.load(face, 'What sound'))).catch(() => {});
  Promise.all([
    document.hidden && once(document, 'visibilitychange'),
    isParsed || once(document, 'DOMContentLoaded'),
    Promise.race([typeface, new Promise((resolve) => setTimeout(resolve, 1500))]),
  ]).then(begin);
})();
