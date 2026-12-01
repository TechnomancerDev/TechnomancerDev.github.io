// Hero piece: a rotate gizmo drawn as a summoning circle, one ring system per axis.
(function () {
  'use strict';

  const canvas = document.getElementById('sigil');
  const gl = canvas && canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });

  const DEFAULTS = { symmetry: 7, step: 3, drift: 0.35, density: 0.85, speed: 0.6 };
  const params = Object.assign({}, DEFAULTS);
  const weights = [1, 1, 1];
  const targetWeights = [1, 1, 1];
  const listeners = [];

  // Point families. `share` is the number of points per axis.
  const KINDS = [
    { id: 0, share: 3400 }, // outer ring
    { id: 1, share: 2200 }, // inner ring
    { id: 2, share: 5200 }, // star polygon
    { id: 3, share: 1500 }, // tick marks
    { id: 4, share: 2600 }, // dust
    { id: 5, share: 2400 }, // rose curve
    { id: 6, share: 1300 }  // arrow
  ];

  const VERT = `
    precision highp float;
    attribute vec4 a_point; // axis, kind, t, random
    attribute vec2 a_rand;
    uniform mat3 u_rot;
    uniform vec2 u_scale;
    uniform vec2 u_center;
    uniform vec3 u_weights;
    uniform float u_time, u_symmetry, u_step, u_drift, u_dpr, u_unit;
    varying vec3 v_color;
    const float TAU = 6.28318530718;

    vec2 polar(float a, float r) { return vec2(cos(a), sin(a)) * r; }

    void main() {
      float axis = a_point.x, kind = a_point.y, t = a_point.z, rnd = a_point.w;
      float dir = axis == 1.0 ? -1.0 : 1.0;
      float spin = u_time * dir * (0.16 + axis * 0.05);
      float size = 1.0 - axis * 0.11;
      float a = t * TAU + spin;
      float glow = 0.5;
      float fuzz = pow(rnd, 7.0);
      vec2 p = vec2(0.0);
      float lift = 0.0;

      if (kind < 0.5) {
        p = polar(a, 1.0 + (a_rand.x - 0.5) * 0.006);
        glow = 0.75;
      } else if (kind < 1.5) {
        p = polar(a, 0.86 + (a_rand.x - 0.5) * 0.006);
        glow = 0.5;
      } else if (kind < 2.5) {
        float seg = floor(t * u_symmetry);
        float f = fract(t * u_symmetry);
        float s = TAU / u_symmetry;
        p = mix(polar(seg * s - spin, 0.86), polar((seg + u_step) * s - spin, 0.86), f);
        glow = 0.3;
      } else if (kind < 3.5) {
        float n = u_symmetry * 6.0;
        float q = floor(t * n);
        float major = mod(q, 6.0) < 0.5 ? 1.0 : 0.0;
        p = polar(q / n * TAU + spin, mix(major > 0.5 ? 0.88 : 0.935, 0.975, a_rand.x));
        glow = 0.55 + 0.25 * major;
      } else if (kind < 4.5) {
        p = polar(a + a_rand.y * 0.4, 1.0 + (pow(a_rand.x, 2.0) - 0.15) * (0.15 + u_drift * 0.55));
        lift = (a_rand.y - 0.5) * 0.35 * u_drift;
        fuzz = max(fuzz, 0.3);
        glow = 0.28;
      } else if (kind < 5.5) {
        float b = t * TAU;
        p = polar(b + spin, 0.36 + 0.16 * cos(u_symmetry * b));
        glow = 0.32;
      }
      p *= size;

      vec3 pos = axis < 0.5 ? vec3(lift, p.x, p.y)
               : axis < 1.5 ? vec3(p.x, lift, p.y)
               : vec3(p.x, p.y, lift);

      if (kind > 5.5) {
        float head = step(0.62, t);
        float along = head > 0.5 ? mix(0.5, 0.62, (t - 0.62) / 0.38) : t / 0.62 * 0.5;
        float r = head > 0.5 ? (1.0 - (t - 0.62) / 0.38) * 0.038 : 0.0045;
        vec2 c = polar(a_rand.x * TAU, r * sqrt(a_rand.y));
        pos = axis < 0.5 ? vec3(along, c) : axis < 1.5 ? vec3(c.x, along, c.y) : vec3(c, along);
        glow = 0.85;
        fuzz = 0.0;
      }

      vec3 w = pos * 3.1 + u_time * vec3(0.37, 0.29, 0.43) + a_rand.xyx * 1.5;
      pos += vec3(sin(w.y) + sin(w.z * 1.7), sin(w.z) + sin(w.x * 1.6), sin(w.x) + sin(w.y * 1.8)) * 0.16 * u_drift * fuzz;

      vec3 v = u_rot * pos;
      float persp = 5.0 / (5.0 - v.z);
      gl_Position = vec4(v.xy * persp * u_scale + u_center, 0.0, 1.0);
      float depth = clamp(v.z * 0.5 + 0.5, 0.0, 1.0);
      gl_PointSize = u_dpr * u_unit * mix(1.0, 2.3, depth) * (0.75 + a_rand.y * 0.6);

      float weight = axis < 0.5 ? u_weights.x : axis < 1.5 ? u_weights.y : u_weights.z;
      vec3 tint = axis < 0.5 ? vec3(1.0, 0.42, 0.37) : axis < 1.5 ? vec3(0.65, 0.88, 0.40) : vec3(0.42, 0.66, 1.0);
      v_color = tint * glow * mix(0.3, 1.0, depth) * weight;
    }
  `;

  const FRAG = `
    precision mediump float;
    varying vec3 v_color;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float a = smoothstep(1.0, 0.2, d);
      gl_FragColor = vec4(v_color * a, 0.0);
    }
  `;

  const api = {
    params,
    defaults: DEFAULTS,
    set(name, value) { params[name] = value; requestFrame(); },
    isolate(axis) {
      ['x', 'y', 'z'].forEach((name, i) => { targetWeights[i] = !axis || axis === name ? 1 : 0.14; });
      if (reduced) targetWeights.forEach((w, i) => { weights[i] = w; });
      requestFrame();
    },
    resetView() {
      pitch = START.pitch;
      yaw = START.yaw;
      velYaw = velPitch = 0;
      requestFrame();
    },
    onRotate(fn) { listeners.push(fn); }
  };
  window.Sigil = api;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0;
  function requestFrame() { if (!raf && program && visible) raf = requestAnimationFrame(frame); }

  let program = null;
  let visible = true;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
      return null;
    }
    return shader;
  }

  function random(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const uniforms = {};
  let total = 0;

  function setup() {
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return false;
    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      program = null;
      return false;
    }
    gl.useProgram(program);

    const rand = random(24);
    const points = [];
    for (let axis = 0; axis < 3; axis++) {
      for (const kind of KINDS) {
        for (let i = 0; i < kind.share; i++) {
          points.push([axis, kind.id, (i + rand()) / kind.share, rand(), rand(), rand()]);
        }
      }
    }
    // Shuffled so that Density thins every family evenly.
    for (let i = points.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [points[i], points[j]] = [points[j], points[i]];
    }
    total = points.length;

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points.flat()), gl.STATIC_DRAW);
    const aPoint = gl.getAttribLocation(program, 'a_point');
    const aRand = gl.getAttribLocation(program, 'a_rand');
    gl.enableVertexAttribArray(aPoint);
    gl.vertexAttribPointer(aPoint, 4, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(aRand);
    gl.vertexAttribPointer(aRand, 2, gl.FLOAT, false, 24, 16);

    for (const name of ['u_rot', 'u_scale', 'u_center', 'u_weights', 'u_time', 'u_symmetry', 'u_step', 'u_drift', 'u_dpr', 'u_unit']) {
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.clearColor(0, 0, 0, 0);
    return true;
  }

  // Scene placement, in CSS pixels
  const view = { width: 1, height: 1, dpr: 1, cx: 0, cy: 0, radius: 1 };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    view.width = rect.width;
    view.height = rect.height;
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(view.width * view.dpr);
    canvas.height = Math.round(view.height * view.dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);

    if (view.width <= 832) {
      view.radius = Math.min(view.width * 0.38, 250);
      view.cx = view.width * 0.5;
      view.cy = 122 + Math.max(320, view.width * 0.88) * 0.5;
    } else {
      view.radius = Math.min(view.height * 0.36, view.width * 0.27);
      view.cx = view.width * 0.52;
      view.cy = view.height * 0.43;
    }
    requestFrame();
  }

  const START = { pitch: 0.42, yaw: -0.62, roll: 0.1 };
  let pitch = START.pitch;
  let yaw = START.yaw;
  const roll = START.roll;
  let velYaw = 0;
  let velPitch = 0;
  let dragging = false;
  let time = 8;
  let last = 0;

  function rotation() {
    const cx = Math.cos(pitch), sx = Math.sin(pitch);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cz = Math.cos(roll), sz = Math.sin(roll);
    // roll * pitch * yaw, column-major
    return [
      cz * cy - sz * sx * sy, sz * cy + cz * sx * sy, -cx * sy,
      -sz * cx, cz * cx, sx,
      cz * sy + sz * sx * cy, sz * sy - cz * sx * cy, cx * cy
    ];
  }

  const labels = ['x', 'y', 'z'].map((name) => document.querySelector('[data-label="' + name + '"]'));

  function placeLabels(m) {
    labels.forEach((el, i) => {
      if (!el) return;
      const x = m[i * 3] * 0.7, y = m[i * 3 + 1] * 0.7, z = m[i * 3 + 2] * 0.7;
      const persp = 5 / (5 - z);
      const px = view.cx + x * persp * view.radius;
      const py = view.cy - y * persp * view.radius;
      el.style.transform = 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px) translate(-50%,-50%)';
      el.style.opacity = (0.25 + 0.75 * weights[i] * (0.55 + 0.45 * (z / 0.7))).toFixed(2);
      el.classList.add('is-placed');
    });
  }

  function degrees(rad) {
    const d = (rad * 180 / Math.PI) % 360;
    return Math.round(d < 0 ? d + 360 : d) % 360;
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min((now - last) / 1000 || 0.016, 0.05);
    last = now;

    if (!reduced) {
      time += dt * params.speed;
      if (!dragging) {
        yaw += velYaw + dt * 0.16 * params.speed;
        pitch += velPitch;
        const damp = Math.pow(0.04, dt);
        velYaw *= damp;
        velPitch *= damp;
      }
      for (let i = 0; i < 3; i++) weights[i] += (targetWeights[i] - weights[i]) * Math.min(1, dt * 7);
    }

    const m = rotation();
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniformMatrix3fv(uniforms.u_rot, false, m);
    gl.uniform2f(uniforms.u_scale, view.radius * 2 / view.width, view.radius * 2 / view.height);
    gl.uniform2f(uniforms.u_center, view.cx / view.width * 2 - 1, 1 - view.cy / view.height * 2);
    gl.uniform3f(uniforms.u_weights, weights[0], weights[1], weights[2]);
    gl.uniform1f(uniforms.u_time, time);
    gl.uniform1f(uniforms.u_symmetry, params.symmetry);
    gl.uniform1f(uniforms.u_step, params.step);
    gl.uniform1f(uniforms.u_drift, params.drift);
    gl.uniform1f(uniforms.u_dpr, view.dpr);
    gl.uniform1f(uniforms.u_unit, Math.max(0.75, Math.min(1.25, view.radius / 260)));
    gl.drawArrays(gl.POINTS, 0, Math.floor(total * params.density));

    placeLabels(m);
    for (const fn of listeners) fn(degrees(pitch), degrees(yaw), degrees(roll));
    if (!reduced) requestFrame();
  }

  let px = 0, py = 0;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    px = e.clientX;
    py = e.clientY;
    velYaw = velPitch = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    velYaw = (e.clientX - px) * 0.006;
    velPitch = (e.clientY - py) * 0.006;
    yaw += velYaw;
    pitch += velPitch;
    px = e.clientX;
    py = e.clientY;
    requestFrame();
  });
  function release() { dragging = false; }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    program = null;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (setup()) resize();
  });

  if (!gl || !setup()) return;
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) requestFrame();
  }).observe(canvas);
  resize();
})();
