/* NAMIB · scène 3D vivante du désert (Three.js)
   Dunes rouges du Namib, soleil qui suit l'heure de la mission, l'explorateur debout sur la crête
   avec son sac de 70 kg, la mule QrX16, le camp (tente, panneaux, éolienne) et la sentinelle CH2019.
   La scène réagit à l'application : tempête de sable, serpent, nuit étoilée, malaise, SOS. */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = document.createElement("canvas");
canvas.id = "scene3d";
document.body.prepend(canvas);

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); }
catch (e) { canvas.remove(); document.body.classList.add("no3d"); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xe8c9a0, 40, 230);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 2500);

/* ---------------- terrain ---------------- */
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y) { let s = 0, a = .5; for (let i = 0; i < 4; i++) { s += a * vnoise(x, y); x *= 2.03; y *= 2.03; a *= .5; } return s; }
function height(x, z) {
  const wx = x + 14 * fbm(x * 0.012, z * 0.012);
  const r = 1 - Math.abs(Math.sin(wx * 0.05 + Math.sin(z * 0.018) * 1.4));
  const crest = Math.pow(r, 2.4) * 10;                 // dunes linéaires (seif), crête aiguë
  const swell = fbm(x * 0.007 + 5, z * 0.007) * 14;
  const far = Math.max(0, -z - 60) * 0.06 * fbm(x * 0.004, z * 0.004); // dunes géantes au loin
  return crest + swell + far * 10 - 8;
}
const T = 420, SEG = innerWidth < 700 ? 150 : 230;
const tg = new THREE.PlaneGeometry(T, T, SEG, SEG);
tg.rotateX(-Math.PI / 2);
const pos = tg.attributes.position, cols = new Float32Array(pos.count * 3);
const cLow = new THREE.Color(0x9e4422), cMid = new THREE.Color(0xc8642e), cHigh = new THREE.Color(0xe89a5a), cPale = new THREE.Color(0xf0c08a), tmp = new THREE.Color();
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), z = pos.getZ(i) - 60, y = height(x, z);
  pos.setY(i, y); pos.setZ(i, z);
  const t = THREE.MathUtils.clamp((y + 8) / 22, 0, 1);
  tmp.copy(cLow).lerp(cMid, Math.min(1, t * 1.6));
  if (t > .55) tmp.lerp(cHigh, (t - .55) / .45);
  tmp.lerp(cPale, Math.max(0, fbm(x * .05, z * .05) - .55) * .8);
  cols.set([tmp.r, tmp.g, tmp.b], i * 3);
}
tg.setAttribute("color", new THREE.BufferAttribute(cols, 3));
tg.computeVertexNormals();
const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0 }));
terrain.receiveShadow = true;
scene.add(terrain);

const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), rayO = new THREE.Vector3();
terrain.updateMatrixWorld();
function groundY(x, z) { rayO.set(x, 200, z); ray.set(rayO, down); const h = ray.intersectObject(terrain, false)[0]; return h ? h.point.y : height(x, z); }
// the explorer stands on the highest crest near the origin
let ex = 0, best = -1e9;
for (let x = -24; x <= 24; x += .2) { const h = groundY(x, 0); if (h > best) { best = h; ex = x; } }
const EXP = new THREE.Vector3(ex, groundY(ex, 0), 0);
const onGround = (x, z, lift = 0) => new THREE.Vector3(x, groundY(x, z) + lift, z);

/* ---------------- sky ---------------- */
const skyU = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uDay: { value: 1 }, uDusk: { value: 0 }, uStorm: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `
    uniform vec3 uSun; uniform float uDay, uDusk, uStorm; varying vec3 vDir;
    void main(){
      vec3 d = normalize(vDir); float h = d.y;
      vec3 dayTop = vec3(.015,.11,.48), dayHor = vec3(.80,.62,.44);
      vec3 duskTop = vec3(.16,.16,.36), duskHor = vec3(1.,.45,.18);
      vec3 nTop = vec3(.003,.006,.02), nHor = vec3(.03,.035,.07);
      vec3 top = mix(nTop, mix(dayTop, duskTop, uDusk), uDay);
      vec3 hor = mix(nHor, mix(dayHor, duskHor, uDusk), uDay);
      vec3 col = mix(hor, top, pow(clamp(h * 2.4, 0., 1.), .7));
      if (h < 0.) col = hor * .85;
      float s = max(dot(d, normalize(uSun)), 0.);
      vec3 sunC = mix(vec3(1.,.93,.8), vec3(1.,.52,.22), uDusk);
      col += sunC * (pow(s, 1800.) * 30. + pow(s, 90.) * .9 + pow(s, 7.) * .25) * smoothstep(-.1,.05,uSun.y);
      float m = max(dot(d, -normalize(uSun)), 0.);
      col += vec3(.85,.9,1.) * (pow(m, 4000.) * 6. + pow(m, 200.) * .06) * (1. - uDay);
      col = mix(col, vec3(.72,.45,.24) * (.35 + .65*uDay), uStorm * .8);
      gl_FragColor = vec4(col, 1.);
    }`
}));
scene.add(sky);

const starG = new THREE.BufferGeometry(), sp = [];
for (let i = 0; i < 2200; i++) {
  const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
  if (u < .02) continue; sp.push(r * Math.cos(th) * 1000, u * 1000, r * Math.sin(th) * 1000);
}
starG.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
const stars = new THREE.Points(starG, new THREE.PointsMaterial({ color: 0xfff6e8, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
scene.add(stars);

/* ---------------- light ---------------- */
const sun = new THREE.DirectionalLight(0xffe6c0, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 140 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = .04;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0x9ec3ea, 0xb86a3a, .6);
scene.add(hemi);

/* ---------------- materials ---------------- */
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o });
const mat = {
  shirt: M(0xe9dcc1), pants: M(0x8a7550), boot: M(0x4a3222), skin: M(0xa36a43), hat: M(0xd7c399),
  pack: M(0xb8401c), roll: M(0x2f4e6d), scarf: M(0xf3efe4, { side: THREE.DoubleSide }), stick: M(0x6b4a2b),
  robot: M(0xd9cfb6, { roughness: .6, metalness: .2 }), dark: M(0x2a2420), panel: M(0x1b2f4a, { roughness: .3, metalness: .5 }),
  tent: M(0xd4692a), pole: M(0xcfc8bc, { metalness: .4, roughness: .5 }),
};
const add = (parent, geo, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; parent.add(o); return o; };

/* ---------------- explorer ---------------- */
const explorer = new THREE.Group();
const body = new THREE.Group(); explorer.add(body);
for (const s of [-1, 1]) {
  add(body, new THREE.CylinderGeometry(.075, .085, .86, 10), mat.pants, s * .11, .47, 0);
  add(body, new THREE.BoxGeometry(.13, .1, .27), mat.boot, s * .11, .05, .04);
}
add(body, new THREE.BoxGeometry(.32, .16, .2), mat.pants, 0, .93, 0);
const torso = add(body, new THREE.CapsuleGeometry(.17, .36, 6, 12), mat.shirt, 0, 1.23, 0); torso.scale.z = .78;
const head = new THREE.Group(); head.position.set(0, 1.6, 0); body.add(head);
add(head, new THREE.SphereGeometry(.11, 16, 12), mat.skin, 0, .02, 0);
add(head, new THREE.CylinderGeometry(.25, .25, .018, 28), mat.hat, 0, .1, 0);
add(head, new THREE.CylinderGeometry(.11, .125, .12, 18), mat.hat, 0, .16, 0);
add(head, new THREE.TorusGeometry(.12, .018, 8, 20), mat.scarf, 0, -.08, 0).rotation.x = Math.PI / 2;
const armL = add(body, new THREE.CapsuleGeometry(.05, .5, 4, 8), mat.shirt, -.24, 1.18, 0); armL.rotation.z = .12;
const armR = new THREE.Group(); armR.position.set(.24, 1.42, 0); body.add(armR);
add(armR, new THREE.CapsuleGeometry(.05, .5, 4, 8), mat.shirt, 0, -.26, 0);
armR.rotation.x = -.55;
const stick = add(body, new THREE.CylinderGeometry(.016, .02, 1.7, 6), mat.stick, .3, .85, .38); stick.rotation.x = .1;
add(body, new THREE.BoxGeometry(.44, .66, .3), mat.pack, 0, 1.22, -.25);
add(body, new THREE.BoxGeometry(.36, .22, .12), mat.pack, 0, .98, -.42);
const roll = add(body, new THREE.CylinderGeometry(.1, .1, .54, 14), mat.roll, 0, 1.62, -.25); roll.rotation.z = Math.PI / 2;
add(body, new THREE.CylinderGeometry(.045, .045, .22, 10), mat.pole, .27, 1.05, -.25);
const scarfGeo = new THREE.PlaneGeometry(.12, .6, 1, 12); scarfGeo.translate(0, -.3, 0);
const scarfBase = scarfGeo.attributes.position.array.slice();
const scarf = add(body, scarfGeo, mat.scarf, 0, 1.56, -.1);
explorer.position.copy(EXP);
explorer.rotation.y = Math.PI + .95;
scene.add(explorer);

/* ---------------- QrX16 ---------------- */
const mule = new THREE.Group();
add(mule, new THREE.BoxGeometry(1.2, .42, .76), mat.robot, 0, .5, 0);
add(mule, new THREE.BoxGeometry(1.1, .03, .7), mat.panel, 0, .73, 0);
add(mule, new THREE.BoxGeometry(.4, .26, .5), mat.robot, -.32, .88, 0);
add(mule, new THREE.BoxGeometry(.22, .18, .66), mat.dark, .5, .5, 0);
const wheels = [];
for (const sx of [-.42, .42]) for (const sz of [-.43, .43]) { const w = add(mule, new THREE.CylinderGeometry(.24, .24, .17, 18), mat.dark, sx, .24, sz); w.rotation.x = Math.PI / 2; wheels.push(w); }
add(mule, new THREE.CylinderGeometry(.012, .012, .7, 6), mat.pole, .45, 1.05, .25);
const beacon = add(mule, new THREE.SphereGeometry(.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0x8be37a }), .45, 1.42, .25, false);
let mx = EXP.x, mb = -1e9;
for (let x = EXP.x - 6; x <= EXP.x + 6; x += .1) { const h = groundY(x, 2.6); if (h > mb) { mb = h; mx = x; } }
const muleHome = onGround(mx + .9, 2.6);
mule.position.copy(muleHome);
scene.add(mule);

/* ---------------- camp ---------------- */
const CAMP = onGround(EXP.x - 16, -20);
const camp = new THREE.Group(); camp.position.copy(CAMP); scene.add(camp);
const tent = add(camp, new THREE.ConeGeometry(1.5, 1.7, 4), mat.tent, 0, .85, 0); tent.rotation.y = Math.PI / 4;
for (let i = 0; i < 3; i++) { const p = add(camp, new THREE.BoxGeometry(1.3, .05, .8), mat.panel, 3 + i * 1.5, .7, 1.2); p.rotation.x = -.55; add(camp, new THREE.CylinderGeometry(.03, .03, .7, 6), mat.pole, 3 + i * 1.5, .35, 1.2); }
add(camp, new THREE.CylinderGeometry(.06, .08, 5.5, 8), mat.pole, -3, 2.75, -1);
const rotor = new THREE.Group(); rotor.position.set(-3, 5.5, -.85); camp.add(rotor);
add(rotor, new THREE.SphereGeometry(.12, 10, 8), mat.pole);
for (let i = 0; i < 3; i++) { const b = add(rotor, new THREE.BoxGeometry(.1, 1.5, .02), mat.pole, 0, .75, 0); const g = new THREE.Group(); g.add(b); g.rotation.z = i * Math.PI * 2 / 3; rotor.add(g); }
const tentLight = new THREE.PointLight(0xffa04a, 0, 14, 1.6); tentLight.position.set(0, .8, 1.2); camp.add(tentLight);
const tentGlow = add(camp, new THREE.SphereGeometry(.08, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc070 }), 0, .5, 1.1, false);
const sentinel = new THREE.Group();
add(sentinel, new THREE.SphereGeometry(.32, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat.robot);
add(sentinel, new THREE.CylinderGeometry(.02, .02, .4, 6), mat.pole, 0, .45, 0);
const eye = add(sentinel, new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0x8be37a }), 0, .66, 0, false);
scene.add(sentinel);

/* ---------------- snake ---------------- */
const snake = new THREE.Group(); const segs = [];
const snakeMats = [M(0x3a2414), M(0xd8b27a)];
const crestTab = [];
for (let z = -6; z <= 8; z += .1) { let bx = EXP.x, bh = -1e9; for (let x = EXP.x - 5; x <= EXP.x + 5; x += .05) { const h = height(x, z); if (h > bh) { bh = h; bx = x; } } crestTab.push(bx); }
const crestX = z => crestTab[Math.max(0, Math.min(crestTab.length - 1, Math.round((z + 6) * 10)))];
for (let i = 0; i < 26; i++) { const s = add(snake, new THREE.SphereGeometry(.1 * (1 - i / 34), 8, 6), snakeMats[i % 3 === 0 ? 0 : 1]); segs.push(s); }
const ring = new THREE.Mesh(new THREE.RingGeometry(.95, 1.08, 48), new THREE.MeshBasicMaterial({ color: 0xff4a2a, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }));
snake.add(ring);
snake.visible = false; scene.add(snake);

/* ---------------- blowing sand ---------------- */
const NS = 1600, sandPos = new Float32Array(NS * 3);
for (let i = 0; i < NS; i++) sandPos.set([EXP.x + (Math.random() - .5) * 60, EXP.y - 2 + Math.random() * 9, (Math.random() - .5) * 50], i * 3);
const sandG = new THREE.BufferGeometry(); sandG.setAttribute("position", new THREE.BufferAttribute(sandPos, 3));
const sandM = new THREE.PointsMaterial({ color: 0xf2c48c, size: .07, transparent: true, opacity: .3, depthWrite: false });
const sand = new THREE.Points(sandG, sandM); scene.add(sand);

/* ---------------- post: heat haze + grade ---------------- */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const haze = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uHeat: { value: .6 }, uStorm: { value: 0 }, uHorizon: { value: .5 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uHeat, uStorm, uHorizon; varying vec2 vUv;
    void main(){
      float band = smoothstep(.06, 0., abs(vUv.y - uHorizon - .01));
      float o = (sin(vUv.y * 300. + uTime * 5.) * .0008 + sin(vUv.x * 50. + uTime * 2.3) * .0004) * uHeat * band;
      vec4 c = texture2D(tDiffuse, vUv + vec2(o, o * .6));
      c.rgb = mix(c.rgb, vec3(.62,.38,.2), uStorm * .45 * (.6 + .4 * sin(vUv.x * 6. + uTime * 3.)));
      float v = length((vUv - .5) * vec2(1.2, 1.));
      c.rgb *= 1. - .28 * smoothstep(.35, .9, v);
      gl_FragColor = c;
    }`
});
composer.addPass(haze);
composer.addPass(new OutputPass());

/* ---------------- state from the app ---------------- */
const st = { hour: 16.8, wind: 18, storm: 0, snake: false, sos: false, faint: false, qMode: "follow", heat: .7 };
const cur = { storm: 0, wind: 18, lie: 0 };
window.NamibScene = { st, update(o) { Object.assign(st, o); } };

/* ---------------- framing ---------------- */
let W = 0, H = 0, mouse = { x: 0, y: 0 };
const hero = () => document.getElementById("hero");
function resize() {
  W = innerWidth; H = innerHeight;
  renderer.setSize(W, H, false); composer.setSize(W, H);
  camera.aspect = W / H; camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();
addEventListener("pointermove", e => { mouse.x = e.clientX / W - .5; mouse.y = e.clientY / H - .5; }, { passive: true });
function anchor() {
  if (W >= 980) return { sx: .5, sy: .62 };
  const h = hero(), screen = h && h.closest(".screen");
  if (h && screen && screen.classList.contains("active")) {
    const r = h.getBoundingClientRect();
    return { sx: (r.left + r.width / 2) / W, sy: THREE.MathUtils.clamp((r.top + r.height * .6) / H, -.3, 1.3) };
  }
  return { sx: .5, sy: .25 };
}

/* ---------------- loop ---------------- */
const clock = new THREE.Clock();
const sunDir = new THREE.Vector3(), v3 = new THREE.Vector3(), skyHor = new THREE.Color(), skyTop = new THREE.Color();
let muleTarget = muleHome.clone(), wheelSpin = 0, snakeT = 0, visible = true;
document.addEventListener("visibilitychange", () => { visible = !document.hidden; });

function frame() {
  requestAnimationFrame(frame);
  if (!visible) return;
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;

  // sun from mission hour (lever à l'est = +x, coucher à l'ouest = -x)
  const a = (st.hour - 6.2) / 13 * Math.PI;
  sunDir.set(Math.cos(a) * .9, Math.sin(a), -.5).normalize();
  const day = THREE.MathUtils.smoothstep(sunDir.y, -.14, .12);
  const dusk = (1 - THREE.MathUtils.smoothstep(sunDir.y, .04, .42)) * day;
  cur.storm += (st.storm - cur.storm) * .02;
  cur.wind += (st.wind - cur.wind) * .03;
  skyU.uSun.value.copy(sunDir); skyU.uDay.value = day; skyU.uDusk.value = dusk; skyU.uStorm.value = cur.storm;

  skyHor.setRGB(.80, .62, .44).lerp(new THREE.Color(1, .45, .18), dusk);
  skyHor.lerp(new THREE.Color(.03, .035, .07), 1 - day).lerp(new THREE.Color(.72, .45, .24).multiplyScalar(.35 + .65 * day), cur.storm * .8);
  scene.fog.color.copy(skyHor);
  scene.fog.near = 40 - cur.storm * 34; scene.fog.far = 230 - cur.storm * 190;

  const moon = 1 - day;
  sun.position.copy(EXP).addScaledVector(sunDir.y > -.05 ? sunDir : v3.copy(sunDir).negate(), 60);
  sun.target.position.copy(EXP);
  sun.color.setRGB(1, .9, .75).lerp(new THREE.Color(1, .55, .28), dusk).lerp(new THREE.Color(.55, .65, .95), moon);
  sun.intensity = (3.2 * day + .7 * moon) * (1 - cur.storm * .6);
  hemi.intensity = .4 + .45 * day;
  hemi.color.setRGB(.62, .76, .92).lerp(new THREE.Color(.2, .25, .45), moon);
  stars.material.opacity = Math.max(0, 1 - day * 1.6) * (1 - cur.storm);
  tentLight.intensity = moon * 6; tentGlow.visible = moon > .3;
  renderer.toneMappingExposure = 1.05 + moon * .5;

  // explorer: breathing, looking around, scarf in the wind, collapse when unwell
  const down = st.faint || st.sos ? 1 : 0;
  cur.lie += (down - cur.lie) * .03;
  if (!reduce) {
    torso.scale.y = 1 + Math.sin(t * 1.6) * .015;
    head.rotation.y = Math.sin(t * .35) * .5 * (1 - cur.lie);
    head.rotation.x = Math.sin(t * .23) * .06;
  }
  body.rotation.x = -cur.lie * 1.35; body.position.y = cur.lie * .25; body.position.z = cur.lie * .3;
  const sArr = scarfGeo.attributes.position.array, wf = .15 + cur.wind / 40;
  for (let i = 0; i < sArr.length; i += 3) {
    const y = scarfBase[i + 1], k = -y / .6;
    sArr[i] = scarfBase[i] + Math.sin(t * (4 + wf * 3) + k * 6) * .06 * k * wf;
    sArr[i + 2] = scarfBase[i + 2] - k * k * .35 * Math.min(wf, 1.4) * (reduce ? .5 : 1);
  }
  scarfGeo.attributes.position.needsUpdate = true;

  // QrX16
  const exFront = onGround(EXP.x + 1.2, 1.1);
  muleTarget = st.sos || st.qMode === "come" ? exFront : st.qMode === "camp" || st.qMode === "idle" ? onGround(CAMP.x + 2.5, CAMP.z + 3) : st.qMode === "heli" ? onGround(EXP.x + 30, -30) : muleHome;
  v3.subVectors(muleTarget, mule.position); v3.y = 0;
  const dist = v3.length();
  if (dist > .15) {
    const step = Math.min(dist, dt * 2.2); v3.normalize();
    mule.position.x += v3.x * step; mule.position.z += v3.z * step;
    mule.rotation.y = Math.atan2(-v3.z, v3.x);
    wheelSpin += step / .24;
  }
  mule.position.y = groundY(mule.position.x, mule.position.z);
  wheels.forEach(w => { w.rotation.y = -wheelSpin; });
  const sosBlink = st.sos && Math.sin(t * 10) > 0;
  beacon.material.color.setHex(st.sos ? (sosBlink ? 0xff3b1f : 0x501008) : (Math.sin(t * 3) > .6 ? 0x8be37a : 0x24401e));

  // camp life
  rotor.rotation.z -= dt * (cur.wind / 6) * (cur.storm > .6 ? .2 : 1);
  const ang = t * .25;
  sentinel.position.copy(onGround(CAMP.x + Math.cos(ang) * 5, CAMP.z + Math.sin(ang) * 5));
  sentinel.rotation.y = -ang;
  eye.material.color.setHex(st.snake ? (Math.sin(t * 12) > 0 ? 0xff3b1f : 0x501008) : 0x8be37a);

  // snake slithering past the explorer
  snake.visible = !!st.snake;
  if (st.snake) {
    snakeT += dt;
    const zHead = -4.5 + (snakeT * .25 % 3.2);
    segs.forEach((s, i) => {
      const z = zHead + i * .11, x = crestX(z) + Math.sin(snakeT * 5 - i * .5) * .18;
      s.position.set(x, groundY(x, z) + .07, z);
    });
    ring.position.copy(segs[6].position); ring.position.y += .2; ring.lookAt(camera.position); ring.scale.setScalar(.8 + .25 * Math.sin(t * 6));
    ring.material.opacity = .45 + .4 * Math.sin(t * 6);
  } else snakeT = 0;

  // blowing sand (vent d'est : vers -x)
  const sp2 = sandG.attributes.position.array, speed = (cur.wind / 3.6) * dt * 1.2;
  for (let i = 0; i < sp2.length; i += 3) {
    sp2[i] -= speed * (.6 + (i % 7) / 7);
    sp2[i + 1] += Math.sin(t * 2 + i) * .004;
    if (sp2[i] < EXP.x - 30) { sp2[i] = EXP.x + 30; sp2[i + 1] = EXP.y - 2 + Math.random() * (2 + cur.storm * 8); }
  }
  sandG.attributes.position.needsUpdate = true;
  sandM.opacity = THREE.MathUtils.clamp(cur.wind / 70, .1, .95) * (.4 + day * .6);
  sandM.size = .05 + cur.storm * .1;

  // camera: slow drift around the explorer + pointer parallax, framed into the app's hero window
  const drift = reduce ? 0 : Math.sin(t * .05) * .18;
  const camAng = .35 + drift + mouse.x * .12;
  const CD = W >= 980 ? 17 : 21;
  camera.position.set(EXP.x + Math.sin(camAng) * CD, EXP.y + 2.6 - mouse.y * .8, Math.cos(camAng) * CD);
  camera.lookAt(EXP.x, EXP.y + 1.3, 0);
  const { sx, sy } = anchor();
  camera.setViewOffset(W, H, (.5 - sx) * W, (.5 - sy) * H, W, H);

  // horizon height on screen for the heat haze band
  v3.set(camera.position.x - Math.sin(camAng) * 300, 0, camera.position.z - Math.cos(camAng) * 300).project(camera);
  haze.uniforms.uHorizon.value = THREE.MathUtils.clamp(v3.y * .5 + .5, 0, 1);
  haze.uniforms.uTime.value = t;
  haze.uniforms.uHeat.value = reduce ? 0 : st.heat * day;
  haze.uniforms.uStorm.value = cur.storm;

  composer.render();
  document.body.classList.toggle("is-night", day < .35);
}
frame();
document.body.classList.add("has3d");
