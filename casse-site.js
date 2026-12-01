// =====================================================================
//  CASSE-SITE MODE · the museum page itself becomes the brick wall.
//  Every title, paragraph and button you see on screen is a brick.
//  Start it with the "Casser ce site" button, Lumi's menu, or index.html#casse
// =====================================================================

const BRICK_SELECTOR = [
  '.topbar .brand', '.topbar-tag', '.topbar-play', '.topbar-break',
  'main h1', 'main h2', 'main p', 'main .btn', '.hud-year', '.hud-label',
].join(',');
const COLORS = ['#E0533D', '#3F9C7E', '#E3A72F', '#5B82E0', '#F3EDE2'];

let running = false;
export function isRunning() { return running; }

export function startCasseSite() {
  if (running) return;
  running = true;
  document.dispatchEvent(new CustomEvent('cassesite:start'));

  const prevOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden';

  // every visible element becomes a brick
  const W = innerWidth, H = innerHeight;
  const bricks = [...document.querySelectorAll(BRICK_SELECTOR)]
    .filter(el => {
      const r = el.getBoundingClientRect();
      return r.width > 8 && r.height > 8 && r.bottom > 0 && r.top < H - 120 && r.right > 0 && r.left < W && getComputedStyle(el).visibility !== 'hidden';
    })
    .filter((el, _, all) => !all.some(o => o !== el && o.contains(el))) // keep outer elements only
    .map(el => ({ el, r: el.getBoundingClientRect(), alive: true }));

  // overlay with paddle, ball, score
  const layer = document.createElement('div');
  layer.className = 'cs-layer';
  layer.innerHTML = `
    <div class="cs-hud"><span>Casse-site</span><b class="cs-score">0</b><span class="cs-left"></span><button type="button" class="cs-quit">Quitter (Échap)</button></div>
    <div class="cs-paddle"></div><div class="cs-ball"></div>
    <p class="cs-hint">Souris, doigt ou ← → pour bouger · clic ou Espace pour lancer</p>`;
  document.body.appendChild(layer);
  const paddleEl = layer.querySelector('.cs-paddle'), ballEl = layer.querySelector('.cs-ball');
  const scoreEl = layer.querySelector('.cs-score'), leftEl = layer.querySelector('.cs-left');

  const PW = Math.min(180, W * 0.3), PH = 14, R = 9;
  const paddle = { x: W / 2, y: H - 70 };
  const ball = { x: W / 2, y: paddle.y - 30, vx: 0, vy: 0, stuck: true };
  const speed = Math.max(420, Math.min(W, H) * 0.75);
  let score = 0, targetX = paddle.x, keys = {}, last = performance.now(), lives = 3, raf;

  const updateHud = () => { scoreEl.textContent = score; leftEl.textContent = `${bricks.filter(b => b.alive).length} morceaux de site · ${'●'.repeat(lives)}`; };
  updateHud();

  const launch = () => { if (!ball.stuck) return; const a = (Math.random() - .5) * 0.8; ball.vx = Math.sin(a) * speed; ball.vy = -Math.cos(a) * speed; ball.stuck = false; layer.querySelector('.cs-hint').hidden = true; };
  const onMove = e => { targetX = e.clientX; };
  const onDown = e => { if (e.target.closest('.cs-quit')) return; targetX = e.clientX; launch(); };
  const onKey = e => {
    keys[e.key] = e.type === 'keydown';
    if (e.type === 'keydown' && e.key === ' ') { e.preventDefault(); launch(); }
    if (e.type === 'keydown' && e.key === 'Escape') stop(false);
  };
  addEventListener('pointermove', onMove); addEventListener('pointerdown', onDown);
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  layer.querySelector('.cs-quit').addEventListener('click', () => stop(false));

  function shatter(b) {
    b.alive = false;
    const { r, el } = b;
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    // fragments of the element fly away
    const n = Math.min(14, 4 + Math.floor(r.width * r.height / 2500));
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i'); s.className = 'cs-shard';
      const w = 6 + Math.random() * 16;
      Object.assign(s.style, { left: r.left + Math.random() * r.width + 'px', top: r.top + Math.random() * r.height + 'px', width: w + 'px', height: w * 0.6 + 'px', background: color });
      s.style.setProperty('--dx', (Math.random() - .5) * 300 + 'px');
      s.style.setProperty('--dy', 120 + Math.random() * 300 + 'px');
      s.style.setProperty('--rot', (Math.random() - .5) * 720 + 'deg');
      layer.appendChild(s); setTimeout(() => s.remove(), 1100);
    }
    el.classList.add('cs-broken');
    el.style.setProperty('--rot', (Math.random() - .5) * 40 + 'deg');
    score += 10 + Math.round(r.width * r.height / 800);
    document.dispatchEvent(new CustomEvent('cassesite:hit'));
    updateHud();
  }

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.03); last = now;
    if (keys.ArrowLeft) targetX -= 700 * dt;
    if (keys.ArrowRight) targetX += 700 * dt;
    targetX = Math.max(PW / 2, Math.min(W - PW / 2, targetX));
    paddle.x += (targetX - paddle.x) * Math.min(1, dt * 20);

    if (ball.stuck) { ball.x = paddle.x; ball.y = paddle.y - PH / 2 - R - 2; }
    else {
      const steps = 4;
      for (let s = 0; s < steps; s++) {
        ball.x += ball.vx * dt / steps; ball.y += ball.vy * dt / steps;
        if (ball.x < R) { ball.x = R; ball.vx = Math.abs(ball.vx); }
        if (ball.x > W - R) { ball.x = W - R; ball.vx = -Math.abs(ball.vx); }
        if (ball.y < R) { ball.y = R; ball.vy = Math.abs(ball.vy); }
        // paddle
        if (ball.vy > 0 && ball.y + R > paddle.y - PH / 2 && ball.y < paddle.y + PH && Math.abs(ball.x - paddle.x) < PW / 2 + R) {
          const k = Math.max(-1, Math.min(1, (ball.x - paddle.x) / (PW / 2))), a = k * 1.05;
          ball.vx = Math.sin(a) * speed; ball.vy = -Math.cos(a) * speed; ball.y = paddle.y - PH / 2 - R;
        }
        // bricks = page elements
        for (const b of bricks) {
          if (!b.alive) continue;
          const r = b.r;
          const cx = Math.max(r.left, Math.min(ball.x, r.right)), cy = Math.max(r.top, Math.min(ball.y, r.bottom));
          const dx = ball.x - cx, dy = ball.y - cy;
          if (dx * dx + dy * dy > R * R) continue;
          if (Math.abs(dx) > Math.abs(dy)) ball.vx = Math.sign(dx || -ball.vx) * Math.abs(ball.vx);
          else ball.vy = Math.sign(dy || -ball.vy) * Math.abs(ball.vy);
          shatter(b); break;
        }
      }
      if (ball.y > H + 30) {
        lives--; updateHud(); document.dispatchEvent(new CustomEvent('cassesite:lost'));
        if (lives <= 0) { stop(true, false); return; }
        ball.stuck = true;
      }
    }
    paddleEl.style.transform = `translate(${paddle.x - PW / 2}px, ${paddle.y - PH / 2}px)`;
    paddleEl.style.width = PW + 'px';
    ballEl.style.transform = `translate(${ball.x - R}px, ${ball.y - R}px)`;
    if (bricks.length && bricks.every(b => !b.alive)) { stop(true, true); return; }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  function stop(showEnd, won) {
    cancelAnimationFrame(raf);
    removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onDown);
    removeEventListener('keydown', onKey); removeEventListener('keyup', onKey);
    const rebuild = () => {
      bricks.forEach(b => { b.el.classList.remove('cs-broken'); b.el.classList.add('cs-rebuilt'); setTimeout(() => b.el.classList.remove('cs-rebuilt'), 900); });
      layer.remove(); document.documentElement.style.overflow = prevOverflow; running = false;
      document.dispatchEvent(new CustomEvent('cassesite:end'));
    };
    if (!showEnd) { rebuild(); return; }
    const end = document.createElement('div'); end.className = 'cs-end';
    end.innerHTML = `<p class="cs-end-title">${won ? 'Site cassé !' : 'Le site a résisté'}</p><p>${won ? 'Il ne reste plus rien du musée.' : 'La balle est tombée trois fois.'} Score : <b>${score}</b></p><button type="button">Reconstruire le site</button>`;
    layer.appendChild(end);
    document.dispatchEvent(new CustomEvent(won ? 'cassesite:won' : 'cassesite:over'));
    const btn = end.querySelector('button'); btn.focus(); btn.addEventListener('click', rebuild);
  }
}

// buttons and link
document.querySelectorAll('[data-casse-site]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); startCasseSite(); }));
if (location.hash === '#casse') setTimeout(startCasseSite, 1200);
