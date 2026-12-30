/* The listening test.

   The recordings are stored encrypted (AES-GCM, one random key). That key is itself encrypted
   twice, under keys derived (PBKDF2-SHA256) from the participants' and the admin's password, so
   nothing can be decoded without one of them. Order, progress and ratings are kept in this
   browser's storage and exported as CSV. Nothing is sent anywhere. */
(() => {
  const $ = (selector, within = document) => within.querySelector(selector);
  const $$ = (selector, within = document) => [...within.querySelectorAll(selector)];

  const TOTAL = 48;
  const NAMES = ['Antonio', 'Zuza', 'Hilary', 'Ruth', 'Admin'];
  const SOURCES = ['Road Traffic', 'Pedestrian', 'Music', 'Aircraft', 'Other'];
  const WITH_AIRCRAFT = 'Ambient + Vehicle'; // the set of scenes that have one
  const FOLDER = 'assets/lt';

  const round = (value) => Math.round(value * 100) / 100;
  const elapsed = () => (audio.duration ? (audio.currentTime / audio.duration) * 100 : 0);

  /* ---------- Storage ---------- */
  const store = {
    get(key) {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    /** Whether it could be kept */
    set(key, value) {
      try {
        localStorage.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    },
    remove(key) {
      try {
        localStorage.removeItem(key);
      } catch {
        // there was nothing to remove
      }
    },
  };
  const ratingsKey = (name) => `lt:v2:${name}`;
  const volumeKey = (name) => `lt:vol:${name}`;

  let user = null;
  let session = null; // { order, ratings, started, saved }: what is kept for one participant
  // Sessions this browser refused to store: they last until the page is closed, and the page says
  // so
  const unsaved = {};

  const load = (name) => {
    if (unsaved[name]) return unsaved[name];
    try {
      return JSON.parse(store.get(ratingsKey(name)));
    } catch {
      return null;
    }
  };
  const save = () => {
    session.saved = new Date().toISOString();
    if (store.set(ratingsKey(user), JSON.stringify(session))) delete unsaved[user];
    else unsaved[user] = session;
    $('#unsaved').hidden = !unsaved[user];
  };

  /* ---------- Decoding ---------- */
  let keys = null; // the encrypted keys, and the encrypted list of scenes
  let recordingKey = null;
  let scenes = [];
  let sceneById = {};

  const fromBase64 = (text) => Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
  const decode = (data) =>
    crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, recordingKey, data.slice(12));
  const unwrap = async (password, wrapped) => {
    const typed = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
      'deriveKey',
    ]);
    const wrappingKey = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(wrapped.salt), iterations: keys.iter },
      typed,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt'],
    );
    const iv = fromBase64(wrapped.iv);
    const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, wrappingKey, fromBase64(wrapped.ct));
    return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  };
  // As typed, then without the spaces that come along when a password is copied from a message
  const unlock = async (password, wrapped) => {
    try {
      return await unwrap(password, wrapped);
    } catch (error) {
      if (password.trim() === password) throw error;
      return unwrap(password.trim(), wrapped);
    }
  };

  /* ---------- One panel at a time ---------- */
  const show = (id) => {
    for (const panel of $$('.lt-panel')) panel.hidden = panel.id !== id;
    $('#vol').hidden = id !== 'lt-trial';
    const heading = $(`#${id} h2`);
    if (id !== 'lt-trial') {
      heading.tabIndex = -1; // a screen reader starts at the new panel's heading
      heading.focus({ preventScroll: true });
    }
    scrollTo({ top: 0 });
  };

  /* ---------- 1. The password, and the admin's ---------- */
  const passwordForm = (form, { check, refused }) => {
    const input = $('input', form);
    const button = $('button', form);
    const message = $('.lt-msg', form);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      message.classList.remove('bad');
      message.textContent = 'Checking…';
      input.removeAttribute('aria-invalid');
      let next;
      try {
        next = await check(input.value);
      } catch {
        message.classList.add('bad');
        message.textContent = refused();
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        input.select();
      }
      button.removeAttribute('aria-busy');
      button.disabled = false;
      if (!next) return;
      input.value = '';
      message.textContent = '';
      next();
    });
  };

  passwordForm($('#gate-form'), {
    async check(password) {
      keys ??= await (await fetch(`${FOLDER}/keys.json`, { cache: 'no-cache' })).json();
      recordingKey = await unlock(password, keys.p);
      scenes = JSON.parse(new TextDecoder().decode(await decode(fromBase64(keys.m).buffer)));
      sceneById = Object.fromEntries(scenes.map((scene) => [scene.id, scene]));
      return () => show('lt-who');
    },
    refused: () =>
      keys
        ? 'That password isn’t right. Please try again.'
        : 'Couldn’t load the test. Check your connection and try again.',
  });

  /* ---------- 2. Who is taking part ---------- */
  const nameButtons = $$('#names button');
  const adminForm = $('#admin-form');
  const press = (pressed) => nameButtons.forEach((button) => button.setAttribute('aria-pressed', button === pressed));
  for (const button of nameButtons) {
    button.addEventListener('click', () => {
      const isAdmin = button.dataset.name === 'Admin';
      press(button);
      adminForm.hidden = !isAdmin;
      if (!isAdmin) {
        begin(button.dataset.name);
        return;
      }
      $('#admin-msg').textContent = '';
      $('#admin-pw').focus();
    });
  }
  passwordForm(adminForm, {
    async check(password) {
      await unlock(password, keys.a);
      return () => {
        adminForm.hidden = true;
        showResults();
      };
    },
    refused: () => 'That admin password isn’t right.',
  });
  const backToNames = () => {
    user = null;
    session = null;
    press(null);
    show('lt-who');
  };

  // A button that asks once more before it does something that can't be undone
  const askTwice = (button, question, action) => {
    button.addEventListener('click', () => {
      if (button.dataset.armed) {
        action();
        return;
      }
      button.dataset.armed = 'true';
      button.textContent = question;
    });
  };
  const disarm = (button, label) => {
    delete button.dataset.armed;
    button.textContent = label;
  };

  /* ---------- 3. The admin's overview: everything saved in this browser ---------- */
  function showResults() {
    const makeButton = (label) =>
      Object.assign(document.createElement('button'), { className: 'lt-btn', type: 'button', textContent: label });
    const rows = NAMES.map((name) => {
      const saved = load(name);
      const done = saved?.ratings.length ?? 0;
      const row = document.createElement('tr');
      row.innerHTML = `
        <th scope="row">${name}</th>
        <td>${saved ? `${done} of ${TOTAL}` : 'Not started'}</td>
        <td>${saved?.saved ? new Date(saved.saved).toLocaleString('en-GB') : '—'}</td>
        <td></td>`;
      if (done) {
        const take = makeButton('Download CSV');
        take.addEventListener('click', () => download(name, saved));
        row.lastElementChild.append(take);
      }
      if (saved) {
        const clear = makeButton('Clear');
        askTwice(clear, 'Confirm clear', () => {
          delete unsaved[name];
          store.remove(ratingsKey(name));
          showResults();
        });
        row.lastElementChild.append(clear);
      }
      return row;
    });
    $('#adm-rows').replaceChildren(...rows);
    show('lt-admin');
  }
  $('#adm-back').addEventListener('click', () => show('lt-who'));
  $('#adm-take').addEventListener('click', () => begin('Admin'));

  /* ---------- 4. Start or resume ---------- */
  const startOver = $('#start-over');
  const isAircraft = (id) => sceneById[id].set === WITH_AIRCRAFT;
  const shuffled = () => {
    const order = scenes.map((scene) => scene.id);
    const random = crypto.getRandomValues(new Uint32Array(order.length));
    for (let i = order.length - 1; i > 0; i--) {
      const j = random[i] % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    // The first trial always has the aircraft in it: swap one forward if needed
    const first = order.findIndex(isAircraft);
    [order[0], order[first]] = [order[first], order[0]];
    return order;
  };
  const startAfresh = () => {
    session = { order: shuffled(), ratings: [], started: new Date().toISOString() };
    save();
  };
  // Ratings of an older set of scenes are of no use here
  const isCurrent = ({ order }) => Array.isArray(order) && order.length === TOTAL && order.every((id) => sceneById[id]);

  function begin(name) {
    user = name;
    for (const place of $$('.who')) place.textContent = name;
    session = load(name);
    if (session && !isCurrent(session)) session = null;
    disarm(startOver, 'Start again'); // a press left half-way doesn't carry over to the next person
    const done = session?.ratings.length ?? 0;
    if (done >= TOTAL) {
      show('lt-done');
      return;
    }
    startOver.hidden = !done;
    $('#start-go').textContent = done ? 'Continue' : 'Begin';
    $('#start-msg').textContent = done
      ? `Welcome back. You have rated ${done} of ${TOTAL}; you’ll pick up at trial ${done + 1}.`
      : '';
    show('lt-start');
  }
  askTwice(startOver, 'Erase my ratings and start again', () => {
    startAfresh();
    begin(user);
  });
  $('#start-go').addEventListener('click', () => {
    if (!session) startAfresh();
    isFirstVisit = true;
    volume.recall();
    startTrial();
  });

  /* ---------- 5. A trial ---------- */
  const audio = $('#aud');
  const playSwitch = $('#play');
  const stopButton = $('#stop');
  const nextButton = $('#next');
  const progress = $('#fill');
  const ratingForm = $('#rate');
  let current = null; // the scene being rated
  let isPlayed = false; // to its end
  let plays = 0;
  let isFirstVisit = true; // since pressing Begin: the README comes first

  // The tabs: README and TEST
  const tabs = [$('#tab-readme'), $('#tab-test')];
  const [readmeTab, testTab] = tabs;
  const openTab = (chosen) => {
    for (const tab of tabs) {
      const isChosen = tab === chosen;
      tab.setAttribute('aria-selected', isChosen);
      tab.tabIndex = isChosen ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !isChosen;
    }
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => openTab(tab));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      openTab(tabs[1 - i]);
      tabs[1 - i].focus();
    });
  });
  $('#go-test').addEventListener('click', () => {
    openTab(testTab);
    scrollTo({ top: 0 });
    playSwitch.focus({ preventScroll: true });
  });

  // The sounds: fetched and decoded one ahead, and let go once they have been rated
  const clips = new Map();
  const clip = (id) => {
    const fetchClip = async () => {
      const response = await fetch(`${FOLDER}/${id}.bin`);
      if (!response.ok) throw new Error(`${response.status}`);
      return URL.createObjectURL(new Blob([await decode(await response.arrayBuffer())], { type: 'audio/flac' }));
    };
    if (!clips.has(id)) clips.set(id, fetchClip());
    return clips.get(id);
  };
  const keepOnly = (...ids) => {
    for (const [id, address] of clips) {
      if (ids.includes(id)) continue;
      address.then(URL.revokeObjectURL, () => {});
      clips.delete(id);
    }
  };

  const say = (text) => ($('#status').textContent = text);
  const showSwitch = (on) => playSwitch.setAttribute('aria-checked', on);
  const showProgress = (percent) => (progress.style.width = `${percent}%`);

  function startTrial() {
    const number = session.ratings.length;
    if (number >= TOTAL) {
      finish();
      return;
    }
    current = session.order[number];
    isPlayed = false;
    plays = 0;
    ratingForm.reset();
    scales.forEach((scale) => scale.describe());
    circumplex.clear();
    $('#count').textContent = `${number + 1} of ${TOTAL} trials`;
    playSwitch.disabled = stopButton.disabled = true;
    showSwitch(false);
    showProgress(0);
    updateNext();
    audio.pause();
    audio.removeAttribute('src');
    $('#vol-tip').hidden = number !== 0;
    $('#unsaved').hidden = !unsaved[user];
    show('lt-trial');
    openTab(number === 0 && isFirstVisit ? readmeTab : testTab);
    isFirstVisit = false;
    loadSound(current, number);
  }
  // While the connection is down, keep trying, and leave everything else on the page as it is
  async function loadSound(id, number) {
    say('Loading sound…');
    try {
      const address = await clip(id);
      if (id !== current) return;
      audio.src = address;
      audio.load();
      playSwitch.disabled = stopButton.disabled = false;
      say('Ready. Switch Play sound to On to listen.');
      if (testTab.getAttribute('aria-selected') === 'true') playSwitch.focus({ preventScroll: true });
      const following = session.order[number + 1];
      keepOnly(id, following);
      if (following) clip(following).catch(() => clips.delete(following));
    } catch {
      clips.delete(id);
      say('This sound didn’t load. Check your connection; retrying in 3 seconds…');
      setTimeout(() => id === current && loadSound(id, number), 3000);
    }
  }
  function updateNext() {
    nextButton.disabled = !(isPlayed && circumplex.dot);
    let need = '';
    if (!isPlayed) need = 'Play the sound to the end to continue.';
    else if (!circumplex.dot) need = 'Place your dot on the grid to continue.';
    $('#need').textContent = need;
  }

  // Playing it
  let request = 0;
  const follow = () => {
    showProgress(elapsed());
    if (!audio.paused) request = requestAnimationFrame(follow);
  };
  playSwitch.addEventListener('click', () => {
    if (!audio.paused) {
      audio.pause();
      return;
    }
    volume.connect();
    if (audio.currentTime === 0) plays++;
    audio.play().catch((error) => {
      if (error.name === 'AbortError') return;
      showSwitch(false);
      say('Your browser blocked playback. Press the switch again.');
    });
  });
  stopButton.addEventListener('click', () => {
    audio.pause();
    audio.currentTime = 0;
    showProgress(0);
  });
  audio.addEventListener('play', () => {
    showSwitch(true);
    say(isPlayed ? 'Playing again.' : 'Playing… listen to the end to continue.');
    cancelAnimationFrame(request);
    request = requestAnimationFrame(follow);
  });
  audio.addEventListener('pause', () => {
    showSwitch(false);
    cancelAnimationFrame(request);
    follow();
    if (audio.ended) return;
    say(isPlayed ? 'Paused. You can rate and press Next.' : 'Paused. Play the sound to the end to continue.');
  });
  audio.addEventListener('ended', () => {
    isPlayed = true;
    showSwitch(false);
    audio.currentTime = 0;
    showProgress(0);
    updateNext();
    say('Played through. Rate the sound, then press Next.');
  });
  audio.addEventListener('error', () => {
    if (audio.hasAttribute('src'))
      say('This browser couldn’t play the sound. Please try Chrome, Edge, Firefox or Safari.');
  });

  // The volume: a perceptual curve (gain = level²), remembered for each participant, and recorded
  // with each rating
  const volume = {
    slider: $('#vol-r'),
    context: null,
    gain: null,
    get level() {
      return Number(this.slider.value);
    },
    apply() {
      const { level, gain, context } = this;
      const strength = (level / 100) ** 2;
      $('#vol-o').textContent = `${level}%`;
      this.slider.setAttribute('aria-valuetext', `${level} percent`);
      $('#vol').dataset.level = level === 0 ? 0 : level < 50 ? 1 : 2;
      if (gain) gain.gain.setTargetAtTime(strength, context.currentTime, 0.02);
      else audio.volume = strength;
      if (user) store.set(volumeKey(user), level);
    },
    recall() {
      this.slider.value = store.get(volumeKey(user)) ?? 70;
      this.apply();
    },
    // Through Web Audio, because an iPhone ignores audio.volume. A browser allows it only once
    // something has been pressed
    connect() {
      if (!this.context) {
        try {
          const Context = window.AudioContext ?? window.webkitAudioContext;
          this.context = new Context();
          this.gain = this.context.createGain();
          this.context.createMediaElementSource(audio).connect(this.gain).connect(this.context.destination);
          audio.volume = 1;
          this.apply();
        } catch {
          this.context = this.gain = null;
        }
      }
      this.context?.resume();
    },
  };
  volume.slider.addEventListener('input', () => volume.apply());

  // The scale from 0 to 10
  const scales = $$('.lt-q').flatMap((question) => {
    const slider = $('input[type="range"]', question);
    if (!slider) return [];
    const ticks = Array.from({ length: 11 }, (_, n) =>
      Object.assign(document.createElement('span'), { textContent: n }),
    );
    $('.lt-ticks', question).append(...ticks);
    const describe = () => slider.setAttribute('aria-valuetext', `${Number(slider.value).toFixed(1)} out of 10`);
    slider.addEventListener('input', describe);
    // The same steps as on the grid, in every browser
    const STEPS = { ArrowLeft: -0.1, ArrowDown: -0.1, ArrowRight: 0.1, ArrowUp: 0.1, PageDown: -1, PageUp: 1 };
    slider.addEventListener('keydown', (event) => {
      const step = STEPS[event.key];
      if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      slider.value = round(Number(slider.value) + step);
      describe();
    });
    describe();
    return [{ describe }];
  });

  // The circumplex: pleasantness from left to right, eventfulness from bottom to top, both from -5
  // to 5
  const circumplex = (() => {
    const grid = $('#grid');
    const drawing = $('svg', grid);
    const marker = $('.g-dot', grid);
    const announcement = $('#grid-live');
    let isDragging = false;

    const make = (kind, attributes, text = '') => {
      const element = document.createElementNS('http://www.w3.org/2000/svg', kind);
      for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
      element.textContent = text;
      return element;
    };
    const steps = [-4, -3, -2, -1, 1, 2, 3, 4];
    $('.g-lines', drawing).append(
      make('rect', { class: 'g-square', x: -5, y: -5, width: 10, height: 10 }),
      ...steps.map((v) => make('path', { class: 'g-line', d: `M${v} -5V5M-5 ${v}H5` })),
      make('path', { class: 'g-axis', d: 'M0 -5V5M-5 0H5' }),
    );
    $('.g-numbers', drawing).append(
      ...steps.flatMap((v) => [
        make('text', { x: v, y: 0.52, 'text-anchor': 'middle' }, v),
        make('text', { x: -0.16, y: -v + 0.13, 'text-anchor': 'end' }, v),
      ]),
    );

    const self = { dot: null, clear, set };
    function set(pleasant, eventful, { announce = false } = {}) {
      const within = (v) => round(Math.max(-5, Math.min(5, v)));
      self.dot = { pleasant: within(pleasant), eventful: within(eventful) };
      const { pleasant: x, eventful: up } = self.dot;
      marker.style.display = '';
      for (const circle of $$('circle', marker)) {
        circle.setAttribute('cx', x);
        circle.setAttribute('cy', -up);
      }
      $('.g-guide', marker).setAttribute('d', `M${x} ${-up}V0M${x} ${-up}H0`);
      if (announce) announcement.textContent = `Pleasantness ${x.toFixed(1)}, eventfulness ${up.toFixed(1)}`;
      updateNext();
    }
    function clear() {
      self.dot = null;
      marker.style.display = 'none';
      announcement.textContent = '';
    }

    const setFrom = (event) => {
      event.preventDefault();
      const box = drawing.getBoundingClientRect();
      const unit = 11.2 / box.width;
      set((event.clientX - box.left) * unit - 5.6, 5.6 - (event.clientY - box.top) * unit);
    };
    grid.addEventListener('pointerdown', (event) => {
      if (event.button > 0) return;
      isDragging = true;
      grid.classList.add('drag');
      grid.setPointerCapture(event.pointerId);
      grid.focus({ preventScroll: true });
      setFrom(event);
    });
    grid.addEventListener('pointermove', (event) => isDragging && setFrom(event));
    const letGo = () => {
      if (!isDragging) return;
      isDragging = false;
      grid.classList.remove('drag');
      set(self.dot.pleasant, self.dot.eventful, { announce: true });
    };
    for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) grid.addEventListener(kind, letGo);

    const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    grid.addEventListener('keydown', (event) => {
      const arrow = ARROWS[event.key];
      if (!arrow) return;
      event.preventDefault();
      const step = event.shiftKey ? 1 : 0.1;
      const from = self.dot ?? { pleasant: 0, eventful: 0 };
      set(from.pleasant + arrow[0] * step, from.eventful + arrow[1] * step, { announce: true });
    });
    return self;
  })();

  // On to the next
  ratingForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!isPlayed || !circumplex.dot) return;
    const { name, set } = sceneById[current];
    session.ratings.push({
      trial: session.ratings.length + 1,
      stimulus: name,
      set,
      annoy: round(Number(ratingForm.annoy.value)),
      pleas: circumplex.dot.pleasant,
      event: circumplex.dot.eventful,
      vol: volume.level,
      src: $$('input[name="src"]:checked', ratingForm).map((box) => box.value),
      other: ratingForm.other.value.trim(),
      plays,
      time: new Date().toISOString(),
    });
    audio.pause();
    save();
    startTrial();
    // The second half of a double click must not land on the next trial's scales
    const pane = $('#pane-test');
    pane.style.pointerEvents = 'none';
    setTimeout(() => (pane.style.pointerEvents = ''), 600);
  });
  // Enter in the description would end the trial, and there is no way back to it: only the Next
  // button moves on
  $('#other').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing) event.preventDefault();
  });

  /* ---------- 6. The end, and the CSV file ---------- */
  function finish() {
    audio.pause();
    keepOnly();
    show('lt-done');
    download(user, session);
  }
  function download(name, { ratings }) {
    const HEAD = [
      'Participant',
      'Trial',
      'Stimulus',
      'Set',
      'Annoyance (0 to 10)',
      'Pleasantness (-5 to 5)',
      'Eventfulness (-5 to 5)',
      ...SOURCES,
      'Other description',
      'Plays',
      'Volume (%)',
      'Time',
    ];
    const rows = ratings.map((rating) => [
      name,
      rating.trial,
      rating.stimulus,
      rating.set,
      rating.annoy,
      rating.pleas,
      rating.event,
      ...SOURCES.map((source) => (rating.src.includes(source) ? 1 : 0)),
      rating.other,
      rating.plays,
      rating.vol ?? '',
      rating.time,
    ]);
    const quoted = (value) => (/[",\n\r]/.test(value) ? `"${String(value).replaceAll('"', '""')}"` : value);
    const lines = [HEAD, ...rows].map((row) => `${row.map(quoted).join(',')}\r\n`);

    const now = new Date();
    const two = (n) => String(n).padStart(2, '0');
    const date = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join('-');
    const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(two).join('-');

    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF', ...lines], { type: 'text/csv' })); // the mark tells Excel it is UTF-8
    link.download = `${name}_Ratings_${date}_${time}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  }
  $('#dl-now').addEventListener('click', () => download(user, session));
  $('#dl-done').addEventListener('click', () => download(user, session));
  $('#done-back').addEventListener('click', backToNames);
  $('#switch-user').addEventListener('click', () => {
    audio.pause();
    current = null;
    keepOnly();
    backToNames();
  });
})();
