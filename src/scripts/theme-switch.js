// Light, dark or as the device has it: the three buttons in the menu, and everything that has to
// follow
(() => {
  const { root, theme } = site;
  const buttons = document.querySelectorAll('.mode');
  const sequences = document.querySelectorAll('animate[data-steps]');

  const follow = () => {
    buttons.forEach((button) => button.setAttribute('aria-pressed', button.dataset.mode === theme.choice));
    // Colours that change inside an SVG animation cannot be CSS variables, so they are written in:
    // data-steps="1;4;7"
    sequences.forEach((sequence) => {
      const steps = sequence.dataset.steps.split(';').map((step) => site.css(`--step-${step}`));
      sequence.setAttribute('values', steps.join(';'));
    });
  };
  buttons.forEach((button) => button.addEventListener('click', () => theme.choose(button.dataset.mode)));
  new MutationObserver(follow).observe(root, { attributeFilter: ['data-theme'] });
  follow();

  // Chosen on another page or in another tab: this one follows
  addEventListener('storage', (event) => {
    if (event.key === 'theme' || event.key === null) theme.read();
  });
  addEventListener('pageshow', (event) => event.persisted && theme.read());

  // Paper is white: a page printed in dark mode prints in light mode
  let onScreen = null;
  addEventListener('beforeprint', () => {
    onScreen ??= root.dataset.theme;
    root.dataset.theme = 'light';
    follow();
  });
  addEventListener('afterprint', () => {
    if (onScreen) root.dataset.theme = onScreen;
    onScreen = null;
  });
})();
