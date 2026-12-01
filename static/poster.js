// Threads 3D models through the poster's letters. The letters are a plane in the
// scene, so each part of a model sits in front of or behind them by real depth.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Where models sit, as fractions of the poster: centre, length (of the longer
// wide or tall measure), lean in radians, and spin in radians per second.
const WIDE = [
  { x: 0.548, y: 0.53, length: 1.06, lean: -0.6, pitch: 0.16, spin: 0.32 },
  { x: 0.19, y: 0.62, length: 0.84, lean: 0.36, pitch: -0.2, spin: -0.26 },
  { x: 0.9, y: 0.2, length: 0.6, lean: 0.9, pitch: 0.1, spin: 0.3 }
];
const TALL = [
  { x: 0.6, y: 0.755, length: 0.66, lean: -0.42, pitch: 0.16, spin: 0.32 },
  { x: 0.2, y: 0.44, length: 0.42, lean: 0.3, pitch: -0.2, spin: -0.26 },
  { x: 0.8, y: 0.2, length: 0.4, lean: 0.9, pitch: 0.1, spin: 0.3 }
];
// Below a title set on one line, models lie along the page. Lengths, and how far
// each sits under the title, are fractions of the poster's width.
const LINE_WIDE = [
  { x: 0.42, under: 0.283, length: 0.75, lean: 1.5, pitch: 0.2, spin: 0.32, flat: true },
  { x: 0.64, under: 0.093, length: 0.62, lean: 1.64, pitch: -0.16, spin: -0.26, flat: true },
  { x: 0.2, under: 0.1, length: 0.3, lean: 1.5, pitch: 0.1, spin: 0.3, flat: true }
];
const LINE_TALL = [
  { x: 0.5, under: 0.51, length: 1.0, lean: 1.46, pitch: 0.2, spin: 0.32, flat: true },
  { x: 0.5, under: 0.172, length: 0.97, lean: 1.68, pitch: -0.16, spin: -0.26, flat: true },
  { x: 0.5, under: 0.8, length: 0.5, lean: 1.5, pitch: 0.1, spin: 0.3, flat: true }
];
const FOV = 26;
const DRACO = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/';

export async function start(poster) {
  const canvas = poster.querySelector('canvas');
  const title = poster.querySelector('[data-letters]');
  const urls = JSON.parse(poster.dataset.models);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 10000);
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 7;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 1.5;
  const rim = new THREE.DirectionalLight(0xbfd0ff, 0.9);
  scene.add(key, key.target, rim);

  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.12 }));
  wall.receiveShadow = true;
  scene.add(wall);

  // Letters
  const ink = document.createElement('canvas');
  const texture = new THREE.CanvasTexture(ink);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  const letters = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false })
  );
  letters.renderOrder = 2;
  scene.add(letters);

  // Models
  const draco = new DRACOLoader().setDecoderPath(DRACO);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const files = await Promise.all(urls.map((url) => loader.loadAsync(url)));
  draco.dispose();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const models = files.map((file) => {
    const object = file.scene;
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    object.position.sub(box.getCenter(new THREE.Vector3()));
    object.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = true;
      node.receiveShadow = true;
      for (const name of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
        if (node.material[name]) node.material[name].anisotropy = Math.min(8, maxAniso);
      }
    });
    const spinner = new THREE.Group();
    spinner.add(object);
    const holder = new THREE.Group();
    holder.add(spinner);
    scene.add(holder);
    return { holder, spinner, span: Math.max(size.x, size.y, size.z), slot: null, spin: 0, tilt: 0, turn: 0, vTilt: 0, vTurn: 0, grow: still ? 1 : 0 };
  });

  let W = 1, H = 1;
  let ratio = Math.min(window.devicePixelRatio || 1, 1.75);

  function drawLetters() {
    const box = poster.getBoundingClientRect();
    const scale = Math.min(2, Math.max(ratio, 1));
    const w = Math.max(1, Math.round(W * scale)), h = Math.max(1, Math.round(H * scale));
    if (ink.width !== w || ink.height !== h) {
      ink.width = w;
      ink.height = h;
      texture.dispose();
    }
    const g = ink.getContext('2d');
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, W, H);
    g.fillStyle = getComputedStyle(poster).getPropertyValue('--ink').trim();
    g.textBaseline = 'alphabetic';
    for (const line of title.children) {
      const style = getComputedStyle(line);
      const range = document.createRange();
      range.selectNodeContents(line);
      const r = range.getBoundingClientRect();
      g.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
      if ('letterSpacing' in g) g.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
      const text = style.textTransform === 'uppercase' ? line.textContent.toUpperCase() : line.textContent;
      const m = g.measureText(text);
      const glyphs = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
      const baseline = r.top - box.top + (r.height - glyphs) / 2 + m.fontBoundingBoxAscent;
      g.fillText(text, r.left - box.left, baseline);
    }
    texture.needsUpdate = true;
  }

  function layout() {
    W = poster.clientWidth;
    H = poster.clientHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false);
    const distance = H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    camera.aspect = W / H;
    camera.position.set(0, 0, distance);
    camera.near = distance * 0.2;
    camera.far = distance * 2.2;
    camera.updateProjectionMatrix();
    letters.scale.set(W, H, 1);

    const reach = Math.max(W, H);
    key.position.set(-W * 0.35, H * 0.75, distance * 0.8);
    rim.position.set(W * 0.6, -H * 0.3, distance * 0.3);
    Object.assign(key.shadow.camera, { left: -reach * 0.8, right: reach * 0.8, top: reach * 0.8, bottom: -reach * 0.8, near: 10, far: distance * 2 + reach });
    key.shadow.camera.updateProjectionMatrix();

    const line = poster.dataset.layout === 'line';
    const slots = window.innerWidth > window.innerHeight * 0.95 ? (line ? LINE_WIDE : WIDE) : line ? LINE_TALL : TALL;
    const edge = title.getBoundingClientRect().bottom - poster.getBoundingClientRect().top;
    let depth = 0;
    models.forEach((m, i) => {
      m.slot = slots[i % slots.length];
      const unit = Math.min(W, H * 1.6);
      const length = m.slot.length * (m.slot.flat ? unit : H);
      m.size = length / m.span;
      m.x = (m.slot.x - 0.5) * W;
      m.y = m.slot.flat ? H / 2 - edge - m.slot.under * unit : (0.5 - m.slot.y) * H;
      depth = Math.max(depth, length * 0.26);
    });
    wall.position.z = -depth;
    wall.scale.set(W * 2, H * 2, 1);
    drawLetters();
  }

  // Motion
  let visible = true, raf = 0, last = 0, slow = 0.016, frames = 0, scrolled = window.scrollY;
  const pointer = { x: 0, y: 0 };
  const ease = { x: 0, y: 0 };
  let held = null;

  function frame(now) {
    raf = 0;
    const raw = (now - last) / 1000;
    const dt = Math.min(raw > 0 ? raw : 0.016, 0.05);
    last = now;
    if (++frames > 60 && raw > 0 && raw < 0.3) slow = slow * 0.95 + raw * 0.05;
    if (slow > 0.03 && ratio > 1) {
      ratio = 1;
      slow = 0.016;
      layout();
    } else if (slow > 0.045 && renderer.shadowMap.enabled) {
      renderer.shadowMap.enabled = false;
      wall.visible = false;
      slow = 0.016;
    }
    const scroll = window.scrollY - scrolled;
    scrolled = window.scrollY;
    ease.x += (pointer.x - ease.x) * Math.min(1, dt * 4);
    ease.y += (pointer.y - ease.y) * Math.min(1, dt * 4);
    camera.position.x = ease.x * W * 0.035;
    camera.position.y = -ease.y * H * 0.035;
    camera.lookAt(0, 0, 0);

    for (const m of models) {
      if (!still) {
        m.spin += m.slot.spin * dt + scroll * 0.0035 * Math.sign(m.slot.spin);
        m.grow += (1 - m.grow) * Math.min(1, dt * 2.6);
      }
      if (held !== m) {
        m.turn += m.vTurn;
        m.vTurn *= Math.pow(0.03, dt);
        m.vTilt += -m.tilt * dt * 0.35;
        m.vTilt *= Math.pow(0.05, dt);
        m.tilt += m.vTilt;
      }
      m.spinner.rotation.y = m.spin + m.turn;
      if (m.slot.flat) m.holder.rotation.set(0, m.slot.pitch + m.tilt, m.slot.lean, 'YXZ');
      else m.holder.rotation.set(m.slot.pitch + m.tilt, 0, m.slot.lean, 'XYZ');
      m.holder.position.set(m.x, m.y + window.scrollY * 0.12 * (m.slot.spin > 0 ? 1 : -0.6), 0);
      m.holder.scale.setScalar(m.size * (0.72 + 0.28 * m.grow));
    }
    renderer.render(scene, camera);
    if (!still || held) wake();
  }
  function wake() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }

  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left - W / 2, y = H / 2 - (e.clientY - r.top);
    held = models.reduce((a, b) => (Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b));
    held.vTurn = held.vTilt = 0;
    canvas.setPointerCapture(e.pointerId);
    pointer.px = e.clientX;
    pointer.py = e.clientY;
    wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    if (e.pointerType === 'mouse' && !still) {
      pointer.x = (e.clientX - r.left) / r.width * 2 - 1;
      pointer.y = (e.clientY - r.top) / r.height * 2 - 1;
    }
    if (!held) return;
    const along = e.clientX - pointer.px, across = e.clientY - pointer.py;
    held.vTurn = (held.slot.flat ? -across : along) * 0.009;
    held.vTilt = (held.slot.flat ? along : across) * 0.004;
    held.turn += held.vTurn;
    held.tilt += held.vTilt;
    pointer.px = e.clientX;
    pointer.py = e.clientY;
    wake();
  });
  const release = () => {
    held = null;
    wake();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('webglcontextlost', () => poster.classList.remove('is-live'));
  canvas.addEventListener('webglcontextrestored', () => {
    poster.classList.add('is-live');
    layout();
    wake();
  });
  window.addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', wake);
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    wake();
  }).observe(poster);
  new ResizeObserver(() => {
    layout();
    wake();
  }).observe(poster);

  await document.fonts.ready;
  layout();
  renderer.compile(scene, camera);
  poster.classList.add('is-live');
  wake();
}
