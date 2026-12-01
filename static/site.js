(function () {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saving = Boolean(navigator.connection && navigator.connection.saveData);

  // 3D poster, loaded after the page itself
  const poster = document.querySelector('[data-models]');
  if (poster && !saving) {
    const probe = document.createElement('canvas').getContext('webgl2');
    if (probe) {
      const lose = probe.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      const begin = () => import('/poster.js').then((m) => m.start(poster)).catch(() => poster.classList.add('is-flat'));
      const soon = () => ('requestIdleCallback' in window ? requestIdleCallback(begin, { timeout: 1500 }) : setTimeout(begin, 200));
      const near = new IntersectionObserver((list) => {
        if (!list[0].isIntersecting) return;
        near.disconnect();
        soon();
      }, { rootMargin: '900px 0px' });
      const watch = () => near.observe(poster);
      if (document.readyState === 'complete') watch();
      else window.addEventListener('load', watch);
    } else poster.classList.add('is-flat');
  } else if (poster) poster.classList.add('is-flat');

  // Loops load and play only while on screen
  const loops = document.querySelectorAll('video[data-src]');
  if (loops.length && !reduced && !saving) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const video = entry.target;
        if (entry.isIntersecting) {
          if (!video.src) video.src = video.dataset.large && window.innerWidth * window.devicePixelRatio > 1100 ? video.dataset.large : video.dataset.src;
          video.play().catch(() => {});
        } else if (video.src) video.pause();
      }
    }, { rootMargin: '200px 0px' });
    loops.forEach((video) => observer.observe(video));

    const lead = document.querySelector('.lead');
    const backdrop = lead && lead.querySelector('video');
    if (backdrop) {
      window.addEventListener('scroll', () => {
        const covered = window.scrollY >= lead.offsetHeight;
        if (covered && !backdrop.paused) backdrop.pause();
        else if (!covered && backdrop.paused && backdrop.src) backdrop.play().catch(() => {});
      }, { passive: true });
    }
  } else {
    loops.forEach((video) => {
      if (video.closest('.lead')) return;
      video.controls = true;
      video.src = video.dataset.src;
    });
  }

  // The index marks the work in view
  const entries = document.querySelectorAll('[data-entry]');
  if (entries.length) {
    const marks = new Map(Array.from(document.querySelectorAll('[data-mark]')).map((a) => [a.dataset.mark, a]));
    const spy = new IntersectionObserver((list) => {
      for (const item of list) {
        const mark = marks.get(item.target.dataset.entry);
        if (mark) mark.classList.toggle('is-near', item.isIntersecting);
      }
    }, { rootMargin: '-45% 0px -45% 0px' });
    entries.forEach((entry) => spy.observe(entry));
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
