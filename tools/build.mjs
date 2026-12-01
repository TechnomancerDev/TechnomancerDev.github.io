// Builds the site from content/ into dist/.
//   node tools/build.mjs            published entries only
//   node tools/build.mjs --drafts   placeholders included
//   add --serve to preview at http://localhost:4173 and rebuild on change
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageInfo } from './image-info.mjs';
import { escape, markdown } from './markdown.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = path.join(ROOT, 'content');
const STATIC = path.join(ROOT, 'static');
const OUT = path.join(ROOT, 'dist');
const DRAFTS = process.argv.includes('--drafts');
const SERVE = process.argv.includes('--serve');

const IMAGES = /\.(jpe?g|png|webp|avif|gif|svg)$/i;
const VIDEOS = /\.(mp4|webm)$/i;

// Reading

function readDoc(file) {
  const source = fs.readFileSync(file, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const match = source.match(/^---\n([\s\S]*?)\n---\n?/);
  const data = { link: [] };
  if (match) {
    for (const line of match[1].split('\n')) {
      const at = line.indexOf(':');
      if (at < 1 || line.startsWith('#')) continue;
      const key = line.slice(0, at).trim();
      const value = line.slice(at + 1).trim();
      if (key === 'link') data.link.push(value);
      else data[key] = value === 'true' ? true : value === 'false' ? false : value;
    }
  }
  return { ...data, body: match ? source.slice(match[0].length) : source };
}

function list(value) {
  return value ? String(value).split(',').map((item) => item.trim()).filter(Boolean) : [];
}

function readMedia(dir, url, entry) {
  const media = [];
  for (const name of fs.readdirSync(dir).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
    const file = path.join(dir, name);
    if (!IMAGES.test(name) && !VIDEOS.test(name)) continue;
    const size = fs.statSync(file).size;
    const label = path.relative(ROOT, file);
    if (size > 8e6) console.warn('Large file (' + (size / 1e6).toFixed(1) + ' MB): ' + label);
    const item = { name, src: url + encodeURIComponent(name), video: VIDEOS.test(name), width: 16, height: 9 };
    if (!item.video) {
      const info = imageInfo(fs.readFileSync(file), name);
      if (info) Object.assign(item, { width: info.width, height: info.height });
      else console.warn('Could not read the size of ' + label);
      if (info && info.gps) console.warn('Contains GPS location: ' + label);
    }
    media.push(item);
  }
  if (!media.length) {
    for (const size of list(entry.placeholder)) {
      const [width, height] = size.split('x').map(Number);
      media.push({ placeholder: true, width, height });
    }
  }
  return media;
}

function readWorks(site) {
  const works = [];
  for (const category of site.categories) {
    const dir = path.join(CONTENT, category.slug);
    if (!fs.existsSync(dir)) continue;
    for (const slug of fs.readdirSync(dir).sort()) {
      const file = path.join(dir, slug, 'index.md');
      if (!fs.existsSync(file)) continue;
      const entry = readDoc(file);
      if (entry.draft && !DRAFTS) continue;
      const url = '/' + category.slug + '/' + slug + '/';
      const media = readMedia(path.join(dir, slug), url, entry);
      const cover = media.find((m) => /^cover\./i.test(m.name || '')) || media[0] || { placeholder: true, width: 4, height: 3 };
      works.push({
        ...entry, slug, url, category, media, cover,
        id: category.slug + '/' + slug,
        title: entry.title || slug,
        dir: path.join(dir, slug),
        playable: fs.existsSync(path.join(dir, slug, 'play', 'index.html')),
        sortYear: Number((String(entry.year || '').match(/\d{4}/g) || []).pop() || 0)
      });
    }
  }
  works.sort((a, b) => b.sortYear - a.sortYear);
  for (const work of works) {
    work.shows = list(work.works).map((id) => works.find((w) => w.id === id)).filter(Boolean);
    work.shownAt = works.filter((w) => list(w.works).includes(work.id));
  }
  return works;
}

// Pieces of HTML

const ratio = (m) => (m.width / m.height).toFixed(4);
const transition = (work) => 'view-transition-name:work-' + work.id.replace(/[^a-z0-9]+/gi, '-');

function blockout(m, work) {
  return '<span class="blockout is-' + work.category.slug + '" role="img" aria-label="Placeholder image"><span>' +
    m.width + ' × ' + m.height + '</span></span>';
}

function still(m, work, { lazy = true, alt = '' } = {}) {
  if (m.placeholder) return blockout(m, work);
  if (m.video) return '<video src="' + m.src + '" muted loop playsinline preload="metadata" data-loop></video>';
  return '<img src="' + m.src + '" width="' + m.width + '" height="' + m.height + '" alt="' + escape(alt) + '"' +
    (lazy ? ' loading="lazy"' : '') + '>';
}

function frame(work, options) {
  return '<span class="frame" style="--ratio:' + ratio(work.cover) + ';' + transition(work) + '">' +
    still(work.cover, work, options) + '</span>';
}

const subtitle = (work) => [work.category.title, work.year].filter(Boolean).join(', ');

function tile(work, { large = false, showCategory = true } = {}) {
  const meta = showCategory ? subtitle(work) : [work.medium, work.year].filter(Boolean).join(', ');
  return '<a class="tile' + (large ? ' is-large' : '') + '" href="' + work.url + '" style="--ratio:' + ratio(work.cover) + '">' +
    frame(work) +
    '<span class="caption"><span class="caption-title">' + escape(work.title) + '</span>' +
    '<span class="caption-meta">' + escape(meta) + '</span></span></a>';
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
  const inner = m.placeholder ? '<span class="frame" style="--ratio:' + ratio(m) + '">' + blockout(m, work) + '</span>'
    : m.video ? '<video src="' + m.src + '" controls muted loop playsinline preload="metadata"></video>'
    : '<a href="' + m.src + '" data-shot>' + still(m, work, { alt: caption || work.title }) + '</a>';
  return '<figure class="shot' + (m.height > m.width ? ' is-tall' : '') + '" style="--ratio:' + ratio(m) + '">' + inner +
    (caption ? '<figcaption>' + escape(caption) + '</figcaption>' : '') + '</figure>';
}

// Page shell

function sidebar(site, works, info, current) {
  const item = (href, label, active) =>
    '<a href="' + href + '"' + (active ? ' aria-current="' + (current.url === href ? 'page' : 'true') + '"' : '') + '>' + escape(label) + '</a>';
  const categories = site.categories.filter((c) => works.some((w) => w.category === c)).map((c) => {
    const active = current.category === c;
    const children = active
      ? '<ul class="nav-works">' + works.filter((w) => w.category === c).map((w) =>
        '<li>' + item(w.url, w.title, w.url === current.url) + '</li>').join('') + '</ul>'
      : '';
    return '<li>' + item('/' + c.slug + '/', c.title, active) + children + '</li>';
  }).join('');
  return '<header class="side"><a class="wordmark" href="/">' + escape(site.name) + '</a>' +
    '<nav aria-label="Main"><ul>' +
    (works.length ? '<li>' + item('/work/', 'All work', current.url === '/work/') + '</li>' : '') + categories +
    '</ul><ul>' + (info ? '<li>' + item('/info/', 'Info', current.url === '/info/') + '</li>' : '') +
    '</ul><ul class="nav-links">' + site.links.map((l) => '<li><a href="' + escape(l.href) + '" rel="me">' + escape(l.label) + '</a></li>').join('') +
    '</ul></nav></header>';
}

function page(ctx, { url, title, description, image, category, body, name }) {
  const { site, works, info } = ctx;
  const fullTitle = title ? title + ', ' + site.name : site.name;
  const text = description || site.description;
  const html = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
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
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jacquard+24&family=Spline+Sans+Mono:wght@400;500&family=Spline+Sans:wght@400;500&display=swap">\n' +
    '<link rel="stylesheet" href="/style.css">\n<script src="/site.js" defer></script>\n</head>\n' +
    '<body>\n<a class="skip" href="#content">Skip to content</a>\n' + sidebar(site, works, info, { url, category }) +
    '\n<main class="content ' + (name || '') + '" id="content">\n' + body + '\n</main>\n</body>\n</html>\n';
  const file = path.join(OUT, url === '/404.html' ? '404.html' : path.join(url, 'index.html'));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

// Pages

function homePage(ctx) {
  const { works } = ctx;
  const lead = works.find((w) => w.lead) || works.find((w) => w.featured);
  const rest = works.filter((w) => w.featured && w !== lead);
  const home = readDoc(path.join(CONTENT, 'home.md'));
  const body = (lead
    ? '<a class="lead" href="' + lead.url + '">' + frame(lead, { lazy: false }) +
      '<span class="caption"><span class="caption-title">' + escape(lead.title) + '</span><span class="caption-meta">' + escape(subtitle(lead)) + '</span></span></a>'
    : '') +
    '<h1 class="visually-hidden">' + escape(ctx.site.name) + '</h1><div class="prose statement">' + markdown(home.body) + '</div>' +
    (rest.length ? '<h2 class="label">Selected work</h2><div class="grid">' + rest.map((w, i) => tile(w, { large: i === 0 })).join('') + '</div>' : '');
  page(ctx, { url: '/', body, name: 'home', image: lead && !lead.cover.placeholder && !lead.cover.video ? lead.cover.src : '' });
}

function indexPage(ctx) {
  const { works, site } = ctx;
  const used = site.categories.filter((c) => works.some((w) => w.category === c));
  const body = '<h1>All work</h1><div class="toolbar"><div class="choices" role="group" aria-label="Type of work">' +
    '<button type="button" data-filter="" aria-pressed="true">All</button>' +
    used.map((c) => '<button type="button" data-filter="' + c.slug + '" aria-pressed="false">' + escape(c.title) + '</button>').join('') +
    '</div><div class="choices" role="group" aria-label="View">' +
    '<button type="button" data-view="list" aria-pressed="true">List</button><button type="button" data-view="grid" aria-pressed="false">Grid</button></div></div>' +
    '<ul class="index is-list" id="index">' + works.map((w) =>
      '<li data-category="' + w.category.slug + '"><a href="' + w.url + '">' + frame(w) +
      '<span class="index-title">' + escape(w.title) + '</span><span class="index-type">' + escape(w.category.title) + '</span>' +
      '<span class="index-medium">' + escape(w.medium || [w.venue, w.city].filter(Boolean).join(', ')) + '</span>' +
      '<span class="index-year">' + escape(w.year || '') + '</span></a></li>').join('') + '</ul>';
  page(ctx, { url: '/work/', title: 'All work', body, name: 'all' });
}

function categoryPage(ctx, category) {
  const works = ctx.works.filter((w) => w.category === category);
  let inner = '<p>No work published here yet.</p>';
  if (works.length && category.layout === 'gallery') {
    inner = '<div class="gallery">' + works.map((w) => tile(w, { showCategory: false })).join('') + '</div>';
  } else if (works.length && category.layout === 'list') {
    inner = '<ul class="shows">' + works.map((w) =>
      '<li><a class="show" href="' + w.url + '">' + frame(w) + '<span class="show-body"><span class="show-title">' + escape(w.title) + '</span>' +
      '<span>' + escape([w.venue, w.city].filter(Boolean).join(', ')) + '</span>' +
      (w.shows.length ? '<span class="show-works">Showing ' + escape(w.shows.map((s) => s.title).join(', ')) + '</span>' : '') +
      '</span><span class="show-date">' + [w.dates, w.year].filter(Boolean).map((d) => '<span>' + escape(d) + '</span>').join(' ') + '</span></a></li>').join('') + '</ul>';
  } else if (works.length) {
    inner = '<div class="grid">' + works.map((w, i) => tile(w, { large: i === 0 && works.length > 2, showCategory: false })).join('') + '</div>';
  }
  page(ctx, { url: '/' + category.slug + '/', title: category.title, category, body: '<h1>' + escape(category.title) + '</h1>' + inner });
}

function workPage(ctx, work) {
  const placed = new Set();
  const prose = markdown(work.body, {
    image(name, caption) {
      const m = work.media.find((item) => item.name === name);
      if (!m) {
        console.warn('Missing image "' + name + '" in ' + work.id);
        return '';
      }
      placed.add(m);
      return shot(m, work, caption);
    }
  });
  const facts = [
    ['Year', work.year], ['Medium', work.medium], ['Venue', [work.venue, work.city].filter(Boolean).join(', ')], ['Dates', work.dates],
    ['Role', work.role], ['Tools', work.tools], ['Made for', work.context]
  ].filter(([, value]) => value).map(([key, value]) => [key, escape(value)]);
  const linked = (items) => items.map((w) => '<a href="' + w.url + '">' + escape(w.title) + '</a>').join(', ');
  if (work.shows.length) facts.push(['Works shown', linked(work.shows)]);
  if (work.shownAt.length) facts.push(['Exhibited', linked(work.shownAt)]);

  const actions = [];
  if (work.playable) actions.push(['Play in browser', work.url + 'play/']);
  for (const link of work.link) {
    const [label, href] = link.split('|').map((part) => part.trim());
    if (href) actions.push([label, href]);
  }

  const lead = work.cover.video || work.video ? '' : frame(work, { lazy: false, alt: work.title });
  if (lead) placed.add(work.cover);
  const opening = work.video ? embed(work.video)
    : work.cover.video ? (placed.add(work.cover), shot(work.cover, work))
    : work.cover.placeholder ? '<div class="opening">' + lead + '</div>'
    : '<a class="opening" href="' + work.cover.src + '" data-shot>' + lead + '</a>';
  const rest = work.media.filter((m) => !placed.has(m));

  const siblings = ctx.works.filter((w) => w.category === work.category);
  const next = siblings.length > 1 ? siblings[(siblings.indexOf(work) + 1) % siblings.length] : null;

  const body = '<article class="work"><h1>' + escape(work.title) + '</h1>' +
    (work.draft ? '<p class="tag">Placeholder</p>' : '') +
    '<div class="opening-wrap' + (work.cover.height > work.cover.width ? ' is-tall' : '') + '" style="--ratio:' + ratio(work.cover) + '">' + opening + '</div>' +
    '<div class="work-body"><div class="prose">' + prose +
    (actions.length ? '<p class="actions">' + actions.map(([label, href]) => '<a href="' + escape(href) + '">' + escape(label) + '</a>').join('') + '</p>' : '') +
    '</div><dl class="facts">' + facts.map(([key, value]) => '<div><dt>' + key + '</dt><dd>' + value + '</dd></div>').join('') + '</dl></div>' +
    (rest.length ? '<div class="shots">' + rest.map((m) => shot(m, work)).join('') + '</div>' : '') +
    (next ? '<nav class="next" aria-label="Next work"><span class="label">Next in ' + escape(work.category.title) + '</span><a href="' + next.url + '">' + escape(next.title) + '</a></nav>' : '') +
    '</article>';
  const summary = work.body.trim().split('\n')[0].replace(/[*_`#>\[\]]|\(.*?\)/g, '').trim();
  page(ctx, {
    url: work.url, title: work.title, category: work.category, description: summary, body,
    image: !work.cover.placeholder && !work.cover.video ? work.cover.src : ''
  });

  const out = path.join(OUT, work.url);
  for (const m of work.media) if (!m.placeholder) fs.copyFileSync(path.join(work.dir, m.name), path.join(out, m.name));
  if (work.playable) fs.cpSync(path.join(work.dir, 'play'), path.join(out, 'play'), { recursive: true });
}

function build() {
  const site = JSON.parse(fs.readFileSync(path.join(CONTENT, 'site.json'), 'utf8'));
  const infoDoc = readDoc(path.join(CONTENT, 'info.md'));
  const info = infoDoc.draft && !DRAFTS ? null : infoDoc;
  const works = readWorks(site);
  const ctx = { site, works, info };

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  fs.cpSync(STATIC, OUT, { recursive: true });
  homePage(ctx);
  indexPage(ctx);
  for (const category of site.categories) categoryPage(ctx, category);
  for (const work of works) workPage(ctx, work);
  if (info) {
    page(ctx, {
      url: '/info/', title: info.title || 'Info', name: 'info',
      body: '<h1>' + escape(info.title || 'Info') + '</h1>' + (info.draft ? '<p class="tag">Placeholder</p>' : '') + '<div class="prose">' + markdown(info.body) + '</div>'
    });
  }
  page(ctx, { url: '/404.html', title: 'Page not found', body: '<h1>Page not found</h1><div class="prose"><p>This page does not exist. See <a href="/work/">all work</a>.</p></div>' });
  console.log('Built ' + works.length + ' works' + (DRAFTS ? ', placeholders included' : ''));
}

// Local preview

function serve() {
  const types = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif',
    '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.json': 'application/json'
  };
  const port = Number(process.env.PORT) || 4173;
  http.createServer((req, res) => {
    let file;
    try {
      file = path.join(OUT, decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    } catch {
      res.writeHead(400).end();
      return;
    }
    if (file !== OUT && !file.startsWith(OUT + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    const found = fs.existsSync(file);
    if (!found) file = path.join(OUT, '404.html');
    res.writeHead(found ? 200 : 404, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).on('error', () => res.end()).pipe(res);
  }).listen(port, '127.0.0.1', () => console.log('Preview at http://localhost:' + port));

  let timer;
  for (const dir of [CONTENT, STATIC]) {
    fs.watch(dir, { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          build();
        } catch (error) {
          console.error(error.message);
        }
      }, 200);
    });
  }
}

build();
if (SERVE) serve();
