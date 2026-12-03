/* Auditorium 3D du musée : chaque siège = une place de la visite guidée.
   Une ligne de réservation = un pion assis. Les places libres brillent en vert.
   Les pions suspects passent en vermillon ; une correction acceptée fait s'envoler le pion.
   Performance : sièges et halos en InstancedMesh (3 appels de dessin pour 40 sièges),
   test de survol uniquement quand la souris bouge, rendu en pause si l'onglet est caché. */
(function () {
  if (!window.THREE) { window.DDScene = { init: () => false, update() {}, focus() {} }; return; }
  const C = { floor: 0x1b1d22, seat: 0x3a3f4a, seatBack: 0x2f343d, pawn: 0xe9e1d0, suspect: 0xe2542b, free: 0x5fbf8f, focus: 0xffc857 };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer, scene, camera, raycaster, mouse, wrap, hoverCb = null, hovered = null, needPick = false;
  let seatPos = [], seatFree = [], glowLvl = [], glowMesh, pawns = {}, pawnMeshes = [];
  let t0 = performance.now(), focusIds = [], ok = false, gBody, gHead;
  // Qualité adaptative, décidée sur la MÉDIANE de 20 images, après 1 s de chauffe
  // (la compilation des shaders au démarrage ne doit pas faire baisser la qualité à tort) :
  // niveau 0 = complet ; 1 = résolution réduite (si < 25 i/s) ; 2 = appareil très lent (< 20 i/s) : caméra fixe,
  // rendu seulement quand quelque chose bouge.
  let level = 0, pr = Math.min(devicePixelRatio, 1.5), last = 0, samples = [], warmUntil = 0, visible = true, animUntil = 0, artifact;
  const wake = ms => { animUntil = Math.max(animUntil, performance.now() + ms); };

  function init(canvas, capacity, onHover) {
    hoverCb = onHover;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 2, alpha: true, powerPreference: 'high-performance' }); }
    catch (e) { return false; }
    wrap = canvas.parentElement;
    renderer.setPixelRatio(pr);
    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x111318, 18, 42);
    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    raycaster = new THREE.Raycaster(); mouse = new THREE.Vector2(-9, -9);
    gBody = new THREE.CylinderGeometry(0.22, 0.32, 0.7, 16);
    gHead = new THREE.SphereGeometry(0.22, 16, 12);

    scene.add(new THREE.HemisphereLight(0xfff3e0, 0x1a1c22, 0.55));
    const key = new THREE.SpotLight(0xffe7c2, 1.1, 60, Math.PI / 5, 0.5);
    key.position.set(4, 16, 9); scene.add(key);
    const rim = new THREE.PointLight(0x6fa3ff, 0.35, 40); rim.position.set(-10, 6, -8); scene.add(rim);

    const floor = new THREE.Mesh(new THREE.CircleGeometry(22, 48), new THREE.MeshLambertMaterial({ color: C.floor }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const stage = new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 2.6), new THREE.MeshLambertMaterial({ color: 0x2a2620 }));
    stage.position.set(0, 0.2, -7); scene.add(stage);
    // écran de l'auditorium : la frise du musée, dessinée une seule fois dans un canvas
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 380;
    const g2 = cv.getContext('2d');
    g2.fillStyle = '#16211c'; g2.fillRect(0, 0, 1024, 380);
    g2.fillStyle = '#ece4d4'; g2.textAlign = 'center';
    g2.font = '600 34px Georgia, serif'; g2.fillText('MUSÉE DES RÉUSSITES DE L\'HUMANITÉ', 512, 70);
    g2.strokeStyle = '#ffc857'; g2.lineWidth = 4; g2.beginPath(); g2.moveTo(90, 210); g2.lineTo(934, 210); g2.stroke();
    [2006, 2012, 2019, 2026, 2034, 2046].forEach((y, k) => {
      const x = 90 + k * (844 / 5);
      g2.fillStyle = k === 5 ? '#e2542b' : '#ffc857'; g2.beginPath(); g2.arc(x, 210, k === 5 ? 14 : 9, 0, 7); g2.fill();
      g2.fillStyle = '#ece4d4'; g2.font = '700 30px Georgia, serif'; g2.fillText(y, x, 270);
    });
    g2.font = 'italic 26px Georgia, serif'; g2.fillStyle = '#a59d8e'; g2.fillText('Visite guidée · samedi 14 h', 512, 340);
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.6), new THREE.MeshBasicMaterial({ map: tex }));
    board.position.set(0, 2.6, -8.2); scene.add(board);
    // pièce de musée sur un socle : un artefact doré qui tourne lentement
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.1, 24), new THREE.MeshLambertMaterial({ color: 0xe9e1d0 }));
    plinth.position.set(3.6, 0.95, -6.6); scene.add(plinth);
    artifact = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), new THREE.MeshLambertMaterial({ color: 0xffc857, emissive: 0x3a2600 }));
    artifact.position.set(3.6, 1.95, -6.6); scene.add(artifact);

    const cols = 8, rows = Math.ceil(capacity / cols);
    // un seul matériau pour assises et dossiers = un seul shader à compiler
    const seatMat = new THREE.MeshLambertMaterial({ color: C.seat });
    const seats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.18, 0.85), seatMat, capacity);
    const backs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.8, 0.14), seatMat, capacity);
    glowMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), capacity);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < capacity; i++) {
      const r = Math.floor(i / cols), c = i % cols;
      const p = new THREE.Vector3((c - (cols - 1) / 2) * 1.35 + (c >= cols / 2 ? 0.6 : -0.6), 0, (r - (rows - 1) / 2) * 1.5 + 0.8);
      seatPos.push(p); seatFree.push(true); glowLvl.push(0);
      m.makeTranslation(p.x, 0.55, p.z); seats.setMatrixAt(i, m);
      m.makeTranslation(p.x, 0.95, p.z + 0.38); backs.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(p.x, 0.02, p.z), q, one); glowMesh.setMatrixAt(i, m);
      glowMesh.setColorAt(i, new THREE.Color(0));
    }
    scene.add(seats, backs, glowMesh);

    window.addEventListener('resize', resize);
    canvas.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      needPick = true; wake(300);
    });
    canvas.addEventListener('pointerleave', () => { mouse.set(-9, -9); needPick = true; wake(300); });
    if ('IntersectionObserver' in window) new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(canvas);
    resize(); ok = true; requestAnimationFrame(loop);
    return true;
  }

  function makePawn(row, i) {
    const g = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: C.pawn });
    const body = new THREE.Mesh(gBody, mat); body.position.y = 0.98;
    const head = new THREE.Mesh(gHead, mat); head.position.y = 1.55;
    body.userData.pawn = head.userData.pawn = g;
    g.add(body, head);
    g.position.set(seatPos[i].x, 6, seatPos[i].z);
    g.userData = { mat, row, lift: 0, state: 'ok' };
    pawnMeshes.push(body, head);
    return g;
  }

  /* rows : liste des réservations ; status : id -> 'ok' | 'suspect' | 'removed' */
  function update(rows, status) {
    if (!ok) return;
    const seen = new Set();
    rows.forEach((row, i) => {
      if (i >= seatPos.length) return;
      seen.add(row.id);
      if (!pawns[row.id]) { pawns[row.id] = makePawn(row, i); scene.add(pawns[row.id]); }
      pawns[row.id].userData.state = status[row.id] || 'ok';
    });
    Object.keys(pawns).forEach(id => {
      if (seen.has(id)) return;
      const p = pawns[id]; scene.remove(p); p.userData.mat.dispose();
      pawnMeshes = pawnMeshes.filter(o => o.userData.pawn !== p); delete pawns[id];
    });
    seatFree = seatPos.map((_, i) => !rows[i] || status[rows[i].id] === 'removed');
    needPick = true; wake(3000);
  }

  function focus(ids) { focusIds = ids || []; t0 = performance.now(); wake(6500); }

  function resize() {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 700 ? 55 : 42;
    // sur grand écran, le dossier occupe la droite : on décale la salle vers la gauche
    if (w > 860) camera.setViewOffset(w, h, Math.round(w * 0.16), 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    wake(300);
  }

  const tmp = new THREE.Color(), green = new THREE.Color(C.free), gc = new THREE.Color();
  function loop(now) {
    requestAnimationFrame(loop);
    if (!visible) { last = 0; return; }
    if (level === 2 && now > animUntil) { last = 0; return; }
    const dt = last ? now - last : 0; last = now;
    if (!warmUntil) warmUntil = now + 1000;
    if (level < 2 && dt && now > warmUntil) {
      samples.push(dt);
      if (samples.length === 20) {
        const med = samples.sort((x, y) => x - y)[10]; samples = [];
        if (med > (level === 0 ? 40 : 50)) {
          level++; pr = level === 1 ? 0.75 : 0.6;
          renderer.setPixelRatio(pr); resize(); wake(400); warmUntil = now + 800;
        }
      }
    }
    const t = now / 1000;
    const a = reduce || level === 2 ? 0.2 : Math.sin(t * 0.12) * 0.45;
    if (!reduce && level < 2) { artifact.rotation.y = t * 0.5; artifact.rotation.x = Math.sin(t * 0.7) * 0.3; }
    camera.position.set(Math.sin(a) * 17, 11.5, Math.cos(a) * 15);
    camera.lookAt(0, 0, -0.5);

    for (let i = 0; i < glowLvl.length; i++) {
      const target = seatFree[i] ? 0.55 + (reduce || level === 2 ? 0 : Math.sin(t * 2 + seatPos[i].x) * 0.15) : 0;
      glowLvl[i] += (target - glowLvl[i]) * 0.08;
      glowMesh.setColorAt(i, gc.copy(green).multiplyScalar(glowLvl[i]));
    }
    glowMesh.instanceColor.needsUpdate = true;

    const since = (performance.now() - t0) / 1000;
    for (const id in pawns) {
      const p = pawns[id], u = p.userData, st = u.state;
      const isFocus = since < 6 && focusIds.includes(id);
      u.lift += ((st === 'removed' ? 4.5 : 0) - u.lift) * 0.05;
      p.position.y += (u.lift - p.position.y) * 0.12;
      const s = st === 'removed' ? Math.max(0.01, 1 - u.lift / 4.5) : 1;
      p.scale.set(s, s, s); p.visible = s > 0.02;
      let col = st === 'suspect' ? C.suspect : C.pawn;
      if (isFocus) col = (Math.floor(since * 4) % 2) ? C.focus : C.suspect;
      if (p === hovered) col = C.focus;
      u.mat.color.lerp(tmp.setHex(col), 0.2);
      u.mat.emissive.setHex(st === 'suspect' || isFocus ? 0x3a0d00 : 0x000000);
    }

    if (needPick) {                      // survol : calculé seulement si la souris a bougé
      needPick = false;
      raycaster.setFromCamera(mouse, camera);
      const hit = raycaster.intersectObjects(pawnMeshes, false)[0];
      const h = hit ? hit.object.userData.pawn : null;
      if (h !== hovered) { hovered = h; hoverCb && hoverCb(h ? h.userData.row : null); }
    }
    renderer.render(scene, camera);
  }

  window.DDScene = { init, update, focus, quality: () => level };
})();
