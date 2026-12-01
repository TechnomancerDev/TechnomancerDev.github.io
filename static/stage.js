// Paints the selected work onto the page from its own image. Broad strokes go
// down first and get finer. Strokes follow the edges in the picture and stop
// where its colour changes. Moving the pointer drags the paint.
(function () {
  'use strict';

  const stage = document.querySelector('[data-stage]');
  if (!stage) return;
  const canvas = stage.querySelector('canvas');
  const area = stage.querySelector('.stage-area');
  const links = Array.from(document.querySelectorAll('#list a'));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = reduced ? null : canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });

  const SEGMENTS = 12;
  const POINTS = SEGMENTS + 1;
  const MAX = 1800; // strokes in one draw

  const STROKE_VERTEX = `#version 300 es
    precision highp float;
    layout(location = 0) in vec2 a_pos;
    layout(location = 1) in vec4 a_col;
    layout(location = 2) in vec2 a_info; // random, width
    layout(location = 3) in vec2 a_uv;
    uniform vec2 u_size;
    out vec2 v_uv;
    out vec3 v_col;
    out vec2 v_info;
    void main() {
      v_uv = a_uv;
      v_col = a_col.rgb;
      v_info = a_info;
      gl_Position = vec4(a_pos / u_size * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
    }
  `;

  const STROKE = `#version 300 es
    precision highp float;
    in vec2 v_uv;
    in vec3 v_col;
    in vec2 v_info;
    uniform float u_opacity;
    out vec4 o;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
      float broad = smoothstep(4.0, 20.0, v_info.y);
      float bristles = noise(vec2(v_uv.y * mix(2.0, 9.0, broad) + v_info.x * 71.0, v_uv.x * 2.5 + v_info.x * 13.0));
      float a = 1.0 - smoothstep(mix(0.35, 0.82, broad), 1.0, abs(v_uv.y));
      a *= smoothstep(0.0, 0.06, v_uv.x) * (1.0 - smoothstep(0.82, 1.0, v_uv.x));
      a *= mix(1.0, smoothstep(v_uv.x * 0.85 - 0.28, v_uv.x * 0.85 + 0.06, bristles), broad);
      a *= u_opacity;
      vec3 c = v_col * (1.0 + (bristles - 0.5) * 0.2 * broad);
      o = vec4(c * a, a);
    }
  `;

  const SCREEN_VERTEX = `#version 300 es
    out vec2 v_uv;
    void main() {
      vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
      v_uv = p * 0.5 + 0.5;
      gl_Position = vec4(p, 0.0, 1.0);
    }
  `;

  const SCREEN = `#version 300 es
    precision highp float;
    in vec2 v_uv;
    uniform sampler2D u_tex;
    uniform vec2 u_texel;
    out vec4 o;
    float lum(vec2 uv) { return dot(texture(u_tex, uv).rgb, vec3(0.3, 0.59, 0.11)); }
    void main() {
      vec4 c = texture(u_tex, v_uv);
      float relief = lum(v_uv + u_texel * vec2(-0.9, 0.9)) - lum(v_uv + u_texel * vec2(0.9, -0.9));
      o = vec4(clamp(c.rgb + relief * 0.16 * c.a, 0.0, c.a), c.a);
    }
  `;

  // Removes whatever lies outside the new outline
  const CLEAR = `#version 300 es
    precision highp float;
    in vec2 v_uv;
    uniform sampler2D u_mask;
    uniform float u_amount;
    out vec4 o;
    void main() {
      float m = texture(u_mask, vec2(v_uv.x, 1.0 - v_uv.y)).r * 63.75 - 32.0;
      o = vec4(0.0, 0.0, 0.0, mix(1.0, smoothstep(-9.0, -4.5, m), u_amount));
    }
  `;

  // Noise

  const table = new Float32Array(65536);
  for (let i = 0; i < table.length; i++) table[i] = Math.random();
  const cell = (x, y) => table[((x & 255) << 8) | (y & 255)];
  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    let fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const a = cell(ix, iy), b = cell(ix + 1, iy), c = cell(ix, iy + 1), d = cell(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy;
  }

  // Sources

  const cache = new Map();

  const PALETTES = [
    ['#17324d', '#2f6f73', '#d9a066', '#e8dcc8', '#b5482f'],
    ['#e6e4e0', '#c3b7ab', '#7d5a50', '#2c3a47', '#cf8a63'],
    ['#101d2f', '#274b6d', '#7fa3a8', '#e0c8ab', '#c4533c'],
    ['#eceeea', '#b8c4bb', '#5d7b6f', '#23423c', '#d6a24a'],
    ['#1d1a26', '#4b3556', '#a2566b', '#e3a587', '#eedfcc'],
    ['#dfe6ea', '#9db4c0', '#5c6b73', '#253237', '#c97b63']
  ];

  // Works without a picture get a field of colour mixed from their name.
  function field(id) {
    let s = 2166136261;
    for (const ch of id) s = Math.imul(s ^ ch.charCodeAt(0), 16777619) >>> 0;
    const rand = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const colours = PALETTES[Math.floor(rand() * PALETTES.length)];
    const c = document.createElement('canvas');
    c.width = 960;
    c.height = 720;
    const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 200, 720);
    sky.addColorStop(0, colours[0]);
    sky.addColorStop(1, colours[1]);
    g.fillStyle = sky;
    g.fillRect(0, 0, 960, 720);
    for (let i = 0; i < 6; i++) {
      const r = 330 - i * 48;
      const x = 480 + (rand() - 0.5) * 720, y = 400 + (rand() - 0.5) * 520;
      const fill = g.createLinearGradient(x - r, y - r, x + r, y + r);
      fill.addColorStop(0, colours[(i + 1) % 5]);
      fill.addColorStop(1, colours[(i + 2) % 5]);
      g.fillStyle = fill;
      g.beginPath();
      g.ellipse(x, y, r * (0.8 + rand() * 0.7), r * (0.45 + rand() * 0.5), rand() * 3, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  function scaled(picture, w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(picture, 0, 0, c.width, c.height);
    return c;
  }

  // The direction of edges in the picture, smoothed so neighbouring strokes agree.
  function directions(picture, ratio) {
    const w = 112;
    const h = Math.max(8, Math.round(w / ratio));
    const data = scaled(picture, w, h).getContext('2d').getImageData(0, 0, w, h).data;
    const lum = (x, y) => {
      const i = (Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4;
      return (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255;
    };
    let tensor = new Float32Array(w * h * 3);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const gx = lum(x + 1, y - 1) + 2 * lum(x + 1, y) + lum(x + 1, y + 1) - lum(x - 1, y - 1) - 2 * lum(x - 1, y) - lum(x - 1, y + 1);
        const gy = lum(x - 1, y + 1) + 2 * lum(x, y + 1) + lum(x + 1, y + 1) - lum(x - 1, y - 1) - 2 * lum(x, y - 1) - lum(x + 1, y - 1);
        const i = (y * w + x) * 3;
        tensor[i] = gx * gx;
        tensor[i + 1] = gx * gy;
        tensor[i + 2] = gy * gy;
      }
    }
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1]]) {
      const next = new Float32Array(tensor.length);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 3;
          for (let k = -2; k <= 2; k++) {
            const j = (Math.min(h - 1, Math.max(0, y + dy * k)) * w + Math.min(w - 1, Math.max(0, x + dx * k))) * 3;
            for (let n = 0; n < 3; n++) next[i + n] += tensor[j + n] / 5;
          }
        }
      }
      tensor = next;
    }
    const out = new Float32Array(w * h * 3);
    for (let i = 0; i < w * h; i++) {
      const e = tensor[i * 3], f = tensor[i * 3 + 1], k = tensor[i * 3 + 2];
      const angle = 0.5 * Math.atan2(2 * f, e - k) + Math.PI / 2;
      const coherence = Math.sqrt((e - k) * (e - k) + 4 * f * f) / (e + k + 0.002);
      const t = Math.min(1, Math.max(0, (coherence - 0.12) / 0.43));
      out[i * 3] = Math.cos(angle);
      out[i * 3 + 1] = Math.sin(angle);
      out[i * 3 + 2] = t * t * (3 - 2 * t) * 0.9;
    }
    return { w, h, out };
  }

  function prepare(picture, link) {
    const w = picture.naturalWidth || picture.width || 1600;
    const h = picture.naturalHeight || picture.height || 1000;
    const fit = Math.min(1, 1100 / Math.max(w, h));
    const levels = [];
    let c = scaled(picture, w * fit, h * fit);
    const small = scaled(c, 24, 24);
    const dirs = directions(c, w / h);
    for (;;) {
      levels.push({ w: c.width, h: c.height, data: c.getContext('2d').getImageData(0, 0, c.width, c.height).data });
      if (Math.max(c.width, c.height) <= 16) break;
      c = scaled(c, c.width / 2, c.height / 2);
    }
    return { id: link.dataset.id, fit: link.dataset.fit, width: w, height: h, levels, dirs, tone: window.Tone.of(small) };
  }

  function load(link) {
    const id = link.dataset.id;
    if (!cache.has(id)) {
      const ready = link.dataset.src
        ? new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = link.dataset.src;
        }).catch(() => field(id))
        : Promise.resolve(field(id));
      cache.set(id, ready.then((picture) => prepare(picture, link)));
    }
    return cache.get(id);
  }

  // Canvas

  let strokes = null;
  let screen = null;
  let clear = null;
  let outline = null;
  let paint = null;
  let current = null;
  let layout = null;
  let age = 0;
  let last = 0;
  let heal = 0;
  let raf = 0;
  let dpr = 1;
  let pace = 1 / 60;
  let quality = 1;
  let count = 0;
  let buffer = null;
  const drag = { x: 0, y: 0, vx: 0, vy: 0, live: false };
  const vertices = new Float32Array(MAX * POINTS * 2 * 5);
  const bytes = new Uint8Array(vertices.buffer);
  const pathX = new Float32Array(POINTS);
  const pathY = new Float32Array(POINTS);

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(s));
        return null;
      }
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  function setup() {
    strokes = program(STROKE_VERTEX, STROKE);
    screen = program(SCREEN_VERTEX, SCREEN);
    clear = program(SCREEN_VERTEX, CLEAR);
    if (!strokes || !screen || !clear) return false;
    outline = gl.createTexture();

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices.byteLength, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 20, 8);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 20, 12);

    const uv = new Float32Array(MAX * POINTS * 4);
    const index = new Uint32Array(MAX * SEGMENTS * 6);
    for (let s = 0, k = 0; s < MAX; s++) {
      for (let i = 0; i < POINTS; i++) uv.set([i / SEGMENTS, -1, i / SEGMENTS, 1], (s * POINTS + i) * 4);
      for (let i = 0; i < SEGMENTS; i++) {
        const v = (s * POINTS + i) * 2;
        for (const n of [v, v + 1, v + 2, v + 2, v + 1, v + 3]) index[k++] = n;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);

    resize();
    new ResizeObserver(resize).observe(canvas);
    return true;
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    layout = null;
    if (paint && canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    if (paint) {
      gl.deleteTexture(paint.tex);
      gl.deleteFramebuffer(paint.fb);
    }
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    paint = { tex, fb };
    age = Math.min(age, 0.4);
    wake();
  }

  // Where the picture sits, in CSS pixels, with its ragged outline and the drift
  // that carries strokes across flat areas.
  function place(source) {
    const c = canvas.getBoundingClientRect();
    const a = area.getBoundingClientRect();
    const W = c.width, H = c.height;
    const x0 = a.left - c.left, y0 = a.top - c.top, x1 = a.right - c.left, y1 = a.bottom - c.top;
    const contain = source.fit === 'contain';
    const pad = contain ? 0.8 : 1;
    const scale = (contain ? Math.min : Math.max)((x1 - x0) * pad / source.width, (y1 - y0) * pad / source.height);
    const iw = source.width * scale, ih = source.height * scale;
    const img = { x: x0 + (x1 - x0 - iw) / 2, y: y0 + (y1 - y0 - ih) / 2, w: iw, h: ih };
    const size = Math.min(1, Math.max(0.5, W / 1400));
    const far = 400;
    const fringe = 30 * size;
    const rough = size * (contain ? 0.34 : 1);
    const rect = contain
      ? [img.x - fringe, img.y - fringe, img.x + iw + fringe, img.y + ih + fringe]
      : [x0 <= 2 ? -far : x0, y0 <= 2 ? -far : y0, x1 >= W - 2 ? W + far : x1, y1 >= H - 2 ? H + far : y1];

    const step = 5;
    const gw = Math.ceil(W / step) + 1, gh = Math.ceil(H / step) + 1;
    const mask = new Float32Array(gw * gh);
    const drift = new Float32Array(gw * gh * 2);
    const ox = Math.random() * 200, oy = Math.random() * 200;
    for (let j = 0; j < gh; j++) {
      for (let i = 0; i < gw; i++) {
        const x = i * step, y = j * step;
        const d = Math.min(x - rect[0], y - rect[1], rect[2] - x, rect[3] - y);
        const k = j * gw + i;
        mask[k] = d + ((noise(x * 0.007 + ox, y * 0.007) - 0.5) * 120 + (noise(x * 0.035, y * 0.035 + oy) - 0.5) * 34) * rough;
        const angle = noise(x * 0.0022 + ox, y * 0.0022 + oy) * 9.4;
        drift[k * 2] = Math.cos(angle);
        drift[k * 2 + 1] = Math.sin(angle);
      }
    }
    const levels = new Uint8Array(gw * gh);
    for (let k = 0; k < levels.length; k++) levels[k] = Math.max(0, Math.min(255, (mask[k] + 32) * 4));
    gl.bindTexture(gl.TEXTURE_2D, outline);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gw, gh, 0, gl.RED, gl.UNSIGNED_BYTE, levels);

    return { W, H, img, size, soft: contain ? 6 : 46, step, gw, gh, mask, drift };
  }

  function grid(x, y) {
    const L = layout;
    const i = Math.min(L.gw - 1, Math.max(0, Math.round(x / L.step)));
    const j = Math.min(L.gh - 1, Math.max(0, Math.round(y / L.step)));
    return j * L.gw + i;
  }

  // Adds one stroke. mode 0 paints, 1 clears outside the picture, 2 drags.
  function add(mode, x, y, width, length, threshold, level) {
    if (count >= MAX) return;
    const L = layout, img = L.img, dirs = current.dirs, lv = current.levels[level];
    const data = lv.data;
    const pixel = (px, py) => {
      const u = Math.min(lv.w - 1, Math.max(0, Math.floor((px - img.x) / img.w * lv.w)));
      const v = Math.min(lv.h - 1, Math.max(0, Math.floor((py - img.y) / img.h * lv.h)));
      return (v * lv.w + u) * 4;
    };
    const from = mode === 2 ? pixel(x - drag.vx * 3, y - drag.vy * 3) : pixel(x, y);
    const r = data[from], g = data[from + 1], b = data[from + 2];

    const h = length / SEGMENTS;
    const limit = threshold * 255 * threshold * 255;
    const heading = Math.random() < 0.5 ? -1 : 1;
    let dx = 0, dy = 0, n = 0;
    if (mode === 2) {
      const s = Math.hypot(drag.vx, drag.vy) || 1;
      dx = drag.vx / s;
      dy = drag.vy / s;
    }
    pathX[0] = x;
    pathY[0] = y;
    for (let i = 0; i < SEGMENTS; i++) {
      if (mode !== 2) {
        const u = Math.min(dirs.w - 1, Math.max(0, Math.floor((x - img.x) / img.w * dirs.w)));
        const v = Math.min(dirs.h - 1, Math.max(0, Math.floor((y - img.y) / img.h * dirs.h)));
        const k = (v * dirs.w + u) * 3, q = grid(x, y) * 2;
        let ax = dirs.out[k], ay = dirs.out[k + 1];
        const wx = L.drift[q], wy = L.drift[q + 1], m = mode === 1 ? 0 : dirs.out[k + 2];
        if (ax * wx + ay * wy < 0) { ax = -ax; ay = -ay; }
        let fx = wx + (ax - wx) * m, fy = wy + (ay - wy) * m;
        const fl = Math.hypot(fx, fy) || 1;
        fx /= fl;
        fy /= fl;
        if (i === 0) { dx = fx * heading; dy = fy * heading; }
        else {
          if (fx * dx + fy * dy < 0) { fx = -fx; fy = -fy; }
          dx += (fx - dx) * 0.55;
          dy += (fy - dy) * 0.55;
          const dl = Math.hypot(dx, dy) || 1;
          dx /= dl;
          dy /= dl;
        }
      }
      const nx = x + dx * h, ny = y + dy * h;
      if (mode === 1 && L.mask[grid(nx, ny)] > -16) break;
      if (mode === 0) {
        if (i > 0) {
          const p = pixel(nx, ny);
          const e = data[p] - r, f = data[p + 1] - g, k = data[p + 2] - b;
          if (e * e + f * f + k * k > limit) break;
        }
        if (L.mask[grid(nx, ny)] < -8) break;
      }
      x = nx;
      y = ny;
      n = i + 1;
      pathX[n] = x;
      pathY[n] = y;
    }
    if (n < 1) return;

    const rnd = Math.random();
    const shade = (Math.random() - 0.5) * 16;
    const R = Math.max(0, Math.min(255, r + shade + (Math.random() - 0.5) * 6));
    const G = Math.max(0, Math.min(255, g + shade + (Math.random() - 0.5) * 6));
    const B = Math.max(0, Math.min(255, b + shade + (Math.random() - 0.5) * 6));
    let o = count * POINTS * 2 * 5;
    for (let i = 0; i < POINTS; i++) {
      const t = i / SEGMENTS * n, k = Math.min(n - 1, Math.floor(t)), f = t - k;
      const tx = pathX[k + 1] - pathX[k], ty = pathY[k + 1] - pathY[k];
      const tl = Math.hypot(tx, ty) || 1;
      const cx = pathX[k] + tx * f, cy = pathY[k] + ty * f;
      const ex = -ty / tl * width * 0.5, ey = tx / tl * width * 0.5;
      for (let side = -1; side <= 1; side += 2) {
        vertices[o] = cx + ex * side;
        vertices[o + 1] = cy + ey * side;
        const q = (o + 2) * 4;
        bytes[q] = R;
        bytes[q + 1] = G;
        bytes[q + 2] = B;
        bytes[q + 3] = 255;
        vertices[o + 3] = rnd;
        vertices[o + 4] = width;
        o += 5;
      }
    }
    count++;
  }

  function flush(opacity) {
    if (!count) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices.subarray(0, count * POINTS * 2 * 5));
    gl.uniform1f(strokes.u.u_opacity, opacity);
    gl.drawElements(gl.TRIANGLES, count * SEGMENTS * 6, gl.UNSIGNED_INT, 0);
    count = 0;
  }

  function scatter(total, width, length, threshold) {
    const L = layout, img = L.img;
    const x0 = Math.max(-20, img.x - 40), x1 = Math.min(L.W + 20, img.x + img.w + 40);
    const y0 = Math.max(-20, img.y - 40), y1 = Math.min(L.H + 20, img.y + img.h + 40);
    const texels = current.levels[0].w / img.w;
    const level = Math.min(current.levels.length - 1, Math.max(0, Math.round(Math.log2(width * texels * 0.6))));
    const whole = Math.floor(total) + (Math.random() < total % 1 ? 1 : 0);
    for (let i = 0; i < whole; i++) {
      const x = x0 + Math.random() * (x1 - x0), y = y0 + Math.random() * (y1 - y0);
      if (L.mask[grid(x, y)] < Math.random() * L.soft) continue;
      add(0, x, y, width * (0.6 + Math.random() * 0.75), length * (0.55 + Math.random() * 0.85), threshold, level);
    }
  }

  function frame(now) {
    raf = 0;
    if (!current || !paint) return;
    const raw = (now - last) / 1000;
    const settled = age > 6 && heal <= 0;
    if (settled && raw < 0.04 && raw > 0) {
      wake();
      return;
    }
    last = now;
    const dt = Math.min(raw > 0 ? raw : 0.016, 0.05);
    if (!settled) {
      pace += (dt - pace) * 0.1;
      if (pace > 0.026) quality = Math.max(0.2, quality * 0.95);
      else if (pace < 0.018) quality = Math.min(1, quality * 1.02);
    }
    age += dt * Math.max(0.35, quality);
    heal = Math.max(0, heal - dt);
    if (!layout) layout = place(current);
    const size = layout.size;
    const amount = dt * 60 * quality * Math.min(1, layout.img.w * layout.img.h / 9e5 + 0.25);
    const t = Math.min(1, age / 3.4);

    gl.bindFramebuffer(gl.FRAMEBUFFER, paint.fb);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.enable(gl.BLEND);
    gl.useProgram(strokes.p);
    gl.uniform2f(strokes.u.u_size, layout.W, layout.H);

    if (age < 1.6) {
      for (let i = 0; i < 110 * dt * 60; i++) {
        const x = Math.random() * (layout.W + 80) - 40, y = Math.random() * (layout.H + 80) - 40;
        if (layout.mask[grid(x, y)] < -24) add(1, x, y, 56 * size, 165 * size, 1, 0);
      }
      gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
      flush(1);
    }
    if (age > 0.8 && age < 2.4) {
      gl.useProgram(clear.p);
      gl.bindTexture(gl.TEXTURE_2D, outline);
      gl.uniform1i(clear.u.u_mask, 0);
      gl.uniform1f(clear.u.u_amount, age > 1.9 ? 1 : Math.min(1, dt * 5));
      gl.blendFunc(gl.ZERO, gl.SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.useProgram(strokes.p);
    }

    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (t < 1) {
      const e = Math.pow(t, 0.75);
      const width = Math.exp(Math.log(72 * size) * (1 - e) + Math.log(2.4) * e);
      scatter((26 + 1500 * Math.pow(t, 1.5)) * amount, width, Math.min(300 * size, Math.max(20, width * 6.5)), 0.6 - 0.46 * e);
      flush(0.94);
    } else if (!settled) {
      scatter(190 * amount, 4.5, 34, 0.17);
      scatter(1250 * amount, 2, 18, 0.12);
      flush(0.85);
    } else {
      scatter(260 * amount, 2, 18, 0.12);
      flush(0.7);
    }

    const speed = Math.hypot(drag.vx, drag.vy);
    if (drag.live && speed > 0.5 && age > 1) {
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 46;
        const x = drag.x + Math.cos(a) * d, y = drag.y + Math.sin(a) * d;
        if (layout.mask[grid(x, y)] > -10) add(2, x, y, 9 + Math.random() * 11, Math.min(130, 24 + speed * 2.2), 1, 1);
      }
      flush(0.65);
      heal = 2.4;
    }
    drag.vx *= 0.8;
    drag.vy *= 0.8;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(screen.p);
    gl.bindTexture(gl.TEXTURE_2D, paint.tex);
    gl.uniform1i(screen.u.u_tex, 0);
    gl.uniform2f(screen.u.u_texel, 1 / canvas.width, 1 / canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    wake();
  }

  function wake() {
    if (!raf && current) raf = requestAnimationFrame(frame);
  }

  const painting = Boolean(gl) && setup();
  let still = null;
  if (!painting) {
    canvas.hidden = true;
    still = document.createElement('img');
    still.className = 'stage-still';
    still.alt = '';
    area.append(still);
  }

  // Selection

  let active = null;
  let request = 0;

  async function select(link) {
    if (!link || link === active) return;
    active = link;
    for (const l of links) l.classList.toggle('is-active', l === link);
    area.href = link.href;
    const mine = ++request;
    if (!painting) {
      still.src = link.dataset.src || field(link.dataset.id).toDataURL();
      still.style.objectFit = link.dataset.fit;
    }
    const source = await load(link);
    if (mine !== request) return;
    window.Tone.apply(source.tone, source.id);
    if (!painting) return;
    current = source;
    layout = null;
    age = 0;
    heal = 0;
    wake();
    const list = shown();
    const next = list[(list.indexOf(link) + 1) % list.length];
    if (next) setTimeout(() => load(next), 4500);
  }

  const shown = () => links.filter((l) => !l.parentElement.hidden);
  let touched = performance.now();
  const touch = () => { touched = performance.now(); };

  let hover = 0;
  for (const link of links) {
    link.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      touch();
      clearTimeout(hover);
      hover = setTimeout(() => select(link), 90);
    });
    link.addEventListener('pointerleave', () => clearTimeout(hover));
    link.addEventListener('focus', () => {
      touch();
      select(link);
    });
  }

  // On narrow screens the work nearest the canvas is the one being painted.
  const narrow = window.matchMedia('(max-width: 60rem)');
  let queued = false;
  window.addEventListener('scroll', () => {
    if (!narrow.matches || queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      touch();
      const line = stage.getBoundingClientRect().bottom + 70;
      let best = null;
      for (const link of shown()) {
        const r = link.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - line);
        if (!best || d < best.d) best = { link, d };
      }
      if (best) select(best.link);
    });
  }, { passive: true });

  area.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const c = canvas.getBoundingClientRect();
    const x = e.clientX - c.left, y = e.clientY - c.top;
    if (drag.live) {
      drag.vx = drag.vx * 0.5 + (x - drag.x) * 0.5;
      drag.vy = drag.vy * 0.5 + (y - drag.y) * 0.5;
    }
    drag.x = x;
    drag.y = y;
    drag.live = true;
    touch();
  });
  area.addEventListener('pointerleave', () => { drag.live = false; });

  // Left alone, it works through the list.
  if (!reduced) {
    setInterval(() => {
      if (document.hidden || performance.now() - touched < 10000) return;
      const list = shown();
      if (list.length > 1) select(list[(list.indexOf(active) + 1) % list.length]);
    }, 10000);
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  canvas.addEventListener('webglcontextlost', () => { current = null; });

  window.Stage = { refresh() { if (!shown().includes(active)) select(shown()[0]); } };
  if (links.length) select(links[0]);
})();
