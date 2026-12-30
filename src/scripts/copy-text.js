// Press kit: copy a bio or the credit line with one press
document.querySelectorAll('.copy').forEach((button) => {
  const label = button.getAttribute('aria-label'); // which text it copies
  let timer;

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Not allowed, or an older browser: the way it was done before
      const box = document.createElement('textarea');
      box.value = text;
      box.readOnly = true;
      box.style.cssText = 'position: fixed; opacity: 0';
      document.body.append(box);
      box.select();
      const copied = document.execCommand('copy');
      box.remove();
      return copied;
    }
  };

  button.addEventListener('click', async () => {
    const text = document.getElementById(button.dataset.copy).textContent;
    const copied = await copy(text.replaceAll('\u00a0', ' ').trim()); // a space that never breaks is for this page only
    button.textContent = copied ? 'Copied' : 'Select and copy';
    button.setAttribute('aria-label', button.textContent); // a screen reader hears what happened
    button.classList.toggle('done', copied);
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.textContent = 'Copy';
      button.setAttribute('aria-label', label);
      button.classList.remove('done');
    }, 1800);
  });
});
