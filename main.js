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
import { moonMaterial, makeEarth, marsMaterial, rockMaterial, lumpyGeometry } from './planets.js';

const SETTINGS = {
  glow: 0.22,            // strength of the soft glow on bright things (0 = none)
  stars: 6000,           // number of stars
  roomSpacing: 18,       // distance between two rooms in the 3D corridor
  sun: 0xfff4e6,         // colour of sunlight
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
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
// space is nearly black, with a hint of blue at the bottom
{
  const cv = document.createElement('canvas'); cv.width = 2; cv.height = 256;
  const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#03050b'); gr.addColorStop(1, '#0b1124');
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; scene.background = tex;
}
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 600);
camera.position.set(0, 0, 12);

// lighting: one sun (gives planets a real day and night side) + soft fill
const sun = new THREE.DirectionalLight(SETTINGS.sun, 3.2);
sun.position.set(-30, 12, 20);
scene.add(sun, new THREE.HemisphereLight(0xbfd2ff, 0x1a1410, 0.35));
const keyLight = new THREE.PointLight(0xfff1dc, 18, 25); // a gallery spotlight that follows you
scene.add(keyLight);

// ---------- glow (bloom), kept subtle ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), SETTINGS.glow, 0.4, 0.9));
composer.addPass(new OutputPass());

// ---------- small helpers ----------
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05, ...o });
const rand = (a, b) => a + Math.random() * (b - a);
const dot = (() => { // soft round dot for stars
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

// ---------- read rooms from the HTML ----------
const sections = [...document.querySelectorAll('main > section')];
const exhibits = sections.filter(s => s.classList.contains('exhibit'));
const roomZ = i => -38 - i * SETTINGS.roomSpacing;
const lastZ = roomZ(Math.max(exhibits.length - 1, 0));

// ---------- stars + the Milky Way ----------
{
  const n = SETTINGS.stars, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
  const tilt = new THREE.Matrix4().makeRotationZ(0.5);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const band = i < n * 0.45; // 45% of stars gather in a band, like the Milky Way
    v.set(rand(-160, 160), band ? (Math.random() + Math.random() + Math.random() - 1.5) * 14 : rand(-110, 110), rand(lastZ - 220, -60));
    if (band) v.applyMatrix4(tilt);
    pos.set([v.x, v.y, v.z], i * 3);
    // real star colours: mostly white, some blue-white, some warm
    const k = Math.random();
    c.setRGB(...(k < 0.6 ? [1, 1, 1] : k < 0.8 ? [0.75, 0.84, 1] : [1, 0.86, 0.68])).multiplyScalar(rand(0.35, 1));
    col.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.45, map: dot, vertexColors: true, transparent: true, depthWrite: false })));
}

// ---------- the Moon, seen from the hero ----------
const moon = new THREE.Mesh(new THREE.SphereGeometry(3, 96, 64), moonMaterial());
moon.position.set(-15, 8, -26);
moon.rotation.y = 2.2;
scene.add(moon);

// ---------- the time portal: a quiet ring of light you fly through ----------
const portal = new THREE.Group();
{
  const ringMat = (o) => new THREE.MeshBasicMaterial({ color: 0xf6e7c8, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending });
  portal.add(new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.035, 12, 160), ringMat(0.95)));
  for (let i = 1; i <= 14; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.6 - i * 0.05, 0.012, 8, 120), ringMat(0.35 * (1 - i / 15)));
    ring.position.z = -i * 1.3; portal.add(ring);
  }
}
scene.add(portal);

// =====================================================================
//  3D OBJECTS FOR EACH ROOM  (data-shape="..." in index.html)
//  dna · comet · blackhole · protein · mars · turbine · ocean · city
//  Each builder returns { group, update(time) }.
// =====================================================================
const SHAPES = {
  // DNA double helix, like a lab model
  dna() {
    const group = new THREE.Group();
    const a = mat(0xc8553d, { roughness: 0.35 }), b = mat(0x2f5d8a, { roughness: 0.35 });
    const rung = mat(0xe8e2d6, { roughness: 0.5 });
    const ball = new THREE.SphereGeometry(0.14, 20, 20);
    for (let i = 0; i < 34; i++) {
      const y = (i - 17) * 0.2, ang = i * 0.45;
      const p1 = new THREE.Vector3(Math.cos(ang) * 1.1, y, Math.sin(ang) * 1.1);
      const s1 = new THREE.Mesh(ball, a); s1.position.copy(p1);
      const s2 = new THREE.Mesh(ball, b); s2.position.set(-p1.x, y, -p1.z);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 8), rung);
      bar.position.set(0, y, 0); bar.rotation.z = Math.PI / 2; bar.rotation.y = -ang;
      group.add(s1, s2, bar);
    }
    return { group, update: t => { group.rotation.y = t * 0.5; } };
  },

  // comet 67P: two rocky lobes ("the rubber duck") with a faint dust tail, and tiny Philae
  comet() {
    const group = new THREE.Group(), rock = rockMaterial();
    const body = new THREE.Mesh(lumpyGeometry(1.15, 11, 0.22), rock); body.scale.set(1.25, 0.95, 1);
    const head = new THREE.Mesh(lumpyGeometry(0.8, 4, 0.25), rock); head.position.set(1.05, 1.1, 0.1);
    const spin = new THREE.Group(); spin.add(body, head); spin.position.x = -0.4; group.add(spin);
    const philae = new THREE.Group();
    philae.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.16), mat(0x9aa0a6, { metalness: 0.6, roughness: 0.4 })));
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.01, 0.2), mat(0x1d2a4a, { metalness: 0.4 })); panel.position.y = 0.07; philae.add(panel);
    philae.position.set(0.9, 0.55, 0.85); spin.add(philae);
    const n = 1500, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const d = Math.pow(Math.random(), 1.5) * 4; p.set([-d * 1.2 - 1, rand(-0.5, 0.5) * (0.3 + d * 0.3), rand(-0.5, 0.5) * (0.3 + d * 0.3)], i * 3); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const tail = new THREE.Points(tg, new THREE.PointsMaterial({ size: 0.06, map: dot, color: 0xcfd8e6, transparent: true, opacity: 0.35, depthWrite: false }));
    group.add(tail);
    return { group, update: t => { spin.rotation.y = t * 0.25; spin.rotation.z = 0.3; } };
  },

  // black hole M87*: dark shadow, thin bright ring, glowing disc brighter on one side
  blackhole() {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.SphereGeometry(0.9, 48, 48), new THREE.MeshBasicMaterial({ color: 0x000000 })));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.03, 16, 160), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
    group.add(ring);
    const n = 9000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const r = 1.2 + Math.pow(Math.random(), 1.6) * 2.4, a = rand(0, Math.PI * 2);
      pos.set([Math.cos(a) * r, rand(-0.03, 0.03) * r, Math.sin(a) * r], i * 3);
      const bright = 0.55 + 0.45 * Math.cos(a); // the side coming towards us looks brighter (Doppler effect)
      c.setHSL(0.07, 0.9, 0.25 + 0.45 * bright * (1 - (r - 1.2) / 2.6)); col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const disk = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.04, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    disk.rotation.x = 0.3; group.add(disk);
    return { group, update: t => { disk.rotation.y = t * 0.35; ring.lookAt(camera.position); } };
  },

  // a folded protein, coloured like AlphaFold's confidence scale (dark blue = very sure)
  protein() {
    const group = new THREE.Group();
    const pts = [], v = new THREE.Vector3(), dir = new THREE.Vector3(1, 0, 0);
    let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
    for (let seg = 0; seg < 7; seg++) {
      if (seg % 2 === 0) { // alpha helix: a tight spiral
        const axis = dir.clone(), up = new THREE.Vector3(0, 1, 0).cross(axis).normalize(), side = axis.clone().cross(up);
        for (let k = 0; k < 28; k++) { const a = k * 0.6; pts.push(v.clone().add(up.clone().multiplyScalar(Math.cos(a) * 0.28)).add(side.clone().multiplyScalar(Math.sin(a) * 0.28))); v.add(axis.clone().multiplyScalar(0.06)); }
      } else { // loop: a loose wander, pulled back to the centre
        for (let k = 0; k < 6; k++) { dir.add(new THREE.Vector3(r(), r(), r()).multiplyScalar(1.2)).add(v.clone().multiplyScalar(-0.25)).normalize(); v.add(dir.clone().multiplyScalar(0.35)); pts.push(v.clone()); }
      }
    }
    const center = pts.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(pts.length);
    pts.forEach(p => p.sub(center));
    const curve = new THREE.CatmullRomCurve3(pts), geo = new THREE.TubeGeometry(curve, 600, 0.09, 10);
    const conf = [new THREE.Color(0x0053d6), new THREE.Color(0x65cbf3), new THREE.Color(0xffdb13), new THREE.Color(0xff7d45)];
    const cols = new Float32Array(geo.attributes.position.count * 3), ring = 11;
    for (let i = 0; i < geo.attributes.position.count; i++) {
      const t = Math.floor(i / ring) / 600, q = 0.5 + 0.5 * Math.sin(t * 9);
      const c = q > 0.6 ? conf[0] : q > 0.35 ? conf[1] : q > 0.15 ? conf[2] : conf[3];
      cols.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const tube = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }));
    tube.scale.setScalar(1.1); group.add(tube);
    return { group, update: t => { group.rotation.y = t * 0.3; group.rotation.x = Math.sin(t * 0.2) * 0.3; } };
  },

  // Mars with the little Ingenuity helicopter flying around it
  mars() {
    const group = new THREE.Group();
    const planet = new THREE.Mesh(new THREE.SphereGeometry(1.7, 96, 64), marsMaterial()); group.add(planet);
    const heli = new THREE.Group();
    heli.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.12), mat(0xd9d2c3)));
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16), mat(0x444444)); mast.position.y = 0.12; heli.add(mast);
    const rotors = [0.15, 0.2].map(y => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.005, 0.03), mat(0x333333)); b.position.y = y; heli.add(b); return b; });
    for (const a of [0, 1, 2, 3]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.14), mat(0x888888)); leg.position.set(Math.cos(a * 1.57) * 0.08, -0.1, Math.sin(a * 1.57) * 0.08); leg.rotation.z = Math.cos(a * 1.57) * 0.5; leg.rotation.x = -Math.sin(a * 1.57) * 0.5; heli.add(leg); }
    heli.scale.setScalar(1.6); group.add(heli);
    return {
      group,
      update: t => {
        planet.rotation.y = t * 0.12;
        heli.position.set(Math.cos(t * 0.6) * 2.3, 0.6 + Math.sin(t * 1.2) * 0.15, Math.sin(t * 0.6) * 2.3);
        rotors[0].rotation.y = t * 40; rotors[1].rotation.y = -t * 40;
      },
    };
  },

  // wind turbine and solar panels
  turbine() {
    const group = new THREE.Group();
    const white = mat(0xeeeeea, { roughness: 0.45, metalness: 0.15 });
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.18, 4, 24), white); tower.position.y = -0.6;
    const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.45, 6, 16), white); head.rotation.x = Math.PI / 2; head.position.set(0, 1.45, 0.1);
    const hub = new THREE.Group(); hub.position.set(0, 1.45, 0.5);
    hub.add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 20), white));
    for (let k = 0; k < 3; k++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2, 0.03), white);
      blade.geometry.translate(0, 1, 0); blade.rotation.z = k * (Math.PI * 2 / 3); hub.add(blade);
    }
    const solar = mat(0x1b2a4a, { metalness: 0.6, roughness: 0.25 });
    for (let k = 0; k < 10; k++) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.3), solar);
      const ang = (k / 10) * Math.PI * 2;
      panel.position.set(Math.cos(ang) * 1.4, -2.55, Math.sin(ang) * 1.4); panel.rotation.set(-0.4, -ang, 0);
      group.add(panel);
    }
    group.add(tower, head, hub);
    return { group, update: t => { hub.rotation.z = -t * 1.4; group.rotation.y = Math.sin(t * 0.3) * 0.6; } };
  },

  // a square of sea with waves, and living coral underneath
  ocean() {
    const group = new THREE.Group();
    const geo = new THREE.PlaneGeometry(5, 5, 70, 70); geo.rotateX(-Math.PI / 2);
    const base = geo.attributes.position.array.slice();
    const water = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x1f6f8b, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.82 }));
    water.position.y = 0.6; group.add(water);
    // the water volume, like a slice of sea in an aquarium
    const volume = new THREE.Mesh(new THREE.BoxGeometry(5, 1.7, 5), new THREE.MeshStandardMaterial({ color: 0x2a7f9e, roughness: 0.2, transparent: true, opacity: 0.28, depthWrite: false }));
    volume.position.y = -0.25; group.add(volume);
    const sand = new THREE.Mesh(new THREE.BoxGeometry(5, 0.2, 5), mat(0xd8c49a, { roughness: 1 })); sand.position.y = -1.2; group.add(sand);
    const coralCols = [0xff7f6e, 0xf2a65a, 0xe8648a, 0xf5d6a8, 0x9b6bb3];
    for (let k = 0; k < 16; k++) { // branching coral = a few small cylinders
      const c = new THREE.Group(), m = mat(coralCols[k % coralCols.length], { roughness: 0.8 });
      for (let b = 0; b < 5; b++) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, rand(0.4, 0.9), 6), m); br.rotation.set(rand(-0.6, 0.6), 0, rand(-0.6, 0.6)); br.position.y = 0.25; c.add(br); }
      c.position.set(rand(-2, 2), -1.05, rand(-2, 2)); group.add(c);
    }
    const fish = new THREE.Group();
    for (let k = 0; k < 7; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 6), mat(0xf2c14e)); f.rotation.z = Math.PI / 2; f.position.set(k * 0.18, rand(-0.1, 0.1), rand(-0.1, 0.1)); fish.add(f); }
    group.add(fish);
    group.rotation.x = 0.3;
    return {
      group,
      update: t => {
        const p = geo.attributes.position.array;
        for (let i = 0; i < p.length; i += 3) p[i + 1] = Math.sin(base[i] * 1.6 + t * 1.4) * 0.12 + Math.cos(base[i + 2] * 2 + t) * 0.1;
        geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
        fish.position.set(Math.cos(t * 0.5) * 1.4, -0.3, Math.sin(t * 0.5) * 1.4); fish.rotation.y = -t * 0.5;
        group.rotation.y = t * 0.1;
      },
    };
  },

  // a city of 2046: light stone, glass, gardens on every roof, solar panels
  city() {
    const group = new THREE.Group();
    const ground = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.5, 0.15, 64), mat(0x7d8a6a, { roughness: 1 }));
    ground.position.y = -1.5; group.add(ground);
    const stone = [0xe6dfd2, 0xcfc6b6, 0xb9b1a3, 0xd8cdb8], glass = mat(0x8fb3c9, { metalness: 0.5, roughness: 0.15 });
    for (let k = 0; k < 24; k++) {
      const h = rand(0.4, 2.4), a = rand(0, Math.PI * 2), r = Math.sqrt(Math.random()) * 2;
      const tw = new THREE.Mesh(new THREE.BoxGeometry(0.32, h, 0.32), Math.random() < 0.3 ? glass : mat(stone[k % 4], { roughness: 0.9 }));
      tw.position.set(Math.cos(a) * r, -1.45 + h / 2, Math.sin(a) * r); group.add(tw);
      const roof = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), mat(0x4f7d3a, { roughness: 1 }));
      roof.position.set(tw.position.x, -1.45 + h + 0.03, tw.position.z); roof.scale.y = 0.45; group.add(roof);
    }
    for (let k = 0; k < 14; k++) { // trees in the streets
      const tree = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), mat(0x3f6b2f, { roughness: 1 }));
      const a = rand(0, Math.PI * 2), r = rand(0.5, 2.2); tree.position.set(Math.cos(a) * r, -1.3, Math.sin(a) * r); group.add(tree);
    }
    return { group, update: t => { group.rotation.y = t * 0.15; } };
  },
};
SHAPES.wave = SHAPES.ocean; // old name still works

// pedestal under each object: dark stone with a brass ring, like in a real museum
function pedestal() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 0.5, 64), mat(0x26262c, { roughness: 0.55 }));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.03, 8, 96), mat(0xb08d57, { metalness: 0.9, roughness: 0.3 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.26; g.add(base, rim);
  g.position.y = -3.3;
  return g;
}

// build every room from the HTML
const rooms = exhibits.map((section, i) => {
  const builder = SHAPES[section.dataset.shape] || SHAPES.dna;
  const { group, update } = builder();
  const holder = new THREE.Group();
  holder.add(group);
  if (!['mars', 'comet', 'blackhole'].includes(section.dataset.shape)) holder.add(pedestal()); // things in space float freely
  const side = i % 2 === 0 ? 1 : -1; // text on the left => object on the right
  holder.position.set(side * 3.2, 0.3, roomZ(i));
  scene.add(holder);
  return { holder, update, side, z: roomZ(i) };
});

// the Earth, at the end of the visit
const earth = makeEarth(30);
earth.group.position.set(0, -35, lastZ - 60);
earth.group.rotation.set(-0.75, 2.4, 0.2);
scene.add(earth.group);
earth.materials.forEach(m => { m.transparent = true; });
// the Earth only appears after the last room, so it does not hide the corridor
function earthFade() {
  const f = THREE.MathUtils.clamp((lastZ + 8.5 - camera.position.z) / 12, 0, 1);
  earth.group.visible = f > 0.01;
  earth.materials[0].opacity = f; earth.materials[1].opacity = f; earth.atmo.material.uniforms.fade.value = f;
}

// =====================================================================
//  CAMERA PATH: one stop per section, smooth flight between stops
// =====================================================================
const narrow = () => innerWidth / innerHeight < 0.8;
function stopFor(section) {
  if (section.classList.contains('hero')) return { pos: [0, -0.6, 19], look: [0, -0.6, 0] };
  if (section.classList.contains('finale')) return { pos: [0, 3, lastZ - 12], look: [0, 1, lastZ - 60] };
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

  portal.children.forEach((ring, i) => { ring.rotation.z = t * 0.05 * (i % 2 ? 1 : -1); });
  moon.rotation.y = 2.2 + t * 0.01;
  earthFade(); earth.group.rotation.y = 2.4 + t * 0.008; earth.cloud.rotation.y = t * 0.004;
  rooms.forEach(r => { r.update(t); r.holder.position.y = 0.3 + Math.sin(t * 0.6 + r.z) * 0.08; });

  composer.render();
  if (!window.museumReady) { window.museumReady = true; dispatchEvent(new Event('museum:ready')); }
  requestAnimationFrame(frame);
}
frame();
