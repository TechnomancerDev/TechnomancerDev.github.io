// The HTML for every page.
import { escape, inline, markdown } from './markdown.mjs';

const THREE = 'https://cdn.jsdelivr.net/npm/three@0.170.0/';
// Widths of the poster typeface's capitals, in hundredths of its size.
const WIDTHS = { A: 49, B: 48, C: 47, D: 49, E: 41, F: 40, G: 48, H: 50, I: 23, J: 47, K: 47, L: 40, M: 75, N: 50, O: 49, P: 47, Q: 49, R: 48, S: 46, T: 40, U: 47, V: 47, W: 71, X: 48, Y: 45, Z: 41,
  ' ': 23, '.': 23, ',': 24, "'": 21, '-': 31, '&': 52, '/': 41 };
const measure = (text) => Array.from(text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()).reduce((sum, c) => sum + (WIDTHS[c] || 49), 0) / 100;
const ratio = (m) => (m.width / m.height).toFixed(4);
const join = (parts, by = ', ') => parts.filter(Boolean).join(by);

function picture(m, { alt = '', lazy = true } = {}) {
  return '<img src="' + m.src + '" width="' + m.width + '" height="' + m.height + '" alt="' + escape(alt) + '"' + (lazy ? ' loading="lazy"' : '') + ' decoding="async">';
}

function loop(work, large) {
  return '<video data-src="' + work.loop.src + '"' + (large && work.large ? ' data-large="' + work.large.src + '"' : '') + (work.still ? ' poster="' + work.still.src + '"' : '') + ' muted loop playsinline preload="none" aria-label="' + escape(work.title) + '"></video>';
}

function embed(url, t) {
  const youtube = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  const src = youtube ? 'https://www.youtube-nocookie.com/embed/' + youtube[1]
    : vimeo ? 'https://player.vimeo.com/video/' + vimeo[1] + '?dnt=1' : '';
  if (!src) return '<p><a href="' + escape(url) + '">' + escape(t('Watch the video')) + '</a></p>';
  return '<div class="embed"><iframe src="' + src + '" title="' + escape(t('Video')) + '" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen></iframe></div>';
}

// A game hosted elsewhere: its cover stands in until the reader chooses to play,
// so the player only loads on request
function game(work, t) {
  const art = work.still ? picture(work.still, { alt: work.title, lazy: false }) : '';
  return '<figure class="shot" style="--ratio:1.7778"><div class="embed game" data-game="' + escape(work.game) + '" data-title="' + escape(work.title) + '"' + (work['game-crop'] ? ' data-crop="' + escape(work['game-crop']) + '"' : '') + '>' +
    '<a class="game-start" href="' + escape(work.game) + '">' + art + '<span class="game-label">' + escape(t('Play')) + ' ' + escape(work.title) + '</span></a></div>' +
    (work['game-note'] ? '<figcaption>' + escape(work['game-note']) + '</figcaption>' : '') + '</figure>';
}

function shot(m, work, caption = '', credit = '') {
  // Videos named like 01-loop.mp4 play silently, like the main loop
  const silent = m.video && /-loop\.\w+$/i.test(m.name);
  const inner = silent ? '<span class="frame"><video data-src="' + m.src + '"' + (m.large ? ' data-large="' + m.large.src + '"' : '') + (m.poster ? ' poster="' + m.poster.src + '"' : '') + ' muted loop playsinline preload="none" aria-label="' + escape(work.title) + '"></video></span>'
    : m.video ? '<video src="' + m.src + '" controls playsinline preload="metadata"></video>'
    : '<a href="' + m.src + '" data-shot>' + picture(m, { alt: caption || work.title }) + '</a>';
  return '<figure class="shot" style="--ratio:' + ratio(m) + '">' + inner + (caption || credit ? '<figcaption>' + (caption ? escape(caption) : '') + (credit ? '<span class="credit">' + inline(credit) + '</span>' : '') + '</figcaption>' : '') + '</figure>';
}

// lang: the language of this copy of the site. Its prefix starts every page address,
// like /es/games/, and its words replace the English ones of the interface.
export function renderSite({ site, works, info, home, write, warn, untranslated = () => {}, lang = { code: 'en', prefix: '', words: {}, list: [] } }) {
  const english = lang.code === 'en';
  const t = (word) => {
    if (english) return word;
    if (lang.words[word]) return lang.words[word];
    untranslated(word);
    return word;
  };
  // Address of a page in this language
  const at = (path) => lang.prefix + path;
  // Links between pages inside the text, like [AdivinAR](/games/adivinar/), stay in this language
  const local = (html) => english ? html : html.replace(/href="(\/[^".]*)"/g, (_, path) => 'href="' + at(path) + '"');
  // Text that fell back to another language says so
  const spoken = (doc) => doc.textLang && doc.textLang !== lang.code ? ' lang="' + doc.textLang + '"' : '';
  const kinds = site.categories.filter((c) => works.some((w) => w.category === c));
  const shown = works.filter((w) => w.still || w.loop);
  const bare = works.filter((w) => !w.still && !w.loop);
  const single = (w) => t(w.category.single || w.category.title);
  const others = lang.list.filter((l) => l.code !== lang.code);
  // The same page in the other languages
  const switchTo = (l, path) => '<a href="' + l.prefix + path + '" hreflang="' + l.code + '" lang="' + l.code + '">' + escape(l.name) + '</a>';
  const switches = (path) => others.map((l) => switchTo(l, path)).join('');
  // Words the scripts show, like the picture viewer's buttons
  const scriptWords = english ? '' : ' data-words="' + escape(JSON.stringify(Object.fromEntries(['Image viewer', 'Previous', 'Next', 'Close', 'of', 'Game'].map((word) => [word, t(word)])))) + '"';

  function shell({ path, title, description, image, body, className = '', models }) {
    const url = at(path);
    const fullTitle = title ? title + ', ' + site.name : site.name;
    const text = description || t(site.description);
    write(url, '<!doctype html>\n<html lang="' + lang.code + '">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + escape(fullTitle) + '</title>\n' +
      '<meta name="description" content="' + escape(text) + '">\n' +
      '<meta name="author" content="' + escape(site.name) + '">\n' +
      '<meta property="og:title" content="' + escape(fullTitle) + '">\n' +
      '<meta property="og:description" content="' + escape(text) + '">\n' +
      '<meta property="og:url" content="' + site.url + url + '">\n' +
      (image ? '<meta property="og:image" content="' + site.url + image + '">\n<meta name="twitter:card" content="summary_large_image">\n' : '') +
      '<link rel="canonical" href="' + site.url + url + '">\n' +
      (lang.list.length > 1 && path !== '/404.html' ? lang.list.map((l) => '<link rel="alternate" hreflang="' + l.code + '" href="' + site.url + l.prefix + path + '">\n').join('') + '<link rel="alternate" hreflang="x-default" href="' + site.url + path + '">\n' : '') +
      '<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n' +
      '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Geist+Mono:wght@400;600&family=Geist:ital,wght@0,400;0,600;1,400&display=swap">\n' +
      '<link rel="stylesheet" href="/style.css">\n' +
      (models ? '<script type="importmap">{"imports":{"three":"' + THREE + 'build/three.module.min.js","three/addons/":"' + THREE + 'examples/jsm/"}}</script>\n' : '') +
      (body.includes('data-letters') ? '<script type="module" src="/letters.js"></script>\n<noscript><style>.letters { opacity: 1; }</style></noscript>\n' : '') +
      '<script src="/site.js" defer></script>\n</head>\n<body class="' + className + '"' + scriptWords + '>\n<a class="skip" href="#content">' + escape(t('Skip to content')) + '</a>\n' + body + '\n</body>\n</html>\n');
  }

  const links = (path) => kinds.map((c) => '<a href="' + at('/' + c.slug + '/') + '">' + escape(t(c.title)) + '</a>').join('') + (info ? '<a href="' + at('/info/') + '">' + escape((info.title || t('Info'))) + '</a>' : '') + switches(path);

  const letters = (text) => '<h1 class="letters" data-letters>' + text.split(/\s+/).map((word) => '<span>' + escape(word) + '</span>').join(' ') + '</h1>';

  function poster({ path, lines, lead, label, foot }) {
    const models = lead ? lead.models : [];
    return '<header class="poster"' + (models.length && models.every((m) => m.round) ? ' data-shape="round"' : '') + (models.length && lead.front ? ' data-front' : '') + (models.length && lead.shade ? ' data-shade="' + escape(lead.shade) + '"' : '') + (models.length && lead.pair ? ' data-pair="' + escape(lead.pair) + '"' : '') + (models.length && lead.size ? ' data-size="' + escape(lead.size) + '"' : '') + (models.length ? ' data-models="' + escape(JSON.stringify(models.map((m) => m.src))) + '"' : '') + '>' +
      '<div class="top"><span>' + label + '</span>' + links(path) + '</div>' + letters(lines) +
      (models.length ? '<canvas aria-hidden="true"></canvas>' + (lead.still ? '<img class="poster-still" src="' + lead.still.src + '" alt="" loading="lazy">' : '') : '') +
      '<div class="poster-foot">' + foot + '</div></header>';
  }

  // The artwork behind the top of the home page. Upright work can be laid on its side.
  function opening(work, label, path) {
    const m = work.still || work.loop;
    const sideways = work.opening === 'sideways';
    const [head, ...tail] = site.name.split(' ');
    const rest = tail.join(' ');
    const sections = kinds.map((c) => t(c.title)).concat(info ? [(info.title || t('Info'))] : [], others.map((l) => l.name));
    const menu = sections.join('').length * 0.6 + sections.length * 1.1 + (sections.length - 1) * 0.3;
    const vars = '--ratio:' + (sideways ? (m.height / m.width).toFixed(4) : ratio(m)) + ';--panel:' + (Number(work.panel) || 1) +
      ';--one:' + measure(site.name).toFixed(2) + ';--two:' + Math.max(measure(head), measure(rest)).toFixed(2) + ';--menu:' + menu.toFixed(2);
    return '<header class="lead" style="' + vars + '"><div class="lead-frame' + (sideways ? ' is-sideways' : '') + '" aria-hidden="true">' +
      (work.loop ? loop(work, true).replace(/ aria-label="[^"]*"/, '') : picture(m, { lazy: false })) + '</div>' +
      '<nav class="top is-labels" aria-label="' + escape(t('Sections')) + '">' + links(path) + '</nav>' +
      '<div class="lead-name"><h1 class="lead-title"><span>' + escape(head) + '</span> <span>' + escape(rest) + '</span></h1><p class="lead-role">' + label.split(' / ').map((role, i, all) => '<span>' + role + (i < all.length - 1 ? ' /' : '') + '</span>').join(' ') + '</p></div></header>';
  }

  // Models on their own, lying across the page
  function loose(work) {
    return '<section class="poster is-free" aria-label="' + escape(work.title) + '"' + (work.size ? ' data-size="' + escape(work.size) + '"' : '') + ' data-models="' + escape(JSON.stringify(work.models.map((m) => m.src))) + '"><canvas aria-hidden="true"></canvas></section>';
  }

  // current: the page's address without its language
  function side(current, place) {
    const groups = kinds.map((c) => '<ul><li><a class="side-kind" href="' + at('/' + c.slug + '/') + '"' + (current === '/' + c.slug + '/' ? ' aria-current="page"' : '') + '>' + escape(t(c.title)) + '</a></li>' +
      works.filter((w) => w.category === c).map((w) => '<li><a href="' + at(w.url) + '" data-mark="' + w.id + '"' + (current === w.url ? ' aria-current="page"' : '') + '>' + escape(w.title) + '</a></li>').join('') + '</ul>').join('');
    return '<aside class="side' + (place ? ' ' + place : '') + '">' + '<a class="side-name" href="' + at('/') + '">' + escape(site.name) + '</a>' + '<nav class="side-list" aria-label="' + escape(t('Works')) + '">' + groups +
      '<ul>' + (info ? '<li><a href="' + at('/info/') + '"' + (current === '/info/' ? ' aria-current="page"' : '') + '>' + escape((info.title || t('Info'))) + '</a></li>' : '') +
      site.links.map((l) => '<li><a href="' + escape(l.href) + '" rel="me">' + escape(l.label) + '</a></li>').join('') + '</ul>' +
      (others.length && current !== null ? '<ul class="side-langs">' + others.map((l) => '<li>' + switchTo(l, current) + '</li>').join('') + '</ul>' : '') + '</nav></aside>';
  }

  // One file as it shows in a list: its markup and the picture that gives its shape
  function listed(work, m) {
    if (m === work.loop) return { html: loop(work), shape: work.still || m };
    if (m.video) return { html: '<video data-src="' + m.src + '"' + (m.large ? ' data-large="' + m.large.src + '"' : '') + (m.poster ? ' poster="' + m.poster.src + '"' : '') + ' muted loop playsinline preload="none" aria-label="' + escape(work.title) + '"></video>', shape: m.poster || m };
    return { html: picture(m, { alt: work.title }), shape: m, height: m.height };
  }

  // On the home page an entry shows only the opening paragraph of its text, a few lines long; the
  // rest waits on the work's page
  function entry(work, index, brief = false) {
    // listing: names the file, or several files side by side, to show instead of the main one
    const names = work.listing ? String(work.listing).split(',').map((name) => name.trim()).filter(Boolean) : [];
    const picks = names.map((name) => {
      const found = work.media.find((item) => item.name.toLowerCase() === name.toLowerCase());
      if (!found) warn('No file "' + name + '" in ' + work.id);
      return found;
    }).filter(Boolean);
    const parts = (picks.length ? picks : [work.loop || work.still]).map((m) => listed(work, m));
    const shapes = parts.map((p) => p.shape.width / p.shape.height);
    const shape = shapes.reduce((sum, r) => sum + r, 0);
    // Still pictures are never shown taller than the shortest one really is
    const cap = parts.every((p) => p.height) ? Math.min(...parts.map((p) => p.height)) : 0;
    const art = parts.length > 1 ? parts.map((p, i) => '<span style="--r:' + shapes[i].toFixed(4) + '">' + p.html + '</span>').join('') : parts[0].html;
    // list-text: intro shows only the text before the first heading; the rest stays on the work's page
    const body = work['list-text'] === 'intro' ? work.body.split(/^#/m)[0] : work.body;
    const full = body.split('\n').filter((line) => !line.startsWith('![')).join('\n').trim();
    const text = work.draft ? '' : brief ? (full.split(/\n\s*\n/).find((part) => part.trim() && !part.trim().startsWith('#')) || '').trim() : full;
    return '<article class="entry' + (shape < 1.05 ? ' is-tall' : '') + (index % 2 ? ' is-flipped' : '') + '" data-entry="' + work.id + '"><h2><a href="' + at(work.url) + '">' + escape(work.title) + '</a></h2>' +
      '<figure style="--ratio:' + shape.toFixed(4) + (cap ? ';--cap:' + cap + 'px' : '') + '"><a class="frame' + (parts.length > 1 ? ' is-set' : '') + '" href="' + at(work.url) + '" tabindex="-1">' + art + '</a>' +
      '<figcaption class="entry-side"><span class="caption"><a href="' + at(work.url) + '">' + escape(work.title) + '</a>' + escape(work.year ? ', ' + work.year : '') + escape(work.medium || work.venue ? '. ' + join([work.medium, work.venue, work.city, work.country]) : '') + '</span>' +
      // Pictures by others carry their credit wherever they appear
      (work.credit && !picks.length ? '<span class="credit">' + local(inline(work.credit)) + '</span>' : '') +
      (text ? '<div class="prose' + (brief ? ' is-brief' : '') + '"' + spoken(work) + '>' + local(markdown(text)) + '</div>' : '') + '</figcaption></figure></article>';
  }

  const row = (work) => '<a href="' + at(work.url) + '" data-entry="' + work.id + '">' + escape(work.title) + '<small>' + escape(join([work.studio || single(work), work.sortYear ? work.year : ''])) + '</small></a>';

  // Works keep their order; works without a picture sit together as text rows where they fall
  function list(items, brief = false) {
    let html = '', rows = [], count = 0;
    const flush = () => { if (rows.length) html += '<div class="rows">' + rows.map(row).join('') + '</div>'; rows = []; };
    for (const w of items) {
      if (bare.includes(w)) rows.push(w);
      else if (shown.includes(w)) { flush(); html += entry(w, count++, brief); }
    }
    flush();
    return html;
  }

  // Home, in the order of the index beside it: section by section. A section can keep its works
  // to its own page ("home": false in site.json)
  const featured = kinds.filter((c) => c.home !== false).flatMap((c) => works.filter((w) => w.category === c));
  const lead = featured.find((w) => w.models.length);
  const first = works.find((w) => w.opening && (w.still || w.loop));
  const label = escape(home.body.trim().replace(/\.$/, ''));
  shell({
    path: '/', className: 'home', models: Boolean(lead), image: lead && lead.still ? lead.still.src : '',
    body: (first ? '<div class="open">' + opening(first, label, '/') + (lead ? loose(lead) : '') + '</div>' : poster({
      path: '/', lines: site.name, lead, label,
      foot: lead ? '<a href="' + at(lead.url) + '">' + escape(lead.title + (lead.year ? ', ' + lead.year : '')) + '</a><span class="hint">' + escape(t('Drag to turn')) + '</span>' : ''
    })) + '<div class="studio">' + side('/') + '<main class="main" id="content">' + list(featured, true) + '</main></div>'
  });

  // Kinds
  for (const category of site.categories) {
    const items = works.filter((w) => w.category === category);
    shell({
      path: '/' + category.slug + '/', title: t(category.title),
      body: '<div class="studio">' + side('/' + category.slug + '/') + '<main class="main" id="content"><h1 class="work-title">' + escape(t(category.title)) + '</h1>' +
        (items.length ? list(items) : '<p>' + escape(t('No work published here yet.')) + '</p>') + '</main></div>'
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
      ['Year', work.year], ['Medium', work.medium], ['Venue', work.venue], ['City', work.city], ['Country', work.country], ['Dates', work.dates],
      ['Studio', work.studio], ['Role', work.role], ['Team', work.team], ['Tools', work.tools], ['Made for', work.context], ['Published for', work['published-for']]
    ].filter(([, value]) => value).map(([key, value]) => [t(key), escape(value)]);
    const linked = (items) => items.map((w) => '<a href="' + at(w.url) + '">' + escape(w.title) + '</a>').join(', ');
    if (work.shows.length) facts.push([t('Works shown'), linked(work.shows)]);
    if (work.shownAt.length) facts.push([t('Exhibited'), linked(work.shownAt)]);
    // The game itself is shared by every language
    const actions = work.playable ? [[t('Play in browser'), work.url + 'play/']] : [];
    for (const link of work.link) {
      const [label, href] = link.split('|').map((part) => part.trim());
      if (href) actions.push([label, href]);
    }

    const media = [];
    // Pixel height of each still picture shown, so none is blown up past its real size
    const heights = [];
    if (work.game) {
      if (work.still) placed.add(work.still);
      media.push(game(work, t));
      heights.push(0);
    }
    if (work.video) { media.push(embed(work.video, t)); heights.push(0); }
    if (work.loop) {
      heights.push(0);
      placed.add(work.loop);
      if (work.still && /^cover\./i.test(work.still.name)) placed.add(work.still);
      media.push('<figure class="shot" style="--ratio:' + ratio(work.still || work.loop) + '"><span class="frame">' + loop(work, true) + '</span>' + (work.credit ? '<figcaption><span class="credit">' + local(inline(work.credit)) + '</span></figcaption>' : '') + '</figure>');
    }
    for (const m of work.media) if (!placed.has(m)) {
      media.push(local(shot(m, work, '', m === work.still ? work.credit || '' : '')));
      heights.push(m.video ? 0 : m.height);
    }

    const shapes = media.map((h) => Number((h.match(/--ratio:([\d.]+)/) || [0, 1.78])[1]));
    // When every file is a still picture, the row is no taller than the shortest one
    let cap = heights.length && heights.every(Boolean) ? Math.min(...heights) : 0;
    // Upright still pictures under a wide first piece, like app screens under a video
    const under = media.length > 2 && shapes[0] >= 1.05 && shapes.slice(1).every((r) => r < 1) && heights.slice(1).every(Boolean);
    // Upright pictures, like app screens, stay side by side and shrink together to fit
    const layout = cap && media.length > 1 && shapes.every((r) => r < 1) ? ['is-strip', media.length]
      : under ? ['is-lead-strip', media.length - 1]
      // Longer sets wrap onto more rows instead of shrinking to thumbnails
      : media.length > 1 && shapes[0] >= 1.05 ? ['is-lead', Math.min(media.length - 1, 4)]
      : media.length > 1 && Math.max(...shapes) - Math.min(...shapes) < 0.02 && shapes[0] < 1.05 ? ['is-row', Math.min(media.length, 3)] : null;
    // The row of pictures under the wide piece is no taller than the shortest of them
    if (under) cap = Math.min(...heights.slice(1));
    const look = join([layout ? '--count:' + layout[1] : '', cap ? '--cap:' + cap + 'px' : ''], ';');
    const siblings = works.filter((w) => w.category === work.category);
    const next = siblings.length > 1 ? siblings[(siblings.indexOf(work) + 1) % siblings.length] : null;
    const has3d = work.models.length > 0;
    const text = local(prose.trim());
    shell({
      path: work.url, title: work.title, models: has3d, className: work.theme ? 'is-' + work.theme : '',
      description: work.body.trim().split('\n')[0].replace(/[*_`#>\[\]]|\(.*?\)/g, '').trim().replace(/^(.{60,200}?[.!?]) .*$/, '$1'), image: work.still ? work.still.src : '',
      body: (has3d ? poster({ path: work.url, lines: work.title, lead: work, label: '<a href="' + at('/') + '">' + escape(site.name) + '</a>', foot: '<span>' + escape(join([single(work), work.year])) + '</span><span class="hint">' + escape(t('Drag to turn')) + '</span>' }) : '') +
        '<main class="work' + (has3d ? ' has-poster' : '') + '" id="content"><article>' +
        (has3d ? '' : '<h1 class="work-title">' + escape(work.title) + '</h1>') + (work.draft ? '<p class="draft">' + escape(t('Placeholder, details to come')) + '</p>' : '') +
        '<div class="work-parts' + (media.length === 1 && shapes[0] < 1.05 ? ' is-beside' : '') + '">' +
        (media.length ? '<div class="shots' + (layout ? ' ' + layout[0] : '') + '"' + (look ? ' style="' + look + '"' : '') + '>' + media.join('') + '</div>' : '') +
        '<div class="work-body' + (text ? ' has-text' : '') + '">' + (text || actions.length ? '<div class="prose"' + spoken(work) + '>' + text +
          (actions.length ? '<p class="actions">' + actions.map(([label, href]) => '<a href="' + escape(href) + '">' + escape(label) + '</a>').join('') + '</p>' : '') + '</div>' : '') +
        '<dl class="facts">' + facts.map(([key, value]) => '<div><dt>' + key + '</dt><dd>' + value + '</dd></div>').join('') + '</dl></div></div>' +
        (next ? '<nav class="next" aria-label="' + escape(t('Next work')) + '"><span>' + escape(t('Next')) + '</span><a href="' + at(next.url) + '">' + escape(next.title) + '</a></nav>' : '') +
        '</article></main>' + side(work.url, 'is-below') +
        (work.offerImage ? '<aside class="offer" aria-label="' + escape(t('Advertisement from the artwork')) + '" data-after="' + (Number(work['offer-after']) || 4) + '" data-again="' + (Number(work['offer-again']) || 15) + '" hidden><img src="' + work.offerImage.src + '" width="' + work.offerImage.width + '" height="' + work.offerImage.height + '" alt="' + escape(work.offer || '') + '"><button type="button" class="offer-close" aria-label="' + escape(t('Close')) + '">×</button></aside>' : '')
    });
  }

  if (info) {
    shell({
      path: '/info/', title: (info.title || t('Info')),
      body: '<div class="studio">' + side('/info/') + '<main class="main" id="content"><h1 class="work-title">' + escape((info.title || t('Info'))) + '</h1>' +
        (info.draft ? '<p class="draft">' + escape(t('Placeholder, details to come')) + '</p>' : '') + '<div class="work-body"><div class="prose"' + spoken(info) + '>' + local(markdown(info.body)) + '</div></div></main></div>'
    });
  }
  // One page for every missing address, in English
  if (english) shell({
    path: '/404.html', title: 'Page not found',
    body: '<div class="studio">' + side(null) + '<main class="main" id="content"><h1 class="work-title">Not found</h1><div class="work-body"><div class="prose"><p>This page does not exist. Go back to <a href="/">the list of works</a>.</p></div></div></main></div>'
  });
}
