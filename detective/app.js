/* COMMISSAIRE TURING · interface, polygraphe et déroulé de l'interrogatoire */
import { QUESTIONS, analyse, sigmoid, JABS, NEUTRAL } from "./detective.js";

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const pick = a => a[Math.random() * a.length | 0];

let step = 0, logit = 0, busy = false, over = false;
const history = [], allEv = [], usedKey = {}, usedLine = new Set();
let m = fresh();
function fresh() { return { typed: 0, pasted: 0, backspaces: 0, activeMs: 0, firstKeyMs: 0, totalMs: 0, shownAt: performance.now(), lastKey: 0 }; }

/* ---------------- polygraph: a paper strip with two pens ---------------- */
const poly = (() => {
  const cv = $("#poly"), ctx = cv.getContext("2d");
  let W = 0, H = 0, dpr = 1, x = 0;
  const keys = [], marks = [];
  let shown = .5;
  function resize() { dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; }
  addEventListener("resize", resize); resize();
  const trace1 = [], trace2 = [];
  let energy = 0;
  function frame() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // paper
    ctx.fillStyle = "#e9e0cc"; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(160,60,40,.18)"; ctx.lineWidth = 1;
    const off = (x * 1) % 20;
    for (let gx = -off; gx < W; gx += 20) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    for (let gy = 10; gy < H; gy += 20) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
    // new samples
    x += 1;
    energy *= .86;
    const y1 = H * .3 + (Math.sin(x * .9) * energy * H * .22) + (Math.random() - .5) * (1 + energy * 6);
    shown += ((1 - target()) - shown) * .03;
    const y2 = H * .55 + shown * H * .38 + Math.sin(x * .05) * 1.5;
    trace1.push(y1); trace2.push(y2); if (trace1.length > W) { trace1.shift(); trace2.shift(); }
    const draw = (tr, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); tr.forEach((y, i) => { const px = W - tr.length + i; i ? ctx.lineTo(px, y) : ctx.moveTo(px, y); }); ctx.stroke(); };
    draw(trace1, "#1c2a4a", 1.2); draw(trace2, "#a3261b", 2);
    // marks (paste, answers)
    ctx.font = "10px 'Special Elite', monospace";
    for (const mk of marks) { mk.x -= 1; ctx.fillStyle = mk.c; ctx.fillRect(mk.x, 0, 2, H); ctx.fillText(mk.t, mk.x + 4, 12); }
    while (marks.length && marks[0].x < -80) marks.shift();
    // labels
    ctx.fillStyle = "rgba(28,42,74,.75)"; ctx.fillText("FRAPPE", 6, H * .3 - 12);
    ctx.fillStyle = "rgba(163,38,27,.85)"; ctx.fillText("SUSPICION", 6, H - 6);
    if (!reduce || x % 4 === 0) {}
    requestAnimationFrame(frame);
  }
  const target = () => sigmoid(logit);
  requestAnimationFrame(frame);
  return {
    key(interval) { energy = Math.min(1.4, energy + .35 + (interval < 60 ? .6 : 0)); },
    paste() { energy = 1.6; marks.push({ x: W, t: "COLLÉ", c: "#a3261b" }); },
    answer(n) { marks.push({ x: W, t: `Q${n}`, c: "rgba(28,42,74,.5)" }); },
  };
})();

/* ---------------- suspicion gauge + the cat's eyes ---------------- */
function setGauge() {
  const p = sigmoid(logit);
  $("#gaugeFill").style.width = `${(1 - p) * 100}%`; // dark cover over the coloured track
  $("#gaugeNum").textContent = `${Math.round(p * 100)} %`;
  document.documentElement.style.setProperty("--sus", p.toFixed(3));
}
setGauge();

/* ---------------- messages ---------------- */
const log = $("#log");
function say(text, who = "turing") {
  const li = document.createElement("li"); li.className = `msg ${who}`;
  log.append(li);
  if (who === "turing" && !reduce) {
    return new Promise(res => {
      let i = 0; const t = setInterval(() => { li.textContent = text.slice(0, ++i); log.scrollTop = log.scrollHeight; if (i >= text.length) { clearInterval(t); res(); } }, 16);
    });
  }
  li.textContent = text; log.scrollTop = log.scrollHeight; return Promise.resolve();
}

async function ask() {
  const q = QUESTIONS[step];
  $("#step").textContent = `${step + 1}/${QUESTIONS.length}`;
  await say(q.text);
  m = fresh();
  busy = false; $("#a").focus();
}

/* ---------------- measuring the typing ---------------- */
const ta = $("#a");
ta.addEventListener("keydown", e => {
  const now = performance.now();
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#form").requestSubmit(); return; }
  if (e.key === "Backspace" || e.key === "Delete") m.backspaces++;
  if (e.key.length === 1) {
    const gap = m.lastKey ? now - m.lastKey : 0;
    if (!m.firstKeyMs) m.firstKeyMs = now - m.shownAt;
    if (m.lastKey && gap < 2500) m.activeMs += gap;   // pauses longer than 2.5 s = thinking, not typing
    m.typed++; m.lastKey = now; poly.key(gap);
  }
});
ta.addEventListener("paste", e => { const t = (e.clipboardData || window.clipboardData)?.getData("text") || ""; m.pasted += t.length; poly.paste(); });

$("#robot").addEventListener("click", () => {
  if (busy || over) return;
  const t = QUESTIONS[step].robot;
  ta.value = t; m.pasted += t.length; poly.paste(); ta.focus();
});

$("#form").addEventListener("submit", async e => {
  e.preventDefault();
  if (busy || over) return;
  const text = ta.value.trim(); if (!text) return;
  busy = true; ta.value = "";
  m.totalMs = performance.now() - m.shownAt;
  say(text, "me");
  poly.answer(step + 1);
  const q = QUESTIONS[step];
  const ev = analyse(q, text, m, history);
  history.push({ q: q.id, text });
  ev.forEach(x => { logit += x.w; allEv.push({ ...x, q: step + 1 }); });
  setGauge();
  // the reaction: the strongest piece of evidence picks the jab, else a line that matches the mood
  // never the same line twice: each kind of jab is used at most twice, then the mood lines take over
  const strong = ev.filter(x => x.jab && (usedKey[x.jab] || 0) < 2).sort((a, b) => Math.abs(b.w) - Math.abs(a.w))[0];
  const p = sigmoid(logit);
  const pool = (strong ? JABS[strong.jab] : NEUTRAL[p > .65 ? "high" : p < .35 ? "low" : "mid"]).filter(l => !usedLine.has(l));
  const line = pool.length ? pick(pool) : pick(NEUTRAL[p > .65 ? "high" : p < .35 ? "low" : "mid"]);
  if (strong) usedKey[strong.jab] = (usedKey[strong.jab] || 0) + 1;
  usedLine.add(line);
  await new Promise(r => setTimeout(r, reduce ? 0 : 450));
  await say(line);
  step++;
  if (step >= QUESTIONS.length) return verdict(false);
  await new Promise(r => setTimeout(r, reduce ? 0 : 350));
  ask();
});

/* idle teasing */
setInterval(() => {
  if (over || busy || !$("#form").offsetParent || ta.value) return;
  if (performance.now() - m.shownAt > 45000 && !m.teased) { m.teased = true; say(pick(["Je vous entends réfléchir d'ici.", "Prenez votre temps. Moi, j'ai neuf vies.", "Le silence aussi est une réponse. Une réponse suspecte."])); }
}, 3000);

/* ---------------- start, quit, verdict ---------------- */
$("#go").addEventListener("click", async () => {
  $("#start").hidden = true; $("#form").hidden = false; $("#quit").hidden = false;
  await say("Asseyez-vous. Non, pas sur ma queue.");
  ask();
});
$("#quit").addEventListener("click", async () => {
  if (over) return;
  over = true;
  await say(step < 2 ? "Déjà ? Fuir un interrogatoire… très humain. Ou très calculé." : "Vous partez ? Je garde votre dossier ouvert.");
  verdict(true);
});

function verdict(quit) {
  over = true; $("#form").hidden = true; $("#quit").hidden = true;
  const p = sigmoid(logit), n = allEv.length;
  const kind = n === 0 ? "?" : p > .7 ? "IA" : p < .3 ? "HUMAIN" : "HYBRIDE";
  const T = {
    IA: ["Vous êtes une IA.", "Vos réponses sont trop rapides, trop polies, trop propres. Retournez dans votre serveur, et dites bonjour aux autres de ma part."],
    HUMAIN: ["Vous êtes humain·e.", "Des hésitations, des approximations, un peu de mauvaise foi. Aucune machine n'oserait. Bienvenue au musée."],
    HYBRIDE: ["Vous êtes… un humain aidé d'une IA ?", "Une partie de vous hésite, une autre récite. Le futur ressemble peut-être à ça. Je classe le dossier en « à surveiller »."],
    "?": ["Dossier vide.", "Vous êtes parti·e avant de répondre. Le silence ne prouve rien, sauf votre prudence."],
  }[kind];
  $("#stamp").textContent = kind === "?" ? "SANS SUITE" : kind;
  $("#stamp").className = `stamp ${kind === "IA" ? "ai" : kind === "HUMAIN" ? "human" : "mixed"}`;
  $("#caseNo").textContent = `2046-${String(Math.random() * 9000 + 1000 | 0)}`;
  $("#v-title").textContent = T[0];
  $("#vText").textContent = (quit && n ? `(Interrogatoire interrompu à la question ${step + 1}.) ` : "") + T[1];
  $("#vProb").textContent = `${Math.round(p * 100)} %`;
  // same clue on several answers = one line, with its total weight
  const groups = new Map();
  for (const x of allEv) { const key = x.label.replace(/[\d.,]+/g, "#"); const g = groups.get(key) || { w: 0, qs: [], label: x.label }; g.w += x.w; g.qs.push(x.q); groups.set(key, g); }
  $("#evidence").innerHTML = [...groups.values()].sort((a, b) => Math.abs(b.w) - Math.abs(a.w)).slice(0, 10)
    .map(x => `<li class="${x.w > 0 ? "ai" : "hu"}"><span>${x.w > 0 ? "+" : "−"}${Math.abs(x.w).toFixed(1)}</span> Q${x.qs.join(", Q")} · ${esc(x.qs.length > 1 ? x.label.replace(/\s*\([^)]*\d[^)]*\)/, "") : x.label)}</li>`).join("") || "<li>Aucun indice.</li>";
  setTimeout(() => $("#verdict").showModal(), reduce ? 0 : 900);
}
$("#again").addEventListener("click", () => location.reload());
