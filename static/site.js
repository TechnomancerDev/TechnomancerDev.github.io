(function () {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saving = Boolean(navigator.connection && navigator.connection.saveData);
  // Pages in another language carry their own words for the buttons made here
  const words = JSON.parse(document.body.dataset.words || '{}');
  const say = (word) => words[word] || word;

  // 3D poster, loaded after the page itself
  const posters = document.querySelectorAll('[data-models]');
  const probe = posters.length && !saving ? document.createElement('canvas').getContext('webgl2') : null;
  if (probe) {
    const lose = probe.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    const begin = (poster) => import('/poster.js').then((m) => m.start(poster)).catch(() => poster.classList.add('is-flat'));
    const near = new IntersectionObserver((list) => {
      for (const item of list) {
        if (!item.isIntersecting) continue;
        near.unobserve(item.target);
        const soon = () => begin(item.target);
        if ('requestIdleCallback' in window) requestIdleCallback(soon, { timeout: 1500 });
        else setTimeout(soon, 200);
      }
    }, { rootMargin: '900px 0px' });
    const watch = () => posters.forEach((poster) => near.observe(poster));
    if (document.readyState === 'complete') watch();
    else window.addEventListener('load', watch);
  } else posters.forEach((poster) => poster.classList.add('is-flat'));

  // A popup from the artwork itself. Like the ad it imitates, it does not take no for an
  // answer: closed, it comes back, and while it shows it twitches for attention.
  const offer = document.querySelector('.offer');
  if (offer) {
    const after = Number(offer.dataset.after) * 1000, again = Number(offer.dataset.again) * 1000;
    let timer = 0, twitch = 0, left = 0, from = 0;
    const show = () => {
      timer = 0;
      offer.hidden = false;
      offer.classList.remove('is-out');
      requestAnimationFrame(() => requestAnimationFrame(() => offer.classList.add('is-in')));
      clearInterval(twitch);
      if (!reduced) {
        twitch = setInterval(() => {
          offer.classList.remove('is-glitch');
          void offer.offsetWidth;
          offer.classList.add('is-glitch');
        }, 4200);
      }
    };
    const wait = (ms) => {
      clearTimeout(timer);
      left = ms;
      from = Date.now();
      timer = setTimeout(show, left);
    };
    // The countdown only runs while the page is in view
    document.addEventListener('visibilitychange', () => {
      if (!timer) return;
      clearTimeout(timer);
      if (document.hidden) left -= Date.now() - from;
      else { from = Date.now(); timer = setTimeout(show, Math.max(0, left)); }
    });
    offer.querySelector('.offer-close').addEventListener('click', () => {
      clearInterval(twitch);
      offer.classList.remove('is-in', 'is-glitch');
      offer.classList.add('is-out');
      setTimeout(() => { if (!offer.classList.contains('is-in')) offer.hidden = true; }, 450);
      wait(again);
    });
    wait(after);
  }

  // A game from another site loads in place of its cover once the reader asks for it.
  // data-crop ("width height x y w h") opens the other site's page at width x height
  // and shows only its game, the w x h area at x, y, scaled to fill the box.
  for (const box of document.querySelectorAll('.game[data-game]')) {
    box.querySelector('.game-start').addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      const frame = document.createElement('iframe');
      frame.src = box.dataset.game;
      frame.title = box.dataset.title || say('Game');
      frame.allow = 'autoplay; fullscreen; clipboard-write; encrypted-media; gyroscope; accelerometer';
      box.replaceChildren(frame);
      const crop = (box.dataset.crop || '').trim().split(/\s+/).map(Number);
      if (crop.length === 6 && crop.every((n) => n >= 0)) {
        const [width, height, x, y, w] = crop;
        frame.classList.add('is-cropped');
        frame.style.width = width + 'px';
        frame.style.height = height + 'px';
        const fit = () => {
          const s = box.clientWidth / w;
          frame.style.transform = 'translate(' + (-x * s) + 'px, ' + (-y * s) + 'px) scale(' + s + ')';
        };
        fit();
        if (window.ResizeObserver) new ResizeObserver(fit).observe(box);
      }
      frame.addEventListener('load', () => frame.focus());
    });
  }

  // Loops load and play only while on screen
  const loops = document.querySelectorAll('video[data-src]');
  if (loops.length && !reduced && !saving) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const video = entry.target;
        if (entry.isIntersecting) {
          if (!video.src) video.src = video.dataset.large && video.clientWidth * Math.min(2, window.devicePixelRatio) > 760 ? video.dataset.large : video.dataset.src;
          video.play().catch(() => {});
        } else if (video.src) video.pause();
      }
    }, { rootMargin: '200px 0px' });
    loops.forEach((video) => observer.observe(video));
  } else {
    loops.forEach((video) => {
      if (video.closest('.lead')) return;
      video.controls = true;
      video.src = video.dataset.src;
    });
  }

  // The artwork behind the top rests once the page has covered it, and the edges
  // of the window take its colour while it shows
  const lead = document.querySelector('.lead');
  if (lead) {
    const backdrop = lead.querySelector('video');
    const settle = () => {
      const covered = window.scrollY >= lead.offsetHeight;
      document.documentElement.classList.toggle('is-open', !covered);
      if (!backdrop || !backdrop.src) return;
      if (covered && !backdrop.paused) backdrop.pause();
      else if (!covered && backdrop.paused) backdrop.play().catch(() => {});
    };
    window.addEventListener('scroll', settle, { passive: true });
    settle();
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
    dialog.setAttribute('aria-label', say('Image viewer'));
    dialog.innerHTML = '<img alt=""><div class="viewer-bar"><span></span><div>' +
      '<button type="button" data-step="-1"></button><button type="button" data-step="1"></button>' +
      '<button type="button" data-close></button></div></div>';
    dialog.querySelector('[data-step="-1"]').textContent = say('Previous');
    dialog.querySelector('[data-step="1"]').textContent = say('Next');
    dialog.querySelector('[data-close]').textContent = say('Close');
    document.body.append(dialog);
    const image = dialog.querySelector('img');
    const count = dialog.querySelector('span');
    const steps = dialog.querySelectorAll('[data-step]');
    let current = 0;

    const show = (i) => {
      current = (i + shots.length) % shots.length;
      image.src = shots[current].href;
      image.alt = shots[current].querySelector('img').alt;
      count.textContent = shots.length > 1 ? (current + 1) + ' ' + say('of') + ' ' + shots.length : '';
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
