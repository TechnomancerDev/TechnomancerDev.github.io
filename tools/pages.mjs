// The HTML for every page.
import { escape, markdown } from './markdown.mjs';

const THREE = 'https://cdn.jsdelivr.net/npm/three@0.170.0/';
const ratio = (m) => (m.width / m.height).toFixed(4);
const join = (parts, by = ', ') => parts.filter(Boolean).join(by);

function picture(m, { alt = '', lazy = true } = {}) {
  return '<img src="' + m.src + '" width="' + m.width + '" height="' + m.height + '" alt="' + escape(alt) + '"' + (lazy ? ' loading="lazy"' : '') + ' decoding="async">';
}

function loop(work, large) {
  return '<video data-src="' + work.loop.src + '"' + (large && work.large ? ' data-large="' + work.large.src + '"' : '') + (work.still ? ' poster="' + work.still.src + '"' : '') + ' muted loop playsinline preload="none" aria-label="' + escape(work.title) + '"></video>';
}

function embed(url) {
  const youtube = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  const src = youtube ? 'https://www.youtube-nocookie.com/embed/' + youtube[1]
    : vimeo ? 'https://player.vimeo.com/video/' + vimeo[1] + '?dnt=1' : '';
  if (!src) return '<p><a href="' + escape(url) + '">Watch the video</a></p>';
  return '<div class="embed"><iframe src="' + src + '" title="Video" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen></iframe></div>';
}

function shot(m, work, caption = '') {
  const inner = m.video ? '<video src="' + m.src + '" controls playsinline preload="metadata"></video>'
    : '<a href="' + m.src + '" data-shot>' + picture(m, { alt: caption || work.title }) + '</a>';
  return '<figure class="shot" style="--ratio:' + ratio(m) + '">' + inner + (caption ? '<figcaption>' + escape(caption) + '</figcaption>' : '') + '</figure>';
}

export function renderSite({ site, works, info, home, write, warn }) {
  const kinds = site.categories.filter((c) => works.some((w) => w.category === c));
  const shown = works.filter((w) => w.still || w.loop);
  const bare = works.filter((w) => !w.still && !w.loop);
  const single = (w) => w.category.single || w.category.title;

  function shell({ url, title, description, image, body, className = '', models }) {
    const fullTitle = title ? title + ', ' + site.name : site.name;
    const text = description || site.description;
    write(url, '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + escape(fullTitle) + '</title>\n' +
      '<meta name="description" content="' + escape(text) + '">\n' +
      '<meta name="author" content="' + escape(site.name) + '">\n' +
      '<meta property="og:title" content="' + escape(fullTitle) + '">\n' +
      '<meta property="og:description" content="' + escape(text) + '">\n' +
      '<meta property="og:url" content="' + site.url + url + '">\n' +
      (image ? '<meta property="og:image" content="' + site.url + image + '">\n<meta name="twitter:card" content="summary_large_image">\n' : '') +
      '<link rel="canonical" href="' + site.url + url + '">\n' +
      '<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n' +
      '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Geist+Mono:wght@400;600&family=Geist:ital,wght@0,400;0,600;1,400&display=swap">\n' +
      '<link rel="stylesheet" href="/style.css">\n' +
      (models ? '<script type="importmap">{"imports":{"three":"' + THREE + 'build/three.module.min.js","three/addons/":"' + THREE + 'examples/jsm/"}}</script>\n' : '') +
      '<script src="/site.js" defer></script>\n</head>\n<body class="' + className + '">\n<a class="skip" href="#content">Skip to content</a>\n' + body + '\n</body>\n</html>\n');
  }

  const links = () => kinds.map((c) => '<a href="/' + c.slug + '/">' + escape(c.title) + '</a>').join('') + (info ? '<a href="/info/">Info</a>' : '');

  // Words go one per line, every second line set to the right.
  const letters = (text) => '<h1 class="letters" data-letters style="--lines:' + Math.max(3, text.split(/\s+/).length) + ';--chars:' + Math.max(6, ...text.split(/\s+/).map((w) => w.length)) + '">' + text.split(/\s+/).map((word, i) => '<span' + (i % 2 ? ' class="is-right"' : '') + '>' + escape(word) + ' </span>').join('').replace(/ <\/span>/g, '</span>') + '</h1>';

  function poster({ lines, lead, label, foot, plain }) {
    const models = lead ? lead.models : [];
    return '<header class="poster"' + (models.length ? ' data-models="' + escape(JSON.stringify(models.map((m) => m.src))) + '"' : '') + '>' +
      (plain ? '<div class="top is-ghost" aria-hidden="true"><span>' + label + '</span>' + links().replace(/<a [^>]*>/g, '<span>').replace(/<\/a>/g, '</span>') + '</div>'
        : '<div class="top"><span>' + label + '</span>' + links() + '</div>') + letters(lines) +
      (models.length ? '<canvas aria-hidden="true"></canvas>' + (lead.still ? '<img class="poster-still" src="' + lead.still.src + '" alt="" loading="lazy">' : '') : '') +
      '<div class="poster-foot">' + foot + '</div></header>';
  }

  // The artwork that opens the home page, whole. Upright work can be laid on its side.
  function opening(work, label) {
    const m = work.still || work.loop;
    const sideways = work.opening === 'sideways';
    const shape = sideways ? (m.height / m.width).toFixed(4) : ratio(m);
    return '<header class="lead"><div class="top"><span>' + label + '</span>' + links() + '</div>' +
      '<a class="lead-art" href="' + work.url + '"><span class="lead-frame' + (sideways ? ' is-sideways' : '') + '" style="--ratio:' + shape + '">' +
      (work.loop ? loop(work, true) : picture(m, { alt: work.title, lazy: false })) + '</span>' +
      '<span class="caption"><b>' + escape(work.title) + '</b>' + escape(work.year ? ', ' + work.year : '') + '. ' + escape(work.medium || single(work)) + '</span></a></header>';
  }

  function side(current) {
    const groups = kinds.map((c) => '<ul><li><a class="side-kind" href="/' + c.slug + '/"' + (current === '/' + c.slug + '/' ? ' aria-current="page"' : '') + '>' + escape(c.title) + '</a></li>' +
      works.filter((w) => w.category === c).map((w) => '<li><a href="' + w.url + '" data-mark="' + w.id + '"' + (current === w.url ? ' aria-current="page"' : '') + '>' + escape(w.title) + '</a></li>').join('') + '</ul>').join('');
    return '<aside class="side"><a class="side-name" href="/">' + escape(site.name).replace(' ', '<br>') + '</a><nav class="side-list" aria-label="Works">' + groups +
      '<ul>' + (info ? '<li><a href="/info/"' + (current === '/info/' ? ' aria-current="page"' : '') + '>Info</a></li>' : '') +
      site.links.map((l) => '<li><a href="' + escape(l.href) + '" rel="me">' + escape(l.label) + '</a></li>').join('') + '</ul></nav></aside>';
  }

  function entry(work, index) {
    const m = work.still || work.loop;
    return '<article class="entry' + (m.width / m.height < 0.95 ? ' is-tall' : '') + (index % 2 ? ' is-flipped' : '') + '" data-entry="' + work.id + '"><a href="' + work.url + '"><h2>' + escape(work.title) + '</h2>' +
      '<figure style="--ratio:' + ratio(m) + '"><span class="frame">' + (work.loop ? loop(work) : picture(m, { alt: work.title })) + '</span>' +
      '<span class="caption"><b>' + escape(work.title) + '</b>' + escape(work.year ? ', ' + work.year : '') + '. ' + escape(work.medium || join([work.venue, work.city]) || single(work)) + '</span></figure></a></article>';
  }

  const row = (work) => '<a href="' + work.url + '" data-entry="' + work.id + '">' + escape(work.title) + '<small>' + escape(join([single(work), work.sortYear ? work.year : ''])) + '</small></a>';

  function list(items) {
    const full = items.filter((w) => shown.includes(w)), plain = items.filter((w) => bare.includes(w));
    return full.map(entry).join('') + (plain.length ? '<div class="rows">' + plain.map(row).join('') + '</div>' : '');
  }

  // Home
  const lead = works.find((w) => w.models.length);
  const first = works.find((w) => w.opening && (w.still || w.loop));
  const label = escape(home.body.trim().replace(/\.$/, ''));
  shell({
    url: '/', className: 'home', models: Boolean(lead), image: lead && lead.still ? lead.still.src : '',
    body: (first ? opening(first, label) : '') + poster({
      lines: site.name, lead, plain: Boolean(first), label,
      foot: lead ? '<a href="' + lead.url + '">' + escape(lead.title + (lead.year ? ', ' + lead.year : '')) + '</a><span class="hint">Drag to turn</span>' : ''
    }) + '<div class="studio">' + side('/') + '<main class="main" id="content">' + list(works.filter((w) => w !== first)) + '</main></div>'
  });

  // Kinds
  for (const category of site.categories) {
    const items = works.filter((w) => w.category === category);
    shell({
      url: '/' + category.slug + '/', title: category.title,
      body: '<div class="studio">' + side('/' + category.slug + '/') + '<main class="main" id="content"><h1 class="work-title">' + escape(category.title) + '</h1>' +
        (items.length ? list(items) : '<p>No work published here yet.</p>') + '</main></div>'
    });
  }

  // Works
  for (const work of works) {
    const placed = new Set();
    const prose = markdown(work.body, {
      image(name, caption) {
        const m = work.media.find((item) => item.name === name);
        if (!m) {
          warn('Missing image "' + name + '" in ' + work.id);
          return '';
        }
        placed.add(m);
        return shot(m, work, caption);
      }
    });
    const facts = [
      ['Year', work.year], ['Medium', work.medium], ['Venue', join([work.venue, work.city])], ['Dates', work.dates],
      ['Role', work.role], ['Tools', work.tools], ['Made for', work.context]
    ].filter(([, value]) => value).map(([key, value]) => [key, escape(value)]);
    const linked = (items) => items.map((w) => '<a href="' + w.url + '">' + escape(w.title) + '</a>').join(', ');
    if (work.shows.length) facts.push(['Works shown', linked(work.shows)]);
    if (work.shownAt.length) facts.push(['Exhibited', linked(work.shownAt)]);
    const actions = work.playable ? [['Play in browser', work.url + 'play/']] : [];
    for (const link of work.link) {
      const [label, href] = link.split('|').map((part) => part.trim());
      if (href) actions.push([label, href]);
    }

    const media = [];
    if (work.video) media.push(embed(work.video));
    if (work.loop) {
      placed.add(work.loop);
      if (work.still && /^cover\./i.test(work.still.name)) placed.add(work.still);
      media.push('<figure class="shot" style="--ratio:' + ratio(work.still || work.loop) + '"><span class="frame">' + loop(work) + '</span></figure>');
    }
    for (const m of work.media) if (!placed.has(m)) media.push(shot(m, work));

    const siblings = works.filter((w) => w.category === work.category);
    const next = siblings.length > 1 ? siblings[(siblings.indexOf(work) + 1) % siblings.length] : null;
    const has3d = work.models.length > 0;
    const text = prose.trim();
    shell({
      url: work.url, title: work.title, models: has3d, className: work.theme === 'night' ? 'is-night' : '',
      description: work.body.trim().split('\n')[0].replace(/[*_`#>\[\]]|\(.*?\)/g, '').trim(), image: work.still ? work.still.src : '',
      body: (has3d ? poster({ lines: work.title, lead: work, label: '<a href="/">' + escape(site.name) + '</a>', foot: '<span>' + escape(join([single(work), work.year])) + '</span><span class="hint">Drag to turn</span>' }) : '') +
        '<div class="studio">' + side(work.url) + '<main class="main" id="content"><article>' +
        (has3d ? '' : '<h1 class="work-title">' + escape(work.title) + '</h1>') + (work.draft ? '<p class="draft">Placeholder, details to come</p>' : '') +
        '<div class="work-body' + (text ? ' has-text' : '') + '">' + (text || actions.length ? '<div class="prose">' + text +
          (actions.length ? '<p class="actions">' + actions.map(([label, href]) => '<a href="' + escape(href) + '">' + escape(label) + '</a>').join('') + '</p>' : '') + '</div>' : '') +
        '<dl class="facts">' + facts.map(([key, value]) => '<div><dt>' + key + '</dt><dd>' + value + '</dd></div>').join('') + '</dl></div>' +
        (media.length ? '<div class="shots' + (media.length === 3 && new Set(media.map((h) => (h.match(/--ratio:([\d.]+)/) || [])[1])).size === 1 ? ' is-lead' : '') + '">' + media.join('') + '</div>' : '') +
        (next ? '<nav class="next" aria-label="Next work"><span>Next</span><a href="' + next.url + '">' + escape(next.title) + '</a></nav>' : '') +
        '</article></main></div>'
    });
  }

  if (info) {
    shell({
      url: '/info/', title: info.title || 'Info',
      body: '<div class="studio">' + side('/info/') + '<main class="main" id="content"><h1 class="work-title">' + escape(info.title || 'Info') + '</h1>' +
        (info.draft ? '<p class="draft">Placeholder, details to come</p>' : '') + '<div class="work-body"><div class="prose">' + markdown(info.body) + '</div></div></main></div>'
    });
  }
  shell({
    url: '/404.html', title: 'Page not found',
    body: '<div class="studio">' + side('') + '<main class="main" id="content"><h1 class="work-title">Not found</h1><div class="work-body"><div class="prose"><p>This page does not exist. Go back to <a href="/">the list of works</a>.</p></div></div></main></div>'
  });
}
