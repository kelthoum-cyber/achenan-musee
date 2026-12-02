// =====================================================================
//  Realistic planets, drawn by code (no image files needed).
//  Each function paints a texture with "noise" (natural-looking randomness)
//  wrapped around a sphere, so there is no seam.
// =====================================================================
import * as THREE from 'three';

// ---------- 3D value noise + fbm ----------
function makeNoise(seed = 1) {
  const p = new Uint8Array(512);
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const vals = new Float32Array(256).map(() => rnd());
  const fade = t => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const h = (x, y, z) => vals[p[p[p[x & 255] + (y & 255)] + (z & 255)]];
  function noise(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const u = fade(x - X), v = fade(y - Y), w = fade(z - Z);
    return lerp(
      lerp(lerp(h(X, Y, Z), h(X + 1, Y, Z), u), lerp(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v),
      lerp(lerp(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), lerp(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v), w);
  }
  return (x, y, z, oct = 5) => {
    let a = 0.5, f = 1, sum = 0, norm = 0;
    for (let i = 0; i < oct; i++) { sum += a * noise(x * f, y * f, z * f); norm += a; a *= 0.5; f *= 2.03; }
    return sum / norm;
  };
}

// paint an equirectangular texture: fn(x, y, z, lat) -> [r, g, b, a]
function sphereTexture(w, h, fn) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
  for (let j = 0; j < h; j++) {
    const lat = Math.PI * (0.5 - j / h), cl = Math.cos(lat), y = Math.sin(lat);
    for (let i = 0; i < w; i++) {
      const lon = 2 * Math.PI * (i / w);
      const [r, g, b, a = 255] = fn(cl * Math.cos(lon), y, cl * Math.sin(lon), lat);
      const k = (j * w + i) * 4; d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));
const tex = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const smallScreen = () => Math.min(screen.width, screen.height) < 700;

// ---------- the Moon: grey, dark "seas", craters ----------
export function moonMaterial() {
  const n = makeNoise(7), n2 = makeNoise(13);
  const W = smallScreen() ? 512 : 1024, H = W / 2;
  const cv = sphereTexture(W, H, (x, y, z) => {
    const base = 0.5 + (n(x * 3, y * 3, z * 3) - 0.5) * 0.5;
    const mare = n2(x * 1.6, y * 1.6, z * 1.6) > 0.56 ? 0.62 : 1;
    const v = Math.round(255 * base * mare * 0.95);
    return [v, v * 0.98, v * 0.94];
  });
  // craters: dark floor, bright rim
  const ctx = cv.getContext('2d');
  let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) {
    const cx = r() * W, cy = H * 0.1 + r() * H * 0.8, rad = Math.pow(r(), 3) * W * 0.03 + 1.5;
    ctx.beginPath(); ctx.ellipse(cx, cy, rad, rad * 0.9, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(40,38,36,${0.18 + r() * 0.2})`; ctx.fill();
    ctx.lineWidth = Math.max(1, rad * 0.18); ctx.strokeStyle = `rgba(235,230,220,${0.25 + r() * 0.25})`; ctx.stroke();
  }
  const t = tex(cv);
  return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.04, roughness: 1, metalness: 0 });
}

// ---------- the Earth: oceans, continents, ice, clouds, blue atmosphere ----------
export function makeEarth(radius) {
  const n = makeNoise(21), nd = makeNoise(5), nc = makeNoise(42);
  const W = smallScreen() ? 768 : 1536, H = W / 2;
  const deep = [12, 34, 78], shallow = [28, 92, 140], forest = [38, 74, 36], grass = [92, 112, 52], desert = [176, 146, 96], rock = [110, 96, 82], ice = [236, 240, 244];
  const cv = sphereTexture(W, H, (x, y, z, lat) => {
    const e = n(x * 1.8, y * 1.8, z * 1.8, 6);
    const pole = Math.abs(lat) / (Math.PI / 2);
    const iceK = (pole - (0.87 + (e - 0.5) * 0.25)) * 14;
    if (e < 0.53) return mix(mix(deep, shallow, (e - 0.42) / 0.11), ice, iceK);
    const dry = nd(x * 2.5, y * 2.5, z * 2.5) + (1 - Math.abs(Math.abs(lat) - 0.4) * 2.2) * 0.15;
    let c = dry > 0.58 ? mix(grass, desert, (dry - 0.58) * 6) : mix(forest, grass, (dry - 0.4) * 5);
    if (e > 0.68) c = mix(c, rock, (e - 0.68) * 6);
    if (pole > 0.75) c = mix(c, ice, (pole - 0.75) * 6);
    return mix(c, ice, iceK);
  });
  const clouds = sphereTexture(W / 2, H / 2, (x, y, z) => {
    const c = nc(x * 2.6 + 3, y * 5.2, z * 2.6, 6);
    const a = Math.max(0, Math.min(1, (c - 0.5) * 3.2));
    return [255, 255, 255, Math.round(a * 235)];
  });
  const group = new THREE.Group();
  const surface = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 96),
    new THREE.MeshStandardMaterial({ map: tex(cv), roughness: 0.8, metalness: 0 }));
  const cloud = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.012, 128, 96),
    new THREE.MeshStandardMaterial({ map: tex(clouds), transparent: true, depthWrite: false, roughness: 1 }));
  // thin blue atmosphere on the edge
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.04, 96, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    uniforms: { fade: { value: 1 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform float fade; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.5); gl_FragColor = vec4(vec3(0.35,0.6,1.0) * f * 1.4, f * fade); }',
  }));
  group.add(surface, cloud, atmo);
  return { group, cloud, atmo, materials: [surface.material, cloud.material] };
}

// ---------- Mars: rust, dark plains, white polar caps ----------
export function marsMaterial() {
  const n = makeNoise(77), n2 = makeNoise(9);
  const W = smallScreen() ? 512 : 1024, H = W / 2;
  const light = [214, 128, 78], mid = [176, 88, 50], dark = [96, 52, 36], cap = [240, 236, 228];
  const cv = sphereTexture(W, H, (x, y, z, lat) => {
    const e = n(x * 2.2, y * 2.2, z * 2.2, 6), d = n2(x * 1.4, y * 1.4, z * 1.4);
    let c = mix(mid, light, (e - 0.4) * 3);
    if (d > 0.56) c = mix(c, dark, (d - 0.56) * 5);
    if (Math.abs(lat) > 1.32 + (e - 0.5) * 0.3) c = cap;
    return c;
  });
  const t = tex(cv);
  return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.03, roughness: 1 });
}

// ---------- rocky material for the comet ----------
export function rockMaterial() {
  const n = makeNoise(3);
  const cv = sphereTexture(512, 256, (x, y, z) => { const v = 40 + n(x * 6, y * 6, z * 6, 6) * 70; return [v, v * 0.97, v * 0.93]; });
  const t = tex(cv);
  return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.08, roughness: 1 });
}

// bumpy rock: a sphere pushed in and out by noise
export function lumpyGeometry(radius, seed, amount = 0.25, detail = 5) {
  const n = makeNoise(seed), g = new THREE.IcosahedronGeometry(radius, detail), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const k = v.clone().normalize();
    v.multiplyScalar(1 + (n(k.x * 2 + 5, k.y * 2, k.z * 2, 4) - 0.5) * amount * 2);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
