// =====================================================================
//  Casse-Oubli · 3D brick-breaker for the "Casse-site" défi
//  Easy things to change: SETTINGS, MEMORIES and LEVELS below.
// =====================================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const SETTINGS = {
  ballSpeed: 13,     // starting speed of the ball
  speedUp: 1.015,    // the ball gets a little faster after each brick
  lives: 3,
  paddleWidth: 3.2,
};

// Souvenirs hidden in golden bricks (edit freely)
const MEMORIES = [
  { y: 2012, t: 'Les ciseaux génétiques CRISPR', r: 'Santé' },
  { y: 2014, t: 'Philae se pose sur une comète', r: 'Espace' },
  { y: 2015, t: "L'Accord de Paris sur le climat", r: 'Climat' },
  { y: 2016, t: 'AlphaGo bat un champion de go', r: 'Intelligence artificielle' },
  { y: 2019, t: "La première photo d'un trou noir", r: 'Espace' },
  { y: 2020, t: 'Les vaccins à ARN messager', r: 'Santé' },
  { y: 2021, t: 'Un hélicoptère vole sur Mars', r: 'Espace' },
  { y: 2022, t: "L'étincelle de la fusion nucléaire", r: 'Énergie' },
  { y: 2034, t: 'Le retour des coraux', r: 'Souvenir du futur' },
  { y: 2046, t: 'La ville qui respire', r: 'Souvenir du futur' },
];

// Levels: one string per row. # = normal brick, = = strong brick (2 hits), * = golden brick, . = empty
const LEVELS = [
  [
    '..********..',
    '############',
    '#=##*##*##=#',
    '############',
    '..########..',
  ],
  [
    '*=========.*',
    '.##########.',
    '##*##==##*##',
    '.##########.',
    '=====**=====',
    '..########..',
  ],
];

// ---------------------------------------------------------------------
const $ = id => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
{
  const cv = document.createElement('canvas'); cv.width = 2; cv.height = 256;
  const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#0E1830'); gr.addColorStop(1, '#2E2342');
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; scene.background = tex;
}
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 300);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.4, 0.82));
composer.addPass(new OutputPass());

scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2e2342, 1.5));
const light = new THREE.PointLight(0xfff1dc, 140, 80); light.position.set(0, -6, 14); scene.add(light);

const MOON = 0xE3A72F, FUTURE = 0xF3EDE2; // ochre and paper white
const glow = (c, i = 1.2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i * 0.3, roughness: 0.6, metalness: 0.05 });

// play field: x from -W to W, y from -H to H
const W = 8, H = 10;

// stars
{
  const n = 2500, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) p.set([(Math.random() - .5) * 140, (Math.random() - .5) * 100, -10 - Math.random() * 60], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.15, color: 0xF3E6CF, transparent: true, opacity: .7 })));
}

// frame of the field (glowing walls)
{
  const mat = glow(FUTURE, 1.5);
  const side = new THREE.BoxGeometry(0.15, 2 * H + 0.3, 0.4);
  const l = new THREE.Mesh(side, mat); l.position.x = -W - 0.1;
  const r = l.clone(); r.position.x = W + 0.1;
  const top = new THREE.Mesh(new THREE.BoxGeometry(2 * W + 0.35, 0.15, 0.4), mat); top.position.y = H + 0.1;
  scene.add(l, r, top);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, 2 * H), new THREE.MeshStandardMaterial({ color: 0x1a2038, roughness: .95 }));
  floor.position.z = -0.6; scene.add(floor);
  const grid = new THREE.GridHelper(2 * H, 20, 0x3a3550, 0x2a2a44); grid.rotation.x = Math.PI / 2; grid.position.z = -0.58;
  grid.scale.x = W / H; scene.add(grid);
}

// paddle, ball
const paddle = new THREE.Mesh(new THREE.BoxGeometry(SETTINGS.paddleWidth, 0.35, 0.6), glow(MOON, 1.4));
paddle.position.y = -H + 1; scene.add(paddle);
const ballGeo = new THREE.SphereGeometry(0.28, 24, 24);
let balls = [];
function makeBall(x, y, vx, vy) {
  const m = new THREE.Mesh(ballGeo, glow(0xffffff, 4));
  m.position.set(x, y, 0); scene.add(m);
  const b = { m, vx, vy, stuck: false }; balls.push(b); return b;
}

// bricks
const brickGeo = new THREE.BoxGeometry(1, 1, 1);
const COLORS = [0x3C64C8, 0x3F9C7E, 0xD9822B, 0x6B4C9A, 0x2F7FA8, 0xC9573F]; // real pigments
let bricks = [];
function buildLevel(idx) {
  bricks.forEach(b => scene.remove(b.m)); bricks = [];
  const rows = LEVELS[idx % LEVELS.length], cols = rows[0].length;
  const bw = (2 * W - 0.4) / cols, bh = 0.7;
  rows.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '.') return;
    const gold = ch === '*', strong = ch === '=';
    const mat = gold ? glow(MOON, 1.0) : strong ? glow(0xE0533D, 0.45) : glow(COLORS[r % COLORS.length], 0.35);
    const m = new THREE.Mesh(brickGeo, mat);
    m.scale.set(bw - 0.12, bh - 0.12, 0.7);
    const x = -W + 0.2 + bw * (c + 0.5), y = H - 1.4 - r * bh;
    m.position.set(x, y + 12, 0); // starts above, falls into place
    m.userData.targetY = y; m.userData.delay = (r * cols + c) * 0.012;
    scene.add(m);
    bricks.push({ m, x, y, w: bw - 0.12, h: bh - 0.12, hp: strong ? 2 : 1, gold });
  }));
}

// shards when a brick breaks
const shards = [];
const shardGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
function explode(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(shardGeo, glow(color, 2));
    m.position.set(x, y, 0);
    const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 6;
    shards.push({ m, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 2 + Math.random() * 8, life: 1.2 });
    scene.add(m);
  }
}

// tiny sound effects, generated (no files)
let audio;
let muted = false;
function beep(freq = 440, dur = 0.06, type = 'square', vol = 0.05) {
  if (!audio || muted) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.value = freq; g.gain.value = vol;
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
  o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
}

// ---------------------------------------------------------------------
//  Game state
// ---------------------------------------------------------------------
// autopilot: open casse.html#demo and the game plays itself (for videos and screens)
const autopilot = location.hash === '#demo';
const state = { score: 0, lives: SETTINGS.lives, level: 0, running: false, saved: [], shake: 0 };
let memIndex = 0, memTimer;

function updateHud() {
  $('score').textContent = state.score; $('lives').textContent = state.lives;
  $('level').textContent = state.level + 1; $('mem').textContent = state.saved.length;
}
function resetBall() {
  balls.forEach(b => scene.remove(b.m)); balls = [];
  const b = makeBall(paddle.position.x, paddle.position.y + 0.6, 0, 0); b.stuck = true;
}
function launch() {
  balls.forEach(b => {
    if (!b.stuck) return;
    const a = (Math.random() * 0.6 - 0.3);
    b.vx = Math.sin(a) * SETTINGS.ballSpeed; b.vy = Math.cos(a) * SETTINGS.ballSpeed; b.stuck = false;
  });
}
function startGame() {
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  Object.assign(state, { score: 0, lives: SETTINGS.lives, level: 0, running: true, saved: [] });
  memIndex = 0;
  buildLevel(0); resetBall(); updateHud();
  $('startScreen').hidden = true; $('endScreen').hidden = true;
}
function showMemory() {
  const mem = MEMORIES[memIndex++ % MEMORIES.length];
  state.saved.push(mem);
  $('memRoom').textContent = 'Souvenir sauvé · ' + mem.r; $('memYear').textContent = mem.y; $('memTitle').textContent = mem.t;
  const box = $('memory'); box.hidden = true; void box.offsetWidth; box.hidden = false;
  clearTimeout(memTimer); memTimer = setTimeout(() => { box.hidden = true; }, 2800);
}
function endGame(won) {
  state.running = false;
  document.dispatchEvent(new CustomEvent(won ? 'casse:won' : 'casse:over'));
  $('endEyebrow').textContent = won ? 'Victoire' : 'Fin de partie';
  $('endTitle').textContent = won ? 'Le musée est sauvé' : "L'oubli a gagné";
  $('endText').textContent = won
    ? `Score ${state.score}. Vous avez brisé tous les murs et sauvé ${state.saved.length} souvenirs du futur.`
    : `Score ${state.score}. Vous avez sauvé ${state.saved.length} souvenirs avant que le brouillard ne revienne.`;
  $('savedList').innerHTML = state.saved.map(m => `<li><span>${m.y}</span>${m.t}</li>`).join('');
  $('endScreen').hidden = false;
  $('againBtn').focus();
}

// ---------------------------------------------------------------------
//  Controls: pointer, touch, keyboard
// ---------------------------------------------------------------------
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
let targetX = 0; const keys = {};
function pointerTo(e) {
  const ndc = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (ray.ray.intersectPlane(plane, hit)) targetX = hit.x;
}
canvas.addEventListener('pointermove', pointerTo);
canvas.addEventListener('pointerdown', e => { pointerTo(e); if (state.running) launch(); });
addEventListener('keydown', e => {
  keys[e.key] = true;
  if (e.key === ' ' && state.running) { e.preventDefault(); launch(); }
});
addEventListener('keyup', e => { keys[e.key] = false; });
$('playBtn').addEventListener('click', startGame);
$('againBtn').addEventListener('click', startGame);

// camera fits the whole field on any screen shape
function fitCamera() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const d = Math.max((H + 3.2) / t, (W + 1.2) / (t * camera.aspect));
  camera.position.set(0, -d * 0.2, d * 0.98);
  camera.lookAt(0, -0.6, 0);
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', fitCamera); fitCamera();

// ---------------------------------------------------------------------
//  Physics
// ---------------------------------------------------------------------
const R = 0.28;
function stepBall(b, dt) {
  if (b.stuck) { b.m.position.set(paddle.position.x, paddle.position.y + 0.6, 0); return true; }
  const p = b.m.position;
  p.x += b.vx * dt; p.y += b.vy * dt;
  if (p.x < -W + R) { p.x = -W + R; b.vx = Math.abs(b.vx); beep(300); }
  if (p.x > W - R) { p.x = W - R; b.vx = -Math.abs(b.vx); beep(300); }
  if (p.y > H - R) { p.y = H - R; b.vy = -Math.abs(b.vy); beep(300); }
  // paddle: the hit position decides the bounce angle
  const pw = SETTINGS.paddleWidth / 2;
  if (b.vy < 0 && p.y - R < paddle.position.y + 0.18 && p.y > paddle.position.y - 0.3 && Math.abs(p.x - paddle.position.x) < pw + R) {
    const k = THREE.MathUtils.clamp((p.x - paddle.position.x) / pw, -1, 1);
    const speed = Math.hypot(b.vx, b.vy), ang = k * 1.05;
    b.vx = Math.sin(ang) * speed; b.vy = Math.cos(ang) * speed;
    p.y = paddle.position.y + 0.18 + R; beep(520, 0.05, 'triangle');
    paddle.scale.y = 1.6;
  }
  // bricks
  for (const br of bricks) {
    if (br.hp <= 0) continue;
    const dx = p.x - br.x, dy = p.y - br.y, ox = br.w / 2 + R - Math.abs(dx), oy = br.h / 2 + R - Math.abs(dy);
    if (ox <= 0 || oy <= 0) continue;
    if (ox < oy) { b.vx = Math.sign(dx) * Math.abs(b.vx); p.x += Math.sign(dx) * ox; }
    else { b.vy = Math.sign(dy) * Math.abs(b.vy); p.y += Math.sign(dy) * oy; }
    hitBrick(br);
    b.vx *= SETTINGS.speedUp; b.vy *= SETTINGS.speedUp;
    break;
  }
  return p.y > -H - 1; // false = ball lost
}
function hitBrick(br) {
  br.hp--;
  if (br.hp > 0) { br.m.material.emissiveIntensity = 0.3; beep(220, 0.05); state.score += 5; updateHud(); return; }
  scene.remove(br.m);
  explode(br.x, br.y, br.m.material.color.getHex(), br.gold ? 30 : 14);
  state.shake = reduceMotion ? 0 : (br.gold ? 0.5 : 0.18);
  state.score += br.gold ? 100 : 10;
  beep(br.gold ? 880 : 660, br.gold ? 0.2 : 0.07, br.gold ? 'sine' : 'square');
  if (br.gold) {
    showMemory(); document.dispatchEvent(new CustomEvent('casse:memory'));
    const src = balls.find(b => !b.stuck) || balls[0];
    if (src) makeBall(src.m.position.x, src.m.position.y, -src.vx, Math.abs(src.vy)); // bonus ball
  }
  updateHud();
  if (bricks.every(b => b.hp <= 0)) {
    state.level++;
    if (state.level >= LEVELS.length) { endGame(true); return; }
    beep(990, 0.3, 'sine'); buildLevel(state.level); resetBall(); updateHud();
    document.dispatchEvent(new CustomEvent('casse:level'));
  }
}

// ---------------------------------------------------------------------
//  Loop
// ---------------------------------------------------------------------
const clock = new THREE.Clock();
buildLevel(0); resetBall();
if (autopilot) startGame();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.033), t = clock.elapsedTime;

  if (keys.ArrowLeft || keys.a || keys.q) targetX -= 16 * dt;
  if (keys.ArrowRight || keys.d) targetX += 16 * dt;
  if (autopilot && state.running) {
    const low = balls.reduce((a, b) => (!a || b.m.position.y < a.m.position.y ? b : a), null);
    if (low) targetX = low.m.position.x + Math.sin(t * 3) * 0.8;
    if (balls.some(b => b.stuck)) launch();
  }
  targetX = THREE.MathUtils.clamp(targetX, -W + SETTINGS.paddleWidth / 2, W - SETTINGS.paddleWidth / 2);
  paddle.position.x += (targetX - paddle.position.x) * Math.min(1, dt * 18);
  paddle.scale.y += (1 - paddle.scale.y) * 0.15;

  if (state.running) {
    const steps = 4;
    for (let s = 0; s < steps; s++) balls = balls.filter(b => { const ok = stepBall(b, dt / steps); if (!ok) scene.remove(b.m); return ok; });
    if (state.running && balls.length === 0) {
      state.lives--; updateHud(); beep(120, 0.4, 'sawtooth');
      if (state.lives > 0) document.dispatchEvent(new CustomEvent('casse:lost'));
      if (state.lives <= 0) endGame(false); else resetBall();
    }
  } else {
    // demo mode behind the start screen: the wall slowly floats
    paddle.position.x = Math.sin(t * 0.8) * 4;
  }

  bricks.forEach(br => {
    const m = br.m;
    if (m.userData.delay > 0) { m.userData.delay -= dt; return; }
    m.position.y += (m.userData.targetY - m.position.y) * Math.min(1, dt * 7);
    if (br.gold) m.rotation.y = Math.sin(t * 2 + br.x) * 0.25;
  });

  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i];
    s.life -= dt; s.vy -= 14 * dt;
    s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += s.vz * dt;
    s.m.rotation.x += dt * 8; s.m.rotation.y += dt * 6; s.m.scale.setScalar(Math.max(s.life, 0.01));
    if (s.life <= 0) { scene.remove(s.m); shards.splice(i, 1); }
  }

  // camera shake when something breaks
  if (state.shake > 0) {
    camera.position.x = (Math.random() - .5) * state.shake; state.shake *= 0.88;
    if (state.shake < 0.01) { state.shake = 0; camera.position.x = 0; }
  }

  composer.render();
  requestAnimationFrame(frame);
}
frame();

// help from Lumi the mascot
document.addEventListener('lumi:slow', () => {
  SETTINGS.ballSpeed *= 0.75;
  balls.forEach(b => { b.vx *= 0.75; b.vy *= 0.75; });
});
document.addEventListener('lumi:sound', () => { muted = !muted; });
