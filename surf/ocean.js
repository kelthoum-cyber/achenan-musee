/* Écume : océan 3D animé en fond (Three.js r128).
   Vagues de Gerstner calculées sur GPU, ciel dégradé, soleil, planche de surf qui flotte,
   déchets qui dérivent sur l'écran Surfrider. La caméra change de point de vue à chaque onglet. */
(function () {
  'use strict';
  if (!window.THREE) return;
  const canvas = document.getElementById('ocean');
  if (!canvas) return;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { return; }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  document.documentElement.classList.add('has-ocean');

  const scene = new THREE.Scene();
  const SKY_TOP = new THREE.Color('#0a3d73');
  const SKY_HORIZON = new THREE.Color('#7fd0f0');
  scene.fog = new THREE.Fog(SKY_HORIZON, 60, 330);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 2000);

  // ----- Vagues (mêmes paramètres côté GPU et CPU) -----
  // [dirX, dirZ, raideur, longueur d'onde]
  const WAVES = [
    [1.0, 0.25, 0.28, 46],
    [0.75, 0.6, 0.22, 27],
    [0.95, -0.35, 0.18, 15],
    [0.4, 0.9, 0.12, 9]
  ].map(w => { const l = Math.hypot(w[0], w[1]); return [w[0] / l, w[1] / l, w[2], w[3]]; });

  function gerstner(x, z, t) {
    let dx = 0, dy = 0, dz = 0;
    for (const [ax, az, q, L] of WAVES) {
      const k = 2 * Math.PI / L, c = Math.sqrt(9.8 / k), a = q / k;
      const f = k * (ax * x + az * z - c * t);
      dx += ax * a * Math.cos(f); dy += a * Math.sin(f); dz += az * a * Math.cos(f);
    }
    return [dx, dy, dz];
  }

  const waterMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSun: { value: new THREE.Vector3(-0.55, 0.22, -1).normalize() },
      uDeep: { value: new THREE.Color('#032845') },
      uShallow: { value: new THREE.Color('#0f7fa8') },
      uSky: { value: SKY_HORIZON },
      uFogColor: { value: scene.fog.color },
      uFogNear: { value: scene.fog.near },
      uFogFar: { value: scene.fog.far }
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vPos; varying vec3 vNormal; varying float vH;
      vec3 gw(vec4 W, vec2 p) {
        vec2 dir = W.xy; float k = 6.28318 / W.w; float c = sqrt(9.8 / k); float a = W.z / k;
        float f = k * (dot(dir, p) - c * uTime);
        return vec3(dir.x * a * cos(f), a * sin(f), dir.y * a * cos(f));
      }
      vec3 wave(vec2 p) {
        return ${WAVES.map(w => `gw(vec4(${w.map(n => n.toFixed(4)).join(',')}), p)`).join(' + ')};
      }
      void main() {
        vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
        vec3 w = p + wave(p.xz);
        vec3 wx = p + vec3(0.6, 0.0, 0.0) + wave(p.xz + vec2(0.6, 0.0));
        vec3 wz = p + vec3(0.0, 0.0, 0.6) + wave(p.xz + vec2(0.0, 0.6));
        vNormal = normalize(cross(wz - w, wx - w));
        vPos = w; vH = w.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uSun, uDeep, uShallow, uSky, uFogColor; uniform float uFogNear, uFogFar, uTime;
      varying vec3 vPos; varying vec3 vNormal; varying float vH;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(cameraPosition - vPos);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
        vec3 col = mix(uDeep, uShallow, smoothstep(-1.2, 2.2, vH));
        col = mix(col, uSky, fres * 0.75);
        vec3 h = normalize(uSun + v);
        float spec = pow(max(dot(n, h), 0.0), 180.0);
        col += vec3(1.0, 0.93, 0.75) * spec * 1.1;
        float sss = pow(max(dot(v, -uSun), 0.0), 3.0) * smoothstep(0.4, 2.4, vH);
        col += vec3(0.1, 0.55, 0.55) * sss * 0.6;
        float fn = noise(vPos.xz * 0.9 + uTime * 0.4) * 0.6 + noise(vPos.xz * 2.7 - uTime * 0.3) * 0.4;
        float foam = smoothstep(1.35, 2.3, vH + fn * 0.9);
        col = mix(col, vec3(0.93, 0.98, 1.0), foam * 0.85);
        float d = length(cameraPosition - vPos);
        col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, d));
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const SIZE = 420, SEG = innerWidth < 600 ? 150 : 220;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG).rotateX(-Math.PI / 2), waterMat);
  water.position.z = -SIZE / 2 + 60;
  scene.add(water);

  // ----- Ciel + soleil -----
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: SKY_TOP }, uHorizon: { value: SKY_HORIZON }, uSun: { value: waterMat.uniforms.uSun.value } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uTop, uHorizon, uSun; varying vec3 vDir;
      void main(){
        float y = max(vDir.y, 0.0);
        vec3 col = mix(uHorizon, uTop, pow(y, 0.55));
        float s = max(dot(normalize(vDir), uSun), 0.0);
        col += vec3(1.0, 0.85, 0.55) * pow(s, 900.0) * 3.0;
        col += vec3(1.0, 0.8, 0.5) * pow(s, 14.0) * 0.22;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));

  // ----- Planche de surf -----
  const light = new THREE.DirectionalLight(0xfff1d6, 1.1);
  light.position.set(-30, 40, -60);
  scene.add(light, new THREE.HemisphereLight(0x9fdcff, 0x06304f, 0.8));
  const board = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshStandardMaterial({ color: 0xfff7ea, roughness: 0.35 }));
  deck.scale.set(0.55, 0.09, 2.6);
  const stripe = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshStandardMaterial({ color: 0xff6a4d, roughness: 0.4 }));
  stripe.scale.set(0.12, 0.1, 2.5);
  stripe.position.y = 0.012;
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 3), new THREE.MeshStandardMaterial({ color: 0x0b3a5c }));
  fin.position.set(0, -0.2, 2.0); fin.rotation.x = Math.PI;
  board.add(deck, stripe, fin);
  scene.add(board);

  // ----- Déchets flottants (visibles sur l'écran Surfrider) -----
  const trash = [];
  const trashMats = [0xff6a4d, 0xffd27a, 0xe8f6ff, 0x7be0a8].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
  for (let i = 0; i < 26; i++) {
    const g = i % 3 === 0 ? new THREE.CylinderGeometry(0.25, 0.25, 1.1, 10) : i % 3 === 1 ? new THREE.BoxGeometry(0.8, 0.25, 0.6) : new THREE.TorusGeometry(0.35, 0.1, 8, 16);
    const m = new THREE.Mesh(g, trashMats[i % 4]);
    m.userData = { x: (Math.random() - .5) * 70, z: -10 - Math.random() * 60, s: 0, spin: Math.random() * 6 };
    m.scale.setScalar(0.001);
    trash.push(m); scene.add(m);
  }

  // ----- Points de vue par onglet -----
  const VIEWS = {
    spots: { pos: [0, 4.5, 14], look: [0, 6.5, -60], trash: 0 },
    session: { pos: [-3, 2.2, -5], look: [2, 1.5, -16], trash: 0 },
    log: { pos: [10, 16, 42], look: [0, 0, -30], trash: 0 },
    data: { pos: [0, 42, 30], look: [0, 0, -30], trash: 1 }
  };
  let view = VIEWS.spots;
  const camPos = new THREE.Vector3(...view.pos), camLook = new THREE.Vector3(...view.look);
  const tPos = camPos.clone(), tLook = camLook.clone();
  let trashTarget = 0, splashT = -10;

  function setView(name) {
    view = VIEWS[name] || VIEWS.spots;
    tPos.set(...view.pos); tLook.set(...view.look); trashTarget = view.trash;
  }
  function splash() { splashT = clock.getElapsedTime(); }

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 68 : 55;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  let mx = 0, my = 0;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });

  const clock = new THREE.Clock();
  let running = true;
  document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) loop(); });

  function loop() {
    if (!running) return;
    const t = clock.getElapsedTime() * (reduce ? 0.35 : 1);
    waterMat.uniforms.uTime.value = t;

    // planche : suit la surface
    const bx = 2, bz = -16;
    const [dx, dy, dz] = gerstner(bx, bz, t);
    const [, yF] = gerstner(bx, bz - 1.5, t), [, yB] = gerstner(bx, bz + 1.5, t);
    const [, yL] = gerstner(bx - .6, bz, t), [, yR] = gerstner(bx + .6, bz, t);
    board.position.set(bx + dx * .6, dy + 0.15, bz + dz * .6);
    board.rotation.set(Math.atan2(yF - yB, 3) * -1, 0.5, Math.atan2(yR - yL, 1.2));
    const since = clock.getElapsedTime() - splashT;
    if (since < 2.2) board.position.y += Math.sin(since * 6) * Math.exp(-since * 2) * 1.6;

    // déchets
    trash.forEach(m => {
      const u = m.userData;
      u.s += ((trashTarget ? 1 : 0) - u.s) * 0.04;
      u.x += 0.02;
      if (u.x > 40) u.x = -40;
      const [tx, ty, tz] = gerstner(u.x, u.z, t);
      m.position.set(u.x + tx, ty + 0.1, u.z + tz);
      m.rotation.set(t * .3 + u.spin, t * .2 + u.spin, Math.sin(t + u.spin) * .4);
      m.scale.setScalar(Math.max(0.001, u.s));
      m.visible = u.s > 0.01;
    });

    // caméra
    camPos.lerp(tPos, 0.035); camLook.lerp(tLook, 0.035);
    const bob = reduce ? 0 : Math.sin(t * 0.8) * 0.35;
    camera.position.set(camPos.x + mx * 2, camPos.y + bob - my * 1, camPos.z);
    camera.lookAt(camLook);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  loop();

  window.Ocean = { setView, splash };
})();
