document.documentElement.classList.add("js");

const root = document.documentElement;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// Labels set from here follow the language channel (channels.js sets <html lang> and fires "channelchange").
const say = (en, pl) => root.lang === "pl" ? pl : en;

/* ───────── Theme toggle ───────── */
const themeBtn = document.getElementById("theme-toggle");
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
let pendingTheme = null;

function currentTheme() {
  return root.getAttribute("data-theme") || (systemDark.matches ? "dark" : "light");
}

themeBtn.addEventListener("click", () => {
  const next = (pendingTheme || currentTheme()) === "dark" ? "light" : "dark";
  pendingTheme = next;
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    themeBtn.classList.remove("is-inserting");
    void themeBtn.offsetWidth;
    themeBtn.classList.add("is-inserting");
  }
  const apply = () => {
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("theme", next); } catch (e) { /* storage unavailable */ }
    pendingTheme = null;
    updateThemeLabel();
  };
  // The CRT closes around the theme change, while the cassette turns edge-on.
  if (window.crtPower) window.crtPower(next === "light", apply);
  else apply();
});
themeBtn.addEventListener("animationend", event => { if (event.animationName === "cassette-flip") themeBtn.classList.remove("is-inserting"); });

function updateThemeLabel() {
  themeBtn.setAttribute("aria-label", currentTheme() === "dark"
    ? say("Switch to light theme", "Przełącz na jasny motyw")
    : say("Switch to dark theme", "Przełącz na ciemny motyw"));
}
updateThemeLabel();
systemDark.addEventListener("change", updateThemeLabel);
document.addEventListener("channelchange", updateThemeLabel);

/* ───────── Nav: section tracking and an accessible mobile disclosure ───────── */
const nav = document.getElementById("nav");
const links = document.getElementById("nav-links");
const burger = document.getElementById("burger");
const backTop = document.getElementById("back-top");
const mobileNav = window.matchMedia("(max-width: 1000px)");
const navAnchors = [...links.querySelectorAll("a")];
const watched = [...document.querySelectorAll("main > section[id]")];
let scrollPending = false;

function setMenu(open, restoreFocus = false) {
  open = mobileNav.matches && open;
  links.classList.toggle("is-open", open);
  nav.classList.toggle("is-menu-open", open);
  links.inert = mobileNav.matches && !open;
  burger.setAttribute("aria-expanded", String(open));
  burger.setAttribute("aria-label", open ? say("Close menu", "Zamknij menu") : say("Open menu", "Otwórz menu"));
  if (restoreFocus) burger.focus();
}

burger.addEventListener("click", () => {
  const open = burger.getAttribute("aria-expanded") !== "true";
  setMenu(open);
  if (open) navAnchors[0].focus();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && links.classList.contains("is-open")) {
    setMenu(false, true);
  }
});
document.addEventListener("click", (e) => {
  if (!nav.contains(e.target)) setMenu(false);
  const anchor = e.target.closest('a[href^="#"]');
  if (!anchor || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const target = document.getElementById(anchor.hash.slice(1));
  if (!target) return;
  setMenu(false);
  // Keep native fragment navigation/history, and move keyboard focus with the visitor.
  target.setAttribute("tabindex", "-1");
  requestAnimationFrame(() => target.focus({ preventScroll: true }));
});
nav.addEventListener("focusout", () => {
  requestAnimationFrame(() => {
    if (!nav.contains(document.activeElement)) setMenu(false);
  });
});
mobileNav.addEventListener("change", () => {
  // A resize can hide the currently focused mobile link.
  const focusWasInLinks = links.contains(document.activeElement);
  setMenu(false, mobileNav.matches && focusWasInLinks);
  updateNavSize();
});
setMenu(false);
document.addEventListener("channelchange", () => setMenu(burger.getAttribute("aria-expanded") === "true"));

function updateNavigation() {
  scrollPending = false;
  const y = window.scrollY;
  const pageTravel = root.scrollHeight - window.innerHeight;
  nav.classList.toggle("is-scrolled", y > 24);
  nav.style.setProperty("--scroll-progress", pageTravel > 0 ? Math.min(1, Math.max(0, y / pageTravel)) : 0);
  const showBackTop = y > window.innerHeight * 0.8;
  backTop.classList.toggle("is-visible", showBackTop);
  backTop.inert = !showBackTop;

  // Track section starts, including Toolbox, rather than a narrow intersection band.
  const readingLine = nav.offsetHeight + Math.min(140, window.innerHeight * 0.18);
  let active = watched[0];
  for (const section of watched) {
    if (section.getBoundingClientRect().top > readingLine) break;
    active = section;
  }
  if (pageTravel > 0 && y >= pageTravel - 2) active = watched[watched.length - 1];
  // The shorter navigation groups the featured case study and supporting sections.
  const navSection = { bentos: "projects", skills: "about" }[active.id] || active.id;
  navAnchors.forEach((a) => {
    const isActive = a.hash === "#" + navSection;
    a.classList.toggle("is-active", isActive);
    if (isActive) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
  });
}
function scheduleNavigation() {
  if (scrollPending) return;
  scrollPending = true;
  requestAnimationFrame(updateNavigation);
}
function updateNavSize() {
  root.style.setProperty("--nav-height", nav.offsetHeight + "px");
  scheduleNavigation();
}
updateNavSize();
window.addEventListener("scroll", scheduleNavigation, { passive: true });
window.addEventListener("resize", updateNavSize, { passive: true });
window.addEventListener("pageshow", scheduleNavigation);
window.addEventListener("load", scheduleNavigation);
if ("ResizeObserver" in window) new ResizeObserver(scheduleNavigation).observe(document.body);

/* ───────── Reveal on scroll ───────── */
const revealEls = [...document.querySelectorAll(".reveal")];
revealEls.forEach((el) => {
  const siblings = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
  el.style.setProperty("--d", Math.min(siblings.indexOf(el), 6) * 70 + "ms");
});

if ("IntersectionObserver" in window && !reducedMotion) {
  const io = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
  );
  revealEls.forEach((el) => io.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("is-in"));
}

/* ───────── Pointer light for the toolbox and employer / BENTOS cards ───────── */
document.querySelectorAll("[data-spot]").forEach((card) => {
  card.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" || reducedMotion) return;
    const r = card.getBoundingClientRect();
    const x = Math.max(0, Math.min(r.width, e.clientX - r.left));
    const y = Math.max(0, Math.min(r.height, e.clientY - r.top));
    card.style.setProperty("--mx", x + "px");
    card.style.setProperty("--my", y + "px");
  });
  card.addEventListener("pointerleave", () => {
    ["--mx", "--my"].forEach(name => card.style.removeProperty(name));
  });
});

/* ───────── "Currently learning" is not screwed down very well ─────────
   Three knocks and it falls off, onto a service remote. remote.js loads at the first knock. */
(function looseCard() {
  const card = document.querySelector(".skill--learning");
  if (!card || reducedMotion) return;
  let remote;
  card.addEventListener("click", async event => {
    // Selecting the text on it is not a knock.
    if (event.button !== 0 || String(window.getSelection()).trim()) return;
    try {
      remote ??= import("./remote.js").then(module => module.startRemote(card));
      (await remote).knock();
    } catch (error) {
      remote = undefined;
      console.error(error);
    }
  });
})();

/* ───────── Holographic project cards ───────── */
(function holographicProjects() {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const precisePointer = window.matchMedia("(any-hover: hover) and (any-pointer: fine)");
  const resets = [], repaints = [];
  const properties = ["--tilt-x", "--tilt-y", "--light-x", "--light-y", "--foil-x", "--foil-y", "--stars-x", "--stars-y", "--foil-angle", "--foil-exposure", "--shadow-x", "--shadow-y", "--holo-x", "--holo-y"];
  document.querySelectorAll("[data-holo]").forEach(slot => {
    const card = slot.querySelector(".card--holo:not(.card--bentos)");
    if (!card) return;
    let raf = 0, active = false, clientX = 0, clientY = 0;
    function reset() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (!active) return;
      active = false;
      slot.classList.remove("is-holo-active");
      properties.forEach(name => card.style.removeProperty(name));
    }
    function paintLight() {
      raf = 0;
      // Measure the unrotated slot to avoid feedback / jitter at tilted edges.
      const rect = slot.getBoundingClientRect();
      if (!rect.width || !rect.height || document.hidden || motion.matches || !precisePointer.matches) { reset(); return; }
      // After a scroll the pointer may no longer be over this card.
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) { reset(); return; }
      const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      // Limit physical edge travel on the wide research card and tall art card.
      const tiltX = (.5 - y) * 2 * Math.min(8, 2600 / rect.height);
      const tiltY = (x - .5) * 2 * Math.min(8, 2600 / rect.width);
      card.style.setProperty("--tilt-x", tiltX.toFixed(2) + "deg");
      card.style.setProperty("--tilt-y", tiltY.toFixed(2) + "deg");
      card.style.setProperty("--light-x", (x * 100).toFixed(2) + "%");
      card.style.setProperty("--light-y", (y * 100).toFixed(2) + "%");
      card.style.setProperty("--foil-x", (100 - x * 100).toFixed(2) + "%");
      card.style.setProperty("--foil-y", (100 - y * 100).toFixed(2) + "%");
      card.style.setProperty("--stars-x", ((x - .5) * -3).toFixed(2) + "px");
      card.style.setProperty("--stars-y", ((y - .5) * -3).toFixed(2) + "px");
      card.style.setProperty("--foil-angle", (122 + (x - .5) * 36 - (y - .5) * 18).toFixed(2) + "deg");
      card.style.setProperty("--foil-exposure", (.7 + Math.hypot(x - .5, y - .5) * .55).toFixed(3));
      card.style.setProperty("--shadow-x", ((x - .5) * -16).toFixed(2) + "px");
      card.style.setProperty("--shadow-y", (22 - (y - .5) * 12).toFixed(2) + "px");
      // Unitless pointer offset (-.5 … .5) drives the parallax of the engraved foil layer.
      card.style.setProperty("--holo-x", (x - .5).toFixed(3));
      card.style.setProperty("--holo-y", (y - .5).toFixed(3));
    }
    function track(event) {
      if (event.pointerType === "touch") { reset(); return; }
      if (motion.matches || !precisePointer.matches || document.hidden) return;
      clientX = event.clientX; clientY = event.clientY;
      if (!active) { active = true; slot.classList.add("is-holo-active"); }
      // Pointer events can arrive faster than screen refresh. One update per frame.
      if (!raf) raf = requestAnimationFrame(paintLight);
    }
    slot.addEventListener("pointerenter", track);
    slot.addEventListener("pointermove", track);
    slot.addEventListener("pointerleave", reset);
    slot.addEventListener("pointercancel", reset);
    resets.push(reset);
    // Scrolling moves the card under a still pointer: re-measure the light rather than switching it off.
    repaints.push(() => { if (active && !raf) raf = requestAnimationFrame(paintLight); });
  });
  const resetAll = () => resets.forEach(reset => reset());
  motion.addEventListener("change", resetAll);
  precisePointer.addEventListener("change", resetAll);
  window.addEventListener("blur", resetAll);
  window.addEventListener("scroll", () => repaints.forEach(repaint => repaint()), { passive: true });
  window.addEventListener("resize", resetAll, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden) resetAll(); });
})();

/* ───────── Attractor card collection, loaded on first use ───────── */
(function attractorDeck() {
  const opener = document.querySelector("[data-deck-open]");
  if (!opener) return;
  let deck;
  opener.addEventListener("click", async event => {
    // The opener links to cards.html, so the collection can be shared or opened in a new tab.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    opener.setAttribute("aria-busy", "true");
    try {
      deck ??= import("./deck.js").then(module => module.createDeck());
      (await deck).open(opener);
    } catch (error) {
      deck = undefined;
      console.error(error);
    } finally {
      opener.removeAttribute("aria-busy");
    }
  });
})();

document.getElementById("year").textContent = new Date().getFullYear();

/* ───────── A background process, underneath the footer ─────────
   Snake most of the time, now and then Tetris or Pac-Man. games.js loads when the footer is near. */
(function footerGames() {
  const board = document.getElementById("footer-game");
  const pixels = document.getElementById("game-pixels");
  const toggle = document.getElementById("game-toggle");
  const caption = document.getElementById("game-name");
  if (!board || !pixels || !toggle || !caption) return;
  const load = () => import("./games.js")
    .then(module => module.startFooterGames({ board, pixels, toggle, caption }))
    .catch(error => console.error(error));
  if ("IntersectionObserver" in window) {
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      load();
    }, { rootMargin: "400px" });
    watcher.observe(board);
  } else load();
})();

/* ───────── The About horizon only drives while it is on screen ─────────
   nightfall.js, its rare night, loads when it is first in sight. */
(function horizonIdle() {
  const horizon = document.querySelector(".horizon");
  if (!horizon || !("IntersectionObserver" in window)) return;
  let night = null;
  new IntersectionObserver(([entry]) => {
    horizon.classList.toggle("is-idle", !entry.isIntersecting);
    if (entry.isIntersecting) night ??= import("./nightfall.js").then(module => module.startNightfall(horizon)).catch(error => console.error(error));
  }).observe(horizon);
})();

/* ───────── The BENTOS card's buoy only rocks while it is on screen ───────── */
(function buoyIdle() {
  const scene = document.querySelector(".card__scene");
  if (!scene || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(([entry]) => scene.classList.toggle("is-idle", !entry.isIntersecting)).observe(scene);
})();

/* ───────── Journey: a black hole in a sheet of spacetime ─────────
   spacetime.js loads when the section is near. */
(function journeySpacetime() {
  const holder = document.querySelector(".spacetime");
  if (!holder) return;
  const load = () => import("./spacetime.js")
    .then(module => module.startSpacetime(holder))
    .catch(error => console.error(error));
  if ("IntersectionObserver" in window) {
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      load();
    }, { rootMargin: "400px" });
    watcher.observe(holder);
  }
})();

/* ───────── BENTOS: the animated schematic and a simulated sample feed ───────── */
(function bentosVisuals() {
  const schematic = document.querySelector(".bentos__diagram svg");
  const feed = document.querySelector("[data-feed]");
  // SMIL ignores prefers-reduced-motion by itself, so pause it by hand: also while off-screen.
  if (schematic && schematic.pauseAnimations) {
    let visible = !("IntersectionObserver" in window);
    const sync = () => visible && !reducedMotion && !document.documentElement.classList.contains("is-tape-paused") ? schematic.unpauseAnimations() : schematic.pauseAnimations();
    sync();
    if ("IntersectionObserver" in window) new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(schematic);
    document.addEventListener("tape-pause-change", sync);
  }
  if (!feed) return;
  const clock = feed.querySelector("[data-feed-clock]"), counter = feed.querySelector("[data-feed-sample]");
  // Values are kept in hundredths. A new sample only moves the goal; the readout then rolls towards it
  // one hundredth at a time, fast at first and slowing down, like a digital speedometer.
  const sensors = [...feed.querySelectorAll("[data-sensor]")].map(el => {
    const min = +el.dataset.min * 100, max = +el.dataset.max * 100;
    const start = Math.round(min + (.25 + Math.random() * .5) * (max - min));
    return { value: el.querySelector("b"), bar: el.querySelector("i"), min, max, goal: start, shown: start };
  });
  const pad = n => String(n).padStart(2, "0");
  let sample = 1057, sampling = 0, rolling = 0, visible = false;
  function render(s) {
    s.value.textContent = (s.shown / 100).toFixed(2);
    s.bar.style.width = (100 * (s.shown - s.min) / (s.max - s.min)).toFixed(1) + "%";
  }
  // A new sample: every goal takes a small random step, kept inside the sensor's range.
  function update() {
    sample++;
    for (const s of sensors) {
      const step = (Math.random() + Math.random() - 1) * .1 * (s.max - s.min);
      s.goal = Math.round(Math.min(s.max, Math.max(s.min, s.goal + step)));
    }
    const now = new Date();
    clock.textContent = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    counter.textContent = sample;
  }
  function roll() {
    for (const s of sensors) {
      const gap = s.goal - s.shown;
      if (!gap) continue;
      s.shown += Math.sign(gap) * Math.max(1, Math.round(Math.abs(gap) / 5));
      render(s);
    }
  }
  function schedule() {
    clearInterval(sampling); clearInterval(rolling);
    sampling = rolling = 0;
    if (!visible || document.hidden || reducedMotion || document.documentElement.classList.contains("is-tape-paused")) return;
    sampling = setInterval(update, 1400);
    rolling = setInterval(roll, 45);
  }
  sensors.forEach(render);
  update();
  sensors.forEach(s => { s.shown = s.goal; render(s); });
  document.addEventListener("visibilitychange", schedule);
  document.addEventListener("tape-pause-change", schedule);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(feed);
  }
})();

/* ───────── A small interruption in the signal ───────── */
(function logoGlitch() {
  const brand = document.querySelector(".nav__brand");
  let nextGlitch = 0, clearGlitch = 0;
  function glitch() {
    const duration = 160 + Math.random() * 140;
    clearTimeout(clearGlitch);
    brand.style.setProperty("--glitch-duration", duration + "ms");
    brand.classList.remove("is-glitching");
    void brand.offsetWidth;
    brand.classList.add("is-glitching");
    clearGlitch = setTimeout(() => brand.classList.remove("is-glitching"), duration);
  }
  function schedule(first = false) {
    clearTimeout(nextGlitch);
    if (reducedMotion || document.hidden || document.documentElement.classList.contains("is-tape-paused")) return;
    const delay = first ? 3000 + Math.random() * 5000 : 8000 + Math.random() * 27000;
    nextGlitch = setTimeout(() => {
      if (!document.querySelector("dialog[open]")) glitch();
      schedule();
    }, delay);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearTimeout(nextGlitch);
      clearTimeout(clearGlitch);
      brand.classList.remove("is-glitching");
    } else schedule(true);
  });
  document.addEventListener("tape-pause-change", () => { clearTimeout(clearGlitch); brand.classList.remove("is-glitching"); schedule(); });
  brand.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "g" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) glitch();
  });
  schedule(true);
})();

/* ───────── Observer readout: local fields, opt-in public IP lookup ───────── */
(function observerReadout() {
  const panel = document.getElementById("observer-trace");
  const unlock = document.getElementById("observer-unlock");
  if (typeof panel.showModal !== "function") return;
  const ipField = document.getElementById("observer-ip");
  const revealBtn = document.getElementById("observer-reveal-ip");
  let returnFocus = null, activeRequest = null;
  const text = (name, value) => { document.getElementById("observer-" + name).textContent = value; };
  unlock.hidden = false;
  unlock.addEventListener("click", () => {
    if (document.querySelector("dialog[open]")) return;
    returnFocus = document.activeElement;
    setMenu(false);
    text("zone", Intl.DateTimeFormat().resolvedOptions().timeZone || "Unavailable");
    text("languages", (navigator.languages?.length ? navigator.languages : [navigator.language || "Unavailable"]).join(" / "));
    text("display", screen.width && screen.height ? `${screen.width} × ${screen.height} · ${window.devicePixelRatio || 1}× pixel ratio` : "Unavailable");
    text("viewport", `${window.innerWidth} × ${window.innerHeight}`);
    text("input", navigator.maxTouchPoints > 0 ? "Touch available" : "Pointer / keyboard");
    text("time", new Date().toLocaleString());
    panel.showModal();
    document.body.classList.add("observer-open");
  });
  document.getElementById("observer-close").addEventListener("click", () => panel.close());
  panel.addEventListener("close", () => {
    activeRequest?.abort();
    activeRequest = null;
    document.body.classList.remove("observer-open");
    ipField.textContent = "Awaiting your signal";
    revealBtn.disabled = false;
    revealBtn.textContent = "Reveal public IP ↗";
    (returnFocus?.isConnected ? returnFocus : unlock).focus({ preventScroll: true });
  });
  panel.addEventListener("click", (e) => {
    if (e.target !== panel) return;
    const rect = panel.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) panel.close();
  });
  function isAddress(value) {
    if (typeof value !== "string" || value.length > 45) return false;
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) return value.split(".").every(part => Number(part) <= 255);
    try { return value.includes(":") && new URL(`http://[${value}]/`).hostname.startsWith("["); }
    catch { return false; }
  }
  revealBtn.addEventListener("click", async () => {
    if (activeRequest || !panel.open) return;
    const request = new AbortController();
    activeRequest = request;
    revealBtn.disabled = true;
    revealBtn.textContent = "Reading signal…";
    ipField.textContent = "Looking up public address…";
    const timeout = setTimeout(() => request.abort(), 6000);
    try {
      const response = await fetch("https://api64.ipify.org?format=json", {
        signal: request.signal, credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
      });
      if (!response.ok) throw new Error("IP lookup unavailable");
      const { ip } = await response.json();
      if (!isAddress(ip)) throw new Error("Invalid address");
      if (activeRequest === request && panel.open) ipField.textContent = ip;
    } catch {
      if (activeRequest === request && panel.open) ipField.textContent = "Unavailable · blocked or offline";
    } finally {
      clearTimeout(timeout);
      if (activeRequest === request) {
        activeRequest = null;
        revealBtn.disabled = false;
        revealBtn.textContent = "Read public IP again ↗";
      }
    }
  });
})();

/* ───────── The hero's live Clifford attractor ─────────
   x' = sin(a·y) + c·cos(a·x), y' = sin(b·x) + d·cos(b·y). */
(function attractor() {
  const canvas = document.getElementById("attractor");
  if (!canvas) return;
  const hero = document.getElementById("top");
  const binaryCanvas = hero.querySelector(".hero__binary");
  const scope = hero.querySelector(".hero__scope");
  const paramA = hero.querySelector("[data-param-a]");
  const paramB = hero.querySelector("[data-param-b]");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const PARTICLES = 26000, STEPS = 3, DECAY = .86, RECYCLE = 64;
  // A frame's work is held to a budget, in ms: a machine that takes longer draws fewer particles, each a
  // little brighter so the cloud keeps its look, and if even the fewest are too many, half the frames.
  // Never more than 60 frames a second, also on faster screens.
  const BUDGET = 8, FEWEST = .35;
  const px = new Float64Array(PARTICLES), py = new Float64Array(PARTICLES);
  // The map's arguments stay within [-8, 8]. Linear interpolation at 1/1024
  // keeps the error below 1.6e-7 while avoiding hundreds of thousands of
  // transcendental calls per frame on the main thread.
  const TRIG_SCALE = 1024, TRIG_OFFSET = 8 * TRIG_SCALE;
  const sinTable = new Float32Array(TRIG_OFFSET * 2 + 2), cosTable = new Float32Array(TRIG_OFFSET * 2 + 2);
  for (let i = 0; i < sinTable.length; i++) {
    const x = (i - TRIG_OFFSET) / TRIG_SCALE;
    sinTable[i] = Math.sin(x); cosTable[i] = Math.cos(x);
  }
  function lookup(table, x) {
    const f = x * TRIG_SCALE + TRIG_OFFSET, i = f | 0, t = f - i;
    return table[i] + (table[i + 1] - table[i]) * t;
  }
  const occupied = new Uint8Array(40 * 40);
  const lut = new Uint32Array(256);
  // Density to colour in one lookup, in steps of 1/64 up to where the log scale saturates (110): a
  // Math.log for each of half a million pixels was a third of the frame.
  const SHADES = 64, DENSEST = 110, shade = new Uint32Array(DENSEST * SHADES + 1);
  const colours = {
    dark: [[0,11,10,26],[.18,38,12,98],[.4,132,24,160],[.62,245,70,150],[.82,255,160,70],[1,255,240,214]],
    light: [[0,251,250,255],[.15,222,208,252],[.4,165,115,238],[.65,214,36,159],[.85,112,20,124],[1,34,10,66]],
  };
  let W, H, density, img, pixels, scale, cx, cy;
  let a, b;
  let dirty = true, warmup = 0, visible = true, raf = 0, resizeTimer = 0;
  let mx = .5, my = .5, tx = .5, ty = .5;
  // The parameters drift on their own clock, so a hidden tab never makes them jump, and the clock can
  // be run fast to get out of a periodic window (see watch).
  let clock = 20000, speed = 1, last = 0, lowSamples = 0, ticks = 0, cursor = 0;
  let live = PARTICLES, weight = 1, interval = 1000 / 60, cost = 0, judged = 0;
  let binary = false, boxes = null;
  function seed() {
    for (let i = 0; i < PARTICLES; i++) {
      px[i] = (Math.random() - .5) * 2;
      py[i] = (Math.random() - .5) * 2;
    }
  }
  function resize() {
    if (binary) {
      boxes.resize();
      if (visible && !document.hidden) boxes.draw(0);
      schedule();
      return;
    }
    const rect = scope.getBoundingClientRect();
    // Supersample the small plot while keeping the original 900 px cap.
    const k = Math.min(2, 900 / Math.max(1, rect.width, rect.height));
    const width = Math.max(2, Math.round(rect.width * k)), height = Math.max(2, Math.round(rect.height * k));
    if (W === width && H === height) { schedule(); return; }
    W = width; H = height;
    canvas.width = W; canvas.height = H;
    density = new Float32Array(W * H);
    img = ctx.createImageData(W, H);
    pixels = new Uint32Array(img.data.buffer);
    // Leave room for the full orbit (|x| <= 2.06, |y| <= 1.76) as the pointer moves.
    scale = Math.min(W / 4.4, H / 3.76);
    cx = W * .49; cy = H * .48;
    dirty = true;
    schedule();
  }
  function paint() {
    const top = shade.length - 1;
    // The same orbits cover more pixels on a larger plot. Compensate before the log scale.
    const exposure = SHADES * (scale / 135) ** 2;
    for (let i = 0; i < density.length; i++) {
      const k = density[i] * exposure + .5 | 0;
      pixels[i] = shade[k > top ? top : k];
    }
    ctx.putImageData(img, 0, 0);
  }
  function readParameters() {
    if (binary || a === undefined) return;
    paramA.textContent = a.toFixed(3).replace("-", "−");
    paramB.textContent = "+" + b.toFixed(3);
  }
  // The drift now and then brushes a periodic window, where the map has a stable cycle. Every particle
  // is pulled onto it, and once two have merged to the last bit they follow the same orbit for ever, so
  // the cloud used to thin out for good until only a few dots were left. Re-seeding a few particles each
  // frame from a random neighbour, plus a hair of noise, lets the cloud open up again once the window
  // has passed.
  function recycle() {
    for (let k = Math.ceil(RECYCLE * live / PARTICLES); k > 0; k--) {
      const donor = (Math.random() * live) | 0;
      cursor = (cursor + 1) % live;
      px[cursor] = px[donor] + (Math.random() - .5) * 6e-3;
      py[cursor] = py[donor] + (Math.random() - .5) * 6e-3;
    }
  }
  // Windows are thin, so if the cloud visibly collapses, run the drift at 40× until it is chaotic again.
  function watch() {
    occupied.fill(0);
    let cells = 0;
    for (let i = 0; i < live; i += 3) {
      const cell = ((px[i] + 2.4) * 6.6 | 0) * 40 + ((py[i] + 2.4) * 6.6 | 0);
      if (!occupied[cell]) { occupied[cell] = 1; cells++; }
    }
    lowSamples = cells < 90 ? lowSamples + 1 : 0;
    speed = lowSamples >= 2 ? 40 : 1;
  }
  function frame(dt) {
    clock += dt * speed;
    mx += (tx - mx) * .04; my += (ty - my) * .04;
    a = -1.55 + .12 * Math.sin(clock * .00018) + (mx - .5) * .3;
    b = 1.7 + .12 * Math.cos(clock * .00013) + (my - .5) * .3;
    const c = 1 + .06 * Math.sin(clock * .00021);
    const d = .7 + .06 * Math.cos(clock * .00017);
    // Below 1e-3 a pixel is invisible; zeroing it keeps the buffer clear of denormal floats.
    for (let i = 0; i < density.length; i++) { const v = density[i]; density[i] = v > 1e-3 ? v * DECAY : 0; }
    for (let i = 0; i < live; i++) {
      let x = px[i], y = py[i];
      for (let s = 0; s < STEPS; s++) {
        const nx = lookup(sinTable, a * y) + c * lookup(cosTable, a * x);
        y = lookup(sinTable, b * x) + d * lookup(cosTable, b * y); x = nx;
        const ix = (cx + x * scale) | 0, iy = (cy + y * scale) | 0;
        if (ix >= 0 && ix < W && iy >= 0 && iy < H) density[iy * W + ix] += weight;
      }
      px[i] = x; py[i] = y;
    }
    recycle();
    if (++ticks % 10 === 0) watch();
  }
  // The time a frame took, smoothed; about every 30 frames, fewer particles (then frames), or more when a
  // quarter more would still fit the budget.
  function adapt(ms) {
    cost += (ms - cost) * .1;
    if (++judged < 30) return;
    judged = 0;
    let share = live / PARTICLES;
    if (cost > BUDGET) {
      if (share > FEWEST) share = Math.max(FEWEST, share * .8);
      else interval = 1000 / 30;
    } else if (cost < BUDGET * .6) {
      if (interval > 1000 / 60) interval = 1000 / 60;
      else share = Math.min(1, share / .8);
    }
    live = Math.round(PARTICLES * share);
    weight = PARTICLES / live;
  }
  function schedule() {
    if (!raf && visible && !document.hidden && !root.classList.contains("is-tape-paused")) raf = requestAnimationFrame(loop);
  }
  function loop(time) {
    raf = 0;
    if (!visible || document.hidden || root.classList.contains("is-tape-paused")) { last = 0; return; }
    if (binary) {
      if (!last || time - last >= 1000 / 60 - 3) {
        boxes.draw(motion.matches || !last ? 0 : Math.min(time - last, 100));
        last = time;
      }
      if (!motion.matches) schedule();
      return;
    }
    // A screen faster than the interval skips frames (the 3 ms let a 60 Hz screen through every time).
    if (last && !dirty && time - last < interval - 3) { schedule(); return; }
    const start = performance.now(), steady = !dirty && !warmup;
    if (dirty) {
      seed(); density.fill(0);
      clock = 20000; speed = 1; lowSamples = 0;
      warmup = motion.matches ? 40 : 8;
      last = 0;
      dirty = false;
    }
    if (warmup) {
      // Split the initial 8/40 simulation passes into small tasks. The first
      // completed picture is still painted only once, even with reduced motion.
      do { frame(0); warmup--; } while (warmup && performance.now() - start < 4);
      if (warmup) { schedule(); return; }
    } else if (!motion.matches) frame(last ? Math.min(time - last, 100) : 16);
    // Sample the caption at a readable rate, and always show a still frame's exact values.
    if (!last || motion.matches || ticks % 12 === 0) readParameters();
    last = time;
    paint();
    if (steady && !motion.matches) adapt(performance.now() - start);
    if (!motion.matches) schedule();
  }
  function themeChange() {
    const stops = colours[currentTheme()];
    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      let k = 0;
      while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
      const [t0,r0,g0,b0] = stops[k], [t1,r1,g1,b1] = stops[k + 1];
      const u = (t - t0) / (t1 - t0);
      const r = r0 + (r1 - r0) * u, g = g0 + (g1 - g0) * u, b = b0 + (b1 - b0) * u;
      lut[i] = (255 << 24) | (b << 16) | (g << 8) | r;
    }
    const gain = 255 / Math.log(DENSEST + 1);
    for (let k = 0; k < shade.length; k++) {
      const value = Math.log(1 + k / SHADES) * gain;
      shade[k] = lut[value > 255 ? 255 : value | 0];
    }
    if (!binary && !warmup) paint();
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", currentTheme() === "dark" ? "#0b0a1a" : "#fbfaff");
  }
  window.addEventListener("pointermove", event => {
    // Keep the map's input inside its natural range, even for captured or
    // synthetic pointer events beyond the viewport.
    tx = Math.max(0, Math.min(1, event.clientX / Math.max(1, window.innerWidth)));
    ty = Math.max(0, Math.min(1, event.clientY / Math.max(1, window.innerHeight)));
  }, { passive: true });
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 150);
  });
  function syncChannel() {
    const next = root.classList.contains("is-binary") && !!binaryCanvas;
    if (next === binary) return;
    if (next && !boxes) {
      boxes = createBinaryAttractor(binaryCanvas, x => lookup(sinTable, x), x => lookup(cosTable, x));
      if (!boxes) return;
    }
    binary = next;
    last = 0;
    resize();
    if (!binary && !dirty && !warmup) paint();
  }
  document.addEventListener("channelchange", syncChannel);
  motion.addEventListener("change", () => { last = 0; schedule(); });
  // Stop as soon as the plot itself passes behind the navigation.
  if ("IntersectionObserver" in window) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) schedule();
    else { cancelAnimationFrame(raf); raf = 0; last = 0; }
  }, { threshold: 0, rootMargin: "-64px 0px 0px 0px" }).observe(scope);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; last = 0; }
    else schedule();
  });
  document.addEventListener("tape-pause-change", () => {
    cancelAnimationFrame(raf); raf = 0; last = 0;
    readParameters();
    schedule();
  });
  new MutationObserver(themeChange).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  systemDark.addEventListener("change", themeChange);
  resize();
  themeChange();
  syncChannel();
})();

/* A rare, silent sonar echo on the BENTOS schematic, only while it is visible. */
(function bentosSonar() {
  const diagram = document.querySelector('.bentos__diagram');
  if (!diagram) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, timer;
  const stop = () => { clearTimeout(timer); timer = 0; diagram.classList.remove('is-sonar'); };
  const schedule = () => {
    stop();
    if (!visible || document.hidden || motion.matches || document.documentElement.classList.contains('is-tape-paused')) return;
    timer = setTimeout(() => {
      diagram.classList.add('is-sonar');
      timer = setTimeout(schedule, 3200);
    }, 30000 + Math.random() * 90000);
  };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }, { threshold: .25 }).observe(diagram);
  } else {
    const check = () => { const rect = diagram.getBoundingClientRect(); const next = rect.bottom > 0 && rect.top < innerHeight; if (next !== visible) { visible = next; schedule(); } };
    addEventListener('scroll', check, { passive: true });
    addEventListener('resize', check, { passive: true });
    check();
  }
  motion.addEventListener('change', schedule);
  document.addEventListener('visibilitychange', schedule);
  document.addEventListener('tape-pause-change', schedule);
  addEventListener('pagehide', stop);
  addEventListener('pageshow', schedule);
})();
