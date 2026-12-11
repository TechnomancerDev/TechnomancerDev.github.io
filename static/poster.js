// Shows 3D models on the page. In a poster they thread through the letters, which
// are a plane in the scene. On their own they lie across the page and scrolling
// drives them like screws.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { arrange } from '/letters.js';

// Where models sit, as fractions of the poster: centre, length (of the longer
// wide or tall measure), lean in radians, and spin in radians per second.
const WIDE = [
  { x: 0.548, y: 0.53, length: 1.06, lean: -0.6, pitch: 0.16, spin: 0.32 },
  { x: 0.19, y: 0.62, length: 0.84, lean: 0.36, pitch: -0.2, spin: -0.26 },
  { x: 0.9, y: 0.2, length: 0.6, lean: 0.9, pitch: 0.1, spin: 0.3 }
];
const TALL = [
  { x: 0.62, y: 0.66, length: 0.72, lean: -0.42, pitch: 0.16, spin: 0.32 },
  { x: 0.26, y: 0.4, length: 0.5, lean: 0.3, pitch: -0.2, spin: -0.26 },
  { x: 0.8, y: 0.2, length: 0.4, lean: 0.9, pitch: 0.1, spin: 0.3 }
];
// On their own: lengths are fractions of the width, and slide is how far each
// one travels along the page as the section passes by.
const FREE_WIDE = [
  { x: 0.41, y: 0.605, z: 0.11, length: 0.72, lean: 1.5, yaw: 0.1, spin: 0.2, slide: 0.3 },
  { x: 0.59, y: 0.27, z: -0.11, length: 0.78, lean: 1.63, yaw: -0.1, spin: 0.2, slide: -0.3 },
  { x: 0.5, y: 0.5, z: 0.4, length: 0.5, lean: 1.57, yaw: 0, spin: 0.2, slide: 0.2 }
];
const FREE_NARROW = [
  { x: 0.46, y: 0.645, z: 0.14, length: 0.92, lean: 1.5, yaw: 0.1, spin: 0.2, slide: 0.3 },
  { x: 0.54, y: 0.29, z: -0.13, length: 0.98, lean: 1.63, yaw: -0.1, spin: 0.2, slide: -0.3 },
  { x: 0.5, y: 0.5, z: 0.4, length: 0.6, lean: 1.57, yaw: 0, spin: 0.2, slide: 0.2 }
];
// Round models stand upright. On posters they come up through the middle of the
// title, and on their own they roll along as the page moves.
const ROUND = {
  poster: { z: -0.3, lean: -0.1, pitch: 0.14, spin: -0.22, start: Math.PI },
  freeWide: { x: 0.5, y: 0.47, z: 0, length: 0.82, lean: -0.08, pitch: 0.12, spin: 0.14, slide: 0.16 },
  freeNarrow: { x: 0.5, y: 0.47, z: 0, length: 0.82, lean: -0.08, pitch: 0.12, spin: 0.14, slide: 0.1 }
};
// Eyes face the reader, and their pupils turn
const EYE = { z: -0.33, lean: 0, pitch: 0, spin: 0.2 };
const UP = new THREE.Vector3(0, 1, 0);
const FOV = 26;
const DRACO = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/';

// Some models are one piece repeated over a surface. The file holds the piece and,
// for every copy, the numbers that bend it into place.
async function unfold(file, lighter, glow) {
  const copies = file.asset.extras && file.asset.extras.copies;
  if (!copies) return;
  const read = (i) => file.parser.getDependency('accessor', i).then((a) => a.array);
  const [numbers, weights, light] = await Promise.all([read(copies.numbers), read(copies.weights), read(copies.light)]);
  let mesh = null;
  file.scene.traverse((node) => { if (node.isMesh) mesh = node; });
  const piece = mesh.geometry;
  const index = lighter ? light : piece.index.array;
  const size = index.reduce((most, i) => Math.max(most, i), 0) + 1;
  const { count, terms, scale, shell } = copies;
  const flat = piece.attributes.uv.array.subarray(0, size * 2);
  const positions = new Float32Array(count * size * 3);
  const uvs = new Uint16Array(count * size * 2);
  const order = new Uint32Array(count * index.length);
  const cast = new Uint32Array(count * 3);
  const part = new Float32Array(terms);
  for (let k = 0; k < count; k++) {
    for (let a = 0; a < 3; a++) {
      for (let r = 0; r < terms; r++) part[r] = numbers[(k * 3 + a) * terms + r] * scale[r] / 32767 / 32767;
      for (let i = 0, at = k * size * 3 + a; i < size; i++, at += 3) {
        let sum = 0;
        for (let r = 0; r < terms; r++) sum += part[r] * weights[i * terms + r];
        positions[at] = sum;
      }
    }
    uvs.set(flat, k * size * 2);
    for (let i = 0; i < index.length; i++) order[k * index.length + i] = k * size + index[i];
    for (let i = 0; i < 3; i++) cast[k * 3 + i] = k * size + shell[i];
  }
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  whole.setAttribute('uv', new THREE.BufferAttribute(uvs, 2, true));
  whole.setIndex(new THREE.BufferAttribute(order, 1));
  mesh.geometry = whole;
  piece.dispose();
  // A rough stand-in casts its shadow
  const solid = new THREE.BufferGeometry();
  solid.setAttribute('position', whole.attributes.position);
  solid.setIndex(new THREE.BufferAttribute(cast, 1));
  const caster = new THREE.Mesh(solid, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
  caster.castShadow = true;
  // Depth goes first, so only what shows is shaded
  const depth = new THREE.Mesh(whole, new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  depth.renderOrder = -1;
  mesh.add(caster, depth);
  for (const each of [mesh, caster, depth]) each.userData.copies = true;
  // A lit core shows through the gaps
  if (glow) {
    const core = new THREE.Mesh(solid, new THREE.MeshBasicMaterial({ color: glow, toneMapped: false, side: THREE.DoubleSide }));
    whole.computeBoundingBox();
    whole.boundingBox.getCenter(core.position).multiplyScalar(1 - 0.84);
    core.scale.setScalar(0.84);
    core.userData.copies = true;
    mesh.add(core);
  }
  mesh.material.envMapIntensity = 1.5;
  mesh.material.aoMapIntensity = 0.5;
}

// The same model again, in another colour or with its colours inverted
function vary(object, look) {
  const other = object.clone();
  other.traverse((node) => {
    if (!node.isMesh || !node.material.isMeshStandardMaterial) return;
    node.material = node.material.clone();
    const { map } = node.material;
    if (look !== 'inverted') node.material.color.set(look);
    else if (map) {
      const sheet = document.createElement('canvas');
      sheet.width = map.image.width;
      sheet.height = map.image.height;
      const g = sheet.getContext('2d');
      g.drawImage(map.image, 0, 0);
      g.globalCompositeOperation = 'difference';
      g.fillStyle = '#fff';
      g.fillRect(0, 0, sheet.width, sheet.height);
      const negative = new THREE.CanvasTexture(sheet);
      negative.colorSpace = map.colorSpace;
      negative.flipY = map.flipY;
      negative.wrapS = map.wrapS;
      negative.wrapT = map.wrapT;
      node.material.map = negative;
    }
  });
  return other;
}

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
  const palette = getComputedStyle(poster);
  const tone = palette.getPropertyValue('--tone').trim();
  const glow = palette.getPropertyValue('--glow').trim();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  if (tone) {
    room.traverse((node) => {
      if (node.material && node.material.color) node.material.color.multiply(new THREE.Color(tone));
      if (node.isLight) node.color.multiply(new THREE.Color(tone));
    });
  }
  scene.environment = pmrem.fromScene(room, 0.03).texture;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 10000);
  const key = new THREE.DirectionalLight(tone || 0xffffff, 2.1);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 7;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 1.5;
  const rim = new THREE.DirectionalLight(glow || 0xbfd0ff, glow ? 2.2 : 0.9);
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
  // In front of the title, the models cast their shadows on it
  const front = 'front' in poster.dataset;
  wall.material.depthWrite = false;
  if (front) {
    wall.renderOrder = 3;
    letters.material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position.z = gl_Position.w * 0.99999;');
    };
  }
  if (title) scene.add(letters);

  // A model's girth along its length, as a chain of balls that encloses it
  function enclose(object, span) {
    const parts = 19;
    const reach = new Float32Array(parts);
    const v = new THREE.Vector3();
    object.updateMatrixWorld(true);
    object.traverse((node) => {
      if (!node.isMesh) return;
      const p = node.geometry.attributes.position;
      const skip = Math.ceil(p.count / 90000);
      for (let i = 0; i < p.count; i += skip) {
        v.fromBufferAttribute(p, i).applyMatrix4(node.matrixWorld);
        const k = Math.min(parts - 1, Math.max(0, Math.floor((v.y / span + 0.5) * parts)));
        reach[k] = Math.max(reach[k], Math.hypot(v.x, v.z));
      }
    });
    return Array.from(reach, (r, k) => ({ y: (k + 0.5) / parts - 0.5, r: Math.hypot(r / span, 0.5 / parts) }));
  }

  // Models
  const draco = new DRACOLoader().setDecoderPath(DRACO);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const files = await Promise.all(urls.map((url) => loader.loadAsync(url)));
  draco.dispose();
  const { pair, shade } = poster.dataset;
  // A work's size note makes its models larger or smaller than their place allows
  const sized = Number(poster.dataset.size) || 1;
  const lighter = Boolean(pair) || poster.clientWidth < 700 || window.matchMedia('(pointer: coarse)').matches;
  await Promise.all(files.map((file) => unfold(file, lighter, glow)));
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const shown = files.map((file) => ({ object: file.scene, notes: file.asset.extras || {} }));
  if (pair) for (const one of shown.slice()) shown.push({ object: vary(one.object, pair), notes: one.notes });
  if (shade) {
    shown[0].object.traverse((node) => {
      if (node.isMesh && node.material.isMeshStandardMaterial) node.material.color.set(shade);
    });
  }
  const models = shown.map(({ object, notes }) => {
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const turns = Number(notes.turns) || 0;
    const stands = Boolean(notes.stands);
    const middle = box.getCenter(new THREE.Vector3());
    if (turns) middle.x = middle.z = 0; // coils turn about their own axis, everything else about its middle
    object.position.sub(middle);
    object.traverse((node) => {
      if (!node.isMesh) return;
      if (!node.userData.copies) node.castShadow = node.receiveShadow = true;
      for (const name of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
        if (node.material[name]) node.material[name].anisotropy = Math.min(8, maxAniso);
      }
    });
    const spinner = new THREE.Group();
    spinner.add(object);
    const holder = new THREE.Group();
    holder.add(spinner);
    scene.add(holder);
    const span = Math.max(size.x, size.y, size.z);
    const girth = Math.max(size.x, size.z) / span;
    return {
      holder, spinner, turns, stands, span, girth,
      round: !turns && (stands || girth > 0.6),
      gaze: notes.gaze ? { x: 0, y: 0, toX: 0, toY: 0 } : null,
      balls: enclose(object, span),
      base: new THREE.Quaternion(),
      free: new THREE.Quaternion(),
      omega: new THREE.Vector3(),
      tilt: new THREE.Quaternion(),
      turn: new THREE.Quaternion(),
      axis: new THREE.Vector3(),
      rest: new THREE.Vector3(),
      off: new THREE.Vector3(),
      from: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      slot: null, unit: 1, length: 1, x: 0, y: 0, z: 0, slide: null, glide: 0, spin: null, warm: 0, lift: 0, released: -1e9, grow: still ? 1 : 0
    };
  });

  let W = 1, H = 1, back = Infinity;
  let ratio = Math.min(window.devicePixelRatio || 1, 1.75);

  function drawLetters() {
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
    const { face, track, lines } = title.layout;
    for (const line of lines) {
      g.setTransform(scale, 0, 0, scale * line.stretch, scale * line.x, scale * line.y);
      g.font = '400 ' + line.size + 'px ' + face;
      if ('letterSpacing' in g) g.letterSpacing = track * line.size + 'px';
      g.fillText(line.text, 0, 0);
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

    const set = title && (arrange(title) || title.layout);
    const slots = title ? (W > H * 0.95 ? WIDE : TALL) : W > 700 ? FREE_WIDE : FREE_NARROW;
    const unit = !title ? Math.min(W, H * 1.9) : W > H * 0.95 ? H : Math.min(H, W * 1.55);
    const rounds = models.filter((m) => m.round);
    const turn = new THREE.Euler();
    let depth = 0;
    models.forEach((m, i) => {
      m.unit = unit;
      m.slot = slots[i % slots.length];
      if (m.round && title) {
        m.slot = { x: 0.5, y: 0.5, length: 1, ...(m.gaze ? EYE : ROUND.poster) };
        if (rounds.length === 1) m.unit = m.gaze ? Math.min(H * 0.6, W * 0.82) : Math.min(H * 0.84, W * (W > H ? 0.54 : 0.98));
        else m.unit = m.gaze ? Math.min(H * 0.5, W * 0.48) : Math.min(H * (front ? 0.58 : 0.64), W * (front ? 0.45 : 0.49));
        if (front) m.slot.z = 0;
        // A pair turns in opposite directions
        if (rounds.length > 1 && !m.gaze && rounds.indexOf(m) % 2 === 0) m.slot.spin *= -1;
        if (rounds.length > 1) m.slot.x += (rounds.indexOf(m) - (rounds.length - 1) / 2) * Math.max(m.unit * 1.04, W * 0.43) / W;
      } else if (m.round) {
        m.slot = ROUND[W > 700 ? 'freeWide' : 'freeNarrow'];
        m.unit = Math.min(W, H * 1.12);
      }
      // Standing figures keep straight and face the reader first
      if (m.stands) m.slot = { ...m.slot, lean: 0, pitch: 0, start: 0 };
      m.unit *= sized;
      const slot = m.slot;
      if (m.spin === null) m.spin = slot.start || 0;
      m.length = slot.length * m.unit;
      m.size = m.length / m.span;
      m.x = (slot.x - 0.5) * W;
      m.y = (0.5 - slot.y) * H;
      m.z = (slot.z || 0) * m.unit;
      if (m.round && title) {
        m.x *= (distance - m.z) / distance;
        m.y = (H / 2 - set.middle) * (distance - m.z) / distance;
      }
      if (m.gaze) Object.assign(m.gaze, { restX: -Math.atan2(m.x, distance - m.z), restY: Math.atan2(m.y, distance - m.z) });
      m.base.setFromEuler(turn.set(slot.pitch || 0, slot.yaw || 0, slot.lean, 'XYZ'));
      depth = Math.max(depth, m.length * (m.round ? 0.54 : 0.26) - m.z);
    });
    wall.position.z = -depth;
    back = title ? Infinity : depth;
    wall.scale.set(W * 2, H * 2, 1);
    if (title) drawLetters();
  }

  // Motion
  let visible = true, raf = 0, last = 0, slow = 0.016, frames = 0, scrolled = window.scrollY;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, px: 0, py: 0, at: 0, eyeX: 0, eyeY: 0, seen: -1e9 };
  const ease = { x: 0, y: 0 };
  const step = new THREE.Quaternion();
  const axis = new THREE.Vector3();
  let held = null, over = null;

  // The model under the pointer, if any
  function under(e) {
    const r = canvas.getBoundingClientRect();
    const px = e.clientX - r.left - W / 2, py = H / 2 - (e.clientY - r.top);
    let best = null;
    for (const m of models) {
      for (const ball of m.balls) {
        const z = m.rest.z + m.off.z + m.axis.z * ball.y * m.length;
        const near = camera.position.z / (camera.position.z - z);
        const dx = px - (m.rest.x + m.off.x + m.axis.x * ball.y * m.length) * near;
        const dy = py - (m.rest.y + m.off.y + m.axis.y * ball.y * m.length) * near;
        if (Math.hypot(dx, dy) < ball.r * m.length * near + 8 && (!best || z > best.z)) best = { m, z };
      }
    }
    return best && best.m;
  }

  // Moves models apart until none of their balls overlap, or touch the wall
  const normal = new THREE.Vector3();
  const spot = new THREE.Vector3();
  function part(gap) {
    for (let round = 0; round < 60; round++) {
      let deep = 0.02, first = null, second = null;
      for (let i = 0; i < models.length; i++) {
        const a = models[i];
        for (let j = i + 1; j < models.length; j++) {
          const b = models[j];
          for (const p of a.balls) {
            const ax = a.rest.x + a.off.x + a.axis.x * p.y * a.length;
            const ay = a.rest.y + a.off.y + a.axis.y * p.y * a.length;
            const az = a.rest.z + a.off.z + a.axis.z * p.y * a.length;
            for (const q of b.balls) {
              const dx = b.rest.x + b.off.x + b.axis.x * q.y * b.length - ax;
              const dy = b.rest.y + b.off.y + b.axis.y * q.y * b.length - ay;
              const dz = b.rest.z + b.off.z + b.axis.z * q.y * b.length - az;
              const need = p.r * a.length + q.r * b.length + gap;
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 >= need * need) continue;
              const d = Math.sqrt(d2);
              if (need - d <= deep) continue;
              deep = need - d;
              first = a;
              second = b;
              if (d > 0.001) normal.set(dx / d, dy / d, dz / d);
              else normal.set(0, 0, 1);
            }
          }
        }
        if (back !== Infinity) {
          for (const p of a.balls) {
            const into = p.r * a.length - back - (a.rest.z + a.off.z + a.axis.z * p.y * a.length);
            if (into <= deep) continue;
            deep = into;
            first = null;
            second = a;
            normal.set(0, 0, 1);
          }
        }
      }
      if (!second) break;
      if (!first) second.off.addScaledVector(normal, deep);
      else {
        const share = held === first ? 0.12 : held === second ? 0.88 : 0.5;
        first.off.addScaledVector(normal, -deep * share);
        second.off.addScaledVector(normal, deep * (1 - share));
      }
    }
  }

  // Eyes first meet the reader's and follow the pointer. When nothing moves, each one
  // searches on its own, glancing somewhere new at its own moments.
  let born = 0;
  function look(m, now, dt) {
    const g = m.gaze;
    born = born || now;
    const meet = now - born < 2600 || held === m || still;
    const follow = !meet && now - pointer.seen < 2400;
    if (!meet && !follow && now > (g.next || 0)) {
      g.next = now + 600 + Math.random() * 2200;
      const away = Math.random() < 0.25 ? 0 : 1;
      g.roamX = (Math.random() * 2 - 1) * 0.55 * away;
      g.roamY = (Math.random() * 2 - 1) * 0.34 * away;
    }
    if (follow) {
      const box = canvas.getBoundingClientRect();
      const far = (v, reach) => Math.max(-1, Math.min(1, v / reach));
      g.toX = far(pointer.eyeX - box.left - W / 2 - m.x, W * 0.5) * 0.75;
      g.toY = far(pointer.eyeY - box.top - H / 2 + m.y, H * 0.5) * 0.55;
    } else {
      g.toX = meet ? 0 : g.roamX || 0;
      g.toY = meet ? 0 : g.roamY || 0;
    }
    const quick = 1 - Math.exp(-dt * (follow ? 8 : 13));
    g.x += (g.toX - g.x) * quick;
    g.y += (g.toY - g.y) * quick;
    m.spinner.rotation.set(g.y + g.restY, g.x + g.restX, m.spin, 'YXZ');
  }

  function frame(now) {
    raf = 0;
    const raw = (now - last) / 1000;
    const dt = Math.min(raw > 0 ? raw : 0.016, 0.05);
    last = now;
    if (++frames > 60 && raw > 0 && raw < 0.3) slow = slow * 0.95 + raw * 0.05;
    if ((slow > 0.025 && ratio > 1.25) || (slow > 0.03 && ratio > 1)) {
      ratio = ratio > 1.25 ? 1.25 : 1;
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

    const box = poster.getBoundingClientRect();
    const passed = Math.max(0, -box.top);
    const progress = Math.max(-1, Math.min(1, (window.innerHeight / 2 - (box.top + H / 2)) / window.innerHeight));
    for (const m of models) {
      const slot = m.slot;
      const size = 0.72 + 0.28 * m.grow;

      // Scrolling pulls it along, with a little weight
      const target = slot.slide && !still ? slot.slide * progress * W : 0;
      if (m.slide === null) m.slide = target;
      m.glide += ((target - m.slide) * 42 - m.glide * 13) * dt;
      m.slide += m.glide * dt;

      if (!still) {
        m.warm += ((over === m || held === m ? 1 : 0) - m.warm) * Math.min(1, dt * 4);
        m.spin += slot.spin * (1 + m.warm * 0.8) * dt + (slot.slide ? 0 : scroll * 0.0035 * Math.sign(slot.spin));
        m.grow += (1 - m.grow) * Math.min(1, dt * 2.6);
      }
      m.lift += ((held === m ? 1 : 0) - m.lift) * Math.min(1, dt * 8);

      // It gives a little where the pointer rests on it
      step.identity();
      if (over === m && !held && !still && !m.gaze) {
        const dx = pointer.sx - (m.rest.x + m.off.x), dy = pointer.sy - (m.rest.y + m.off.y);
        const far = Math.hypot(dx, dy);
        if (far > 1) step.setFromAxisAngle(axis.set(-dy / far, dx / far, 0), Math.min(0.14, far / m.length * 0.32));
      }
      m.tilt.slerp(step, 1 - Math.exp(-dt * 5));

      // A spin about its own length lasts, a tumble fades, then it lies down again
      m.axis.copy(UP).applyQuaternion(m.base).applyQuaternion(m.free);
      if (held !== m) {
        const rate = m.omega.length();
        if (rate > 0.002 && !still) {
          m.free.premultiply(step.setFromAxisAngle(axis.copy(m.omega).divideScalar(rate), rate * dt));
          spot.copy(m.axis).multiplyScalar(m.omega.dot(m.axis));
          m.omega.sub(spot).multiplyScalar(Math.pow(0.05, dt)).add(spot.multiplyScalar(Math.pow(0.4, dt)));
        }
        const since = (now - m.released - 1500) / 1600;
        if (since > 0) {
          m.axis.copy(UP).applyQuaternion(m.base).applyQuaternion(m.free);
          m.turn.setFromUnitVectors(m.axis, spot.copy(UP).applyQuaternion(m.base));
          if (m.gaze) m.free.slerp(step.identity(), 1 - Math.exp(-dt * 2.4 * Math.min(1, since)));
          else m.free.premultiply(step.identity().slerp(m.turn, 1 - Math.exp(-dt * 2 * Math.min(1, since))));
        }
      }
      m.turn.copy(m.tilt).multiply(m.free).multiply(m.base);
      m.axis.copy(UP).applyQuaternion(m.turn);
      m.rest.set(m.x + m.slide, m.y + (title ? passed * 0.12 * (m.round || slot.spin > 0 ? 1 : -0.6) : 0), m.z + m.lift * m.length * 0.03);
      m.length = slot.length * m.unit * size;

      // Drifts back to its place after being pushed
      m.from.copy(m.off);
      if (!still) {
        m.vel.addScaledVector(m.off, -16 * dt).addScaledVector(m.vel, -8.5 * dt);
        m.off.addScaledVector(m.vel, dt);
      }
    }
    part(8);
    for (const m of models) {
      if (!still) m.vel.copy(m.off).sub(m.from).divideScalar(Math.max(dt, 0.004)).clampLength(0, 1400);
      const slot = m.slot;
      // Travel along its own axis turns it as far as its thread says
      const roll = m.turns ? Math.PI * 2 * m.turns * (-m.slide * Math.sin(slot.lean)) / m.length : m.round ? m.slide / (m.length * 0.4) : 0;
      if (m.gaze) look(m, now, dt);
      else m.spinner.rotation.y = m.spin + roll;
      m.holder.quaternion.copy(m.turn);
      m.holder.position.copy(m.rest).add(m.off);
      m.holder.scale.setScalar(m.length / m.span);
    }
    renderer.render(scene, camera);
    if (!still || held || models.some((m) => m.axis.angleTo(spot.copy(UP).applyQuaternion(m.base)) > 0.004)) wake();
  }
  function wake() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }

  // Dragging turns a model the way the hand moves, and it keeps going when let go
  canvas.addEventListener('pointerdown', (e) => {
    const m = under(e);
    if (!m) return;
    held = m;
    m.omega.set(0, 0, 0);
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
    pointer.px = e.clientX;
    pointer.py = e.clientY;
    pointer.at = e.timeStamp;
    wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.sx = e.clientX - r.left - W / 2;
    pointer.sy = H / 2 - (e.clientY - r.top);
    if (e.pointerType === 'mouse' && !still) {
      pointer.x = (e.clientX - r.left) / r.width * 2 - 1;
      pointer.y = (e.clientY - r.top) / r.height * 2 - 1;
    }
    if (!held) {
      if (e.pointerType === 'mouse') {
        over = under(e);
        canvas.style.cursor = over ? 'grab' : '';
      }
      return;
    }
    const dx = e.clientX - pointer.px, dy = e.clientY - pointer.py;
    const far = Math.hypot(dx, dy);
    if (!far) return;
    axis.set(dy / far, dx / far, 0);
    const own = Math.abs(axis.dot(held.axis));
    const angle = far / Math.max(60, held.length * (0.34 + (held.girth * 0.5 - 0.34) * own));
    const time = Math.max(0.008, (e.timeStamp - pointer.at) / 1000);
    held.free.premultiply(step.setFromAxisAngle(axis, angle));
    held.omega.lerp(axis.multiplyScalar(Math.min(14, angle / time)), 0.5);
    pointer.px = e.clientX;
    pointer.py = e.clientY;
    pointer.at = e.timeStamp;
    wake();
  });
  if (models.some((m) => m.gaze)) {
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      pointer.eyeX = e.clientX;
      pointer.eyeY = e.clientY;
      pointer.seen = performance.now();
      wake();
    }, { passive: true });
  }
  const release = (e) => {
    if (held) {
      held.released = performance.now();
      if (e.timeStamp - pointer.at > 90) held.omega.set(0, 0, 0);
    }
    held = null;
    canvas.style.cursor = '';
    wake();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => {
    if (!held) over = null;
  });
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
