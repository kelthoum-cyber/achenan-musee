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
const SEUIL = 1900; // octets compressés : seuil minimum que les pages s'engagent à atteindre
const MARGE = 0.655; // marge de sécurité : on vise <= 65,5 % au lieu de 66,7 %
const LEVELS = ['Galerie', 'Atelier', 'Vitrine', 'Cartel'];

const file = (r, l) => (r === 'accueil' && l === 0 ? 'index' : r + '-' + l) + '.html';
const next = (i) => rooms[(i + 1) % rooms.length];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ---------- Balance EROOM (le traceur de poids, partagé par toutes les pages) ----------
const tracker = fs.readFileSync(path.join(__dirname, 'balance.js'), 'utf8')
  .replace(/\/\/.*$/gm, '').replace(/\s*\n\s*/g, '').replace('__SEUIL__', SEUIL).replace('__MAX__', MAX);
const trackerCss = '#eroom{position:fixed;inset:auto 8px 8px;z-index:9;max-width:44rem;margin:auto;background:#070B16;color:#F3EDE2;border:1px solid #f3ede240;border-radius:4px;padding:7px 14px;font:13px/1.3 system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:2px 16px;align-items:center;box-shadow:0 12px 30px -12px #000}#eroom b{font-size:15px}#eroom small{display:block;font-size:10px;color:#BDB5A8;text-transform:uppercase;letter-spacing:.16em}.ok{color:#8fc7a8}.ko{color:#e0846f}#eroom i{display:flex;align-items:end;gap:3px;height:24px}#eroom i span{width:6px;background:#D2A04C}#eroom i .ko{background:#C65A42}';

// ---------- CSS par niveau ----------
// Palette du musée ACHENAN (même ambiance que le musée 3D de l'équipe) :
// nuit #070B16 → #12131F, papier #F3EDE2, gris chaud #BDB5A8, ocre #D2A04C,
// et une couleur par salle (--c) : vermillon, ocre, cobalt, vert.
const serif = 'Fraunces,Georgia,"Times New Roman",serif';
const css = [
  // 0 : Galerie — ciel de nuit étoilé, texte posé comme un cartel mural, œuvre qui flotte
  `:root{--n:#070B16;--d:#12131F;--p:#F3EDE2;--m:#BDB5A8;--o:#D2A04C;--l:#f3ede230}*{box-sizing:border-box}html{color:var(--p);background:var(--n);font:17px/1.6 "Atkinson Hyperlegible","Segoe UI",system-ui,sans-serif}body{margin:0;padding:0 0 8rem;overflow-x:hidden;background:linear-gradient(var(--n),var(--d)) fixed}
body:before{content:"";position:fixed;inset:0;z-index:-1;background:radial-gradient(1px 1px at 12% 22%,#f3ede2,#0000),radial-gradient(1px 1px at 68% 12%,#f3ede2,#0000),radial-gradient(1.5px 1.5px at 38% 62%,#f3ede2cc,#0000),radial-gradient(1px 1px at 86% 48%,#f3ede2,#0000),radial-gradient(1px 1px at 52% 88%,#f3ede2aa,#0000);background-size:340px 340px;animation:tw 4s ease-in-out infinite alternate}
.top{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:1.1rem 1.5rem}.top span:first-child{display:inline-flex;align-items:center;gap:.6rem;font:600 1.15rem ${serif}}.top span:first-child:before{content:"";width:16px;height:16px;border-radius:50%;background:var(--o);box-shadow:inset -4px -2px 0 #0003}
.tl{display:flex;align-items:center;gap:1rem;margin:0 1.5rem;font:italic 1.4rem ${serif};color:var(--o)}.tl i{flex:1;height:2px;background:var(--l)}.tl i:before{content:"";display:block;height:100%;width:var(--t);background:var(--o);animation:gr 1.6s ease-out both}@keyframes gr{from{width:0}}
.top span:last-child,.k,.plan h2{font:700 .72rem system-ui,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:var(--m)}
main{max-width:72rem;margin:auto;padding:3rem 1.5rem 0;display:grid;gap:3rem}@media(min-width:56rem){main{grid-template-columns:1fr 1.05fr;align-items:start}figure{position:sticky;top:2rem}}
.k{display:flex;align-items:center;gap:.6rem;margin:0 0 .9rem}.k:before{content:"";width:28px;height:2px;background:var(--c)}
.yr{font:italic 400 clamp(4rem,10vw,7.5rem)/.9 ${serif};color:var(--c);margin:0 0 .4rem}.fut .yr{color:transparent;-webkit-text-stroke:1.5px var(--c)}
h1{font:500 clamp(1.9rem,3.6vw,2.7rem)/1.05 ${serif};margin:0 0 1rem;text-wrap:balance}p{margin-top:0}.lead{font-size:1.2rem;opacity:.9}.fact{font:italic 1.05rem ${serif};color:var(--c);margin:1.2rem 0}.fut .fact:before{content:"✦ "}
figure{margin:0}svg{display:block;width:100%;height:auto;border-radius:6px;box-shadow:0 40px 80px -30px #000,0 0 0 1px var(--l)}
figcaption{margin-top:1.4rem;padding-left:1rem;border-left:2px solid var(--c);font-size:.85rem;color:var(--m)}figcaption b{display:block;color:var(--p);font:italic 1.05rem ${serif}}
.rep{list-style:none;margin:1.5rem 0;padding:0}.rep li{display:flex;gap:.9rem;padding:.5rem 0;border-top:1px solid var(--l);color:var(--m)}.rep b{min-width:3rem;color:var(--c);font:italic 1rem ${serif}}
.cta{display:inline-flex;margin:.6rem 0;padding:.85rem 1.4rem;border-radius:4px;background:var(--o);color:#1B1A22;font-weight:700;text-decoration:none;transition:transform .2s,background .2s}.cta:hover{transform:translateY(-2px);background:#EDB848}
.plan{max-width:72rem;margin:4rem auto 0;padding:0 1.5rem}.plan ol{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(10.5rem,1fr));gap:1.2rem}.plan a{display:block;padding:.8rem 0;border-top:2px solid var(--x);color:var(--p);text-decoration:none}.plan a b{display:block;font:italic 400 2rem ${serif};color:var(--x);transition:transform .25s}.plan a:hover b{transform:translateX(6px)}.plan [aria-current]:after{content:" · ici";color:var(--m)}
.tw{animation:tw 3s infinite alternate}.pulse{animation:tw 2.5s infinite alternate}.spin{animation:sp 40s linear infinite;transform-origin:240px 180px}.drift{animation:dr 6s ease-in-out infinite alternate}.snip{animation:dr 1.4s ease-in-out infinite alternate}.rot1,.rot2{animation:sp 6s linear infinite}.rot2{animation-duration:9s}.tram{animation:tr 9s linear infinite}
@keyframes tw{to{opacity:.35}}@keyframes sp{to{transform:rotate(1turn)}}@keyframes dr{to{transform:translateY(8px)}}@keyframes tr{to{transform:translateX(640px)}}
main>*{animation:up .9s both}main>figure{animation-delay:.15s}@keyframes up{from{opacity:0;transform:translateY(18px)}}
:focus-visible{outline:3px solid var(--p);outline-offset:4px}::selection{background:var(--o);color:#1B1A22}.skip{position:absolute;left:-99rem}.skip:focus{left:1rem;top:1rem;z-index:10;background:var(--o);color:#1B1A22;padding:.5rem 1rem}
@media(max-width:30rem){html{font-size:16px}.top{flex-direction:column;align-items:flex-start;gap:.4rem}}
@media print{html,body{background:#fff;color:#000}body:before,#eroom,.cta,.plan{display:none}}
@media(prefers-reduced-motion:reduce){*,:before{animation:none!important;transition:none!important}}`,
  // 1 : Atelier — même nuit, l'œuvre redevient esquisse et se dessine toute seule
  `*{box-sizing:border-box}html{color:#F3EDE2;background:#070B16;font:17px/1.6 "Atkinson Hyperlegible","Segoe UI",system-ui,sans-serif}body{margin:auto;max-width:64rem;padding:1rem 1.5rem 8rem}a{color:inherit}
.top,.k{font:700 .72rem system-ui,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#BDB5A8}.top{display:flex;justify-content:space-between;padding-bottom:.8rem;border-bottom:1px solid #f3ede230}main{display:grid;gap:2.5rem;margin-top:2.5rem}@media(min-width:52rem){main{grid-template-columns:1fr 1fr;align-items:start}}
.k{display:flex;align-items:center;gap:.6rem;margin:0 0 .8rem}.k:before{content:"";width:28px;height:2px;background:var(--c)}.yr{font:italic 400 4.5rem/.9 ${serif};margin:0 0 .3rem;color:var(--c)}h1{font:500 2.2rem/1.05 ${serif};margin:0 0 1rem}
figure{margin:0;color:var(--c)}svg{width:100%;height:auto}svg *{stroke-dasharray:2000;animation:dw 3s ease-out both}@keyframes dw{from{stroke-dashoffset:2000}}figcaption ul{padding-left:1.1rem;color:#BDB5A8}
.fact{font:italic 1.05rem ${serif};color:var(--c)}.cta{display:inline-block;padding:.8rem 1.3rem;border-radius:4px;background:#D2A04C;color:#1B1A22;font-weight:700;text-decoration:none}
.plan ol{display:flex;flex-wrap:wrap;gap:.4rem 1.2rem;list-style:none;padding:0}.plan a{text-decoration-color:#D2A04C;text-underline-offset:5px}@media(prefers-reduced-motion:reduce){*{animation:none!important}}`,
  // 2 : Vitrine — une seule forme en CSS pur
  `html{color:#F3EDE2;background:#070B16;font:17px/1.5 system-ui,sans-serif}body{max-width:40rem;margin:auto;padding:2rem 1rem 8rem}a{color:inherit;text-decoration-color:#D2A04C}.v{display:grid;place-items:center;height:11rem;border:1px solid #f3ede230}.em{width:7rem;height:7rem;animation:p 5s ease-in-out infinite alternate}@keyframes p{to{transform:rotate(12deg)}}.yr{font:italic 3.5rem ${serif};margin:1rem 0 0;color:var(--c)}h1{font:500 2rem ${serif};margin:0 0 .5em}`,
  // 3 : Cartel — il ne reste que l'étiquette de l'œuvre
  `html{background:#070B16}body{max-width:30rem;margin:auto;padding:3rem 1rem 8rem;font:16px/1.5 system-ui,sans-serif}main{background:#F3EDE2;color:#1B1A22;padding:1.2rem 1.4rem;border-left:4px solid var(--c)}h1{font:italic 1.5rem Georgia,serif;margin:0 0 .5rem}a{color:inherit;font-weight:700}`
];

// Couleur de chaque salle (palette du musée 3D)
const col = { accueil: '#D2A04C', crispr: '#C65A42', 'trou-noir': '#D2A04C', alphafold: '#7090C8', soleil: '#5A9178', ville: '#5A9178' };

// ---------- Gabarits ----------
function page(i, l) {
  const r = rooms[i], n = next(i), nl = Math.min(l + 1, MAX);
  const link = (x) => file(x.id, nl);
  const head = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(r.title)} · EROOM</title><meta name="description" content="${esc(r.essential)}"><link rel="icon" href="data:,"><style>:root{--c:${col[r.id]}}${css[l]}${trackerCss}</style></head>`;
  const top = `<div class="top"><span>Musée EROOM · 2006→2046</span><span>Niveau ${l} · ${LEVELS[l]}</span></div>`;
  const nextA = `<a class="cta" href="${link(n)}">${n.id === 'accueil' ? 'Retour au hall' : 'Salle suivante : ' + esc(n.title)} →</a>`;
  let body;
  if (l === 0) {
    const plan = rooms.map((x) => `<li><a href="${link(x)}" style="--x:${col[x.id]}"${x === r ? ' aria-current="page"' : ''}><b>${x.year}</b>${esc(x.title)}</a></li>`).join('');
    body = `<a class="skip" href="#plan">Aller au plan du musée</a>${top}<div class="tl" role="img" aria-label="Position sur la frise 2006-2046">2006<i style="--t:${Math.round((r.year - 2006) / 0.4)}%"></i>2046</div><main><div><p class="k">${esc(r.kicker)}</p><p class="yr" aria-hidden="true">${r.year}</p><h1>${esc(r.title)}</h1><p class="lead">${esc(r.lead)}</p>${r.body.map((p) => `<p>${esc(p)}</p>`).join('')}<p class="fact">${esc(r.fact)}</p><ol class="rep">${r.reperes.map((x) => `<li><b>${x[0]}</b>${esc(x[1])}</li>`).join('')}</ol>${nextA}</div><figure>${art.full(r.id)}<figcaption><b>${esc(r.title)}, ${r.year}</b>Illustration vectorielle animée, dessinée en code. Sources : ${esc(r.sources)}</figcaption></figure></main><nav class="plan" id="plan" aria-label="Plan du musée"><h2>Plan du musée</h2><ol>${plan}</ol></nav>`;
  } else if (l === 1) {
    const plan = rooms.map((x) => `<li><a href="${link(x)}">${x.year} · ${esc(x.title)}</a></li>`).join('');
    body = `${top}<main><div><p class="k">${esc(r.kicker)}</p><p class="yr">${r.year}</p><h1>${esc(r.title)}</h1><p>${esc(r.lead)}</p><p>${esc(r.body[0])}</p><p>${esc(r.body[1])}</p><p class="fact">${esc(r.fact)}</p>${nextA}</div><figure>${art.line(r.id)}<figcaption><ul>${r.reperes.map((x) => `<li>${x[0]} : ${esc(x[1])}</li>`).join('')}</ul></figcaption></figure></main><nav class="plan" aria-label="Plan du musée"><ol>${plan}</ol></nav>`;
  } else if (l === 2) {
    const plan = rooms.map((x) => `<a href="${link(x)}">${x.year}</a>`).join(' ');
    body = `<div class="v"><div class="em" style="${art.emblem(r.id)}"></div></div><p class="yr">${r.year}</p><h1>${esc(r.title)}</h1><p>${esc(r.lead)}</p><p><a href="${link(n)}">Salle suivante →</a></p><nav aria-label="Plan">${plan}</nav>`;
  } else {
    const plan = rooms.map((x) => `<a href="${link(x)}">${x.year}</a>`).join(' ');
    body = `<main><h1>${r.year} · ${esc(r.title)}</h1><p>${esc(r.essential)}</p><p><a href="${link(n)}">Suite →</a></p><nav aria-label="Plan">${plan}</nav><p><a href="index.html" data-reset>Nouvelle visite</a></p></main>`;
  }
  return (w) => `${head}<body${r.id === 'ville' ? ' class="fut"' : ''} data-r="${r.id}" data-l="${l}" data-w="${w}">${body}<aside id="eroom" aria-live="polite" aria-label="Balance EROOM : poids de la visite"><b>≈ ${(w / 1000).toFixed(2).replace('.', ',')} ko</b> cette page · seuil ${(SEUIL / 1000).toFixed(1).replace('.', ',')} ko</aside><script>${tracker}</script></body></html>`;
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
