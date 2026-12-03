// Construit le site EROOM : 6 salles x 4 niveaux de poids.
// Usage : node src/build.js   (écrit les .html à la racine + audit.json)
// Règle vérifiée : toute page de niveau N+1 pèse <= 2/3 de la plus légère
// des pages de niveau N, sinon elle doit être sous le seuil.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const rooms = require('./content');
const art = require('./art');

const OUT = path.join(__dirname, '..');
const MAX = 3; // niveau "essentiel"
const SEUIL = 1700;
const MARGE = 0.655; // marge de sécurité : on vise <= 65,5 % au lieu de 66,7 % // octets compressés : seuil minimum que les pages s'engagent à atteindre
const LEVELS = ['Faste', 'Esquisse', 'Trait', 'Essentiel'];

const file = (r, l) => (r === 'accueil' && l === 0 ? 'index' : r + '-' + l) + '.html';
const next = (i) => rooms[(i + 1) % rooms.length];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ---------- Balance EROOM (le traceur de poids, partagé par toutes les pages) ----------
const tracker = fs.readFileSync(path.join(__dirname, 'balance.js'), 'utf8')
  .replace(/\/\/.*$/gm, '').replace(/\s*\n\s*/g, '').replace('__SEUIL__', SEUIL).replace('__MAX__', MAX);
const trackerCss = '#eroom{position:fixed;inset:auto 8px 8px;z-index:9;max-width:44rem;margin:auto;background:#fffdf7;color:#111;border:2px solid;border-radius:10px;padding:6px 12px;font:13px/1.3 system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:2px 14px;align-items:center}#eroom b{font-size:15px}#eroom small{display:block;font-size:10px;opacity:.7}.ok{color:#0a6b37}.ko{color:#b3261e}#eroom i{display:flex;align-items:end;gap:2px;height:24px}#eroom i span{width:6px;background:currentColor}#eroom i .ko{background:#b3261e}';

// ---------- CSS par niveau ----------
const css = [
  // 0 : faste
  `:root{--i:#10131f;--p:#efe6d2;--m:#a9a08c}*{box-sizing:border-box}html{background:var(--i);color:var(--p);font:17px/1.6 Georgia,"Iowan Old Style","Times New Roman",serif}body{margin:0;padding:0 0 8rem;overflow-x:hidden}a{color:var(--a)}
.top{display:flex;justify-content:space-between;gap:1rem;padding:1rem 1.25rem;font:600 .75rem/1.2 system-ui,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:var(--m)}
main{max-width:70rem;margin:auto;padding:0 1.25rem;display:grid;gap:2rem}@media(min-width:56rem){main{grid-template-columns:1fr 1fr;align-items:center}}
.k{font:700 .78rem system-ui,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--a)}
.yr{font:900 clamp(5rem,18vw,10rem)/.8 Georgia,serif;color:transparent;-webkit-text-stroke:2px var(--a);margin:.2em 0 0}
h1{font-size:clamp(2rem,5vw,3.3rem);line-height:1.05;margin:.25em 0;font-weight:400;font-style:italic}.lead{font-size:1.2rem}
figure{margin:0;border-radius:18px;overflow:hidden;box-shadow:0 30px 60px -30px #000,0 0 0 1px #ffffff1a}svg{display:block;width:100%;height:auto}
.rep{list-style:none;margin:0;padding:1rem 1.25rem;display:grid;gap:.4rem;background:#0b0d17}.rep b{color:var(--a);margin-right:.5rem;font-family:system-ui}figcaption small{display:block;padding:0 1.25rem 1rem;background:#0b0d17;color:var(--m);font:.75rem system-ui}
.fact{border-left:3px solid var(--a);margin:1.5rem 0;padding:.2rem 0 .2rem 1rem;font-style:italic;color:var(--m)}
.cta{display:inline-block;margin:.5rem 0;background:var(--a);color:var(--i);padding:.85rem 1.4rem;border-radius:99px;font:700 1rem system-ui,sans-serif;text-decoration:none}
.plan{max-width:70rem;margin:3rem auto 0;padding:0 1.25rem}.plan h2{font:700 .78rem system-ui,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--m)}
.plan ol{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(10rem,1fr));gap:.6rem}.plan a{display:block;padding:.8rem;border:1px solid #ffffff26;border-radius:12px;text-decoration:none;color:var(--p)}.plan a b{display:block;font-size:1.6rem;color:var(--a)}.plan [aria-current]{border-color:var(--a)}
.tw{animation:tw 3s infinite alternate}.pulse{animation:tw 2.5s infinite alternate}.spin{animation:sp 40s linear infinite;transform-origin:240px 180px}.drift{animation:dr 6s ease-in-out infinite alternate}.snip{animation:dr 1.4s ease-in-out infinite alternate}.rot1,.rot2{animation:sp 6s linear infinite}.rot2{animation-duration:9s}.tram{animation:tr 9s linear infinite}
@keyframes tw{to{opacity:.35}}@keyframes sp{to{transform:rotate(1turn)}}@keyframes dr{to{transform:translateY(8px)}}@keyframes tr{to{transform:translateX(640px)}}
:focus-visible{outline:3px solid var(--a);outline-offset:3px}::selection{background:var(--a);color:var(--i)}html{background:radial-gradient(60rem 40rem at 85% -10%,#2b2440,transparent) no-repeat,var(--i)}
main>div>*{animation:up .8s both}main>div>:nth-child(2){animation-delay:.08s}main>div>:nth-child(3){animation-delay:.16s}main>div>:nth-child(4){animation-delay:.24s}figure{animation:up 1s .2s both;transition:transform .6s}figure:hover{transform:scale(1.015) rotate(-.4deg)}@keyframes up{from{opacity:0;transform:translateY(16px)}}
.plan a{transition:transform .2s,border-color .2s}.plan a:hover{transform:translateY(-3px);border-color:var(--a)}.cta:hover{filter:brightness(1.12)}.skip{position:absolute;left:-99rem}.skip:focus{left:1rem;top:1rem;z-index:10;background:var(--p);color:var(--i);padding:.5rem 1rem}
@media(max-width:30rem){html{font-size:16px}.top{flex-direction:column;gap:.3rem}figure{border-radius:12px}}
@media print{html{background:#fff;color:#000}#eroom,.cta,.plan{display:none}figure{box-shadow:none}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`,
  // 1 : esquisse
  `*{box-sizing:border-box}html{background:#f4efe4;color:#1d1a15;font:17px/1.6 Georgia,serif}body{margin:0;padding:1rem 1.25rem 8rem;max-width:62rem;margin:auto}a{color:inherit}.top{font:600 .75rem system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;display:flex;justify-content:space-between}
main{display:grid;gap:1.5rem}@media(min-width:52rem){main{grid-template-columns:1fr 1fr;align-items:center}}.k{font:700 .75rem system-ui;letter-spacing:.18em;text-transform:uppercase;color:var(--a)}.yr{font:900 4.5rem/.9 Georgia,serif;margin:0;color:var(--a)}h1{font-weight:400;font-style:italic;margin:.2em 0}figure{margin:0;color:var(--a)}svg{width:100%;height:auto}.fact{border-left:3px solid var(--a);padding-left:1rem;font-style:italic}.cta{font-weight:700}.plan ol{padding-left:1.2rem}`,
  // 2 : trait
  `html{font:17px/1.55 system-ui,sans-serif;color:#111}body{max-width:40rem;margin:auto;padding:1rem 1rem 8rem}.yr{font-size:3.5rem;font-weight:900;margin:0;color:var(--a)}h1{margin:0}.em{width:7rem;height:7rem;margin:1rem 0}`,
  // 3 : essentiel
  `body{max-width:36rem;margin:auto;padding:1rem 1rem 8rem;font:16px/1.5 system-ui,sans-serif}`
];

// ---------- Gabarits ----------
function page(i, l) {
  const r = rooms[i], n = next(i), nl = Math.min(l + 1, MAX);
  const link = (x) => file(x.id, nl);
  const head = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(r.title)} · EROOM</title><meta name="description" content="${esc(r.essential)}"><link rel="icon" href="data:,"><style>:root{--a:${r.accent}}${css[l]}${trackerCss}</style></head>`;
  const top = `<div class="top"><span>Musée EROOM · 2006→2046</span><span>Niveau ${l} · ${LEVELS[l]}</span></div>`;
  const nextA = `<a class="cta" href="${link(n)}">${n.id === 'accueil' ? 'Retour au hall' : 'Salle suivante : ' + esc(n.title)} →</a>`;
  let body;
  if (l === 0) {
    const plan = rooms.map((x) => `<li><a href="${link(x)}"${x === r ? ' aria-current="page"' : ''}><b>${x.year}</b>${esc(x.title)}</a></li>`).join('');
    body = `<a class="skip" href="#plan">Aller au plan du musée</a>${top}<main><div><p class="k">${esc(r.kicker)}</p><p class="yr" aria-hidden="true">${r.year}</p><h1>${esc(r.title)}</h1><p class="lead">${esc(r.lead)}</p>${r.body.map((p) => `<p>${esc(p)}</p>`).join('')}<p class="fact">${esc(r.fact)}</p>${nextA}</div><figure>${art.full(r.id)}<figcaption><ol class="rep">${r.reperes.map((x) => `<li><b>${x[0]}</b> ${esc(x[1])}</li>`).join('')}</ol><small>Sources : ${esc(r.sources)}</small></figcaption></figure></main><nav class="plan" id="plan" aria-label="Plan du musée"><h2>Plan du musée</h2><ol>${plan}</ol></nav>`;
  } else if (l === 1) {
    const plan = rooms.map((x) => `<li><a href="${link(x)}">${x.year} · ${esc(x.title)}</a></li>`).join('');
    body = `${top}<main><div><p class="k">${esc(r.kicker)}</p><p class="yr">${r.year}</p><h1>${esc(r.title)}</h1><p>${esc(r.lead)}</p><p>${esc(r.body[0])}</p><p>${esc(r.body[1])}</p><p class="fact">${esc(r.fact)}</p>${nextA}</div><figure>${art.line(r.id)}<figcaption><ul>${r.reperes.map((x) => `<li>${x[0]} : ${esc(x[1])}</li>`).join('')}</ul></figcaption></figure></main><nav class="plan" aria-label="Plan du musée"><ol>${plan}</ol></nav>`;
  } else if (l === 2) {
    const plan = rooms.map((x) => `<a href="${link(x)}">${x.year}</a>`).join(' ');
    body = `<div class="em" style="${art.emblem(r.id)}"></div><p class="yr">${r.year}</p><h1>${esc(r.title)}</h1><p>${esc(r.lead)}</p><p><a href="${link(n)}">Salle suivante →</a></p><nav aria-label="Plan">${plan}</nav>`;
  } else {
    const plan = rooms.map((x) => `<a href="${link(x)}">${x.year}</a>`).join(' ');
    body = `<h1>${r.year} · ${esc(r.title)}</h1><p>${esc(r.essential)}</p><p><a href="${link(n)}">Suite →</a></p><nav aria-label="Plan">${plan}</nav><p><a href="index.html" data-reset>Nouvelle visite</a></p>`;
  }
  return (w) => `${head}<body data-r="${r.id}" data-l="${l}" data-w="${w}">${body}<aside id="eroom" aria-live="polite" aria-label="Balance EROOM : poids de la visite"><b>≈ ${(w / 1000).toFixed(2).replace('.', ',')} ko</b> cette page · seuil ${(SEUIL / 1000).toFixed(1).replace('.', ',')} ko</aside><script>${tracker}</script></body></html>`;
}

const gz = (s, lvl = 6) => zlib.gzipSync(s, { level: lvl }).length;
const br = (s) => zlib.brotliCompressSync(s).length;

// Le poids affiché dans la page dépend de la page elle-même : on itère jusqu'au point fixe.
function render(i, l) {
  const t = page(i, l);
  let w = 0, html = t(w);
  for (let k = 0; k < 8; k++) { const nw = gz(html); if (nw === w) break; w = nw; html = t(w); }
  return html;
}

const audit = [];
rooms.forEach((r, i) => {
  for (let l = 0; l <= MAX; l++) {
    const html = render(i, l), f = file(r.id, l);
    fs.writeFileSync(path.join(OUT, f), html);
    audit.push({ page: f, salle: r.id, niveau: l, brut: Buffer.byteLength(html), gzip: gz(html), gzip9: gz(html, 9), brotli: br(html) });
  }
});

// 404 minuscule (la page 404 par défaut de GitHub pèse plus lourd)
fs.writeFileSync(path.join(OUT, '404.html'), '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="icon" href="data:,"><title>Salle introuvable</title><p>Cette salle n\'existe pas. <a href="index.html">Retour au musée</a></p></html>');

// ---------- Vérification de la règle EROOM, pour chaque mesure ----------
let ok = true;
const lines = [];
for (const m of ['brut', 'gzip', 'gzip9', 'brotli']) {
  for (let l = 1; l <= MAX; l++) {
    const prev = audit.filter((a) => a.niveau === l - 1), cur = audit.filter((a) => a.niveau === l);
    const minPrev = Math.min(...prev.map((a) => a[m])), maxCur = Math.max(...cur.map((a) => a[m]));
    const pass = maxCur <= minPrev * MARGE || (m !== 'brut' && maxCur <= SEUIL);
    if (!pass && m !== 'brut') ok = false;
    lines.push(`${m.padEnd(7)} N${l - 1}->N${l}: max N${l} = ${maxCur} / min N${l - 1} = ${minPrev} (ratio ${(maxCur / minPrev).toFixed(3)}) ${pass ? 'OK' : 'ÉCHEC'}`);
  }
  const maxLast = Math.max(...audit.filter((a) => a.niveau === MAX).map((a) => a[m]));
  lines.push(`${m.padEnd(7)} N${MAX}->N${MAX}: max = ${maxLast} <= seuil ${SEUIL} ? ${maxLast <= SEUIL ? 'OK' : (m === 'brut' ? 'non compressé' : 'ÉCHEC')}`);
  if (m !== 'brut' && maxLast > SEUIL) ok = false;
}
fs.writeFileSync(path.join(OUT, 'audit.json'), JSON.stringify({ seuil: SEUIL, regle: 'chaque page <= 2/3 de la précédente, ou <= seuil', pages: audit }, null, 1));
console.table(audit);
console.log(lines.join('\n'));
console.log(ok ? '\nRÈGLE EROOM RESPECTÉE' : '\nRÈGLE EROOM NON RESPECTÉE');
process.exit(ok ? 0 : 1);
