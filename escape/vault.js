/* CHAMBRE FORTE 2046 · scène 3D (Three.js)
   La porte blindée de la réserve du musée, verrouillée par OUBLI.
   Six verrous lumineux autour de la porte, un par énigme. Chaque énigme résolue
   fait tourner un anneau et passe son voyant au vert. Les six résolues : les pênes
   se rétractent, la porte pivote et la lumière de 2046 envahit la salle. */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function createVault(canvas, { onPick } = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); }
  catch (e) { document.body.classList.add("no3d"); return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070d);
  scene.fog = new THREE.FogExp2(0x05070d, 0.045);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  camera.position.set(0, 0.4, 11);

  /* ---------- materials ---------- */
  const steel = new THREE.MeshStandardMaterial({ color: 0x4a4f58, metalness: .92, roughness: .38 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x23262d, metalness: .85, roughness: .55 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb8893e, metalness: 1, roughness: .28 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: .95, metalness: 0 });

  /* ---------- room: wall with a round opening, floor, ceiling ---------- */
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-14, -6); wallShape.lineTo(14, -6); wallShape.lineTo(14, 9); wallShape.lineTo(-14, 9); wallShape.lineTo(-14, -6);
  const hole = new THREE.Path(); hole.absarc(0, 0, 3.45, 0, Math.PI * 2, true); wallShape.holes.push(hole);
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(wallShape, { depth: 1.2, bevelEnabled: false, curveSegments: 64 }), concrete);
  wall.position.z = -1.2; wall.receiveShadow = true; scene.add(wall);
  // brass frame around the opening
  const brassFrame = new THREE.Mesh(new THREE.TorusGeometry(3.55, .16, 20, 96), brass);
  brassFrame.position.z = 0.02; scene.add(brassFrame);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x0d0f14, roughness: .35, metalness: .6 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -5.6; floor.receiveShadow = true; scene.add(floor);
  // floor grid lines (museum vault markings)
  const grid = new THREE.GridHelper(40, 40, 0x3a3020, 0x161820); grid.position.y = -5.59; scene.add(grid);

  /* ---------- the door: a pivot at the left hinge ---------- */
  const hinge = new THREE.Group(); hinge.position.set(-3.35, 0, 0.1); scene.add(hinge);
  const door = new THREE.Group(); door.position.set(3.35, 0, 0); hinge.add(door);
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, .7, 96), steel);
  slab.rotation.x = Math.PI / 2; slab.castShadow = true; door.add(slab);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.1, .12, 96), darkSteel);
  face.rotation.x = Math.PI / 2; face.position.z = .4; door.add(face);

  // six concentric-ish rings: each one is a lock layer that spins when solved
  const rings = [];
  for (let i = 0; i < 6; i++) {
    const r = 0.75 + i * 0.36;
    const ring = new THREE.Group();
    const torus = new THREE.Mesh(new THREE.TorusGeometry(r, .05, 10, 120), i % 2 ? brass : steel);
    ring.add(torus);
    // engraved teeth on each ring
    const teeth = 10 + i * 4;
    for (let t = 0; t < teeth; t++) {
      const a = t / teeth * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(.05, .14, .06), i % 2 ? steel : brass);
      tooth.position.set(Math.cos(a) * (r + .08), Math.sin(a) * (r + .08), 0);
      tooth.rotation.z = a; ring.add(tooth);
    }
    ring.position.z = .5 + i * .005;
    door.add(ring);
    rings.push({ group: ring, speed: 0, target: 0, solved: false });
  }
  // central wheel handle with spokes
  const wheel = new THREE.Group(); wheel.position.z = .85; door.add(wheel);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(.55, .07, 14, 60), brass));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .3, 32), brass); hub.rotation.x = Math.PI / 2; wheel.add(hub);
  for (let s = 0; s < 4; s++) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.1, 10), brass);
    sp.rotation.z = s * Math.PI / 4; wheel.add(sp);
  }
  // bolts that retract into the door at the end
  const bolts = [];
  for (let b = 0; b < 8; b++) {
    const a = b / 8 * Math.PI * 2 + Math.PI / 8;
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 1.0, 20), brass);
    bolt.rotation.z = a - Math.PI / 2;
    const out = 3.45;
    bolt.position.set(Math.cos(a) * out, Math.sin(a) * out, 0);
    bolt.userData = { a, out };
    door.add(bolt); bolts.push(bolt);
  }

  /* ---------- six lock lights around the frame (clickable) ---------- */
  const lockColors = [0xc65a42, 0xd2a04c, 0x7090c8, 0x5a9178, 0xb07ac0, 0xe07a5f];
  const locks = [];
  const pickables = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 - i / 6 * Math.PI * 2;
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * 4.55, Math.sin(a) * 4.55, .1);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.42, .48, .3, 36), darkSteel);
    base.rotation.x = Math.PI / 2; g.add(base);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(.3, 32, 16), new THREE.MeshStandardMaterial({
      color: 0x220808, emissive: new THREE.Color(0xc63a2a), emissiveIntensity: 2.2, roughness: .2,
    }));
    lens.position.z = .18; lens.userData.lock = i; g.add(lens);
    const ringL = new THREE.Mesh(new THREE.TorusGeometry(.44, .04, 10, 48), brass); ringL.position.z = .16; g.add(ringL);
    scene.add(g);
    const light = new THREE.PointLight(0xc63a2a, 1.4, 3.2, 2); light.position.set(g.position.x, g.position.y, .9); scene.add(light);
    locks.push({ group: g, lens, light, color: new THREE.Color(lockColors[i]), solved: false, hover: 0 });
    pickables.push(lens, base); base.userData.lock = i;
  }

  /* ---------- the light behind the door (2046) ---------- */
  const glow = new THREE.Mesh(new THREE.CircleGeometry(3.4, 64), new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0 }));
  glow.position.z = -0.9; scene.add(glow);
  const glowLight = new THREE.PointLight(0xffd59a, 0, 30, 1.6); glowLight.position.set(0, 0, -.5); scene.add(glowLight);
  // the artefact waiting inside: a slow golden memory sphere
  const artefact = new THREE.Mesh(new THREE.IcosahedronGeometry(.9, 2), new THREE.MeshStandardMaterial({ color: 0xffd28a, emissive: 0xffb050, emissiveIntensity: 0, metalness: .6, roughness: .25, flatShading: true }));
  artefact.position.set(0, 0, -2.4); scene.add(artefact);

  /* ---------- lighting ---------- */
  scene.add(new THREE.HemisphereLight(0x8090b0, 0x0a0806, .35));
  const spot = new THREE.SpotLight(0xffe7c2, 60, 40, Math.PI / 7, .45, 1.6);
  spot.position.set(4, 9, 9); spot.target.position.set(0, 0, 0); spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024); scene.add(spot, spot.target);
  const rim = new THREE.DirectionalLight(0x7090c8, .5); rim.position.set(-8, 3, 4); scene.add(rim);
  // sweeping security scanner beam
  const scanner = new THREE.SpotLight(0xc65a42, 0, 30, Math.PI / 22, .3, 1);
  scanner.position.set(0, 8.5, 6); scene.add(scanner, scanner.target);

  /* ---------- dust / data motes ---------- */
  const N = innerWidth < 700 ? 500 : 1100;
  const pg = new THREE.BufferGeometry(), pp = new Float32Array(N * 3), seeds = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pp[i * 3] = (Math.random() - .5) * 26; pp[i * 3 + 1] = Math.random() * 14 - 4.5; pp[i * 3 + 2] = Math.random() * 12 - 1;
    seeds[i] = Math.random();
  }
  pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
  const motes = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xd2a04c, size: .035, transparent: true, opacity: .55, depthWrite: false }));
  scene.add(motes);

  /* ---------- post-processing ---------- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .7, .5, .82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function resize() {
    const W = canvas.clientWidth || innerWidth, H = canvas.clientHeight || innerHeight;
    renderer.setSize(W, H, false); composer.setSize(W, H);
    camera.aspect = W / H;
    // keep the whole door + locks visible on tall phone screens
    const fit = 6.1 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.userData.baseZ = Math.max(fit, fit / camera.aspect);
    camera.position.z = camera.userData.baseZ;
    scene.fog.density = .7 / camera.userData.baseZ; // same haze on phones (camera further away)
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize); resize();

  /* ---------- picking ---------- */
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(-9, -9);
  let hovered = -1;
  function toNDC(e) { const r = canvas.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); }
  function hit() { ray.setFromCamera(mouse, camera); const h = ray.intersectObjects(pickables, false)[0]; return h ? h.object.userData.lock : -1; }
  canvas.addEventListener("pointermove", e => { toNDC(e); hovered = hit(); canvas.style.cursor = hovered >= 0 ? "pointer" : "default"; });
  canvas.addEventListener("click", e => { toNDC(e); const i = hit(); if (i >= 0 && onPick) onPick(i); });

  /* ---------- state ---------- */
  let opening = 0, openT = 0, alarm = 0, focusLock = -1;
  const parallax = { x: 0, y: 0 };
  addEventListener("pointermove", e => { parallax.x = e.clientX / innerWidth - .5; parallax.y = e.clientY / innerHeight - .5; });

  const clock = new THREE.Clock();
  function frame() {
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
    // camera: gentle parallax, pushes in when the door opens
    const push = opening ? Math.min(1, openT / 4) : 0;
    const baseZ = camera.userData.baseZ;
    camera.position.x += ((reduce ? 0 : parallax.x * 1.4) - camera.position.x) * .04;
    camera.position.y += ((reduce ? .4 : .4 - parallax.y * .8) - camera.position.y) * .04;
    camera.position.z += (baseZ - push * (baseZ - 5.5) - camera.position.z) * .03;
    camera.lookAt(0, -0.7 * (1 - push), opening ? -2 * push : 0);

    rings.forEach((r, i) => {
      if (r.solved) { r.speed += (0 - r.speed) * .02; r.group.rotation.z += r.speed * dt; }
      else r.group.rotation.z = Math.sin(t * .3 + i) * .02;
    });
    if (!reduce) wheel.rotation.z += dt * (opening ? 2.5 : .05);

    locks.forEach((L, i) => {
      L.hover += ((hovered === i || focusLock === i ? 1 : 0) - L.hover) * .15;
      const pulse = L.solved ? 1 : .75 + .25 * Math.sin(t * 3 + i);
      L.lens.material.emissiveIntensity = (L.solved ? 2.6 : 2.0 * pulse) + L.hover * 1.5 + alarm * 3;
      L.group.scale.setScalar(1 + L.hover * .12);
      L.light.intensity = (L.solved ? 2.2 : 1.2 * pulse) + L.hover;
    });

    // scanner sweeps across the door while it's locked
    scanner.intensity = opening ? 0 : 35 + alarm * 80;
    scanner.target.position.set(Math.sin(t * .6) * 6, -3 + Math.cos(t * .4) * 1.5, 0);
    alarm = Math.max(0, alarm - dt * 1.5);

    if (opening) {
      openT += dt;
      const k1 = Math.min(1, openT / 1.2);           // bolts retract
      bolts.forEach(b => { const o = b.userData.out - k1 * 1.1; b.position.set(Math.cos(b.userData.a) * o, Math.sin(b.userData.a) * o, 0); });
      const k2 = THREE.MathUtils.smoothstep(openT, 1.3, 4.5); // door swings
      hinge.rotation.y = -k2 * 1.75;
      glow.material.opacity = k2 * .95;
      glowLight.intensity = k2 * 120;
      artefact.material.emissiveIntensity = k2 * 1.4;
      bloom.strength = .7 + k2 * .6;
    }
    artefact.rotation.y += dt * .5; artefact.rotation.x += dt * .2;
    artefact.position.y = Math.sin(t * .9) * .15;

    // motes drift upward
    const a = pg.attributes.position.array;
    if (!reduce) for (let i = 0; i < N; i++) {
      a[i * 3 + 1] += dt * (.08 + seeds[i] * .15) * (opening ? 4 : 1);
      a[i * 3] += Math.sin(t * .3 + seeds[i] * 10) * dt * .05;
      if (a[i * 3 + 1] > 9.5) a[i * 3 + 1] = -4.5;
    }
    pg.attributes.position.needsUpdate = true;

    composer.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    solve(i) {
      const L = locks[i]; if (!L || L.solved) return;
      L.solved = true;
      L.lens.material.emissive.set(0x5fd08a); L.light.color.set(0x5fd08a);
      rings[i].solved = true; rings[i].speed = (i % 2 ? -1 : 1) * 9;
    },
    focus(i) { focusLock = i; },
    alarm() { alarm = 1; },
    open() { opening = 1; openT = 0; },
  };
}
