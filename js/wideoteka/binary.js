// CH 03 also covers controls created after the portfolio has tuned in.
// The actual model, print, timers and numbered shortcuts remain readable.
export function binaryChannel(root, standalone = false) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const skip = 'svg, script, style, canvas, select, time, output, .brand, .mark, .library-locale, .language, .binary-key, #counter-mode, #mode, [aria-hidden=true]' +
    (standalone ? '' : ', [data-i18n]');
  const owner = 'button, a, [role=option], h2, p, label, #meta, #vhs-title';
  const entries = new Map();
  const controller = new AbortController();
  const { signal } = controller;

  function add(node) {
    if (entries.has(node) || !/\p{L}/u.test(node.data)) return;
    const el = node.parentElement;
    if (!el || el.closest(skip)) return;
    const group = el.closest(owner) || el;
    if (group.matches('#vhs-title, #part-title, #part-info, .vhs-bench p, #name, #copy, #d-title, #hint, #helper') &&
        !group.hasAttribute('tabindex')) {
      group.tabIndex = 0;
      group.dataset.tapeFocus = '';
    }
    const plain = node.data;
    let n = 0;
    const encoded = plain.replace(/\p{L}/gu, c => String((c.codePointAt(0) >> (n++ % 7)) & 1));
    if (group.matches('button, a, [role=option], h2') && !group.hasAttribute('aria-label')) {
      group.ariaLabel = group.textContent.trim();
      group.dataset.tapeLabel = '';
    } else if (group.hasAttribute('data-tape-label')) {
      group.ariaLabel = group.textContent.trim();
    }
    const item = { node, group, plain, encoded, timer: 0, frame: 0 };
    entries.set(node, item);
    if (!group.matches(':hover, :focus-within')) node.data = encoded;
  }
  function scan(el) {
    if (el.nodeType === 3) return add(el);
    if (el.nodeType !== 1 || el.matches(skip)) return;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) add(walker.currentNode);
  }
  function stop(item) {
    clearTimeout(item.timer);
    cancelAnimationFrame(item.frame);
  }
  function change(item, read) {
    const { node, plain, encoded } = item;
    const next = read ? plain : encoded;
    if (node.data === next) return;
    if (motion.matches) { node.data = next; return; }
    const start = performance.now();
    const before = node.data;
    function tick(now) {
      const t = Math.min(1, (now - start) / 320);
      const k = Math.round(t * next.length);
      node.data = next.slice(0, k) + before.slice(k);
      if (t < 1) item.frame = requestAnimationFrame(tick);
    }
    item.frame = requestAnimationFrame(tick);
  }
  function handle(event) {
    const read = ['pointerover', 'pointerdown', 'focusin'].includes(event.type);
    for (const item of entries.values()) {
      if (!item.group.contains(event.target)) continue;
      if (event.relatedTarget instanceof Node && item.group.contains(event.relatedTarget)) continue;
      stop(item);
      if (read) change(item, true);
      else item.timer = setTimeout(() => {
        if (!item.group.matches(':hover, :focus-within')) change(item, false);
      }, 700);
    }
  }
  const observer = new MutationObserver(records => {
    for (const item of entries.values()) {
      if (!root.contains(item.node)) {
        stop(item);
        entries.delete(item.node);
      }
    }
    for (const record of records) record.addedNodes.forEach(scan);
  });
  scan(root);
  // Only watch replacement nodes. Our own character updates never feed back.
  observer.observe(root, { subtree: true, childList: true });
  for (const type of ['pointerover', 'pointerdown', 'pointerout', 'focusin', 'focusout'])
    root.addEventListener(type, handle, { signal });
  return () => {
    controller.abort();
    observer.disconnect();
    for (const item of entries.values()) {
      stop(item);
      item.node.data = item.plain;
    }
    for (const el of root.querySelectorAll('[data-tape-label]')) {
      el.removeAttribute('aria-label');
      delete el.dataset.tapeLabel;
    }
    for (const el of root.querySelectorAll('[data-tape-focus]')) {
      el.removeAttribute('tabindex');
      delete el.dataset.tapeFocus;
    }
    entries.clear();
  };
}
