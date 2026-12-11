// Builds the site from content/ into dist/, or .preview/ when serving.
//   node tools/build.mjs            published entries only
//   node tools/build.mjs --drafts   drafts included
//   add --serve to preview at http://localhost:4173 and rebuild on change
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageInfo } from './image-info.mjs';
import { renderSite } from './pages.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = path.join(ROOT, 'content');
const STATIC = path.join(ROOT, 'static');
const DRAFTS = process.argv.includes('--drafts');
const SERVE = process.argv.includes('--serve');
const OUT = path.join(ROOT, SERVE ? '.preview' : 'dist');

const LANGUAGES = path.join(CONTENT, 'languages');
const ENGLISH = { code: 'en', name: 'English', prefix: '' };
// Front matter a translation can change. Everything else comes from the English file.
const TEXT = ['title', 'medium', 'venue', 'city', 'country', 'dates', 'role', 'team', 'context', 'published-for', 'game-note', 'offer', 'credit'];

const IMAGES = /\.(jpe?g|png|webp|avif|gif|svg)$/i;
const VIDEOS = /\.(mp4|webm)$/i;
const MODELS = /\.glb$/i;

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

// Notes kept inside a model file
function modelNotes(file) {
  const b = fs.readFileSync(file);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')).asset.extras || {};
}

function readMedia(dir, url) {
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
  return media;
}

// The other languages, one file each in content/languages. A language stays off the
// site until every word in its file is filled in.
function readLanguages() {
  if (!fs.existsSync(LANGUAGES)) return [];
  return fs.readdirSync(LANGUAGES).filter((name) => name.endsWith('.json')).sort().map((name) => {
    const lang = JSON.parse(fs.readFileSync(path.join(LANGUAGES, name), 'utf8').replace(/^\uFEFF/, ''));
    const code = name.replace(/\.json$/, '');
    const empty = Object.values(lang.words || {}).filter((word) => !String(word).trim()).length;
    return { ...lang, code, prefix: '/' + code, words: lang.words || {}, empty, shown: Boolean(String(lang.name || '').trim()) && !empty };
  });
}

// A page's translations sit beside it: index.es.md next to index.md
function readTranslations(file, languages) {
  const found = {};
  for (const lang of languages) {
    const other = file.replace(/\.md$/, '.' + lang.code + '.md');
    if (fs.existsSync(other)) found[lang.code] = readDoc(other);
  }
  return found;
}

// The page in one language: each part comes from the first language that has it, else English
function localize(doc, chain) {
  if (!doc) return doc;
  const versions = chain.map((code) => (doc.translations || {})[code]).filter(Boolean);
  const out = { ...doc, textLang: 'en' };
  for (const key of TEXT) {
    const found = versions.find((v) => String(v[key] || '').trim());
    if (found) out[key] = found[key];
  }
  const text = chain.find((code) => (doc.translations || {})[code] && doc.translations[code].body.trim());
  if (text) Object.assign(out, { body: doc.translations[text].body, textLang: text });
  // Link labels are matched to the English links by their address
  const address = (line) => (line.split('|')[1] || '').trim();
  out.link = (doc.link || []).map((line) => {
    for (const v of versions) {
      const hit = v.link.find((l) => address(l) === address(line) && l.split('|')[0].trim());
      if (hit) return hit;
    }
    return line;
  });
  return out;
}

function readWorks(site, languages) {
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
      const files = readMedia(path.join(dir, slug), url);
      const extra = (m, end) => files.find((f) => f.name.toLowerCase() === m.name.replace(/\.[^.]+$/, '').toLowerCase() + end) || null;
      const offer = files.find((m) => /^offer\.\w+$/i.test(m.name)) || null;
      const helpers = files.filter((m) => m === offer || /-(large\.(mp4|webm)|poster\.\w+)$/i.test(m.name));
      const media = files.filter((m) => !helpers.includes(m));
      for (const m of media) {
        if (!m.video) continue;
        m.large = extra(m, '-large.mp4') || extra(m, '-large.webm');
        m.poster = ['.webp', '.jpg', '.png'].map((e) => extra(m, '-poster' + e)).find(Boolean) || null;
        if (m.poster) Object.assign(m, { width: m.poster.width, height: m.poster.height });
      }
      const large = (media.find((m) => m.video && /^loop\./i.test(m.name)) || {}).large || null;
      const loop = media.find((m) => m.video && /^loop\./i.test(m.name)) || null;
      const cover = media.find((m) => /^cover\./i.test(m.name)) || media.find((m) => m !== loop) || null;
      const models = fs.readdirSync(path.join(dir, slug)).filter((name) => MODELS.test(name)).sort().map((name) => ({ name, src: url + encodeURIComponent(name), round: !modelNotes(path.join(dir, slug, name)).turns }));
      works.push({
        ...entry, slug, url, category, media, loop, large, models, offerImage: offer,
        translations: readTranslations(file, languages),
        still: cover && !cover.video ? cover : media.find((m) => !m.video) || null,
        cover,
        id: category.slug + '/' + slug,
        title: entry.title || slug,
        dir: path.join(dir, slug),
        playable: fs.existsSync(path.join(dir, slug, 'play', 'index.html')),
        sortYear: Number((String(entry.year || '').match(/\d{4}/g) || []).pop() || 0)
      });
    }
  }
  works.sort((a, b) => (Number(a.order) || 1e6) - (Number(b.order) || 1e6) || b.sortYear - a.sortYear);
  for (const work of works) {
    work.shows = list(work.works).map((id) => works.find((w) => w.id === id)).filter(Boolean);
    work.shownAt = works.filter((w) => list(w.works).includes(work.id));
  }
  return works;
}

function build() {
  const site = JSON.parse(fs.readFileSync(path.join(CONTENT, 'site.json'), 'utf8'));
  const languages = readLanguages();
  const page = (name) => {
    const file = path.join(CONTENT, name);
    return { ...readDoc(file), translations: readTranslations(file, languages) };
  };
  const infoDoc = page('info.md');
  const homeDoc = page('home.md');
  const works = readWorks(site, languages);

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  fs.cpSync(STATIC, OUT, { recursive: true });
  const shown = [ENGLISH, ...languages.filter((lang) => lang.shown)];
  for (const lang of languages) if (!lang.shown) console.log((lang.name || lang.code) + ' stays off the site until its ' + lang.empty + ' empty words in content/languages/' + lang.code + '.json are filled in');
  const missing = new Set();
  for (const lang of shown) {
    // Each language falls back to the one it names, then to English
    const chain = [];
    for (let at = lang; at && at !== ENGLISH && !chain.includes(at.code); at = languages.find((l) => l.code === at.fallback)) chain.push(at.code);
    const local = works.map((work) => localize(work, chain));
    for (const work of local) {
      work.shows = work.shows.map((w) => local.find((l) => l.id === w.id));
      work.shownAt = work.shownAt.map((w) => local.find((l) => l.id === w.id));
    }
    const words = Object.assign({}, ...chain.slice().reverse().map((code) => languages.find((l) => l.code === code).words));
    renderSite({
      site, works: local,
      info: infoDoc.draft && !DRAFTS ? null : localize(infoDoc, chain),
      home: localize(homeDoc, chain),
      lang: { code: lang.code, prefix: lang.prefix, words, list: shown },
      warn: (message) => console.warn(message),
      untranslated: (word) => {
        if (missing.has(lang.code + word)) return;
        missing.add(lang.code + word);
        console.warn('No ' + lang.name + ' for "' + word + '" in content/languages/' + lang.code + '.json');
      },
      write(url, html) {
        const file = path.join(OUT, url.endsWith('.html') ? url : path.join(url, 'index.html'));
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, html);
      }
    });
  }
  for (const work of works) {
    const out = path.join(OUT, work.url);
    for (const m of [...work.media.flatMap((m) => [m, m.large, m.poster].filter(Boolean)), ...work.models, ...(work.offerImage ? [work.offerImage] : [])]) fs.copyFileSync(path.join(work.dir, m.name), path.join(out, m.name));
    if (work.playable) fs.cpSync(path.join(work.dir, 'play'), path.join(out, 'play'), { recursive: true });
  }
  console.log('Built ' + works.length + ' works in ' + shown.map((lang) => lang.name).join(', ') + (DRAFTS ? ', drafts included' : ''));
}

// Local preview

function serve() {
  const types = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif',
    '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.json': 'application/json'
  };
  const port = Number(process.env.PORT) || 4173;
  const open = new Set();
  const refresh = '<script>new EventSource("/__changes").onmessage = () => location.reload()</script>';
  http.createServer((req, res) => {
    if (req.url === '/__changes') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
      res.write(': ready\n\n');
      open.add(res);
      req.on('close', () => open.delete(res));
      return;
    }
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
    if (path.extname(file) === '.html') {
      res.writeHead(found ? 200 : 404, { 'Content-Type': types['.html'], 'Cache-Control': 'no-store' });
      res.end(fs.readFileSync(file, 'utf8') + refresh);
      return;
    }
    const size = fs.statSync(file).size;
    const headers = { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' };
    const range = found && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && (range[1] || range[2])) {
      const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      if (start > end) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + size }).end();
        return;
      }
      res.writeHead(206, { ...headers, 'Content-Range': 'bytes ' + start + '-' + end + '/' + size, 'Content-Length': end - start + 1 });
      fs.createReadStream(file, { start, end }).on('error', () => res.end()).pipe(res);
      return;
    }
    res.writeHead(found ? 200 : 404, { ...headers, 'Content-Length': size });
    fs.createReadStream(file).on('error', () => res.end()).pipe(res);
  }).listen(port, '127.0.0.1', () => console.log('Preview at http://localhost:' + port));

  let timer;
  for (const dir of [CONTENT, STATIC]) {
    fs.watch(dir, { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          build();
          for (const client of open) client.write('data: changed\n\n');
        } catch (error) {
          console.error(error.message);
        }
      }, 200);
    });
  }
}

build();
if (SERVE) serve();
