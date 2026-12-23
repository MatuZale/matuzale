import { english } from './language.js';
// In the portfolio, let the parent open its existing card collection.
export function connectCollections() {
  const header = document.querySelector('body > header');
  const brand = header.querySelector('.brand');
  const back = document.createElement('a');
  back.className = 'brand';
  back.href = './index.html#art';
  back.title = back.ariaLabel = english ? 'Back to portfolio' : 'Wróć do portfolio';
  back.innerHTML = '<svg><use href="#i-left"/></svg>' + brand.innerHTML;
  brand.replaceWith(back);
  function go(event, name, url) {
    if (window.parent === window) {
      if (url) location.href = url;
      return;
    }
    event.preventDefault();
    window.parent.postMessage(name, location.origin);
  }
  back.onclick = (event) => go(event, 'matuzale-close');
  header.querySelector('[data-cards]').onclick = (event) => go(event, 'matuzale-cards', './cards.html');
}
