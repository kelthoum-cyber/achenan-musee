// =====================================================================
//  Musée du Futur 3D · the 3D scene
//  You normally don't need to touch this file: edit the rooms in index.html.
//  Easy things to tweak are in SETTINGS just below.
// =====================================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const SETTINGS = {
  moon: 0xE3A72F,        // main accent colour (ochre)
  future: 0x3F9C7E,      // colour for "future" objects (sea green)
  red: 0xE0533D, blue: 0x3C64C8, paper: 0xF3EDE2,
  glow: 0.4,            // strength of the glow effect (0 = none)
  stars: 5000,           // number of stars
  roomSpacing: 18,       // distance between two rooms in the 3D corridor
};

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const calm = () => reduceMotion || document.documentElement.classList.contains('calm'); // Lumi can turn this on
const canvas = document.getElementById('scene');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  canvas.remove(); // no WebGL: the page still works, just without 3D
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x16203a, 0.016);
// sky: ink blue at the top, plum at the bottom
{
  const cv = document.createElement('canvas'); cv.width = 2; cv.height = 256;
  const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#0E1830'); gr.addColorStop(1, '#2E2342');
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; scene.background = tex;
}
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 400);
camera.position.set(0, 0, 12);

scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2e2342, 1.4));
const keyLight = new THREE.PointLight(0xfff1dc, 70, 60);
scene.add(keyLight);

// ---------- glow (bloom) ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), SETTINGS.glow, 0.5, 0.8);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------- small helpers ----------
// painted, slightly glowing material (lower the 0.3 for a more matte look)
const glowMat = (color, intensity = 1.5) => new THREE.MeshStandardMaterial({
  color, emissive: color, emissiveIntensity: intensity * 0.3, roughness: 0.6, metalness: 0.05,
});
const rand = (a, b) => a + Math.random() * (b - a);
// round soft dot used for stars and dust (instead of square pixels)
const dot = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

// ---------- read rooms from the HTML ----------
const sections = [...document.querySelectorAll('main > section')];
const exhibits = sections.filter(s => s.classList.contains('exhibit'));
const roomZ = i => -38 - i * SETTINGS.roomSpacing;
const lastZ = roomZ(Math.max(exhibits.length - 1, 0));

// ---------- stars ----------
{
  const n = SETTINGS.stars, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    pos[i * 3] = rand(-80, 80); pos[i * 3 + 1] = rand(-50, 50); pos[i * 3 + 2] = rand(lastZ - 120, 30);
    c.setHSL(rand(0.08, 0.13), 0.35, rand(0.7, 0.95)); if (Math.random() < 0.05) c.set(SETTINGS.moon);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.16, map: dot, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false })));
}

// ---------- the moon (hand-painted texture, no image files needed) ----------
const moon = (() => {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const x = cv.getContext('2d');
  x.fillStyle = '#f3e6b0'; x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 90; i++) {
    const r = rand(3, 22); x.beginPath(); x.arc(rand(0, 512), rand(0, 256), r, 0, Math.PI * 2);
    x.fillStyle = `rgba(150,120,50,${rand(0.08, 0.25)})`; x.fill();
  }
  const m = new THREE.Mesh(new THREE.SphereGeometry(2.4, 48, 48), new THREE.MeshStandardMaterial({
    map: new THREE.CanvasTexture(cv), emissive: SETTINGS.moon, emissiveIntensity: 0.35, roughness: 1,
  }));
  m.position.set(-17, 9, -26);
  scene.add(m);
  return m;
})();

// ---------- the time portal (rings you fly through) ----------
const portal = new THREE.Group();
{
  const gate = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.09, 16, 120), glowMat(SETTINGS.moon, 4));
  portal.add(gate);
  const colA = new THREE.Color(SETTINGS.moon), colB = new THREE.Color(SETTINGS.red);
  for (let i = 1; i <= 22; i++) {
    const t = i / 22;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.4 - t * 0.6, 0.025, 8, 90),
      glowMat(colA.clone().lerp(colB, t), 3 * (1 - t * 0.4)),
    );
    ring.position.z = -i * 0.9;
    ring.userData.phase = i * 0.35;
    portal.add(ring);
  }
}
scene.add(portal);

// time dust streaming through the portal
const dust = (() => {
  const n = 900, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0.3, 3);
    pos.set([Math.cos(a) * r, Math.sin(a) * r, rand(-22, 4)], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.06, map: dot, color: SETTINGS.paper, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(p);
  return p;
})();

// =====================================================================
//  3D OBJECTS FOR EACH ROOM  (data-shape="..." in index.html)
//  Each builder returns { group, update(time) }.
// =====================================================================
const SHAPES = {
  dna() {
    const group = new THREE.Group();
    const a = glowMat(SETTINGS.red, 1.6), b = glowMat(SETTINGS.blue, 1.6);
    const rung = new THREE.MeshStandardMaterial({ color: SETTINGS.paper, roughness: 0.7 });
    const ball = new THREE.SphereGeometry(0.13, 16, 16);
    for (let i = 0; i < 34; i++) {
      const y = (i - 17) * 0.2, ang = i * 0.45;
      const p1 = new THREE.Vector3(Math.cos(ang) * 1.1, y, Math.sin(ang) * 1.1);
      const p2 = p1.clone().multiply(new THREE.Vector3(-1, 1, -1));
      const s1 = new THREE.Mesh(ball, a); s1.position.copy(p1);
      const s2 = new THREE.Mesh(ball, b); s2.position.copy(p2);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 6), rung);
      bar.position.set(0, y, 0); bar.rotation.z = Math.PI / 2; bar.rotation.y = -ang;
      group.add(s1, s2, bar);
    }
    return { group, update: t => { group.rotation.y = t * 0.6; } };
  },

  turbine() {
    const group = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: SETTINGS.paper, roughness: 0.5, metalness: 0.1 });
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.18, 4, 16), white); tower.position.y = -0.6;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.7), white); head.position.set(0, 1.45, 0.1);
    const hub = new THREE.Group(); hub.position.set(0, 1.45, 0.5);
    hub.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), glowMat(SETTINGS.moon, 2)));
    for (let k = 0; k < 3; k++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2, 0.03), white);
      blade.geometry.translate(0, 1, 0); blade.rotation.z = k * (Math.PI * 2 / 3); hub.add(blade);
    }
    // a little ring of solar panels at the foot
    for (let k = 0; k < 10; k++) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.3), glowMat(SETTINGS.blue, 0.9));
      const ang = (k / 10) * Math.PI * 2;
      panel.position.set(Math.cos(ang) * 1.4, -2.55, Math.sin(ang) * 1.4); panel.rotation.set(-0.4, -ang, 0);
      group.add(panel);
    }
    group.add(tower, head, hub);
    return { group, update: t => { hub.rotation.z = -t * 1.8; group.rotation.y = Math.sin(t * 0.3) * 0.6; } };
  },

  blackhole() {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.SphereGeometry(0.9, 48, 48), new THREE.MeshBasicMaterial({ color: 0x000000 })));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.04, 16, 120), glowMat(0xffd27a, 4));
    group.add(ring);
    const n = 7000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const r = 1.2 + Math.pow(Math.random(), 1.8) * 2.6, a = rand(0, Math.PI * 2);
      pos.set([Math.cos(a) * r, rand(-0.04, 0.04) * r, Math.sin(a) * r], i * 3);
      c.setHSL(0.08 + (r - 1.2) * 0.02, 1, 0.7 - (r - 1.2) * 0.12); col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const disk = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.035, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    disk.rotation.x = 0.35; group.add(disk);
    return { group, update: t => { disk.rotation.y = t * 0.5; ring.lookAt(camera.position); } };
  },

  brain() {
    const group = new THREE.Group();
    const layers = [4, 7, 7, 3], nodes = [], spacing = 1.2;
    const ball = new THREE.SphereGeometry(0.12, 16, 16);
    layers.forEach((count, L) => {
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(ball, glowMat(L % 2 ? SETTINGS.blue : SETTINGS.moon, 1));
        m.position.set((L - (layers.length - 1) / 2) * spacing, (i - (count - 1) / 2) * 0.55, rand(-0.3, 0.3));
        m.userData.L = L; nodes.push(m); group.add(m);
      }
    });
    const pts = [];
    nodes.forEach(a => nodes.forEach(b => { if (b.userData.L === a.userData.L + 1) pts.push(a.position, b.position); }));
    group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: SETTINGS.paper, transparent: true, opacity: 0.3 })));
    return {
      group,
      update: t => {
        group.rotation.y = Math.sin(t * 0.4) * 0.7;
        nodes.forEach((n, i) => { n.material.emissiveIntensity = 0.2 + Math.max(0, Math.sin(t * 3 - n.userData.L * 1.2 + i * 0.3)) * 1.2; });
      },
    };
  },

  wave() {
    const group = new THREE.Group();
    const size = 60, geo = new THREE.PlaneGeometry(6, 6, size, size); geo.rotateX(-Math.PI / 2);
    const base = geo.attributes.position.array.slice();
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.06, color: 0x6FC3A8, blending: THREE.NormalBlending, transparent: true, depthWrite: false }));
    group.add(pts);
    // corals: little glowing branches
    for (let k = 0; k < 7; k++) {
      const coral = new THREE.Mesh(new THREE.ConeGeometry(0.12, rand(0.6, 1.3), 6), glowMat(k % 2 ? SETTINGS.red : 0xF08A6E, 1.4));
      coral.position.set(rand(-1.6, 1.6), -0.6, rand(-1.6, 1.6)); group.add(coral);
    }
    group.rotation.x = 0.35;
    return {
      group,
      update: t => {
        const p = geo.attributes.position.array;
        for (let i = 0; i < p.length; i += 3) {
          const x = base[i], z = base[i + 2];
          p[i + 1] = Math.sin(x * 1.4 + t * 1.6) * 0.25 + Math.cos(z * 1.7 + t * 1.2) * 0.2;
        }
        geo.attributes.position.needsUpdate = true;
        group.rotation.y = t * 0.15;
      },
    };
  },

  city() {
    const group = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.15, 64), new THREE.MeshStandardMaterial({ color: 0x3a3350, roughness: 0.8 }));
    disc.position.y = -1.5; group.add(disc);
    const towers = [];
    for (let k = 0; k < 26; k++) {
      const h = rand(0.4, 2.6), a = rand(0, Math.PI * 2), r = Math.sqrt(Math.random()) * 2;
      const tw = new THREE.Mesh(new THREE.BoxGeometry(0.28, h, 0.28), glowMat([SETTINGS.paper, SETTINGS.moon, SETTINGS.red, SETTINGS.blue][Math.floor(Math.random() * 4)], 0.5));
      tw.position.set(Math.cos(a) * r, -1.45 + h / 2, Math.sin(a) * r); towers.push(tw); group.add(tw);
      // green roof garden
      const roof = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), glowMat(SETTINGS.future, 1.2));
      roof.position.set(tw.position.x, -1.45 + h + 0.05, tw.position.z); roof.scale.y = 0.5; group.add(roof);
    }
    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.02, 8, 120), glowMat(SETTINGS.moon, 3));
    halo.rotation.x = Math.PI / 2; halo.position.y = 0.6; group.add(halo);
    return {
      group,
      update: t => {
        group.rotation.y = t * 0.2; halo.position.y = 0.6 + Math.sin(t) * 0.3;
        towers.forEach((tw, i) => { tw.material.emissiveIntensity = 0.1 + (Math.sin(t * 2 + i) + 1) * 0.15; });
      },
    };
  },
};

// pedestal under each object, like in a real museum
function pedestal() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 0.5, 48), new THREE.MeshStandardMaterial({ color: 0x2a2540, roughness: 0.7, metalness: 0.1 }));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.03, 8, 80), glowMat(SETTINGS.moon, 3));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.26; g.add(base, rim);
  g.position.y = -3.3;
  return g;
}

// build every room from the HTML
const rooms = exhibits.map((section, i) => {
  const builder = SHAPES[section.dataset.shape] || SHAPES.dna;
  const { group, update } = builder();
  const holder = new THREE.Group();
  holder.add(group, pedestal());
  const side = i % 2 === 0 ? 1 : -1; // card on the left => object on the right
  holder.position.set(side * 3.2, 0.3, roomZ(i));
  scene.add(holder);
  return { holder, update, side, z: roomZ(i) };
});

// big glowing planet at the end of the visit (the world of 2046)
const planet = (() => {
  const mat = new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(SETTINGS.moon) }, fade: { value: 0 } },
    transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 c; uniform float fade; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.-max(dot(vN,vV),0.),3.); gl_FragColor = vec4(mix(vec3(.06,.07,.14), c*1.1, f), fade); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(30, 96, 96), mat);
  m.position.set(0, -34, lastZ - 55);
  scene.add(m);
  return m;
})();

// =====================================================================
//  CAMERA PATH: one stop per section, smooth flight between stops
// =====================================================================
const narrow = () => innerWidth / innerHeight < 0.8;
function stopFor(section) {
  if (section.classList.contains('hero')) return { pos: [0, -0.6, 19], look: [0, -0.6, 0] };
  if (section.classList.contains('finale')) return { pos: [0, 3, lastZ - 12], look: [0, 1, lastZ - 55] };
  const r = rooms[exhibits.indexOf(section)];
  if (narrow()) return { pos: [r.side * 3.2, 0.5, r.z + 13], look: [r.side * 3.2, -3.6, r.z] };
  return { pos: [r.side * 0.4, 0.8, r.z + 8.5], look: [r.side * 1.6, 0, r.z] };
}

const hudYear = document.getElementById('hudYear');
const hudFill = document.getElementById('hudFill');
const smooth = t => t * t * (3 - 2 * t);
const target = { pos: new THREE.Vector3(0, 0, 12), look: new THREE.Vector3() };
const currentLook = new THREE.Vector3();

function readScroll() {
  const y = scrollY;
  const anchors = sections.map(s => s.offsetTop + s.offsetHeight / 2 - innerHeight / 2);
  let k = 0;
  while (k < anchors.length - 2 && y >= anchors[k + 1]) k++;
  const span = anchors[k + 1] - anchors[k] || 1;
  const t = smooth(THREE.MathUtils.clamp((y - anchors[k]) / span, 0, 1));
  const a = stopFor(sections[k]), b = stopFor(sections[k + 1] || sections[k]);
  target.pos.fromArray(a.pos).lerp(new THREE.Vector3().fromArray(b.pos), t);
  target.look.fromArray(a.look).lerp(new THREE.Vector3().fromArray(b.look), t);
  const y1 = +sections[k].dataset.year || 2026, y2 = +(sections[k + 1] || sections[k]).dataset.year || y1;
  hudYear.textContent = Math.round(y1 + (y2 - y1) * t);
  const total = document.documentElement.scrollHeight - innerHeight;
  hudFill.style.width = (total > 0 ? (y / total) * 100 : 0) + '%';
}
addEventListener('scroll', readScroll, { passive: true });

// gentle parallax with the mouse
const mouse = new THREE.Vector2();
addEventListener('pointermove', e => { mouse.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); });

// light up the card that is on screen
const io = new IntersectionObserver(entries => entries.forEach(en => {
  en.target.querySelector('.card')?.classList.toggle('lit', en.isIntersecting);
}), { threshold: 0.55 });
exhibits.forEach(s => io.observe(s));

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  readScroll();
});

// =====================================================================
//  ANIMATION LOOP
// =====================================================================
const clock = new THREE.Clock();
let time = 0;
readScroll();
camera.position.copy(target.pos); currentLook.copy(target.look);

function frame() {
  const dt = clock.getDelta();
  time += dt * (calm() ? 0.2 : 1);
  const t = time;
  const ease = calm() ? 0.25 : 0.06;

  const wanted = target.pos.clone().add(new THREE.Vector3(mouse.x * 0.8, -mouse.y * 0.5, 0));
  camera.position.lerp(wanted, ease);
  currentLook.lerp(target.look, ease);
  camera.lookAt(currentLook);
  keyLight.position.copy(camera.position).add(new THREE.Vector3(2, 3, -2));

  portal.children.forEach((ring, i) => {
    if (!i) { ring.rotation.z = t * 0.3; return; }
    ring.rotation.z = t * 0.2 * (i % 2 ? 1 : -1);
    ring.scale.setScalar(1 + Math.sin(t * 2 - ring.userData.phase) * 0.05);
  });
  const d = dust.geometry.attributes.position.array;
  for (let i = 2; i < d.length; i += 3) { d[i] += 0.08; if (d[i] > 6) d[i] = -22; }
  dust.geometry.attributes.position.needsUpdate = true;

  moon.rotation.y = t * 0.05;
  planet.rotation.y = t * 0.02;
  // the planet only appears at the end of the visit
  planet.material.uniforms.fade.value = THREE.MathUtils.clamp((lastZ + 8 - camera.position.z) / 18, 0, 1);
  planet.visible = planet.material.uniforms.fade.value > 0.01;
  rooms.forEach(r => { r.update(t); r.holder.position.y = 0.3 + Math.sin(t + r.z) * 0.12; });

  composer.render();
  requestAnimationFrame(frame);
}
frame();
