(function () {
  'use strict';

  const AXES = { x: 'Unity', y: 'Creative tech', z: 'Digital art' };
  const $ = (id) => document.getElementById(id);

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (value === undefined || value === null || value === '') continue;
      if (key === 'text') node.textContent = value;
      else node.setAttribute(key, value);
    }
    for (const child of children || []) if (child) node.append(child);
    return node;
  }

  function blockout(label) {
    return el('div', { class: 'blockout' }, [el('span', { text: label })]);
  }

  // Work

  function cover(project, featured) {
    const media = el('div', { class: 'media' });
    if (!project.cover) {
      media.append(blockout(featured ? 'Cover, 1920 × 1080' : 'Cover, 1600 × 1000'));
    } else if (/\.(mp4|webm)$/i.test(project.cover)) {
      const video = el('video', { src: project.cover, 'aria-label': project.coverAlt, playsinline: 'playsinline', preload: 'metadata' });
      video.muted = true;
      video.loop = true;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) video.controls = true;
      else video.autoplay = true;
      media.append(video);
    } else {
      const img = el('img', { src: project.cover, loading: featured ? 'eager' : 'lazy' });
      img.alt = project.coverAlt || '';
      media.append(img);
    }
    return media;
  }

  function triad(axes) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'triad');
    svg.setAttribute('viewBox', '0 0 56 56');
    svg.setAttribute('aria-hidden', 'true');
    const origin = [28, 32];
    const dirs = { x: [21, 13], y: [0, -27], z: [-21, 13] };
    for (const pass of ['rest', 'value']) {
      for (const [axis, dir] of Object.entries(dirs)) {
        const length = pass === 'rest' ? 1 : axes[axis];
        const line = document.createElementNS(NS, 'line');
        line.setAttribute('x1', origin[0]);
        line.setAttribute('y1', origin[1]);
        line.setAttribute('x2', origin[0] + dir[0] * length);
        line.setAttribute('y2', origin[1] + dir[1] * length);
        if (pass === 'rest') line.setAttribute('class', 'rest');
        else line.style.stroke = 'var(--' + axis + ')';
        svg.append(line);
      }
    }
    return svg;
  }

  function axisRow(axes) {
    const label = Object.keys(AXES).map((a) => AXES[a] + ' ' + axes[a]).join(', ');
    return el('div', { class: 'project-axes', role: 'img', 'aria-label': label }, [
      triad(axes),
      el('div', { class: 'vector' }, Object.keys(AXES).map((a) =>
        el('span', { class: 'vector-cell', 'data-axis': a, title: AXES[a] }, [
          el('b', { text: a.toUpperCase() }),
          document.createTextNode(axes[a].toFixed(1))
        ])))
    ]);
  }

  function projectCard(project, index) {
    const featured = index === 0;
    const facts = [project.role, project.year, project.platform].concat(project.tools || []).filter(Boolean);
    const card = el('article', { class: 'project' + (featured ? ' is-featured' : '') }, [
      cover(project, featured),
      el('div', { class: 'project-body' }, [
        project.draft ? el('span', { class: 'tag', text: 'Placeholder' }) : null,
        el('h3', { text: project.title }),
        el('p', { class: 'project-summary', text: project.summary }),
        axisRow(project.axes),
        el('ul', { class: 'facts' }, facts.map((fact) => el('li', { text: fact }))),
        project.links.length
          ? el('div', { class: 'project-links' }, project.links.map((link) => el('a', { href: link.href, text: link.label })))
          : null
      ])
    ]);
    card.axes = project.axes;
    return card;
  }

  const projects = (window.PROJECTS || []).map(projectCard);
  $('projects').append(...projects);

  const filterButtons = Array.from(document.querySelectorAll('[data-filter]'));
  function filter(axis) {
    for (const button of filterButtons) button.setAttribute('aria-pressed', String(button.dataset.filter === axis));
    const shown = projects.filter((card) => axis === 'all' || card.axes[axis] >= 0.5);
    if (axis !== 'all') shown.sort((a, b) => b.axes[axis] - a.axes[axis]);
    for (const card of projects) {
      card.hidden = !shown.includes(card);
      card.classList.toggle('is-featured', card === shown[0]);
    }
    $('projects').append(...shown);
  }
  for (const button of filterButtons) button.addEventListener('click', () => filter(button.dataset.filter));

  // Art

  const art = window.ART || [];
  const lightbox = $('lightbox');
  let current = 0;

  function artMedia(piece) {
    if (!piece.src) return blockout(piece.width + ' × ' + piece.height);
    const img = el('img', { src: piece.src, width: piece.width, height: piece.height, loading: 'lazy' });
    img.alt = piece.alt || piece.title;
    return img;
  }

  function show(index) {
    current = (index + art.length) % art.length;
    const piece = art[current];
    const media = $('lightbox-media');
    media.style.setProperty('--ratio', piece.width / piece.height);
    media.replaceChildren(artMedia(piece));
    $('lightbox-title').textContent = piece.title;
    $('lightbox-meta').textContent = [piece.medium, piece.year].filter(Boolean).join(', ');
  }

  art.forEach((piece, index) => {
    const button = el('button', { class: 'piece', type: 'button', 'aria-label': 'Open ' + piece.title }, [
      el('span', { class: 'media', style: 'display:block' }, [artMedia(piece)])
    ]);
    button.style.setProperty('--ratio', (piece.width / piece.height).toFixed(4));
    button.addEventListener('click', () => {
      show(index);
      lightbox.showModal();
    });
    $('gallery').append(button);
  });

  $('lightbox-prev').addEventListener('click', () => show(current - 1));
  $('lightbox-next').addEventListener('click', () => show(current + 1));
  $('lightbox-close').addEventListener('click', () => lightbox.close());
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox || e.target === $('lightbox-media')) lightbox.close();
  });
  lightbox.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(current - 1);
    if (e.key === 'ArrowRight') show(current + 1);
  });

  // About and contact

  const profile = window.PROFILE;
  $('about-body').append(
    el('div', { class: 'bio' }, profile.bio.map((p) =>
      el('p', {}, [el('span', { class: p.draft ? 'is-draft' : '', text: p.text })]))),
    el('div', { class: 'skills' }, Object.entries(profile.skills).map(([axis, group]) =>
      el('div', { class: 'skill', 'data-axis': axis }, [
        el('h3', {}, [el('b', { text: axis.toUpperCase() }), document.createTextNode(group.title)]),
        el('ul', {}, group.items.map((item) =>
          el('li', {}, [el('span', { class: group.draft ? 'is-draft' : '', text: item })])))
      ])))
  );

  $('links').append(...profile.links.map((link) => el('li', {}, [
    el('small', { text: link.label }),
    link.href
      ? el('a', { href: link.href, text: link.value })
      : el('span', { class: 'is-draft', text: link.value })
  ])));

  $('year').textContent = new Date().getFullYear();

  // Inspector

  const sigil = window.Sigil;
  const inspector = $('inspector');
  const narrow = window.matchMedia('(max-width: 52rem)');
  inspector.open = !narrow.matches;
  narrow.addEventListener('change', () => { inspector.open = !narrow.matches; });

  if (!sigil) return;
  const ranges = Array.from($('inspector-form').querySelectorAll('input[type="range"]'));

  function apply(input) {
    const value = Number(input.value);
    const whole = Number(input.step) === 1;
    input.parentElement.querySelector('output').textContent = whole ? value : value.toFixed(2);
    sigil.set(input.name, value);
  }
  for (const input of ranges) {
    input.addEventListener('input', () => apply(input));
    apply(input);
  }

  $('randomize').addEventListener('click', () => {
    for (const input of ranges) {
      if (input.name === 'density' || input.name === 'speed') continue;
      const min = Number(input.min), max = Number(input.max), step = Number(input.step);
      input.value = min + Math.floor(Math.random() * ((max - min) / step + 1)) * step;
      apply(input);
    }
  });
  $('reset').addEventListener('click', () => {
    for (const input of ranges) {
      input.value = sigil.defaults[input.name];
      apply(input);
    }
    sigil.resetView();
  });

  const readout = { x: $('rot-x'), y: $('rot-y'), z: $('rot-z') };
  sigil.onRotate((x, y, z) => {
    readout.x.textContent = x;
    readout.y.textContent = y;
    readout.z.textContent = z;
  });

  for (const link of document.querySelectorAll('.lede a')) {
    const axis = link.dataset.axis;
    link.addEventListener('pointerenter', () => sigil.isolate(axis));
    link.addEventListener('pointerleave', () => sigil.isolate(null));
    link.addEventListener('focus', () => sigil.isolate(axis));
    link.addEventListener('blur', () => sigil.isolate(null));
    if (link.hash === '#work') link.addEventListener('click', () => filter(axis));
  }
})();
