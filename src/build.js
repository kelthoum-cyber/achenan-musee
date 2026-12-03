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
const SEUIL = 2000;
const MARGE = 0.655; // marge de sécurité : on vise <= 65,5 % au lieu de 66,7 % // octets compressés : seuil minimum que les pages s'engagent à atteindre
const LEVELS = ['Gala', 'Croquis', 'Pop', 'Essentiel'];

const file = (r, l) => (r === 'accueil' && l === 0 ? 'index' : r + '-' + l) + '.html';
const next = (i) => rooms[(i + 1) % rooms.length];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ---------- Balance EROOM (le traceur de poids, partagé par toutes les pages) ----------
const tracker = fs.readFileSync(path.join(__dirname, 'balance.js'), 'utf8')
  .replace(/\/\/.*$/gm, '').replace(/\s*\n\s*/g, '').replace('__SEUIL__', SEUIL).replace('__MAX__', MAX);
const trackerCss = '#eroom{position:fixed;inset:auto 8px 8px;z-index:9;max-width:44rem;margin:auto;background:#1b1033;color:#fff;border-radius:18px;padding:8px 14px;font:13px/1.3 system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:2px 16px;align-items:center;box-shadow:0 0 0 3px var(--a),0 12px 30px -10px #1b1033;animation:in .6s both}@keyframes in{from{transform:translateY(130%)}}#eroom b{font-size:15px}#eroom small{display:block;font-size:10px;opacity:.75;text-transform:uppercase;letter-spacing:.08em}.ok{color:#5dfdcb}.ko{color:#ff6b6b}#eroom i{display:flex;align-items:end;gap:3px;height:26px}#eroom i span{width:7px;border-radius:3px 3px 0 0;background:linear-gradient(var(--c),var(--a))}#eroom i .ko{background:#ff6b6b}';

// ---------- CSS par niveau ----------
const serif = 'Didot,"Bodoni 72","Bodoni MT",Georgia,serif';
const css = [
  // 0 : Gala — fond crème, taches de couleur qui flottent, arche illustrée, cartes colorées
  `:root{--ink:#1b1033;--paper:#fff8f0}*{box-sizing:border-box}html{color:var(--ink);background:var(--paper);font:17px/1.6 "Avenir Next",Avenir,"Segoe UI",system-ui,sans-serif}body{margin:0;padding:0 0 8rem;overflow-x:hidden}
body:before,body:after{content:"";position:fixed;z-index:-1;width:60vmax;height:60vmax;border-radius:50%;filter:blur(70px);opacity:.5;animation:bl 16s ease-in-out infinite alternate}body:before{background:var(--a);top:-28vmax;left:-18vmax}body:after{background:var(--b);bottom:-34vmax;right:-22vmax;animation-delay:-8s}
@keyframes bl{50%{transform:translate(14vmax,9vmax) scale(1.15)}to{transform:translate(-6vmax,15vmax) scale(.9)}}
.mq{overflow:hidden;background:var(--ink);color:var(--c);font:800 .75rem/2.6 system-ui,sans-serif;letter-spacing:.3em;white-space:nowrap}.mq span{display:inline-block;animation:mq 28s linear infinite}@keyframes mq{to{transform:translateX(-50%)}}
.top{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:1rem 1.25rem;font:800 .75rem system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase}.top span:last-child{background:var(--ink);color:var(--paper);padding:.35rem .8rem;border-radius:99px}
main{max-width:72rem;margin:auto;padding:1rem 1.25rem;display:grid;gap:2.5rem}@media(min-width:56rem){main{grid-template-columns:1.05fr 1fr;align-items:center}}
.k{display:inline-block;margin:0;background:var(--c);padding:.3rem .85rem;border-radius:99px;transform:rotate(-3deg);font:800 .75rem system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;box-shadow:3px 3px 0 var(--ink)}
.yr{font:900 clamp(5rem,17vw,10rem)/.85 system-ui,sans-serif;letter-spacing:-.05em;margin:.15em 0 0;background:linear-gradient(90deg,var(--a),var(--b),var(--a));background-size:200%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:sh 5s linear infinite}@keyframes sh{to{background-position:200%}}
h1{font:italic 400 clamp(2.3rem,5vw,3.7rem)/1.02 ${serif};margin:.1em 0 .4em;text-wrap:balance}.lead{font-size:1.25rem;font-weight:600}
figure{margin:0;border-radius:48% 48% 28px 28px/26% 26% 28px 28px;overflow:hidden;background:var(--ink);box-shadow:14px 14px 0 var(--a);transform:rotate(1.5deg);transition:transform .5s}figure:hover{transform:rotate(-1deg) scale(1.02)}svg{display:block;width:100%;height:auto}
.rep{list-style:none;margin:0;padding:1.2rem 1.4rem .6rem;display:grid;gap:.45rem;color:#fff}.rep b{color:var(--c);margin-right:.5rem}figcaption small{display:block;padding:0 1.4rem 1.3rem;color:#ffffffa6;font-size:.75rem}
.fact{background:#fff;border:2px solid var(--ink);border-radius:18px;padding:.8rem 1.1rem;box-shadow:5px 5px 0 var(--b);font-weight:600}
.cta{display:inline-block;margin:.6rem 0;background:linear-gradient(90deg,var(--a),var(--b));color:#fff;padding:.95rem 1.5rem;border-radius:99px;font-weight:800;text-decoration:none;box-shadow:0 12px 24px -10px var(--a);transition:transform .2s}.cta:hover{transform:translateY(-3px) rotate(-1.5deg)}
.plan{max-width:72rem;margin:3rem auto 0;padding:0 1.25rem}.plan h2{font:italic 400 2.2rem ${serif};margin:0 0 1rem}
.plan ol{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(10.5rem,1fr));gap:.9rem}.plan a{display:block;height:100%;padding:1rem;border-radius:22px;background:var(--x);color:var(--ink);text-decoration:none;font-weight:700;transition:transform .25s}.plan a b{display:block;font-size:2rem;font-weight:900;letter-spacing:-.04em}
.plan li:nth-child(odd) a:hover{transform:rotate(-3deg) scale(1.05)}.plan li:nth-child(even) a:hover{transform:rotate(3deg) scale(1.05)}.plan [aria-current]{outline:3px solid var(--ink);outline-offset:3px}
.tw{animation:tw 2.5s infinite alternate}.pulse{animation:tw 2.5s infinite alternate}.spin{animation:sp 40s linear infinite;transform-origin:240px 180px}.drift{animation:dr 5s ease-in-out infinite alternate}.snip{animation:dr 1.2s ease-in-out infinite alternate}.rot1,.rot2{animation:sp 5s linear infinite}.rot2{animation-duration:8s}.tram{animation:tr 8s linear infinite}
@keyframes tw{to{opacity:.3}}@keyframes sp{to{transform:rotate(1turn)}}@keyframes dr{to{transform:translateY(9px)}}@keyframes tr{to{transform:translateX(640px)}}
main>div>*{animation:up .7s both}main>div>:nth-child(2){animation-delay:.08s}main>div>:nth-child(3){animation-delay:.16s}main>div>:nth-child(4){animation-delay:.24s}@keyframes up{from{opacity:0;transform:translateY(18px)}}
:focus-visible{outline:3px solid var(--ink);outline-offset:3px}::selection{background:var(--c)}.skip{position:absolute;left:-99rem}.skip:focus{left:1rem;top:1rem;z-index:10;background:var(--ink);color:#fff;padding:.5rem 1rem}
@media(max-width:30rem){html{font-size:16px}.top{flex-direction:column;align-items:flex-start;gap:.4rem}}
@media print{body:before,body:after,#eroom,.mq,.cta,.plan{display:none}}
@media(prefers-reduced-motion:reduce){*,:before,:after{animation:none!important;transition:none!important}}`,
  // 1 : Croquis — dégradé pastel, dessin qui se trace tout seul
  `*{box-sizing:border-box}html{min-height:100%;color:#1b1033;background:linear-gradient(135deg,color-mix(in srgb,var(--c) 45%,#fff),#fff 50%,color-mix(in srgb,var(--b) 30%,#fff));font:17px/1.6 "Avenir Next",Avenir,"Segoe UI",system-ui,sans-serif}body{margin:auto;max-width:64rem;padding:1rem 1.25rem 8rem}
.top{display:flex;justify-content:space-between;font:800 .75rem system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase}main{display:grid;gap:1.5rem}@media(min-width:52rem){main{grid-template-columns:1fr 1fr;align-items:center}}
.k{display:inline-block;border:2px solid;border-radius:99px;padding:.2rem .7rem;font:800 .72rem system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;transform:rotate(-2deg)}.yr{font:900 5rem/.9 system-ui,sans-serif;letter-spacing:-.05em;margin:.15em 0 0;color:var(--a)}h1{font:italic 400 2.6rem/1.05 ${serif};margin:.1em 0 .4em}
figure{margin:0;color:var(--a)}svg{width:100%;height:auto}svg *{stroke-dasharray:2000;animation:dw 3s ease-out both}@keyframes dw{from{stroke-dashoffset:2000}}figcaption ul{padding-left:1.2rem}
.fact{background:#fff;border-radius:16px;padding:.7rem 1rem;font-weight:600;box-shadow:4px 4px 0 var(--a)}.cta{display:inline-block;background:var(--a);color:#fff;padding:.8rem 1.3rem;border-radius:99px;font-weight:800;text-decoration:none}
.plan ol{display:flex;flex-wrap:wrap;gap:.5rem;list-style:none;padding:0}.plan a{display:block;background:#fff;border-radius:99px;padding:.4rem .9rem;color:inherit;text-decoration:none;font-weight:600}@media(prefers-reduced-motion:reduce){*{animation:none!important}}`,
  // 2 : Pop — aplat de couleur vive, un emblème CSS qui danse
  `html{min-height:100%;color:#fff;background:linear-gradient(#0002,#0002),linear-gradient(120deg,var(--a),var(--b));font:17px/1.5 system-ui,sans-serif}body{max-width:40rem;margin:auto;padding:1.5rem 1rem 8rem}a{color:#fff;font-weight:700}.em{width:8rem;height:8rem;animation:p 3s ease-in-out infinite alternate}@keyframes p{to{transform:rotate(25deg) scale(1.12)}}.yr{font-size:4.5rem;font-weight:900;margin:0;line-height:1;color:var(--c)}h1{margin:0 0 .4em;font:italic 400 2.4rem/1.05 ${serif}}`,
  // 3 : Essentiel — une couleur, une phrase
  `html{color:#1b1033;background:var(--c) repeating-linear-gradient(-45deg,#fff0 0 40px,#fff6 0 80px);animation:s 4s linear infinite}@keyframes s{to{background-position:113px 0}}@media(prefers-reduced-motion:reduce){html{animation:none}}body{max-width:36rem;margin:auto;padding:1.5rem 1rem 8rem;font:17px/1.5 system-ui,sans-serif}h1{font-size:2.4rem;text-decoration:underline wavy var(--a)}a{color:inherit;font-weight:700}`
];

// Palette de chaque salle : a = couleur principale, b = seconde, c = couleur claire (pastilles, cartes)
const pal = {
  accueil: ['#ff3d7f', '#ff9f1c', '#ffe14d'],
  crispr: ['#ff4d5a', '#7b2cbf', '#2ee6a6'],
  'trou-noir': ['#ff6a00', '#e0177d', '#ffd23f'],
  alphafold: ['#3d5afe', '#0096c7', '#c6ff00'],
  soleil: ['#00a884', '#f77f00', '#9be7ff'],
  ville: ['#8f43ee', '#f15bb5', '#00f5d4']
};

// ---------- Gabarits ----------
function page(i, l) {
  const r = rooms[i], n = next(i), nl = Math.min(l + 1, MAX);
  const link = (x) => file(x.id, nl);
  const head = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(r.title)} · EROOM</title><meta name="description" content="${esc(r.essential)}"><link rel="icon" href="data:,"><style>:root{--a:${pal[r.id][0]};--b:${pal[r.id][1]};--c:${pal[r.id][2]}}${css[l]}${trackerCss}</style></head>`;
  const top = `<div class="top"><span>Musée EROOM · 2006→2046</span><span>Niveau ${l} · ${LEVELS[l]}</span></div>`;
  const nextA = `<a class="cta" href="${link(n)}">${n.id === 'accueil' ? 'Retour au hall' : 'Salle suivante : ' + esc(n.title)} →</a>`;
  let body;
  if (l === 0) {
    const plan = rooms.map((x) => `<li><a href="${link(x)}" style="--x:${pal[x.id][2]}"${x === r ? ' aria-current="page"' : ''}><b>${x.year}</b>${esc(x.title)}</a></li>`).join('');
    const mq = rooms.map((x) => `${x.year} ✦ ${x.title.toUpperCase()} ✦ `).join('');
    body = `<a class="skip" href="#plan">Aller au plan du musée</a><div class="mq" aria-hidden="true"><span>${esc(mq + mq)}</span></div>${top}<main><div><p class="k">${esc(r.kicker)}</p><p class="yr" aria-hidden="true">${r.year}</p><h1>${esc(r.title)}</h1><p class="lead">${esc(r.lead)}</p>${r.body.map((p) => `<p>${esc(p)}</p>`).join('')}<p class="fact">${esc(r.fact)}</p>${nextA}</div><figure>${art.full(r.id)}<figcaption><ol class="rep">${r.reperes.map((x) => `<li><b>${x[0]}</b> ${esc(x[1])}</li>`).join('')}</ol><small>Sources : ${esc(r.sources)}</small></figcaption></figure></main><nav class="plan" id="plan" aria-label="Plan du musée"><h2>Plan du musée</h2><ol>${plan}</ol></nav>`;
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
    audit.push({ page: f, salle: r.id, niveau: l, brut: Buffer.byteLength(html), gzip: gz(html), gzip1: gz(html, 1), gzip9: gz(html, 9), brotli: br(html) });
  }
});

// 404 minuscule (la page 404 par défaut de GitHub pèse plus lourd)
fs.writeFileSync(path.join(OUT, '404.html'), '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="icon" href="data:,"><title>Salle introuvable</title><p>Cette salle n\'existe pas. <a href="index.html">Retour au musée</a></p></html>');

// ---------- Vérification de la règle EROOM, pour chaque mesure ----------
let ok = true;
const lines = [];
for (const m of ['brut', 'gzip', 'gzip1', 'gzip9', 'brotli']) {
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
