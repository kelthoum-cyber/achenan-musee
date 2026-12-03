/* LUMI DE POCHE · interface + « carte de la mémoire » (canvas 2D, aucune bibliothèque)
   Les fiches de Lumi sont des étoiles sur une sphère qui tourne lentement.
   À chaque question, les mots voyagent vers le centre, et la fiche choisie s'allume. */
import { ask, CARDS, STATS, isArabic } from "./brain.js";

window.lumiReady = true;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const prefs = { simple: false, voice: false, big: false };
try { Object.assign(prefs, JSON.parse(localStorage.getItem("lumi-prefs") || "{}")); } catch (e) {}
const savePrefs = () => { try { localStorage.setItem("lumi-prefs", JSON.stringify(prefs)); } catch (e) {} };

/* ---------------- offline: service worker + network status ---------------- */
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
function net() {
  const on = navigator.onLine;
  $("#net").classList.toggle("off", !on);
  $("#netText").textContent = on ? "En ligne · je n'en ai pas besoin" : "Hors-ligne · je fonctionne quand même";
}
addEventListener("online", net); addEventListener("offline", net); net();
$("#mCards").textContent = `${STATS.cards} · ${STATS.words} mots`;
// real weight of Lumi's own files, measured by the browser
addEventListener("load", () => {
  const files = performance.getEntriesByType("resource").filter(r => /\/guide\/(app|brain)\.js|style\.css/.test(r.name));
  const nav = performance.getEntriesByType("navigation")[0];
  const kb = (files.reduce((s, r) => s + (r.decodedBodySize || 0), 0) + (nav?.decodedBodySize || 0)) / 1024;
  if (kb > 1) $("#mWeight").textContent = `${kb.toFixed(0)} Ko`;
});

/* ---------------- toolbar ---------------- */
function applyPrefs() {
  document.documentElement.classList.toggle("big", prefs.big);
  $("#bigger").setAttribute("aria-pressed", prefs.big);
  $("#simple").setAttribute("aria-pressed", prefs.simple);
  $("#voice").setAttribute("aria-pressed", prefs.voice);
}
$("#bigger").onclick = () => { prefs.big = !prefs.big; applyPrefs(); savePrefs(); };
$("#simple").onclick = () => { prefs.simple = !prefs.simple; applyPrefs(); savePrefs(); };
$("#voice").onclick = () => { prefs.voice = !prefs.voice; applyPrefs(); savePrefs(); if (!prefs.voice) speechSynthesis?.cancel(); };
applyPrefs();

function speak(text, lang) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[→←]/g, ", "));
  u.lang = lang === "ar" ? "ar-SA" : "fr-FR";
  const v = speechSynthesis.getVoices().find(v => v.lang.startsWith(u.lang.slice(0, 2)) && v.localService);
  if (v) u.voice = v;
  u.rate = .95; speechSynthesis.speak(u);
}

/* ---------------- chat ---------------- */
const log = $("#log");
const LINKS = { route: "../#salle-", casse: "../casse.html", escape: "../escape/" };
function addMsg(html, who, lang) {
  const li = document.createElement("li");
  li.className = `msg ${who}`; if (lang === "ar") li.dir = "rtl", li.lang = "ar";
  li.innerHTML = html; log.append(li);
  li.scrollIntoView({ block: "end", behavior: reduce ? "auto" : "smooth" });
  return li;
}
function answer(q) {
  q = q.trim(); if (!q) return;
  addMsg(esc(q), "me", isArabic(q) ? "ar" : "fr");
  const r = ask(q, { simple: prefs.simple });
  const ar = r.lang === "ar";
  const pct = Math.round(r.confidence * 100);
  const links = r.kind === "route" ? r.rooms.map(n => `<a href="${LINKS.route}${n}">${ar ? "القاعة" : "Salle"} ${n}</a>`).join("")
    : r.card?.room ? `<a href="${LINKS.route}${r.card.room}">${ar ? "اذهب إلى القاعة" : "Aller à la salle"} ${r.card.room} →</a>`
    : r.card?.id === "jeux" ? `<a href="${LINKS.casse}">Casse-Oubli →</a><a href="${LINKS.escape}">${ar ? "الغرفة المحصنة" : "Chambre forte"} →</a>` : "";
  const pickQ = c => c.q.find(x => isArabic(x) === ar) || c.q[0];
  const sugg = r.kind === "unknown" ? `<div class="sugg">${r.suggestions.map(c => `<button dir="auto" data-q="${esc(pickQ(c))}">${esc(pickQ(c))}</button>`).join("")}</div>` : "";
  const li = addMsg(`
    <p>${esc(r.text)}</p>
    ${links ? `<p class="links">${links}</p>` : ""}
    ${sugg}
    <div class="meta">
      <span class="conf" title="${ar ? "الثقة" : "Confiance"}"><span style="--p:${pct}%"></span></span>
      <span>${ar ? "الثقة" : "confiance"} ${pct} %</span>
      <button class="say" aria-label="${ar ? "استمع" : "Écouter"}">🔊</button>
      <details><summary>${ar ? "لماذا هذا الجواب؟" : "Pourquoi cette réponse ?"}</summary>
        <ul>
          ${r.source ? `<li>${ar ? "المصدر" : "Source"} : ${esc(r.source)}</li>` : ""}
          ${r.hits?.length ? `<li>${ar ? "الكلمات المطابقة" : "Mots reconnus"} : ${r.hits.map(esc).join(", ")}</li>` : ""}
          ${r.why.map(w => `<li>${esc(w)}</li>`).join("")}
          <li>${ar ? "محسوب على جهازك في" : "Calculé sur votre appareil en"} ${r.ms.toFixed(1)} ms</li>
          ${r.card && ["corail", "ville"].includes(r.card.id) ? `<li>${ar ? "تنبيه: هذه ذكرى متخيلة من المستقبل" : "Attention : souvenir imaginé du futur, pas un fait"}</li>` : ""}
        </ul>
      </details>
    </div>`, "lumi", r.lang);
  li.querySelector(".say").onclick = () => speak(r.text, r.lang);
  li.querySelectorAll(".sugg button").forEach(b => b.onclick = () => answer(b.dataset.q));
  if (prefs.voice) speak(r.text, r.lang);
  $("#mMs").textContent = `${r.ms.toFixed(1)} ms`;
  mind.light(r, q);
}
$("#form").addEventListener("submit", e => { e.preventDefault(); answer($("#q").value); $("#q").value = ""; });
const CHIPS = ["J'ai 10 minutes avec des enfants", "C'est quoi AlphaFold ?", "Je vois mal", "Ça marche sans Internet ?", "Tu peux te tromper ?", "ما هو الثقب الأسود؟", "لدي 15 دقيقة"];
$("#chips").innerHTML = CHIPS.map(c => `<button dir="auto">${esc(c)}</button>`).join("");
$("#chips").addEventListener("click", e => { const b = e.target.closest("button"); if (b) answer(b.textContent); });
addMsg(esc("Bonjour ! Je suis Lumi, la guide du musée, en version de poche. Je réponds en français et en arabe, même sans Internet. Que voulez-vous savoir ?"), "lumi", "fr");

/* ---------------- the mind map: cards as stars on a slow sphere ---------------- */
const mind = (() => {
  const cv = $("#mind"), ctx = cv.getContext("2d");
  let W = 0, H = 0, dpr = 1;
  const pal = { science: "#7090C8", espace: "#D2A04C", ia: "#B07AC0", climat: "#5A9178", sante: "#C65A42", futur: "#5FD08A", acces: "#F3EDE2", lumi: "#D2A04C", jeu: "#E07A5F", pratique: "#BDB5A8" };
  const NAMES = { "acces-moteur": "mobilité", "acces-vue": "vue & voix", simple: "phrases simples", enfant: "enfants", jeux: "jeux", horsligne: "hors-ligne", qui: "qui est Lumi", limites: "limites", vieprivee: "vie privée", prix: "gratuit", equipe: "équipe", salut: "bonjour" };
  // spread the cards evenly on a sphere (Fibonacci sphere)
  const stars = CARDS.map((c, i) => {
    const y = 1 - (i + .5) / CARDS.length * 2, r = Math.sqrt(1 - y * y), th = i * 2.39996;
    return { c, x: Math.cos(th) * r, y, z: Math.sin(th) * r, glow: 0, color: pal[c.tags[0]] || "#D2A04C", label: c.room ? `Salle ${c.room}` : NAMES[c.id] || c.id };
  });
  // background dust = the vocabulary
  const dust = Array.from({ length: Math.min(STATS.words, 380) }, () => { const u = Math.random() * 2 - 1, t = Math.random() * 6.283, r = Math.sqrt(1 - u * u) * (1.15 + Math.random() * .5); return { x: Math.cos(t) * r, y: u * 1.3, z: Math.sin(t) * r }; });
  let words = [], rot = 0, think = 0, target = null, hue = 0;

  function resize() { dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; }
  addEventListener("resize", resize); resize();

  function project(p, R) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const x = p.x * c - p.z * s, z = p.x * s + p.z * c, y = p.y;
    const tilt = .35, y2 = y * Math.cos(tilt) - z * Math.sin(tilt), z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
    const f = 2.6 / (2.6 + z2);
    return { x: W / 2 + x * R * f, y: H / 2 + y2 * R * f, z: z2, f };
  }

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const R = Math.min(W, H) * .36;
    rot += reduce ? 0 : .0016 + think * .02;
    think *= .96;

    // dust
    ctx.fillStyle = "rgba(243,237,226,.35)";
    for (const d of dust) { const p = project(d, R); ctx.globalAlpha = .15 + (1 - p.z) * .2; ctx.fillRect(p.x, p.y, 1.2 * p.f, 1.2 * p.f); }
    ctx.globalAlpha = 1;

    // Lumi at the centre: a warm lantern that breathes
    const br = 1 + Math.sin(t / 700) * .05 + think * .3;
    const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, R * .45 * br);
    g.addColorStop(0, "rgba(255,226,168,.95)"); g.addColorStop(.25, "rgba(210,160,76,.55)"); g.addColorStop(1, "rgba(210,160,76,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(W / 2, H / 2, R * .45 * br, 0, 7); ctx.fill();

    // stars, back to front
    const P = stars.map(s => ({ s, p: project(s, R) })).sort((a, b) => b.p.z - a.p.z);
    for (const { s, p } of P) {
      s.glow *= .985;
      if (s === target) {
        ctx.strokeStyle = s.color; ctx.globalAlpha = .25 + s.glow * .6; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(W / 2, H / 2); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
      const r = (2.5 + s.glow * 9) * p.f;
      ctx.globalAlpha = .35 + (1 - p.z) * .3 + s.glow * .5;
      if (s.glow > .05) { const gg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4); gg.addColorStop(0, s.color); gg.addColorStop(1, "transparent"); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(p.x, p.y, r * 4, 0, 7); ctx.fill(); }
      ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
      if (s.glow > .2 || p.z < -.5) { ctx.globalAlpha = Math.max(s.glow, .5); ctx.fillStyle = "#F3EDE2"; ctx.font = `${11 * p.f}px Atkinson Hyperlegible, system-ui`; ctx.fillText(s.label, p.x + r + 4, p.y + 4); }
    }
    ctx.globalAlpha = 1;

    // question words flying into the lantern
    words = words.filter(w => w.k < 1);
    for (const w of words) {
      w.k += reduce ? 1 : .012;
      const e = 1 - Math.pow(1 - w.k, 3);
      ctx.globalAlpha = 1 - w.k; ctx.fillStyle = "#F3EDE2"; ctx.font = "13px Atkinson Hyperlegible, system-ui";
      ctx.fillText(w.t, w.x + (W / 2 - w.x) * e, w.y + (H / 2 - w.y) * e);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  return {
    light(r, q) {
      think = 1;
      words = q.split(/\s+/).slice(0, 8).map((t, i) => { const a = i / 8 * 6.28 + Math.random(); return { t, x: W / 2 + Math.cos(a) * W * .45, y: H / 2 + Math.sin(a) * H * .45, k: 0 }; });
      target = null;
      const ids = r.kind === "route" ? CARDS.filter(c => r.rooms.includes(c.room)).map(c => c.id) : r.card ? [r.card.id] : r.suggestions.map(c => c.id);
      stars.forEach(s => { if (ids.includes(s.c.id)) { s.glow = r.kind === "unknown" ? .4 : 1; target = target || s; } });
    },
  };
})();
