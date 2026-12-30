/* The two diagrams: point at a step, tap it, or reach it with the Tab key to see what it means in
   plain English. The words are in the diagram itself: each step's name is its aria-label, and its
   description is in its <desc>.

   With a mouse, a note floats beside the step, wherever it covers the fewest others, and stays
   while the pointer is on the step or on the note. On phones and tablets it is a panel at the
   bottom of the screen, and tapping another step swaps the text. The ×, Escape, or a press
   elsewhere closes it. From the keyboard, Enter goes to the note's links. */
(() => {
  const { root, calm } = site;
  const isPanel = matchMedia('(max-width: 879px), (pointer: coarse)'); // the same as in styles/pages/diagrams.css
  const notes = []; // one open at a time, across both diagrams

  const overlap = (box, note, margin = 0) => {
    const across = Math.min(box.right + margin, note.x + note.width) - Math.max(box.left - margin, note.x);
    const down = Math.min(box.bottom + margin, note.y + note.height) - Math.max(box.top - margin, note.y);
    return across > 0 && down > 0 ? across * down : 0;
  };

  document.querySelectorAll('.diagram').forEach((diagram, number) => {
    const steps = [...diagram.querySelectorAll('.step')];
    const note = document.createElement('div');
    note.className = 'note';
    note.hidden = true;
    note.setAttribute('role', 'dialog');
    note.setAttribute('aria-labelledby', `note-${number}`);
    note.innerHTML = `
      <h3 id="note-${number}"></h3>
      <p></p>
      <div class="reading"><b>Open-access reading</b><ul></ul></div>
      <button class="close" type="button" aria-label="Close">×</button>`;
    document.body.append(note);
    const [name, text, reading, closeButton] = note.children;
    const list = reading.querySelector('ul');

    let open = null; // the step whose note is shown
    let timer = 0;
    let byMouse = false;
    let quiet = false;

    /** Back to the step, without opening its note again */
    const focusStep = (step) => {
      quiet = true;
      step.focus({ preventScroll: true });
      quiet = false;
    };
    const close = () => {
      clearTimeout(timer);
      if (!open) return;
      open.classList.remove('on');
      open = null;
      note.classList.remove('on');
      setTimeout(() => (note.hidden = !open), 220);
    };
    notes.push(close);

    /* ---------- What it says ---------- */
    const write = (step) => {
      name.textContent = step.getAttribute('aria-label');
      text.textContent = step.querySelector('desc').textContent;
      // data-reading: address|title|where it was published, and so on after ||
      const papers = (step.dataset.reading ?? '').split('||').filter(Boolean);
      list.replaceChildren(
        ...papers.map((paper) => {
          const [href, title, venue] = paper.split('|');
          const item = document.createElement('li');
          const link = Object.assign(document.createElement('a'), {
            href,
            textContent: title,
            target: '_blank',
            rel: 'noopener',
          });
          item.append(link);
          if (venue) item.append(Object.assign(document.createElement('span'), { textContent: venue }));
          return item;
        }),
      );
      reading.hidden = !papers.length;
    };

    /* ---------- Where it goes ---------- */
    const placePanel = (step, isOpening) => {
      note.style.left = note.style.top = note.style.width = '';
      note.classList.remove('flat');
      // the page never moves under a pointer, nor when only the window changes (a phone's toolbar
      // folding away as you scroll)
      if (byMouse || !isOpening) return;
      const box = step.getBoundingClientRect();
      const panel = innerHeight - note.offsetHeight - 24;
      const behavior = calm.matches ? 'auto' : 'smooth';
      if (box.bottom > panel) scrollBy({ top: box.bottom - panel + 8, behavior });
      else if (box.top < 8) scrollBy({ top: box.top - 72, behavior });
    };

    // Never over another step or off the screen, then as near and as much inside the column as
    // possible. The best place always touches the edge of something, so only those are tried:
    // beside this step first, then, if that would cover another, against every step's edges, so
    // that it finds the diagram's empty corners. It may be a little narrower for that, or in a low
    // window wider and flatter
    const WIDTHS = [
      ['', 0],
      ['320px', 12],
      ['560px', 24],
      ['760px', 36],
      ['980px', 48],
    ];
    const placeBeside = (step) => {
      const EDGE = 8; // from the edges of the window
      const GAP = 10; // from the step
      const [across, down] = [root.clientWidth, innerHeight];
      const own = step.getBoundingClientRect();
      const figure = diagram.getBoundingClientRect();
      const boxes = (elements) => elements.map((element) => element.getBoundingClientRect()).filter((box) => box.width);
      const others = boxes(steps.filter((other) => other !== step));
      const words = boxes([...diagram.querySelectorAll('.stage, .terminal')]);
      let best = { score: Infinity, x: EDGE, y: EDGE, width: '' };

      const resize = (width) => {
        note.style.width = width;
        note.classList.toggle('flat', parseInt(width) > 600);
      };
      const attempt = (place, width, penalty) => {
        const { x, y } = place;
        if (x < EDGE || y < EDGE || x + place.width > across - EDGE || y + place.height > down - EDGE) return;
        const dx = Math.max(0, x - own.right, own.left - x - place.width);
        const dy = Math.max(0, y - own.bottom, own.top - y - place.height);
        const outside = Math.max(0, figure.left - x, x + place.width - figure.right);
        let score = penalty + 0.4 * Math.sqrt(dx * dx + dy * dy) + outside;
        if (score >= best.score) return;
        score += overlap(own, place) * 100;
        for (const word of words) if (overlap(word, place)) score += 45;
        for (const other of others) {
          if (score >= best.score) return;
          const covered = overlap(other, place, 5);
          if (covered) score += 1e4 + covered * 10;
        }
        if (score < best.score) best = { score, x, y, width };
      };

      for (const [width, penalty] of WIDTHS) {
        resize(width);
        const size = { width: note.offsetWidth, height: note.offsetHeight };
        const tryAt = (x, y, more) => attempt({ x, y, ...size }, width, penalty + more);
        const xs = [
          own.left + own.width / 2 - size.width / 2,
          own.left,
          own.right - size.width,
          figure.left,
          figure.right - size.width,
        ];
        const ys = [own.bottom + GAP, own.top - size.height - GAP];
        ys.forEach((y, n) => xs.forEach((x, k) => tryAt(x, y, n + k * 4)));
        [own.top + own.height / 2 - size.height / 2, own.top, own.bottom - size.height].forEach((y, n) => {
          tryAt(own.right + GAP, y, 30 + n);
          tryAt(own.left - size.width - GAP, y, 30 + n);
        });
        if (best.score < 60) break; // right beside its step, and clear of the others

        xs.push(across - EDGE - size.width);
        ys.push(EDGE, down - EDGE - size.height, figure.top - size.height - GAP, figure.bottom + GAP);
        for (const other of others) {
          xs.push(other.right + 6, other.left - 6 - size.width);
          ys.push(other.bottom + 6, other.top - 6 - size.height);
        }
        const distinct = (values) => [...new Set(values.map(Math.round))];
        for (const y of distinct(ys)) for (const x of distinct(xs)) tryAt(x, y, 40);
      }
      resize(best.width);
      note.style.left = `${best.x + scrollX}px`;
      note.style.top = `${best.y + scrollY}px`;
    };
    const place = (step, isOpening = false) => (isPanel.matches ? placePanel(step, isOpening) : placeBeside(step));

    /* ---------- Opening and closing it ---------- */
    const show = (step) => {
      clearTimeout(timer);
      if (open === step) return;
      notes.forEach((closeOther) => closeOther !== close && closeOther());
      const isSwap = open !== null;
      open?.classList.remove('on');
      open = step;
      step.classList.add('on');
      write(step);
      note.hidden = false;
      if (isSwap) {
        note.classList.remove('swap');
        note.offsetWidth; // so that the animation starts again
        note.classList.add('swap');
      }
      place(step, true);
      requestAnimationFrame(() => open === step && note.classList.add('on'));
    };
    // With a mouse it closes a moment after leaving, unless the pointer has moved onto the note
    // (the panel of a narrow window is further away)
    const closeSoon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => note.contains(document.activeElement) || close(), isPanel.matches ? 700 : 220);
    };
    const isMouse = (event) => event.pointerType !== 'touch';

    for (const step of steps) {
      step.addEventListener('pointerenter', (event) => {
        if (!isMouse(event)) return;
        byMouse = true;
        clearTimeout(timer);
        if (open !== step) timer = setTimeout(() => show(step), open ? 110 : 70);
      });
      step.addEventListener('pointerleave', (event) => isMouse(event) && closeSoon());
      step.addEventListener('pointerdown', (event) => (byMouse = isMouse(event)));
      step.addEventListener('click', (event) => {
        event.stopPropagation();
        if (open === step && !byMouse) close();
        else show(step);
      });
      step.addEventListener('focus', () => {
        if (quiet || !step.matches(':focus-visible')) return;
        byMouse = false;
        show(step);
      });
      step.addEventListener('blur', () => {
        setTimeout(() => {
          const now = document.activeElement;
          if (open === step && now !== step && now !== document.body && !byMouse && !note.contains(now)) close();
        });
      });
      step.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        const link = note.querySelector('a');
        if (open !== step) show(step);
        else if (link) link.focus();
        else close();
      });
    }

    note.addEventListener('pointerenter', (event) => isMouse(event) && clearTimeout(timer));
    note.addEventListener('pointerleave', (event) => isMouse(event) && closeSoon());
    // The note comes last on the page, so Tab goes on from its step: past the last link to the next
    // step, and back from the first to its own
    note.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab' || !open) return;
      const step = open;
      const stops = [...note.querySelectorAll('a, button')].filter((stop) => stop.offsetWidth);
      const at = stops.indexOf(document.activeElement);
      if (event.shiftKey && at < 1) {
        event.preventDefault();
        focusStep(step);
      } else if (!event.shiftKey && at === stops.length - 1) {
        close();
        focusStep(step);
      }
    });
    closeButton.addEventListener('click', (event) => {
      event.stopPropagation();
      const step = open;
      close();
      if (step) focusStep(step);
    });
    document.addEventListener('click', (event) => note.contains(event.target) || close());
    // An iPhone sends no click for a tap on plain text; a scroll never ends in pointerup
    document.addEventListener('pointerup', (event) => {
      if (!isMouse(event) && !note.contains(event.target) && !event.target.closest('.step')) close();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !open) return;
      const step = open;
      const wasInside = note.contains(document.activeElement);
      close();
      if (wasInside) focusStep(step);
    });
    addEventListener('resize', () => {
      if (!open) return;
      if (!open.getClientRects().length) {
        // the other drawing has taken over: the note goes on beside the same step there
        const same = steps.find((step) => step.dataset.step === open.dataset.step && step.getClientRects().length);
        if (!same) {
          close();
          return;
        }
        open.classList.remove('on');
        open = same;
        open.classList.add('on');
      }
      place(open);
    });
  });
})();
