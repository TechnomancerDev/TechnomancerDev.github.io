// The page takes its colours from the work on show.
window.Tone = (function () {
  'use strict';

  const linear = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));

  function oklch(r, g, b) {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    return { L, C: Math.hypot(A, B), H: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 };
  }

  function of(picture) {
    const c = document.createElement('canvas');
    c.width = c.height = 24;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(picture, 0, 0, 24, 24);
    let data;
    try {
      data = g.getImageData(0, 0, 24, 24).data;
    } catch (e) {
      return null;
    }
    let r = 0, gr = 0, b = 0;
    for (let i = 0; i < data.length; i += 4) {
      r += linear(data[i] / 255);
      gr += linear(data[i + 1] / 255);
      b += linear(data[i + 2] / 255);
    }
    const n = data.length / 4;
    const mean = oklch(r / n, gr / n, b / n);
    const dark = mean.L < 0.6;
    const tint = Math.min(mean.C * 0.35, dark ? 0.03 : 0.006).toFixed(4);
    const hue = mean.H.toFixed(1);
    const make = (L, k) => 'oklch(' + L + ' ' + (tint * k).toFixed(4) + ' ' + hue + ')';
    return dark
      ? { scheme: 'dark', ground: make(0.175, 1), ink: make(0.965, 0.4), muted: make(0.74, 0.8), quiet: make(0.56, 1) }
      : { scheme: 'light', ground: make(0.955, 1), ink: make(0.2, 1), muted: make(0.46, 1), quiet: make(0.6, 1) };
  }

  function apply(tone, id) {
    if (!tone) return;
    const style = document.documentElement.style;
    for (const name of ['ground', 'ink', 'muted', 'quiet']) style.setProperty('--' + name, tone[name]);
    style.colorScheme = tone.scheme;
    try { sessionStorage.setItem('tone:' + id, style.cssText); } catch (e) { /* storage is optional */ }
  }

  return { of, apply };
})();

(function () {
  'use strict';

  // Work pages
  const cover = document.querySelector('[data-tone] img');
  if (cover) {
    const id = cover.closest('[data-tone]').dataset.tone;
    const tint = () => window.Tone.apply(window.Tone.of(cover), id);
    if (cover.complete && cover.naturalWidth) tint();
    else cover.addEventListener('load', tint);
  }

  // Silent loops play only while on screen
  const loops = document.querySelectorAll('video[data-loop]');
  if (loops.length && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) entry.target.play().catch(() => {});
        else entry.target.pause();
      }
    });
    loops.forEach((video) => observer.observe(video));
  }

  // Kinds of work filter the list in place
  const list = document.getElementById('list');
  const kinds = Array.from(document.querySelectorAll('.kinds a'));
  if (list) {
    const filter = (path) => {
      const link = kinds.find((k) => k.pathname === path) || kinds[0];
      if (!link) return;
      for (const k of kinds) {
        if (k === link) k.setAttribute('aria-current', 'page');
        else k.removeAttribute('aria-current');
      }
      for (const item of list.children) item.hidden = Boolean(link.dataset.kind) && item.dataset.kind !== link.dataset.kind;
      if (window.Stage) window.Stage.refresh();
    };
    for (const link of kinds) {
      link.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        if (link.pathname !== location.pathname) history.pushState(null, '', link.href);
        filter(link.pathname);
      });
    }
    window.addEventListener('popstate', () => filter(location.pathname));
  }

  // Full-screen viewer
  const shots = Array.from(document.querySelectorAll('[data-shot]'));
  if (shots.length && window.HTMLDialogElement) {
    const dialog = document.createElement('dialog');
    dialog.className = 'viewer';
    dialog.setAttribute('aria-label', 'Image viewer');
    dialog.innerHTML = '<img alt=""><div class="viewer-bar"><span></span><div>' +
      '<button type="button" data-step="-1">Previous</button><button type="button" data-step="1">Next</button>' +
      '<button type="button" data-close>Close</button></div></div>';
    document.body.append(dialog);
    const image = dialog.querySelector('img');
    const count = dialog.querySelector('span');
    const steps = dialog.querySelectorAll('[data-step]');
    let current = 0;

    const show = (i) => {
      current = (i + shots.length) % shots.length;
      image.src = shots[current].href;
      image.alt = shots[current].querySelector('img').alt;
      count.textContent = shots.length > 1 ? (current + 1) + ' of ' + shots.length : '';
    };
    steps.forEach((button) => {
      button.hidden = shots.length < 2;
      button.addEventListener('click', () => show(current + Number(button.dataset.step)));
    });
    shots.forEach((link, i) => link.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      show(i);
      dialog.showModal();
    }));
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => { if (e.target === dialog || e.target === image) dialog.close(); });
    dialog.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') show(current - 1);
      if (e.key === 'ArrowRight') show(current + 1);
    });
  }
})();
