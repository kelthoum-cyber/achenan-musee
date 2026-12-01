// =====================================================================
//  Lumi · the museum's mascot (défi "Faire revenir une mascotte d'antan")
//  Lumi was the museum's little guide in 2006. She is back, in 3D.
//  She knows which room you're in, really helps, and goes quiet when asked.
//  Change her lines in the LINES object below.
// =====================================================================
import * as THREE from 'three';

const onGame = document.body.classList.contains('game'); // true on casse.html

const LINES = {
  hello: "Bonjour ! Je suis Lumi, la mascotte du musée… depuis 2006 ! Faites défiler pour traverser le portail. Cliquez sur moi si besoin.",
  idle: "Vous êtes perdu·e ? Je peux vous faire la visite guidée, il suffit de cliquer sur moi.",
  fast: "Doucement, voyageur temporel ! Les souvenirs s'effacent si on passe trop vite.",
  finale: "Fin de la visite ! Envie de sauver d'autres souvenirs ? Cassez le mur de l'oubli.",
  tourStart: "C'est parti pour la visite guidée ! Je change de salle toutes les quelques secondes. Touchez l'écran pour reprendre la main.",
  tourEnd: "Visite terminée. Merci d'être venu·e du passé !",
  quiet: "D'accord, je me tais. Cliquez sur moi pour me réveiller.",
  awake: "Me revoilà ! Que puis-je faire pour vous ?",
  bigger: "Texte agrandi. Re-cliquez pour revenir à la taille normale.",
  calm: "Animations ralenties. Le voyage sera plus doux.",
  // Casse-site mode on the museum page
  breakStart: "Hé ! C'est MON musée ! … Bon, d'accord. Visez les gros titres, ils valent plus de points.",
  breakWon: "Plus rien ! Heureusement, j'ai gardé une sauvegarde depuis 2006.",
  breakLost: "Raté ! Utilisez les bords de la plateforme pour changer d'angle.",
  // game page
  gameHello: "Bienvenue dans Casse-Oubli ! Je reste là si vous avez besoin d'aide. Cliquez sur moi pour les astuces.",
  gameTips: "Astuce : la balle part plus en biais si elle touche le bord de la plateforme. Les briques roses demandent deux coups, les dorées donnent une balle en plus.",
  gameLost: "Aïe ! Pas de panique. Vous voulez que je ralentisse la balle ?",
  gameMemory: "Un souvenir sauvé ! Continuez, il en reste d'autres derrière le mur.",
  gameLevel: "Niveau suivant ! Le mur est plus solide, mais vous aussi.",
  gameSlow: "Balle ralentie. Prenez votre temps.",
  gameSound: "Son coupé ou rallumé, comme vous voulez.",
  gameOver: "Partie finie. Vous avez fait de votre mieux, on réessaie ?",
};

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

// ---------- DOM ----------
const root = document.createElement('div');
root.className = 'lumi';
root.innerHTML = `
  <div class="lumi-bubble" role="status" aria-live="polite" hidden>
    <p class="lumi-text"></p>
    <div class="lumi-actions"></div>
  </div>
  <button class="lumi-body" type="button" aria-label="Lumi, la mascotte du musée. Ouvrir son menu d'aide" aria-expanded="false">
    <canvas width="160" height="160" aria-hidden="true"></canvas>
  </button>
  <div class="lumi-menu" role="menu" hidden>
    <button role="menuitem" data-act="tour">Visite guidée</button>
    <button role="menuitem" data-act="read">Lire la salle à voix haute</button>
    <button role="menuitem" data-act="bigger">Texte plus grand</button>
    <button role="menuitem" data-act="calm">Moins d'animations</button>
    <button role="menuitem" data-act="game">Jouer au Casse-Oubli</button>
    <button role="menuitem" data-act="break">Casser ce site</button>
    <button role="menuitem" data-act="quiet">Chut, Lumi</button>
  </div>`;
if (onGame) root.querySelector('.lumi-menu').innerHTML = `
    <button role="menuitem" data-act="tips">Une astuce, Lumi ?</button>
    <button role="menuitem" data-act="slow">Ralentir la balle</button>
    <button role="menuitem" data-act="sound">Couper / remettre le son</button>
    <button role="menuitem" data-act="museum">Retour au musée</button>
    <button role="menuitem" data-act="quiet">Chut, Lumi</button>`;
document.body.appendChild(root);
const bubble = root.querySelector('.lumi-bubble');
const text = root.querySelector('.lumi-text');
const actions = root.querySelector('.lumi-actions');
const bodyBtn = root.querySelector('.lumi-body');
const menu = root.querySelector('.lumi-menu');

// ---------- the 3D character ----------
const renderer = new THREE.WebGLRenderer({ canvas: root.querySelector('canvas'), alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(160, 160, false);
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 50); cam.position.set(0, 0.2, 6);
scene.add(new THREE.AmbientLight(0xffffff, 1.1));
const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2, 3, 4); scene.add(key);

const lumi = new THREE.Group(); scene.add(lumi);
const head = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 48),
  new THREE.MeshStandardMaterial({ color: 0xF5C842, emissive: 0xF5A800, emissiveIntensity: 0.35, roughness: 0.6 }));
lumi.add(head);
// craters = freckles
for (const [x, y, s] of [[-0.55, 0.55, .14], [0.6, 0.5, .1], [0.45, -0.55, .12]]) {
  const c = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 16), new THREE.MeshStandardMaterial({ color: 0xD9A520, roughness: 1 }));
  c.position.set(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y)) * 0.98); lumi.add(c);
}
const eyeMat = new THREE.MeshStandardMaterial({ color: 0x141B36, roughness: 0.3 });
const eyes = [-0.32, 0.32].map(x => {
  const e = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 24), eyeMat);
  e.position.set(x, 0.12, 0.93); e.scale.z = 0.5;
  const shine = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  shine.position.set(0.05, 0.06, 0.1); e.add(shine);
  lumi.add(e); return e;
});
const cheeks = [-0.58, 0.58].map(x => {
  const c = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), new THREE.MeshBasicMaterial({ color: 0xff8fa3, transparent: true, opacity: .6 }));
  c.position.set(x, -0.15, 0.83); c.lookAt(x * 3, -0.5, 4); lumi.add(c); return c;
});
const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 24, Math.PI), eyeMat);
mouth.position.set(0, -0.2, 0.97); mouth.rotation.z = Math.PI; lumi.add(mouth);
// antenna with a star: the retro touch
const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8), eyeMat);
stalk.position.set(0.25, 1.15, 0); stalk.rotation.z = -0.3; lumi.add(stalk);
const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshStandardMaterial({ color: 0x7FE3FF, emissive: 0x7FE3FF, emissiveIntensity: 1.2 }));
star.position.set(0.34, 1.45, 0); lumi.add(star);

// ---------- behaviour ----------
let quiet = store.get('lumi-quiet') === '1';
let talking = 0, hopT = 0, hideTimer, tourTimer = null;
let lastSection = null, lastScrollAt = performance.now(), recentRooms = [];

function say(msg, opts = {}) {
  if (quiet && !opts.force) return;
  text.textContent = msg;
  actions.innerHTML = '';
  (opts.buttons || []).forEach(([label, fn]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
    b.addEventListener('click', fn); actions.appendChild(b);
  });
  bubble.hidden = false; talking = 2.2; hopT = 0.6;
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => { bubble.hidden = true; }, opts.stay || 7000);
}

function setQuiet(q) {
  quiet = q; store.set('lumi-quiet', q ? '1' : '0');
  root.classList.toggle('sleeping', q);
  if (q) { say(LINES.quiet, { force: true, stay: 2500 }); stopTour(); speechSynthesis?.cancel?.(); }
  else say(LINES.awake);
}

function toggleMenu(open = menu.hidden) {
  menu.hidden = !open; bodyBtn.setAttribute('aria-expanded', String(open));
  if (open) menu.querySelector('button').focus();
}
bodyBtn.addEventListener('click', () => {
  if (quiet) { setQuiet(false); return; }
  hopT = 0.6; toggleMenu();
});
addEventListener('keydown', e => { if (e.key === 'Escape') { toggleMenu(false); bubble.hidden = true; } });

const sections = [...document.querySelectorAll('main > section')];
function currentSection() {
  const mid = innerHeight / 2;
  return sections.find(s => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; });
}

function stopTour() { if (tourTimer) { clearInterval(tourTimer); tourTimer = null; } }
function startTour() {
  stopTour(); say(LINES.tourStart, { stay: 5000 });
  let i = Math.max(0, sections.indexOf(currentSection()));
  tourTimer = setInterval(() => {
    i++;
    if (i >= sections.length) { stopTour(); say(LINES.tourEnd); return; }
    sections[i].scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 7500);
  ['wheel', 'touchstart', 'keydown'].forEach(ev => addEventListener(ev, stopTour, { once: true, passive: true }));
}

function readAloud() {
  const s = currentSection(); if (!s) return;
  const words = s.innerText.replace(/\s+/g, ' ').trim();
  if (!('speechSynthesis' in window)) { say("Votre navigateur ne sait pas lire à voix haute, désolée !"); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(words); u.lang = 'fr-FR'; u.rate = 0.95;
  speechSynthesis.speak(u); say('Je lis cette salle pour vous…', { buttons: [['Arrêter', () => speechSynthesis.cancel()]] });
}

menu.addEventListener('click', e => {
  const act = e.target.closest('button')?.dataset.act; if (!act) return;
  toggleMenu(false);
  if (act === 'tour') startTour();
  if (act === 'read') readAloud();
  if (act === 'bigger') { document.documentElement.classList.toggle('big-text'); say(LINES.bigger); }
  if (act === 'calm') { document.documentElement.classList.toggle('calm'); say(LINES.calm); }
  if (act === 'game') location.href = 'casse.html';
  if (act === 'quiet') setQuiet(true);
  if (act === 'break') import('./casse-site.js').then(m => m.startCasseSite());
  if (act === 'tips') say(LINES.gameTips, { stay: 9000 });
  if (act === 'slow') { document.dispatchEvent(new CustomEvent('lumi:slow')); say(LINES.gameSlow); }
  if (act === 'sound') { document.dispatchEvent(new CustomEvent('lumi:sound')); say(LINES.gameSound); }
  if (act === 'museum') location.href = 'index.html';
});

// Lumi reacts to what happens in the games
const on = (ev, fn) => document.addEventListener(ev, fn);
let hits = 0;
on('cassesite:start', () => { hits = 0; say(LINES.breakStart); });
on('cassesite:hit', () => { if (++hits === 8) say("Mon beau titre… il était en Fraunces italique, vous savez."); });
on('cassesite:lost', () => say(LINES.breakLost));
on('cassesite:won', () => say(LINES.breakWon));
on('casse:lost', () => say(LINES.gameLost, { buttons: [['Oui, ralentis', () => { document.dispatchEvent(new CustomEvent('lumi:slow')); say(LINES.gameSlow); }], ['Non merci', () => { bubble.hidden = true; }]] }));
on('casse:memory', () => say(LINES.gameMemory, { stay: 3500 }));
on('casse:level', () => say(LINES.gameLevel));
on('casse:over', () => say(LINES.gameOver));

// context: which room is on screen?
addEventListener('scroll', () => {
  lastScrollAt = performance.now();
  const s = currentSection();
  if (!s || s === lastSection) return;
  lastSection = s;
  const now = performance.now();
  recentRooms = recentRooms.filter(t => now - t < 2500); recentRooms.push(now);
  if (recentRooms.length >= 3 && !tourTimer) { say(LINES.fast); return; }
  if (s.classList.contains('finale')) { say(LINES.finale, { buttons: [['Jouer', () => location.href = 'casse.html']] }); return; }
  if (s.dataset.tip) say(s.dataset.tip);
}, { passive: true });

// idle: offer help once in a while
setInterval(() => {
  if (!onGame && !quiet && !tourTimer && bubble.hidden && performance.now() - lastScrollAt > 25000) {
    lastScrollAt = performance.now();
    say(LINES.idle, { buttons: [['Visite guidée', startTour], ['Non merci', () => { bubble.hidden = true; }]] });
  }
}, 2000);

root.classList.toggle('sleeping', quiet);
if (!/#(demo|casse)$/.test(location.hash)) setTimeout(() => say(onGame ? LINES.gameHello : LINES.hello), 1200);

// ---------- animation ----------
const clock = new THREE.Clock();
let blink = 0;
(function loop() {
  const dt = clock.getDelta(), t = clock.elapsedTime;
  const sleeping = quiet;
  lumi.position.y = Math.sin(t * 2) * 0.08 + (hopT > 0 ? Math.sin((0.6 - hopT) / 0.6 * Math.PI) * 0.35 : 0);
  hopT = Math.max(0, hopT - dt);
  lumi.rotation.y = Math.sin(t * 0.7) * 0.25;
  lumi.rotation.z = sleeping ? 0.25 : Math.sin(t * 1.3) * 0.05;
  star.rotation.y = t * 2;
  // blinking, or eyes closed while asleep
  blink -= dt; if (blink < -3.5) blink = 0.15;
  const open = sleeping ? 0.12 : (blink > 0 ? 0.1 : 1);
  eyes.forEach(e => { e.scale.y += (open - e.scale.y) * 0.4; });
  // mouth moves while talking
  talking = Math.max(0, talking - dt);
  mouth.scale.y = talking > 0 ? 0.6 + Math.abs(Math.sin(t * 18)) * 0.9 : 1;
  cheeks.forEach(c => { c.material.opacity = sleeping ? 0.2 : 0.6; });
  renderer.render(scene, cam);
  requestAnimationFrame(loop);
})();
