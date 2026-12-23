// Keep the existing card deck, including its theme controls and focus handling.
// A short-lived frame isolates the 3D stage from the portfolio's TV effects.
(() => {
  const library = document.querySelector('.mz-choices [data-library-open]');
  const cards = document.querySelector('[data-deck-open]');
  if (!library || !cards) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'mz-collections';
  document.body.append(dialog);

  function openLibrary() {
    if (dialog.open) return;
    const frame = document.createElement('iframe');
    dialog.ariaLabel = frame.title = library.textContent;
    frame.allowFullscreen = true;
    frame.src = library.href;
    dialog.replaceChildren(frame);
    document.documentElement.classList.add('deck-open');
    dialog.showModal();
    frame.focus();
    let switchToCards = false;
    function receive(event) {
      if (event.source !== frame.contentWindow || event.origin !== location.origin) return;
      if (!['matuzale-close', 'matuzale-cards'].includes(event.data)) return;
      switchToCards = event.data === 'matuzale-cards';
      dialog.close();
    }
    window.addEventListener('message', receive);
    dialog.addEventListener(
      'close',
      () => {
        window.removeEventListener('message', receive);
        frame.remove();
        document.documentElement.classList.remove('deck-open');
        if (switchToCards) cards.click();
        else library.focus({ preventScroll: true });
      },
      { once: true },
    );
  }
  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-library-open]');
    if (
      !link ||
      event.defaultPrevented ||
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey ||
      !dialog.showModal
    )
      return;
    event.preventDefault();
    const deck = link.closest('dialog.deck');
    if (!deck?.open) return openLibrary();
    deck.addEventListener('close', openLibrary, { once: true });
    deck.close();
  });
  document.addEventListener('channelchange', () => {
    const link = document.querySelector('.deck__library');
    if (link) link.textContent = library.textContent;
  });
})();
