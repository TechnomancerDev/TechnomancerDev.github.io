// The HTML for every page.
import { escape, markdown } from './markdown.mjs';

const ratio = (m) => (m.width / m.height).toFixed(4);
const join = (parts, by = ', ') => parts.filter(Boolean).join(by);

function picture(m, { alt = '', lazy = true } = {}) {
  if (m.video) return '<video src="' + m.src + '" muted loop playsinline preload="metadata" data-loop></video>';
  return '<img src="' + m.src + '" width="' + m.width + '" height="' + m.height + '" alt="' + escape(alt) + '"' + (lazy ? ' loading="lazy"' : '') + '>';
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
  const inner = m.video ? '<video src="' + m.src + '" controls muted loop playsinline preload="metadata"></video>'
    : '<a href="' + m.src + '" data-shot>' + picture(m, { alt: caption || work.title }) + '</a>';
  return '<figure class="shot" style="--ratio:' + ratio(m) + '">' + inner + (caption ? '<figcaption>' + escape(caption) + '</figcaption>' : '') + '</figure>';
}

export function renderSite({ site, works, info, home, write, warn }) {
  const kinds = site.categories.filter((c) => works.some((w) => w.category === c));
  const withImages = works.filter((w) => w.still);

  function shell({ url, title, description, image, body, className, scripts = [], tone }) {
    const fullTitle = title ? title + ', ' + site.name : site.name;
    const text = description || site.description;
    write(url, '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + escape(fullTitle) + '</title>\n' +
      '<meta name="description" content="' + escape(text) + '">\n' +
      '<meta property="og:title" content="' + escape(fullTitle) + '">\n' +
      '<meta property="og:description" content="' + escape(text) + '">\n' +
      '<meta property="og:url" content="' + site.url + url + '">\n' +
      (image ? '<meta property="og:image" content="' + site.url + image + '">\n<meta name="twitter:card" content="summary_large_image">\n' : '') +
      '<link rel="canonical" href="' + site.url + url + '">\n' +
      '<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n' +
      '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:ital,wght@0,400..600;1,400&display=swap">\n' +
      '<link rel="stylesheet" href="/style.css">\n' +
      (tone ? '<script>try{document.documentElement.style.cssText=sessionStorage.getItem("tone:' + tone + '")||""}catch(e){}</script>\n' : '') +
      ['site.js', ...scripts].map((s) => '<script src="/' + s + '" defer></script>\n').join('') +
      '</head>\n<body class="' + className + '">\n<a class="skip" href="#content">Skip to content</a>\n' + body + '\n</body>\n</html>\n');
  }

  const kindLinks = (current) => [['/', 'All', '']].concat(kinds.map((c) => ['/' + c.slug + '/', c.title, c.slug])).map(([href, label, slug]) =>
    '<a href="' + href + '"' + (slug ? ' data-kind="' + slug + '"' : '') + (href === current ? ' aria-current="page"' : '') + '>' + escape(label) + '</a>').join('');

  const endLinks = () => (info ? '<a href="/info/">Info</a>' : '') + (withImages.length ? '<a href="/images/">Images</a>' : '') +
    site.links.map((l) => '<a href="' + escape(l.href) + '" rel="me">' + escape(l.label) + '</a>').join('');

  function browse(url, category) {
    const rows = works.map((w) =>
      '<li data-kind="' + w.category.slug + '"' + (category && w.category !== category ? ' hidden' : '') + '><a href="' + w.url + '" data-id="' + w.id + '"' +
      (w.still ? ' data-src="' + w.still.src + '"' : '') + ' data-fit="' + (w.fit || (w.category.slug === 'art' ? 'contain' : 'cover')) + '">' +
      '<span class="list-title">' + escape(w.title) + '</span> <span class="list-meta">' +
      escape(join([w.category.single || w.category.title, w.sortYear ? w.year : ''])) + '</span></a></li>').join('\n');
    shell({
      url, title: category && category.title, className: 'browse', scripts: ['stage.js'],
      image: withImages.length && !withImages[0].still.video ? withImages[0].still.src : '',
      body: '<main class="index" id="content"><header class="intro"><h1><a href="/">' + escape(site.name) + '</a></h1><div class="statement">' + markdown(home.body) + '</div></header>' +
        (kinds.length ? '<nav class="kinds" aria-label="Kinds of work">' + kindLinks(url) + '</nav>' : '') +
        '<ul class="list" id="list">' + rows + '</ul>' +
        '<nav class="ends" aria-label="More">' + endLinks() + '</nav></main>' +
        '<div class="stage" data-stage><canvas aria-hidden="true"></canvas><a class="stage-area" href="/" tabindex="-1" aria-hidden="true"></a></div>'
    });
  }

  const bar = (current) => '<header class="bar"><a class="bar-name" href="/">' + escape(site.name) + '</a><nav aria-label="Main">' +
    kinds.map((c) => '<a href="/' + c.slug + '/"' + (current === c ? ' aria-current="true"' : '') + '>' + escape(c.title) + '</a>').join('') +
    (info ? '<a href="/info/"' + (current === 'info' ? ' aria-current="page"' : '') + '>Info</a>' : '') + '</nav></header>';

  function workPage(work) {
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

    let opening = '';
    if (work.video) opening = embed(work.video);
    else if (work.cover) {
      placed.add(work.cover);
      opening = '<div class="cover' + (work.category.slug === 'art' || work.cover.height > work.cover.width ? ' is-whole' : '') + '" style="--ratio:' + ratio(work.cover) + '"' +
        (work.cover.video ? '' : ' data-tone="' + work.id + '"') + '>' +
        (work.cover.video ? '<video src="' + work.cover.src + '" controls muted loop playsinline preload="metadata"></video>'
          : '<a href="' + work.cover.src + '" data-shot>' + picture(work.cover, { alt: work.title, lazy: false }) + '</a>') + '</div>';
    }
    const rest = work.media.filter((m) => !placed.has(m));
    const siblings = works.filter((w) => w.category === work.category);
    const next = siblings.length > 1 ? siblings[(siblings.indexOf(work) + 1) % siblings.length] : null;
    const summary = work.body.trim().split('\n')[0].replace(/[*_`#>\[\]]|\(.*?\)/g, '').trim();

    shell({
      url: work.url, title: work.title, description: summary, className: 'page', tone: work.id,
      image: work.still ? work.still.src : '',
      body: bar(work.category) + '<main id="content"><article class="work">' + opening +
        '<div class="work-head"><h1>' + escape(work.title) + '</h1>' + (work.draft ? '<p class="draft">Placeholder' + (work.cover || work.video ? '' : ', images to come') + '</p>' : '') + '</div>' +
        '<div class="work-body"><div class="prose">' + prose +
        (actions.length ? '<p class="actions">' + actions.map(([label, href]) => '<a href="' + escape(href) + '">' + escape(label) + '</a>').join('') + '</p>' : '') + '</div>' +
        '<dl class="facts">' + facts.map(([key, value]) => '<div><dt>' + key + '</dt><dd>' + value + '</dd></div>').join('') + '</dl></div>' +
        (rest.length ? '<div class="rows">' + rest.map((m) => shot(m, work)).join('') + '</div>' : '') +
        (next ? '<nav class="next" aria-label="Next work"><span>Next</span> <a href="' + next.url + '">' + escape(next.title) + '</a></nav>' : '') +
        '</article></main>'
    });
  }

  browse('/', null);
  for (const category of site.categories) browse('/' + category.slug + '/', category);
  for (const work of works) workPage(work);

  if (withImages.length) {
    const all = works.flatMap((work) => work.media.map((m) => ({ m, work })));
    shell({
      url: '/images/', title: 'Images', className: 'page',
      body: bar() + '<main id="content"><h1 class="hidden-title">Images</h1><div class="rows is-wall">' + all.map(({ m, work }) =>
        '<a class="shot" href="' + work.url + '" style="--ratio:' + ratio(m) + '">' + picture(m, { alt: work.title }) + '<span class="wall-title">' + escape(work.title) + '</span></a>').join('') + '</div></main>'
    });
  }
  if (info) {
    shell({
      url: '/info/', title: info.title || 'Info', className: 'page',
      body: bar('info') + '<main id="content" class="info"><h1 class="hidden-title">' + escape(info.title || 'Info') + '</h1>' +
        (info.draft ? '<p class="draft">Placeholder</p>' : '') + '<div class="prose">' + markdown(info.body) + '</div></main>'
    });
  }
  shell({
    url: '/404.html', title: 'Page not found', className: 'page',
    body: bar() + '<main id="content" class="info"><h1>Page not found</h1><div class="prose"><p>This page does not exist. Go back to <a href="/">the list of works</a>.</p></div></main>'
  });
}
