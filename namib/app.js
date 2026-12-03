/* NAMIB · cockpit de l'explorateur
   Nuit de l'Info 2026 · sujet 2018 « L'assistance numérique d'un explorateur en conditions extrêmes »
   Pure JavaScript, aucune dépendance. Les capteurs sont simulés avec un modèle réaliste
   du désert du Namib (été austral) ; le GPS et l'accéléromètre du téléphone sont utilisés s'ils sont autorisés. */
(() => {
"use strict";

/* ---------------- helpers ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pad = n => String(n).padStart(2, "0");
const fmtTime = m => { m = ((m % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ":" + pad(Math.floor(m % 60)); };
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const store = {
  get(k, d) { try { const v = localStorage.getItem("namib." + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("namib." + k, JSON.stringify(v)); } catch {} }
};
function fitCanvas(c) {
  const dpr = window.devicePixelRatio || 1, w = c.clientWidth || c.width, h = c.clientHeight || c.height;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const ctx = c.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return { ctx, w, h };
}

/* ---------------- state ---------------- */
const CAMP = { lat: -24.7275, lon: 15.2950 };          // près de Sossusvlei, Namibie
const M_PER_UNIT = 5;                                  // carte : 1 unité SVG = 5 m
const S = {
  min: 16 * 60 + 50,            // horloge de mission (minutes)
  day: 37,
  fast: false,
  heat: 0, storm: 0, stormEta: null, forcedNight: false,
  noise: { a: 0, w: 0, h: 0 },
  env: {}, phys: { hr: 92, core: 37.6, hyd: 93, spo: 97 },
  water: 46.5,                  // litres au camp
  me: { x: 214, y: 188 }, q: { x: 226, y: 198, bat: 78, mode: "follow", target: null, temp: 51 },
  c: { ang: 0, bat: 64, laps: 12, det: store.get("cDet", 1), last: "06:42" },
  sat: true, queue: [],
  lastSign: Date.now(), deadLimit: 600, okOpen: false, sos: false,
  steps: 4820, act: [], hist: { hr: [], core: [], hyd: [], spo: [] },
  riskLvl: 0, alerts: [], voice: true, snake: null,
  vigNow: null, vigHist: store.get("vigHist", [88, 86, 90, 84, 83, 87, 81, 79, 82, 80]),
};

/* ---------------- environment model ---------------- */
function sunAt(m) { const h = (m / 60) % 24; return Math.max(0, Math.sin(Math.PI * (h - 6.2) / 13)); }
function envAt(m, withNoise) {
  const h = (m / 60) % 24;
  const warm = Math.pow(Math.max(0, Math.sin(Math.PI * (h - 5.5) / 19)), 1.4);   // max vers 15 h
  let air = 13 + 33 * warm + S.heat;
  let ground = air + 26 * sunAt(m) + (S.heat ? S.heat * 0.6 : 0);
  let hum = 4 + 22 * Math.pow(1 - warm, 2);
  let wind = 9 + 9 * Math.sin(Math.PI * (h - 9) / 12) ** 2;
  if (withNoise) { air += S.noise.a; ground += S.noise.a * 1.6; wind += S.noise.w; hum += S.noise.h; }
  if (S.storm) { wind = lerp(wind, 68, S.storm); hum += 3 * S.storm; ground -= 4 * S.storm; }
  return {
    air: +air.toFixed(1), ground: +ground.toFixed(1), hum: Math.round(clamp(hum, 2, 60)),
    wind: Math.round(clamp(wind, 0, 90)), uv: +(11.5 * sunAt(m)).toFixed(1),
    dir: S.storm ? "E" : (h > 11 && h < 20 ? "SO" : "E")
  };
}
function isNight() { const h = (S.min / 60) % 24; return h < 6 || h >= 19.3; }

/* ---------------- risk & decision aid ---------------- */
function computeRisk() {
  const e = S.env, p = S.phys;
  let r = 0;
  r += clamp((e.air - 30) / 18, 0, 1) * 30;
  r += clamp((e.ground - 45) / 30, 0, 1) * 10;
  r += clamp((p.core - 37.3) / 1.7, 0, 1) * 30;
  r += clamp((97 - p.hyd) / 20, 0, 1) * 20;
  r += clamp((p.hr - 95) / 50, 0, 1) * 5;
  r += S.storm * 12;
  if (S.vigNow !== null && S.vigNow < 70) r += 8;
  return Math.round(clamp(r, 0, 100));
}
function riskInfo(r) {
  const e = S.env, p = S.phys;
  if (S.sos) return { lvl: 3, label: "SOS en cours", advice: "Le QG est prévenu. QrX16 vient vous chercher. Restez à l'ombre, ne bougez plus.", short: "Restez à l'ombre. QrX16 arrive." };
  if (r >= 75) return { lvl: 3, label: "Danger · coup de chaleur", advice: `Arrêtez tout effort. Ombre + 1 L d'eau salée maintenant. Si la température interne dépasse 39 °C, montez dans QrX16.`, short: "Stop. Ombre. Buvez 1 L." };
  if (r >= 55) return { lvl: 2, label: "Risque de coup de chaleur", advice: `Reporter le départ du raid de 24 h. ${p.hyd < 90 ? "Buvez 0,5 L maintenant. " : ""}Aucun effort entre 11 h et 17 h.`, short: "Reportez le départ. Buvez." };
  if (r >= 32) return { lvl: 1, label: "Vigilance", advice: `Effort modéré seulement. ${e.uv > 8 ? "UV extrêmes : chèche et lunettes. " : ""}Buvez toutes les 20 min.`, short: "Effort modéré. Buvez souvent." };
  return { lvl: 0, label: "Conditions favorables", advice: isNight() ? "Bonne fenêtre pour marcher ou faire la maintenance. Pensez à la lampe frontale." : "Créneau favorable. Départ possible selon la check-list.", short: "Tout va bien." };
}
const LVL_COLORS = () => [css("--green"), css("--ochre"), css("--red"), css("--red")];

/* ---------------- alerts (visual + sound + vibration + voice) ---------------- */
let audio;
function beep(level) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const n = level >= 2 ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.22;
      o.type = "square"; o.frequency.value = level >= 2 ? 880 : 620;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.18);
    }
  } catch {}
}
function speak(txt) {
  if (!S.voice || !("speechSynthesis" in window)) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = "fr-FR"; u.rate = 1.02; speechSynthesis.speak(u); } catch {}
}
function raise(level, title, detail, opts = {}) {
  const a = { level, title, detail, screen: opts.screen, at: S.min };
  S.alerts.unshift(a);
  showStrip();
  beep(level);
  if (navigator.vibrate) navigator.vibrate(level >= 2 ? [300, 120, 300, 120, 300] : [200]);
  speak(opts.say || title);
  transmit(level >= 2 ? "crit" : "warn", "ALERTE · " + title);
  updateFatigue();
}
function showStrip() {
  const el = $("#alertStrip"), a = S.alerts[0];
  if (!a) { el.hidden = true; return; }
  el.hidden = false;
  el.className = "alert-strip flash" + (a.level < 2 ? " warn" : "");
  el.innerHTML = `<span class="a-ico">!</span><span class="a-txt">${a.title}<small>${a.detail}</small></span><small>${fmtTime(a.at)} ✕</small>`;
}
$("#alertStrip").addEventListener("click", () => {
  const a = S.alerts.shift();
  if (a && a.screen) go(a.screen);
  showStrip(); updateFatigue();
});

/* ---------------- HQ link / transmissions ---------------- */
const LOG = store.get("log", []);
function transmit(cls, text, dir = "↑") {
  const entry = { t: fmtTime(S.min), cls, text, dir };
  if (!S.sat && dir === "↑") { S.queue.push(entry); renderLog(); return; }
  LOG.unshift(entry); if (LOG.length > 60) LOG.length = 60; store.set("log", LOG); renderLog();
}
function renderLog() {
  const q = S.queue.map(e => `<li class="${e.cls}"><time>${e.t}</time><span class="dir">EN ATTENTE</span>${e.text}</li>`).join("");
  $("#log").innerHTML = q + LOG.map(e => `<li class="${e.cls}"><time>${e.t}</time><span class="dir">${e.dir === "↑" ? "ENVOYÉ" : "QG"}</span>${e.text}</li>`).join("");
}
function hqReply(text, delay = 4000) { setTimeout(() => { if (S.sat) transmit("ok", text, "↓"); }, delay); }
$("#msgSend").addEventListener("click", sendMsg);
$("#msgIn").addEventListener("keydown", e => { if (e.key === "Enter") sendMsg(); });
function sendMsg() {
  const v = $("#msgIn").value.trim(); if (!v) return;
  transmit("", v); $("#msgIn").value = "";
  hqReply(S.sat ? "Bien reçu Stéphane. On garde un œil sur vos constantes." : "");
}

/* ---------------- navigation ---------------- */
function go(name) {
  $$(".screen").forEach(s => s.classList.toggle("active", s.id === "s-" + name));
  $$("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.s === name));
  if (name === "map") drawMap();
  if (name === "vital") drawVig();
  if (name === "cockpit") drawHist();
}
$$("#tabs button").forEach(b => b.addEventListener("click", () => go(b.dataset.s)));

/* ---------------- COCKPIT ---------------- */
function setGauge(id, val, max, warmAt, hotAt, invert) {
  $("#v" + id).textContent = val;
  const pct = clamp(val / max, 0, 1) * 100;
  $("#b" + id).style.width = pct + "%";
  const g = $("#v" + id).closest(".gauge");
  const hot = invert ? val <= hotAt : val >= hotAt, warm = invert ? val <= warmAt : val >= warmAt;
  g.classList.toggle("hot", hot); g.classList.toggle("warm", !hot && warm);
}
function renderCockpit() {
  const e = S.env, p = S.phys;
  setGauge("Ground", Math.round(e.ground), 80, 55, 65);
  setGauge("Air", Math.round(e.air), 55, 36, 44);
  setGauge("Hum", e.hum, 60, 8, 5, true);
  setGauge("Wind", e.wind, 90, 30, 50);
  setGauge("Uv", e.uv, 12, 6, 9);
  setGauge("Water", S.water.toFixed(1), 60, 20, 12, true);
  $("#vWindDir").textContent = e.dir;
  $("#vHr").textContent = Math.round(p.hr);
  $("#vCore").textContent = p.core.toFixed(1);
  $("#vHyd").textContent = Math.round(p.hyd);
  $("#vSpo").textContent = Math.round(p.spo);
  tagVital("#vHr", p.hr > 120 ? 2 : p.hr > 100 ? 1 : 0);
  tagVital("#vCore", p.core >= 38.8 ? 2 : p.core >= 38 ? 1 : 0);
  tagVital("#vHyd", p.hyd < 82 ? 2 : p.hyd < 90 ? 1 : 0);
  tagVital("#vSpo", p.spo < 93 ? 2 : 0);
  $(".beat").style.animationDuration = (60 / p.hr).toFixed(2) + "s";
  spark("#sparkHr", S.hist.hr, css("--red"));
  spark("#sparkCore", S.hist.core, css("--ochre"));
  spark("#sparkHyd", S.hist.hyd, css("--sky"));
  spark("#sparkSpo", S.hist.spo, css("--green"));

  const r = computeRisk(), info = riskInfo(r), col = LVL_COLORS()[info.lvl];
  $("#verdict").style.setProperty("--lvl", col);
  $("#riskNum").textContent = r;
  $("#riskRing").style.strokeDashoffset = 327 * (1 - r / 100);
  $("#riskLabel").textContent = info.label;
  $("#riskAdvice").textContent = info.advice;
  // automatic alert on threshold crossing (with hysteresis)
  if (info.lvl >= 2 && S.riskLvl < 2) raise(2, info.label, info.advice, { screen: "cockpit", say: info.label + ". " + info.short });
  S.riskLvl = info.lvl;
  S.risk = r; S.info = info;
}
function tagVital(sel, l) { const v = $(sel).closest(".vital"); v.classList.toggle("warn", l === 1); v.classList.toggle("crit", l === 2); }
function spark(sel, arr, color) {
  const c = $(sel); const { ctx, w, h } = fitCanvas(c); ctx.clearRect(0, 0, w, h);
  if (arr.length < 2) return;
  const mn = Math.min(...arr), mx = Math.max(...arr), rng = mx - mn || 1;
  ctx.beginPath();
  arr.forEach((v, i) => { const x = i / (arr.length - 1) * w, y = h - 3 - (v - mn) / rng * (h - 6); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.globalAlpha = .12; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1;
}

const ICON = {
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" stroke="currentColor" stroke-width="2"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="currentColor"/></svg>',
  wind: '<svg viewBox="0 0 24 24"><path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  storm: '<svg viewBox="0 0 24 24"><path d="M2 7h14M4 11h17M2 15h12M6 19h13" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="4 2"/></svg>',
  fog: '<svg viewBox="0 0 24 24"><path d="M3 9h18M5 13h14M3 17h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};
function renderForecast() {
  const start = Math.ceil(S.min / 360) * 360;
  let html = "";
  for (let i = 0; i < 12; i++) {
    const m = start + i * 360, e = envAt(m, false), h = (m / 60) % 24;
    const stormHere = S.stormEta !== null && m >= S.stormEta - 180 && m <= S.stormEta + 360;
    const wind = stormHere ? 65 : e.wind;
    const ic = stormHere ? "storm" : h < 6 || h >= 19 ? (e.hum > 22 ? "fog" : "moon") : wind > 25 ? "wind" : "sun";
    const dayLbl = i === 0 ? "" : (Math.floor(m / 1440) > Math.floor(S.min / 1440) ? "J+" + (Math.floor(m / 1440) - Math.floor(S.min / 1440)) + " " : "");
    html += `<div class="fc${stormHere || e.air > 44 ? " alert" : ""}"><small>${dayLbl}${fmtTime(m)}</small>${ICON[ic]}<b>${Math.round(e.air)}°</b><span class="fc-sub">${wind} km/h</span></div>`;
  }
  $("#forecast").innerHTML = html;
}
let histData = null;
function buildHist() {
  histData = [];
  for (let k = 96; k >= 0; k--) {
    const m = S.min - k * 60, e = envAt(m, false), n = Math.sin(k * 1.7) * 1.2;
    histData.push({ g: e.ground + n * 1.5, a: e.air + n, h: e.hum + Math.cos(k) * 1.5 });
  }
}
function drawHist() {
  const c = $("#histChart"); if (!c.offsetParent) return;
  if (!histData) buildHist();
  const { ctx, w, h } = fitCanvas(c); ctx.clearRect(0, 0, w, h);
  const pl = 26, pb = 16, H = h - pb, W = w - pl;
  ctx.font = "10px JetBrains Mono, monospace"; ctx.fillStyle = css("--mute"); ctx.strokeStyle = css("--line");
  for (let v = 0; v <= 80; v += 20) { const y = H - v / 80 * (H - 6); ctx.fillText(v, 2, y + 3); ctx.beginPath(); ctx.moveTo(pl, y); ctx.lineTo(w, y); ctx.stroke(); }
  ["J-4", "J-3", "J-2", "J-1", "auj."].forEach((t, i) => ctx.fillText(t, pl + i * W / 4 - (i === 4 ? 26 : 0), h - 3));
  const line = (key, col) => {
    ctx.beginPath(); histData.forEach((d, i) => { const x = pl + i / (histData.length - 1) * W, y = H - d[key] / 80 * (H - 6); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.stroke();
  };
  line("g", css("--red")); line("a", css("--ochre")); line("h", css("--sky"));
}

/* ---------------- MAP ---------------- */
const HELI = { x: 322, y: 86 }, CAMPP = { x: 200, y: 200 };
const ROUTE = [
  { d: "J1", name: "Camp → Vallée du Tsauchab", km: 15, note: "Départ 05:00 · retour avant 11:00 à l'ombre" },
  { d: "J2", name: "Tsauchab → Pan de Sossusvlei", km: 17, note: "Bivouac au pied des dunes" },
  { d: "J3", name: "Sossusvlei → Deadvlei · Big Daddy", km: 12, note: "Dune de 325 m · ascension de nuit" },
  { d: "J4", name: "Deadvlei → Camp", km: 18, note: "Récupération possible par QrX16" },
];
function buildMapBase() {
  const svg = $("#map");
  let dunes = "";
  for (let i = 0; i < 16; i++) {
    const y0 = 20 + i * 26; let d = `M -10 ${y0}`;
    for (let x = 0; x <= 420; x += 20) d += ` L ${x} ${(y0 + Math.sin(x / 38 + i * 1.3) * 9 + Math.sin(x / 13 + i) * 3).toFixed(1)}`;
    dunes += `<path d="${d}" fill="none" stroke="#a8461c" stroke-opacity="${(0.10 + (i % 3) * 0.05).toFixed(2)}" stroke-width="${i % 3 ? 1 : 2}"/>`;
  }
  svg.innerHTML = `
  <defs>
    <radialGradient id="sandG" cx="40%" cy="40%" r="80%"><stop offset="0" stop-color="#f5e0b4"/><stop offset="1" stop-color="#dcae70"/></radialGradient>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#3a2614" stroke-opacity=".05"/></pattern>
  </defs>
  <rect width="400" height="400" fill="url(#sandG)"/>${dunes}<rect width="400" height="400" fill="url(#grid)"/>
  <path d="M200 200 C 240 170, 280 140, 300 100 S 360 40, 410 20" fill="none" stroke="#3a2614" stroke-width="2" stroke-dasharray="6 5" opacity=".7"/>
  <text x="352" y="44" fill="#3a2614" font-size="10" font-family="JetBrains Mono" opacity=".8">J1 →</text>
  <circle cx="200" cy="200" r="8" fill="none" stroke="#477a33" stroke-dasharray="2 3" opacity=".35" transform="scale(1)" id="perimeter"/>
  <circle cx="200" cy="200" r="40" fill="none" stroke="#477a33" stroke-opacity=".35" stroke-dasharray="3 4"/>
  <g transform="translate(200 200)"><rect x="-9" y="-9" width="18" height="18" rx="3" fill="#3a2614"/><path d="M-5 4 0-5 5 4z" fill="#f5e0b4"/></g>
  <text x="200" y="226" text-anchor="middle" fill="#3a2614" font-size="10" font-family="Barlow Condensed" letter-spacing="1.5">CAMP</text>
  <g transform="translate(${HELI.x} ${HELI.y})"><circle r="12" fill="none" stroke="#2c6fa3" stroke-width="2"/><text y="4" text-anchor="middle" fill="#2c6fa3" font-size="12" font-weight="700" font-family="Barlow Condensed">H</text></g>
  <text x="${HELI.x}" y="${HELI.y + 26}" text-anchor="middle" fill="#2c6fa3" font-size="9" font-family="Barlow Condensed" letter-spacing="1">HÉLISURFACE</text>
  <g transform="translate(372 368)"><path d="M0-16 6 4 0 0-6 4z" fill="#3a2614"/><text y="14" text-anchor="middle" fill="#3a2614" font-size="9" font-family="JetBrains Mono">N</text></g>
  <g transform="translate(16 380)"><path d="M0 0h40" stroke="#3a2614" stroke-width="2"/><path d="M0-4v8M40-4v8" stroke="#3a2614"/><text x="46" y="4" fill="#3a2614" font-size="9" font-family="JetBrains Mono">200 m</text></g>
  <g id="snakeMark"></g>
  <g id="chMark"><circle r="5" fill="#477a33"/><circle r="9" fill="none" stroke="#477a33" opacity=".5"><animate attributeName="r" values="5;14" dur="1.6s" repeatCount="indefinite"/><animate attributeName="opacity" values=".6;0" dur="1.6s" repeatCount="indefinite"/></circle></g>
  <g id="qMark"><rect x="-7" y="-5" width="14" height="10" rx="2" fill="#a8461c"/><text y="-9" text-anchor="middle" fill="#a8461c" font-size="8" font-family="JetBrains Mono">QrX16</text></g>
  <g id="meMark"><circle r="14" fill="#3a2614" opacity=".12"/><circle r="6" fill="#3a2614" stroke="#f5e0b4" stroke-width="2"/></g>`;
  $("#route").innerHTML = ROUTE.map(r => `<li><span class="d">${r.d}</span><span>${r.name}<small>${r.km} km · ${r.note}</small></span><span class="st">prévu</span></li>`).join("");
}
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y) * M_PER_UNIT; }
function fmtDist(m) { return m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(2) + " km"; }
function toLatLon(p) {
  const dx = (p.x - 200) * M_PER_UNIT, dy = (200 - p.y) * M_PER_UNIT;
  return { lat: CAMP.lat + dy / 110540, lon: CAMP.lon + dx / (111320 * Math.cos(CAMP.lat * Math.PI / 180)) };
}
function dms(v, pos, neg) { const a = Math.abs(v), d = Math.floor(a), m = (a - d) * 60; return `${d}°${m.toFixed(2)}′${v < 0 ? neg : pos}`; }
let realGPS = null;
function drawMap() {
  const ch = { x: 200 + Math.cos(S.c.ang) * 8, y: 200 + Math.sin(S.c.ang) * 8 };
  $("#chMark").setAttribute("transform", `translate(${ch.x.toFixed(1)} ${ch.y.toFixed(1)})`);
  $("#qMark").setAttribute("transform", `translate(${S.q.x.toFixed(1)} ${S.q.y.toFixed(1)})`);
  $("#meMark").setAttribute("transform", `translate(${S.me.x.toFixed(1)} ${S.me.y.toFixed(1)})`);
  $("#snakeMark").innerHTML = S.snake ? `<g transform="translate(${S.snake.x} ${S.snake.y})"><circle r="16" fill="#c23b22" opacity=".18"><animate attributeName="r" values="10;20;10" dur="1.2s" repeatCount="indefinite"/></circle><path d="M-8 3c3-6 5 4 8-2s5 4 8-2" fill="none" stroke="#c23b22" stroke-width="2.2" stroke-linecap="round"/></g>` : "";
  const ll = realGPS || toLatLon(S.me);
  $("#posTxt").textContent = `${dms(ll.lat, "N", "S")} ${dms(ll.lon, "E", "O")}`;
  $("#distCamp").textContent = fmtDist(dist(S.me, CAMPP));
  $("#distHeli").textContent = fmtDist(dist(S.me, HELI));
  // route status
  const postponed = S.risk >= 55 || S.stormEta !== null;
  $$("#route li").forEach((li, i) => { li.className = i === 0 ? "now" : ""; li.querySelector(".st").textContent = i === 0 ? (postponed ? "REPORTÉ" : "DEMAIN 05:00") : "J+" + (i + 1); });
  // robots
  $("#qBat").textContent = Math.round(S.q.bat) + "%";
  $("#qDist").textContent = fmtDist(dist(S.me, S.q));
  $("#qTemp").textContent = Math.round(S.q.temp) + "°C";
  $("#cBat").textContent = Math.round(S.c.bat) + "%";
  $("#cLaps").textContent = S.c.laps;
  $("#cDet").textContent = S.c.det;
  $("#cLast").textContent = S.c.last;
  const qs = { follow: ["Suit l'explorateur", ""], come: ["En route vers vous", "warn"], camp: ["Retour camp · explorateur à bord", "warn"], heli: ["Évacuation hélisurface", "crit"], idle: ["Au camp · recharge solaire", ""] }[S.q.mode];
  const qp = $("#qState"); qp.textContent = qs[0]; qp.className = "pill " + qs[1];
  $$("[data-q]").forEach(b => b.classList.toggle("on", b.dataset.q === S.q.mode));
  const cp = $("#cState"); cp.textContent = S.snake ? "SERPENT DÉTECTÉ" : S.storm ? "Abritée · tempête" : "Ronde · rayon 40 m"; cp.className = "pill " + (S.snake ? "crit" : S.storm ? "warn" : "");
}
$$("[data-q]").forEach(b => b.addEventListener("click", () => commandMule(b.dataset.q)));
function commandMule(mode) {
  S.q.mode = mode;
  const msg = { follow: "QrX16 : mode suivi activé.", come: "QrX16 arrive vers votre position.", camp: "QrX16 : montez à bord, retour automatique au camp.", heli: "QrX16 : évacuation vers l'hélisurface. Le QG est prévenu." }[mode];
  toast(msg); transmit(mode === "heli" ? "crit" : "", "Commande QrX16 · " + msg);
  if (mode === "heli") { speak("Évacuation vers l'hélisurface"); hqReply("QG : hélicoptère d'astreinte prévenu, décollage estimé dans 40 minutes.", 3000); }
  drawMap();
}
$("#gpsBtn").addEventListener("click", () => {
  if (!navigator.geolocation) return toast("GPS non disponible sur cet appareil.");
  navigator.geolocation.getCurrentPosition(p => {
    realGPS = { lat: p.coords.latitude, lon: p.coords.longitude };
    toast(`GPS réel : précision ${Math.round(p.coords.accuracy)} m`); $("#gpsBtn").textContent = "GPS réel actif"; drawMap();
  }, () => toast("GPS refusé : position simulée conservée."), { enableHighAccuracy: true, timeout: 10000 });
});

/* ---------------- TASKS / PROTOCOLS ---------------- */
const TASKS = [
  ["sante-matin", "Bilan de santé matinal", "Santé", "Poids, tension, FC de repos", 7 * 60],
  ["sang", "Prélèvement · protocole I.D.E.E.", "Science", "Tube 3 · centrifuger 10 min", 7 * 60 + 30],
  ["solaire", "Dépoussiérer les panneaux solaires", "Énergie", "Sable = −30 % de production", 8 * 60],
  ["eolienne", "Contrôle de l'éolienne", "Énergie", "Haubans, roulements, pales", 9 * 60],
  ["eau", "Réserve d'eau & filtration", "Survie", "Niveau cuves, pastilles, fuite", 10 * 60],
  ["argos", "Test de la balise Argos", "Survie", "Émission test vers le QG", 11 * 60],
  ["hydra", "Analyse d'urine · hydratation", "Santé", "Bandelette densité", 12 * 60],
  ["meteo", "Relevé station météo", "Science", "Upload des données brutes", 13 * 60],
  ["sat", "Fenêtre satellite QG", "Télécom", "Rapport quotidien + photos", 14 * 60],
  ["lune", "Expérience « habitat lunaire »", "Science", "Température du module, CO₂", 15 * 60],
  ["qrx", "Maintenance QrX16", "Robots", "Filtres à air, pression des pneus", 16 * 60],
  ["ch", "Nettoyer les capteurs de CH2019", "Robots", "Lentille IR + recharge", 17 * 60],
  ["batt", "Relevé des batteries du camp", "Énergie", "Seuil mini 40 % avant la nuit", 18 * 60],
  ["ronde", "Ronde du camp", "Camp", "Ancrages tente, bâches, outils", 19 * 60],
  ["cogn", "Test cognitif du soir", "Santé", "Dans l'onglet Vigilance", 20 * 60],
  ["tente", "Fermer la tente · contrôle serpents & scorpions", "Camp", "Chaussures retournées", 22 * 60],
];
const dayKey = () => "tasks.j" + S.day;
let done = store.get(dayKey(), null);
if (!done) { done = {}; TASKS.forEach(t => { if (t[4] < 12 * 60 && t[0] !== "argos") done[t[0]] = fmtTime(t[4] + 8 + Math.random() * 20); }); }
let taskFilter = "Tout";
function renderTasks() {
  const cats = ["Tout", ...new Set(TASKS.map(t => t[2]))];
  $("#taskFilters").innerHTML = cats.map(c => `<button class="${c === taskFilter ? "on" : ""}" data-c="${c}">${c}</button>`).join("");
  const now = S.min % 1440;
  let late = 0, next = null;
  $("#taskList").innerHTML = TASKS.filter(t => taskFilter === "Tout" || t[2] === taskFilter).map(t => {
    const d = done[t[0]], isLate = !d && now > t[4] + 30, soon = !d && !isLate && t[4] - now < 60 && t[4] >= now - 30;
    return `<li class="task${d ? " done" : ""}${isLate ? " late" : ""}${soon ? " soon" : ""}" data-id="${t[0]}">
      <span class="chk"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></span>
      <span><span class="t-name">${t[1]}</span><small>${d ? "Fait à " + d : t[3]}</small></span>
      <span style="text-align:right"><span class="t-cat">${t[2]}</span><small class="t-due">${isLate ? "en retard · " : ""}${fmtTime(t[4])}</small></span></li>`;
  }).join("");
  TASKS.forEach(t => { if (!done[t[0]] && now > t[4] + 30) late++; if (!done[t[0]] && !next && t[4] + 30 >= now) next = t; });
  const n = Object.keys(done).length, pct = Math.round(n / TASKS.length * 100);
  $("#taskPct").textContent = pct + "%";
  $("#taskRing").style.strokeDashoffset = 214 * (1 - n / TASKS.length);
  $("#taskCount").textContent = `${n} / ${TASKS.length} protocoles`;
  $("#taskNext").textContent = next ? `Prochain : ${next[1]} à ${fmtTime(next[4])}` : late ? "Rattrapez les tâches en retard" : "Journée terminée";
  const b = $("#taskBadge"); b.hidden = !late; b.textContent = late;
  S.tasksTxt = `${n}/${TASKS.length}` + (late ? ` · ${late} en retard` : "");
}
$("#taskFilters").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { taskFilter = b.dataset.c; renderTasks(); } });
$("#taskList").addEventListener("click", e => {
  const li = e.target.closest(".task"); if (!li) return;
  const id = li.dataset.id, t = TASKS.find(x => x[0] === id);
  if (done[id]) delete done[id]; else { done[id] = fmtTime(S.min); transmit("ok", "Protocole validé · " + t[1]); }
  store.set(dayKey(), done); renderTasks();
});

/* ---------------- PACK / SORTIE ---------------- */
const plan = { dur: 4, mode: "mule", diff: 1.3 };
const fixed = {};
const PACK = () => {
  const needH = plan.dur * 24;
  const water = Math.ceil(plan.dur * 8 * plan.diff * 1.2), kcal = Math.round(plan.dur * 4200 * plan.diff / 100) * 100;
  const carryW = plan.mode === "mule" ? 60 : 14;
  const bat = (name, sub, pct, fullDays) => {
    pct = fixed[name] ? 100 : pct; const days = pct / 100 * fullDays;
    const st = days >= plan.dur * 1.25 ? "ok" : days >= plan.dur ? "warn" : "bad";
    return { name, sub, st, pct, lvl: `${pct}% · ${days.toFixed(1)} j`, fix: st === "bad" ? "Recharger (2 h sur le panneau solaire) ou prendre la batterie de rechange" : st === "warn" ? "Marge faible : emporter la batterie externe" : "" };
  };
  return [
    bat("Téléphone satellite Iridium", "Communication QG", 92, 6),
    bat("Radio VHF", "Liaison avec QrX16 et CH2019", 34, 3),
    bat("Balise de détresse Argos", "Déclenchement SOS", 100, 30),
    bat("GPS de poignet", "Navigation + traces", 71, 7),
    bat("Patch physiologique", "Cœur, température, hydratation", 58, 8),
    bat("Lampe frontale", "Marche de nuit", 45, 3),
    { name: "Câble de charge radio (connecteur Lemo)", sub: "Connectique", st: fixed["cable"] ? "ok" : "bad", lvl: fixed["cable"] ? "détecté" : "absent", fix: "Non détecté dans le sac : il est resté sur le chargeur de la tente", key: "cable" },
    { name: `Eau · ${water} L nécessaires`, sub: plan.mode === "mule" ? "Gourdes + réservoir QrX16" : "Gourdes dans le sac", st: carryW >= water ? "ok" : "bad", lvl: `${Math.min(carryW, water)} / ${water} L`, fix: carryW >= water ? "" : "Impossible à porter à pied : partir avec QrX16 ou raccourcir la sortie" },
    { name: `Rations · ${kcal.toLocaleString("fr-FR")} kcal`, sub: "Lyophilisés + sels minéraux", st: "ok", lvl: "OK" },
    { name: "Trousse de secours + kit morsure", sub: "Bande de compression, aspi-venin non !", st: "ok", lvl: "scellée" },
    { name: "Chèche, lunettes, crème UV 50", sub: "Protection solaire", st: "ok", lvl: "OK" },
    { name: "Couverture de survie + bâche d'ombre", sub: "Abri d'urgence", st: "ok", lvl: "OK" },
  ];
};
function renderNeeds() {
  const water = Math.ceil(plan.dur * 8 * plan.diff * 1.2), kcal = Math.round(plan.dur * 4200 * plan.diff / 100) * 100;
  $("#needs").innerHTML = `<div><small>Eau</small><b>${water} L</b></div><div><small>Énergie</small><b>${(kcal / 1000).toFixed(1)}k</b><small>kcal</small></div><div><small>Autonomie</small><b>${plan.dur * 24 >= 24 ? plan.dur * 24 : 6} h</b></div>`;
}
function bindSeg(id, key) {
  $(id).addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    $$(id + " button").forEach(x => x.classList.toggle("on", x === b));
    plan[key] = key === "mode" ? b.dataset.v : +b.dataset.v; renderNeeds(); $("#packList").innerHTML = ""; $("#goBox").hidden = true;
  });
}
bindSeg("#segDur", "dur"); bindSeg("#segMode", "mode"); bindSeg("#segDiff", "diff");
let scanning = false;
$("#scanBtn").addEventListener("click", () => {
  if (scanning) return; scanning = true;
  const items = PACK(), btn = $("#scanBtn"); btn.classList.add("scanning");
  $("#goBox").hidden = true;
  $("#packList").innerHTML = items.map((it, i) => itemHTML(it, i)).join("");
  items.forEach((it, i) => setTimeout(() => {
    const li = $(`#packList [data-i="${i}"]`); li.classList.add("seen", it.st);
    btn.lastChild.textContent = ` Scan… ${i + 1}/${items.length}`;
    if (i === items.length - 1) { scanning = false; btn.classList.remove("scanning"); btn.lastChild.textContent = " Scanner à nouveau"; verdictPack(items); }
  }, 180 + i * 170));
});
function itemHTML(it, i) {
  const ic = { ok: "✓", warn: "!", bad: "✕" }[it.st];
  const batBar = it.pct !== undefined ? `<div class="bat"><span style="width:${it.pct}%;background:${it.st === "ok" ? "var(--green)" : it.st === "warn" ? "var(--ochre)" : "var(--red)"}"></span></div>` : "";
  return `<li class="item" data-i="${i}" data-name="${it.key || it.name}"><span class="ic">${ic}</span><span>${it.name}<small>${it.sub}</small>${it.fix ? `<span class="fix">${it.fix}${it.st !== "ok" && (it.pct !== undefined || it.key) ? " · toucher quand c'est réglé" : ""}</span>` : ""}</span><span class="lvl">${it.lvl}${batBar}</span></li>`;
}
function verdictPack(items) {
  const bad = items.filter(i => i.st === "bad").length, warn = items.filter(i => i.st === "warn").length;
  const box = $("#goBox"); box.hidden = false;
  const weatherBlock = S.risk >= 55 || S.stormEta !== null;
  if (!bad && !weatherBlock) { box.className = "go yes"; box.innerHTML = `<b>GO</b><p>Paquetage complet et opérationnel${warn ? ` · ${warn} point(s) à surveiller` : ""}. Bonne sortie !</p>`; transmit("ok", `Check-list sortie ${plan.dur >= 1 ? plan.dur + " j" : "6 h"} : GO`); speak("Paquetage validé. Bonne sortie."); }
  else { box.className = "go no"; box.innerHTML = `<b>NO-GO</b><p>${bad ? `${bad} problème(s) dans le sac. ` : ""}${weatherBlock ? "Conditions météo / physiologiques défavorables : départ reporté." : ""}</p>`; transmit("warn", `Check-list sortie : NO-GO (${bad} problème(s)${weatherBlock ? ", météo" : ""})`); speak("Départ non validé. " + (bad ? bad + " problèmes dans le sac." : "")); }
}
$("#packList").addEventListener("click", e => {
  const li = e.target.closest(".item"); if (!li || !(li.classList.contains("bad") || li.classList.contains("warn"))) return;
  const n = li.dataset.name; if (n.startsWith("Eau")) return toast("Choisissez « Avec QrX16 » pour emporter assez d'eau.");
  fixed[n] = true; const items = PACK();
  $("#packList").innerHTML = items.map((it, i) => itemHTML(it, i)).join("");
  $$("#packList .item").forEach((el, i) => el.classList.add("seen", items[i].st));
  verdictPack(items);
});

/* ---------------- VIGILANCE ---------------- */
const pad_ = $("#reactPad");
let rt = { phase: "idle", times: [], t0: 0, timer: null, early: 0 };
function reactStart() {
  rt = { phase: "wait", times: [], t0: 0, timer: null, early: 0 }; $("#reactRes").innerHTML = ""; armTrial();
}
function armTrial() {
  rt.phase = "wait"; pad_.className = "react wait"; $("#reactMsg").textContent = "Attendez le vert…";
  rt.timer = setTimeout(() => { rt.phase = "go"; rt.t0 = performance.now(); pad_.className = "react go"; $("#reactMsg").textContent = "TOUCHEZ !"; }, rand(1100, 3200));
}
function reactTap() {
  markAlive();
  if (rt.phase === "idle" || rt.phase === "done") return reactStart();
  if (rt.phase === "wait") { clearTimeout(rt.timer); rt.early++; $("#reactRes").insertAdjacentHTML("beforeend", `<span>trop tôt</span>`); return armTrial(); }
  if (rt.phase === "go") {
    const ms = Math.round(performance.now() - rt.t0); rt.times.push(ms);
    $("#reactRes").insertAdjacentHTML("beforeend", `<span>${ms} ms</span>`);
    if (rt.times.length >= 5) return reactDone();
    armTrial();
  }
}
function reactDone() {
  rt.phase = "done"; pad_.className = "react";
  const mean = Math.round(rt.times.reduce((a, b) => a + b, 0) / rt.times.length);
  const score = Math.round(clamp(100 - (mean - 260) / 3.5 - rt.early * 6, 20, 100));
  S.vigNow = score; S.vigHist.push(score); if (S.vigHist.length > 14) S.vigHist.shift(); store.set("vigHist", S.vigHist);
  const base = 290, diff = Math.round((mean / base - 1) * 100);
  $("#reactRes").insertAdjacentHTML("beforeend", `<span class="sum">moyenne ${mean} ms · ${diff > 0 ? "+" : ""}${diff}% vs référence</span>`);
  $("#reactMsg").textContent = `Indice ${score} · toucher pour refaire`;
  transmit(score < 70 ? "warn" : "ok", `Test de vigilance : ${mean} ms, indice ${score}`);
  if (score < 70) { raise(1, "Vigilance en baisse", "Réflexes plus lents que d'habitude. Passage en mode fatigue conseillé.", { screen: "vital" }); }
  if (!done.cogn && S.min % 1440 > 19 * 60) { done.cogn = fmtTime(S.min); store.set(dayKey(), done); }
  drawVig(); renderTasks();
}
pad_.addEventListener("pointerdown", e => { e.preventDefault(); reactTap(); });
pad_.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); reactTap(); } });

function drawVig() {
  const now = S.vigNow ?? S.vigHist[S.vigHist.length - 1];
  $("#vigScore").textContent = now;
  $("#vigScore").style.color = now < 70 ? css("--red") : now < 80 ? css("--ochre") : css("--green");
  const c = $("#vigChart"); if (!c.offsetParent) return;
  const { ctx, w, h } = fitCanvas(c); ctx.clearRect(0, 0, w, h);
  const arr = S.vigHist, bw = w / arr.length;
  arr.forEach((v, i) => {
    const bh = (v - 40) / 60 * (h - 14);
    ctx.fillStyle = i === arr.length - 1 ? css("--sand") : v < 70 ? css("--red") : css("--line2");
    ctx.fillRect(i * bw + 2, h - 12 - bh, bw - 4, bh);
  });
  ctx.fillStyle = css("--mute"); ctx.font = "9px JetBrains Mono"; ctx.fillText(`${arr.length} derniers tests`, 0, h - 1);
}

/* passive activity: phone accelerometer if allowed, else simulation */
let motionOn = false, accBuf = [], lastPeak = 0;
$("#motionBtn").addEventListener("click", async () => {
  try {
    if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
      const p = await DeviceMotionEvent.requestPermission(); if (p !== "granted") throw 0;
    }
    if (!("DeviceMotionEvent" in window)) throw 0;
    window.addEventListener("devicemotion", onMotion);
    motionOn = true; $("#motionBtn").textContent = "Capteurs du téléphone actifs"; toast("Accéléromètre actif : marchez avec le téléphone !");
  } catch { toast("Capteurs indisponibles : activité simulée."); }
});
function onMotion(e) {
  const a = e.accelerationIncludingGravity; if (!a || a.x === null) return;
  const mag = Math.hypot(a.x, a.y, a.z); accBuf.push(mag); if (accBuf.length > 20) accBuf.shift();
  const now = performance.now();
  if (mag > 11.8 && now - lastPeak > 300) { lastPeak = now; S.steps++; markAlive(); }
}
function sampleActivity() {
  let v;
  if (motionOn && accBuf.length) { const m = accBuf.reduce((a, b) => a + b, 0) / accBuf.length; v = clamp(Math.abs(m - 9.81) * 30 + Math.sqrt(accBuf.reduce((a, b) => a + (b - m) ** 2, 0) / accBuf.length) * 40, 0, 100); }
  else { v = S.faint ? rand(0, 1.5) : clamp(18 + Math.sin(Date.now() / 7000) * 14 + rand(-8, 8), 2, 60); if (!S.faint && Math.random() < .6) { S.steps += Math.round(rand(0, 3)); } }
  S.act.push(v); if (S.act.length > 60) S.act.shift();
  if (!motionOn && !S.faint && v > 12) S.lastSignSim = Date.now();
  return v;
}
function renderPassive() {
  const v = S.act[S.act.length - 1] || 0;
  $("#actTxt").textContent = v < 5 ? "immobile" : v < 25 ? "activité légère" : v < 55 ? "marche" : "effort intense";
  $("#stepsTxt").textContent = S.steps.toLocaleString("fr-FR");
  $("#paceTxt").textContent = v < 5 ? "—" : (3 + v / 25).toFixed(1) + " km/h";
  const c = $("#actChart");
  if (c.offsetParent) spark("#actChart", S.act, css("--green"));
}

/* dead-man switch */
function markAlive() { S.lastSign = Date.now(); if (S.faint) S.faint = false; }
["pointerdown", "keydown"].forEach(ev => document.addEventListener(ev, () => { if (!S.okOpen) markAlive(); }, { passive: true }));
function lastSignMs() { const sim = S.faint ? 0 : (S.lastSignSim || 0); return Date.now() - Math.max(S.lastSign, sim); }
function checkDeadman() {
  const ms = lastSignMs(), lim = S.deadLimit * 1000, f = clamp(ms / lim, 0, 1);
  const bar = $("#dmBar"); bar.style.width = (f * 100) + "%"; bar.style.background = f > .8 ? css("--red") : f > .5 ? css("--ochre") : css("--green");
  const s = Math.round(ms / 1000); $("#lastSign").textContent = s < 5 ? "à l'instant" : s < 60 ? `il y a ${s} s` : `il y a ${Math.floor(s / 60)} min`;
  if (ms >= lim && !S.okOpen && !S.sos) openOk();
}
let okTimer = null;
function openOk() {
  S.okOpen = true; $("#okModal").hidden = false; let n = 30; $("#okCount").textContent = n;
  beep(2); if (navigator.vibrate) navigator.vibrate([500, 200, 500]); speak("Tout va bien ? Touchez l'écran pour répondre.");
  okTimer = setInterval(() => { n--; $("#okCount").textContent = n; if (n % 5 === 0) beep(2); if (n <= 0) { closeOk(); triggerSOS("Aucune réponse au contrôle homme-mort"); } }, 1000);
}
function closeOk() { clearInterval(okTimer); S.okOpen = false; $("#okModal").hidden = true; }
$("#okYes").addEventListener("click", () => { closeOk(); markAlive(); S.lastSignSim = Date.now(); transmit("ok", "Contrôle homme-mort : explorateur conscient"); toast("Merci. Le QG est rassuré."); });
$("#okNo").addEventListener("click", () => { closeOk(); triggerSOS("Demande d'aide de l'explorateur"); });
$("#sosBtn").addEventListener("click", () => triggerSOS("SOS manuel"));
function triggerSOS(reason) {
  S.sos = true; S.faint = false; markAlive();
  raise(3, "SOS envoyé au QG", reason + ". Position transmise, QrX16 en route.", { screen: "hq", say: "SOS envoyé. QrX16 arrive." });
  commandMule("come");
  hqReply("QG : SOS reçu. Médecin en ligne dans 2 min, hélicoptère en préparation.", 3500);
  renderAll();
}

/* ---------------- HQ view ---------------- */
let satCountdown = 9 * 60;
function renderHQ() {
  const info = S.info || riskInfo(0);
  $("#hqStatus").textContent = S.sos ? "ALERTE · SOS" : info.lvl >= 2 ? "Explorateur sous surveillance" : "Explorateur nominal";
  $("#hqStatus").style.color = S.sos || info.lvl >= 2 ? css("--red") : info.lvl ? css("--ochre") : css("--green");
  $("#hqRisk").textContent = `${S.risk ?? "--"} / 100`;
  const v = S.vigNow ?? S.vigHist[S.vigHist.length - 1]; $("#hqVig").textContent = v + (S.vigNow === null ? " (hier)" : "");
  $("#hqTasks").textContent = S.tasksTxt || "--";
  const ll = realGPS || toLatLon(S.me); $("#hqPos").textContent = `${ll.lat.toFixed(4)}, ${ll.lon.toFixed(4)}`;
  $("#satNext").textContent = S.sat ? `${Math.floor(satCountdown / 60)}:${pad(satCountdown % 60)}` : "coupé";
  const lb = $("#linkBadge"); lb.classList.toggle("down", !S.sat); $("#linkTxt").textContent = S.sat ? "SAT" : "HORS LIGNE";
}

/* ---------------- fatigue mode ---------------- */
function setFatigue(on) {
  $("#fatigue").hidden = !on; $("#fatigueBtn").setAttribute("aria-pressed", on);
  if (on) { updateFatigue(); speak(S.info ? S.info.short : "Mode fatigue"); }
}
function updateFatigue() {
  if ($("#fatigue").hidden) return;
  const a = S.alerts[0], info = S.info || riskInfo(0);
  const big = $("#fBig");
  if (a) { $("#fLabel").textContent = "Alerte"; big.textContent = a.level >= 2 ? "DANGER" : "ATTENTION"; big.className = "f-big " + (a.level >= 2 ? "crit" : "warn"); $("#fAdvice").textContent = a.title; }
  else { $("#fLabel").textContent = "Situation"; big.textContent = ["OK", "PRUDENCE", "STOP", "SOS"][info.lvl]; big.className = "f-big " + ["", "warn", "crit", "crit"][info.lvl]; $("#fAdvice").textContent = info.short; }
  $("#fClock").textContent = fmtTime(S.min);
}
$("#fatigueBtn").addEventListener("click", () => setFatigue($("#fatigue").hidden));
$("#fExit").addEventListener("click", () => setFatigue(false));
$("#fOk").addEventListener("click", () => { S.alerts = []; S.sos = false; showStrip(); markAlive(); transmit("ok", "Explorateur : « je vais bien »"); updateFatigue(); });
$("#fWater").addEventListener("click", drink);
$("#fSos").addEventListener("click", () => triggerSOS("SOS depuis le mode fatigue"));
function drink() { S.phys.hyd = clamp(S.phys.hyd + 5, 0, 100); S.water = Math.max(0, S.water - 0.5); toast("+0,5 L noté. Hydratation " + Math.round(S.phys.hyd) + " %"); transmit("", "Hydratation : +0,5 L"); renderCockpit(); updateFatigue(); }

/* ---------------- simulation drawer ---------------- */
$("#simBtn").addEventListener("click", () => $("#drawer").hidden = false);
$("#drawerClose").addEventListener("click", () => $("#drawer").hidden = true);
$("#drawer").addEventListener("click", e => { if (e.target.id === "drawer") $("#drawer").hidden = true; });
$("#voiceToggle").addEventListener("change", e => { S.voice = e.target.checked; if (!S.voice) try { speechSynthesis.cancel(); } catch {} });
$("#fastToggle").addEventListener("change", e => S.fast = e.target.checked);
$$("[data-sim]").forEach(b => b.addEventListener("click", () => { $("#drawer").hidden = true; SIM[b.dataset.sim](); }));
const SIM = {
  snake() {
    const ang = rand(-1.2, -0.3); S.snake = { x: 200 + Math.cos(ang) * 7, y: 200 + Math.sin(ang) * 7 };
    S.c.det++; S.c.last = fmtTime(S.min); store.set("cDet", S.c.det);
    raise(2, "CH2019 : serpent à 35 m au nord-est du camp", "Vipère de Péringuey probable. Ne pas approcher, chaussures montantes, éclairer le sol.", { screen: "map", say: "Attention. Serpent détecté à trente-cinq mètres au nord-est du camp." });
    setTimeout(() => { S.snake = null; drawMap(); transmit("ok", "CH2019 : le serpent a quitté le périmètre"); }, 45000);
    drawMap();
  },
  storm() {
    S.stormEta = S.min + 120;
    raise(2, "Tempête de sable dans 2 h", "Vents d'est à 65 km/h. Arrimer les panneaux solaires, rentrer QrX16, reporter le raid.", { screen: "cockpit", say: "Tempête de sable prévue dans deux heures." });
    hqReply("QG : confirmé par l'image satellite Meteosat, front de poussière à 90 km.", 3500);
    renderForecast(); renderAll();
  },
  heat() { S.heat += 6; raise(1, "Pic de chaleur", `Air prévu à ${Math.round(envAt(S.min, false).air)} °C. Restez à l'ombre jusqu'à 17 h.`, { screen: "cockpit" }); tick(true); },
  dehyd() { S.phys.hyd = Math.max(70, S.phys.hyd - 13); S.phys.core += .6; raise(2, "Déshydratation détectée", "Perte estimée 1,8 L. Buvez 0,5 L toutes les 15 min avec des sels.", { screen: "cockpit", say: "Déshydratation détectée. Buvez maintenant." }); tick(true); },
  faint() { S.faint = true; S.lastSign = Date.now() - S.deadLimit * 1000 + 4000; S.lastSignSim = 0; toast("Simulation : l'explorateur ne bouge plus…"); go("vital"); },
  sat() {
    S.sat = !S.sat;
    if (S.sat) { const n = S.queue.length; S.queue.forEach(e => { LOG.unshift(e); }); S.queue = []; store.set("log", LOG); transmit("ok", `Liaison rétablie · ${n} message(s) envoyé(s)`); }
    else { toast("Liaison satellite coupée : les messages sont mis en file d'attente."); }
    renderLog(); renderHQ();
  },
  night() { S.min = Math.floor(S.min / 1440) * 1440 + 21 * 60 + 30; buildHist(); tick(true); toast("Il est 21:30. Les étoiles sont sorties."); },
  reset() { try { Object.keys(localStorage).filter(k => k.startsWith("namib.")).forEach(k => localStorage.removeItem(k)); } catch {} location.reload(); },
};

/* ---------------- toast ---------------- */
let toastT;
function toast(t) { const el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 3200); }

/* ---------------- main loop ---------------- */
function stepPhysics(dm) {
  // smooth random noise
  S.noise.a = lerp(S.noise.a, rand(-1.2, 1.2), .05); S.noise.w = lerp(S.noise.w, rand(-4, 4), .1); S.noise.h = lerp(S.noise.h, rand(-1, 1), .05);
  if (S.stormEta !== null) { const t = clamp(1 - (S.stormEta - S.min) / 120, 0, 1); S.storm = t; if (S.min > S.stormEta + 360) { S.stormEta = null; S.storm = 0; } }
  S.env = envAt(S.min, true);
  const e = S.env, p = S.phys, act = (S.act[S.act.length - 1] || 15) / 60;
  // hydration loss (L/h ~ 0.4 at rest, 1.2 in heat + effort) -> % body water proxy
  const loss = (0.004 + Math.max(0, e.air - 28) * 0.0012 + act * 0.01) * dm;
  p.hyd = clamp(p.hyd - loss, 60, 100);
  const coreTarget = 36.9 + Math.max(0, e.air - 30) * 0.045 + (100 - p.hyd) * 0.035 + act * 0.4;
  p.core = lerp(p.core, coreTarget, clamp(0.02 * dm, 0, 1)) + rand(-.015, .015);
  const hrTarget = 64 + Math.max(0, e.air - 25) * 1.05 + (100 - p.hyd) * 0.9 + act * 45 + (S.faint ? -10 : 0);
  p.hr = lerp(p.hr, hrTarget, clamp(0.08 * dm, 0, 1)) + rand(-1.5, 1.5);
  p.spo = clamp(lerp(p.spo, 97.5 - (S.storm * 1.5), .1) + rand(-.3, .3), 88, 100);
  for (const k of ["hr", "core", "hyd", "spo"]) { S.hist[k].push(p[k]); if (S.hist[k].length > 60) S.hist[k].shift(); }
  // robots
  S.c.ang += 0.08 * Math.max(dm, 1) * (S.storm > .6 ? 0 : 1); if (S.c.ang > Math.PI * 2) { S.c.ang -= Math.PI * 2; S.c.laps++; }
  S.c.bat = clamp(S.c.bat - 0.01 * dm + (sunAt(S.min) * 0.012 * dm), 5, 100);
  const me = S.me, q = S.q;
  if (!S.faint && q.mode !== "camp" && q.mode !== "heli") { me.x = clamp(me.x + rand(-0.6, 0.6) + (200 - me.x) * 0.004, 150, 260); me.y = clamp(me.y + rand(-0.6, 0.6) + (200 - me.y) * 0.004, 150, 250); }
  let tgt = q.mode === "follow" ? { x: me.x + 10, y: me.y + 8 } : q.mode === "come" ? { x: me.x + 4, y: me.y + 3 } : q.mode === "camp" ? CAMPP : q.mode === "heli" ? HELI : { x: 212, y: 210 };
  const dx = tgt.x - q.x, dy = tgt.y - q.y, d = Math.hypot(dx, dy), sp = q.mode === "follow" ? 1.2 : 2.4;
  if (d > 1) { q.x += dx / d * Math.min(sp, d); q.y += dy / d * Math.min(sp, d); q.bat = clamp(q.bat - 0.02, 3, 100); }
  if (q.mode === "camp" || q.mode === "heli") { me.x = q.x; me.y = q.y; if (d < 1.5) { toast(q.mode === "camp" ? "QrX16 : arrivés au camp." : "QrX16 : arrivés à l'hélisurface."); transmit("ok", q.mode === "camp" ? "QrX16 : explorateur ramené au camp" : "QrX16 : explorateur à l'hélisurface"); q.mode = q.mode === "camp" ? "idle" : "come"; } }
  if (q.mode === "come" && d < 1.5 && S.sos) { /* stays near */ }
  q.temp = lerp(q.temp, e.air + 8 + (d > 1 ? 12 : 0), .05);
  q.bat = clamp(q.bat + sunAt(S.min) * 0.008 * dm * (q.mode === "idle" ? 3 : 1), 3, 100);
}
let last = performance.now(), secs = 0;
function tick(force) {
  const now = performance.now(), realDt = Math.min((now - last) / 1000, 5); last = now;
  const dm = force === true ? 0 : (S.fast ? realDt : realDt / 60); // minutes simulées
  S.min += dm;
  if (Math.floor((S.min - dm) / 1440) !== Math.floor(S.min / 1440)) { S.day++; done = store.get(dayKey(), {}); }
  sampleActivity();
  stepPhysics(Math.max(dm, 1 / 60));
  $("#clock").textContent = fmtTime(S.min);
  $("#missionDay").textContent = `Jour ${S.day} / 121`;
  pushScene();
  satCountdown = satCountdown <= 0 ? 15 * 60 : satCountdown - (S.fast ? 60 : 1);
  if (satCountdown === 0 && S.sat) transmit("ok", `Synchro auto · FC ${Math.round(S.phys.hr)}, T° ${S.phys.core.toFixed(1)}, hydra ${Math.round(S.phys.hyd)} %, risque ${S.risk}`);
  renderAll();
  // hydration reminder
  if (S.phys.hyd < 88 && !S.hydWarned) { S.hydWarned = true; raise(1, "Pensez à boire", "Hydratation à " + Math.round(S.phys.hyd) + " %. Buvez 0,5 L.", { screen: "cockpit" }); }
  if (S.phys.hyd > 92) S.hydWarned = false;
  secs++;
  if (secs === 40 && !S.snake && !sessionStorage.getItem("namib.snake")) { try { sessionStorage.setItem("namib.snake", 1); } catch {} SIM.snake(); }
  if (secs % 6 === 0) renderForecast();
}
function pushScene() {
  const hour = (S.min / 60) % 24, e = S.env;
  $("#heroTemp").textContent = Math.round(e.air) + "°";
  $("#heroSun").textContent = isNight() ? "nuit · " + e.hum + " % d'humidité" : "sol " + Math.round(e.ground) + "° · UV " + Math.round(e.uv);
  $("#heroPos").textContent = S.sos ? "SOS · QrX16 en route" : S.faint ? "immobile depuis longtemps" : "sur la crête · " + fmtDist(dist(S.me, CAMPP)) + " du camp";
  const hr = $("#hourRange"); if (hr && document.activeElement !== hr) hr.value = Math.round((S.min % 1440) / 10) * 10;
  $("#hourTxt").textContent = fmtTime(S.min);
  if (window.NamibScene) NamibScene.update({ hour, wind: e.wind, storm: S.storm, snake: !!S.snake, sos: S.sos, faint: !!S.faint, qMode: S.q.mode, heat: clamp((e.air - 28) / 16, 0, 1) });
}
$("#hourRange").addEventListener("input", e => { S.min = Math.floor(S.min / 1440) * 1440 + +e.target.value; histData = null; tick(true); });
function renderAll() {
  renderCockpit();
  const active = $(".screen.active").id;
  if (active === "s-map") drawMap();
  if (active === "s-tasks" || secs % 10 === 0) renderTasks();
  if (active === "s-vital") { renderPassive(); checkDeadman(); drawVig(); } else checkDeadman();
  renderHQ(); updateFatigue();
}

/* ---------------- boot ---------------- */
buildMapBase(); renderNeeds(); renderTasks(); renderLog(); renderForecast();
if (!LOG.length) {
  [["06:42", "ok", "CH2019 : chacal à 60 m, aucune action requise", "↑"], ["07:12", "ok", "Bilan matinal : FC repos 54, poids 71,2 kg", "↑"], ["07:30", "ok", "QG : bien reçu, bonne journée Stéphane !", "↓"], ["12:05", "warn", "Air 41 °C · effort suspendu jusqu'à 17 h", "↑"]]
    .reverse().forEach(([t, cls, text, dir]) => LOG.unshift({ t, cls, text, dir })); store.set("log", LOG); renderLog();
}
for (let i = 0; i < 40; i++) { sampleActivity(); stepPhysics(1); }
tick(true); drawHist(); drawVig();
setInterval(tick, 1000);
window.addEventListener("resize", () => { drawHist(); drawVig(); });
})();
