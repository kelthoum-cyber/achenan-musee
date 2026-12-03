/* Salle 3D : chaque siège = une place de l'atelier.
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
  // Qualité adaptative : niveau 0 = complet ; 1 = résolution réduite, 30 i/s ;
  // 2 = appareil très lent : caméra fixe, rendu seulement quand quelque chose bouge.
  let level = 0, pr = Math.min(devicePixelRatio, 1.5), minStep = 0, last = 0, frames = 0, sum = 0, visible = true, animUntil = 0;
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

    const floor = new THREE.Mesh(new THREE.CircleGeometry(22, 48), new THREE.MeshStandardMaterial({ color: C.floor, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const stage = new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 2.6), new THREE.MeshStandardMaterial({ color: 0x2a2620, roughness: 0.8 }));
    stage.position.set(0, 0.2, -7); scene.add(stage);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.6), new THREE.MeshStandardMaterial({ color: 0x23352c, roughness: 1 }));
    board.position.set(0, 2.6, -8.2); scene.add(board);

    const cols = 8, rows = Math.ceil(capacity / cols);
    const seats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.18, 0.85), new THREE.MeshStandardMaterial({ color: C.seat, roughness: 0.7 }), capacity);
    const backs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.8, 0.14), new THREE.MeshStandardMaterial({ color: C.seatBack, roughness: 0.7 }), capacity);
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
    const mat = new THREE.MeshStandardMaterial({ color: C.pawn, roughness: 0.45, metalness: 0.05 });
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
    if (!visible || now - last < minStep) return;
    if (level === 2 && now > animUntil) return;
    const dt = now - last; last = now;
    if (level < 2 && ++frames > 3) {
      sum += dt;
      if (frames === 9) {
        const avg = sum / 6; frames = 0; sum = 0;
        if (avg > 35) {
          level = avg > 80 ? 2 : level + 1;
          pr = level === 1 ? 0.75 : 0.6; minStep = level === 1 ? 30 : 0;
          renderer.setPixelRatio(pr); resize(); wake(400);
        }
      }
    }
    const t = now / 1000;
    const a = reduce || level === 2 ? 0.2 : Math.sin(t * 0.12) * 0.45;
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
