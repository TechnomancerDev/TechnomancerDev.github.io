(function () {
  'use strict';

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

  // All work: filter and view
  const index = document.getElementById('index');
  if (index) {
    const press = (buttons, active) => buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === active)));

    const filters = document.querySelectorAll('[data-filter]');
    filters.forEach((button) => button.addEventListener('click', () => {
      press(filters, button);
      for (const item of index.children) {
        item.hidden = Boolean(button.dataset.filter) && item.dataset.category !== button.dataset.filter;
      }
    }));

    const views = document.querySelectorAll('[data-view]');
    const setView = (view) => {
      index.classList.toggle('is-list', view === 'list');
      index.classList.toggle('is-grid', view === 'grid');
      press(views, Array.from(views).find((b) => b.dataset.view === view));
    };
    views.forEach((button) => button.addEventListener('click', () => {
      setView(button.dataset.view);
      try { localStorage.setItem('view', button.dataset.view); } catch (e) { /* storage is optional */ }
    }));
    try { if (localStorage.getItem('view') === 'grid') setView('grid'); } catch (e) { /* storage is optional */ }
  }

  // Full-screen viewer for a work's images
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
