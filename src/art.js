// Illustrations SVG, dessinées en code (aucune image).
// full(id)  : niveau 0, couleurs + animations.
// line(id)  : niveau 1, simple trait, sans remplissage.
// emblem    : niveau 2, une forme en CSS pur.
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const r1 = (n) => Math.round(n * 10) / 10;

function stars(n, h) {
  seed = 7;
  let s = '';
  for (let i = 0; i < n; i++) {
    s += `<circle cx="${r1(rnd() * 480)}" cy="${r1(rnd() * h)}" r="${r1(0.5 + rnd() * 1.3)}"${i % 4 ? '' : ' class="tw"'}/>`;
  }
  return `<g fill="#efe6d2">${s}</g>`;
}

function helix(w, line) {
  let a = '', b = '', rungs = '';
  for (let i = 0; i <= 24; i++) {
    const x = 40 + i * 17, t = i / 24 * Math.PI * 4;
    const y1 = 180 + Math.sin(t) * 70, y2 = 180 - Math.sin(t) * 70;
    a += (i ? 'L' : 'M') + r1(x) + ' ' + r1(y1);
    b += (i ? 'L' : 'M') + r1(x) + ' ' + r1(y2);
    if (!line || i % 6 === 0) {
      const c = line ? '' : ` stroke="${['#d4462c', '#d39b2a', '#2f9e83', '#3b5bdb'][i % 4]}"`;
      rungs += `<line x1="${r1(x)}" y1="${r1(y1)}" x2="${r1(x)}" y2="${r1(y2)}"${c}/>`;
    }
  }
  return { a, b, rungs };
}

function chain() {
  // ruban de protéine : une spirale qui se replie
  seed = 11;
  let d = '', pts = [];
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const x = 240 + Math.cos(t * 9) * (150 - t * 90) + Math.sin(t * 23) * 12;
    const y = 180 + Math.sin(t * 7) * (110 - t * 50) + Math.cos(t * 19) * 10;
    pts.push([r1(x), r1(y)]);
    d += (i ? 'L' : 'M') + r1(x) + ' ' + r1(y);
  }
  return { d, pts };
}

const full = {
  accueil() {
    let cols = '';
    for (let i = 0; i < 6; i++) {
      const x = 108 + i * 48;
      cols += `<rect x="${x}" y="168" width="22" height="118" fill="url(#col)"/><path d="M${x + 7} 172v110M${x + 15} 172v110" stroke="#b3a27c" stroke-width="1"/><rect x="${x - 4}" y="160" width="30" height="9" fill="#e9dcc0"/>`;
    }
    return `<svg viewBox="0 0 480 360" role="img" aria-label="Façade du musée la nuit, colonnes et porte éclairée">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070B16"/><stop offset="1" stop-color="#1d1a30"/></linearGradient>
<linearGradient id="col" x1="0" x2="1"><stop offset="0" stop-color="#cdbb92"/><stop offset=".5" stop-color="#f3e8cf"/><stop offset="1" stop-color="#b9a679"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd98a"/><stop offset="1" stop-color="#d39b2a" stop-opacity="0"/></radialGradient></defs>
<rect width="480" height="360" fill="url(#sky)"/>${stars(46, 150)}
<circle cx="404" cy="62" r="24" fill="#efe6d2"/><circle cx="414" cy="56" r="22" fill="#0e1120"/>
<path d="M84 160 240 92 396 160Z" fill="#e9dcc0"/><path d="M110 152 240 103 370 152Z" fill="#c9b68b"/>
<text x="240" y="143" text-anchor="middle" font-size="15" font-family="Georgia,serif" letter-spacing="3" fill="#3a2f1c">2006 · 2046</text>
<rect x="88" y="160" width="304" height="9" fill="#d8c8a2"/>${cols}
<ellipse class="pulse" cx="240" cy="262" rx="70" ry="60" fill="url(#glow)"/>
<path d="M226 286v-52a14 14 0 0 1 28 0v52Z" fill="#ffcf6e"/>
<path d="M60 286h360v10H60zM46 296h388v10H46zM32 306h416v12H32z" fill="#cdbb92"/>
<rect y="318" width="480" height="42" fill="#15182a"/></svg>`;
  },
  crispr() {
    const h = helix();
    return `<svg viewBox="0 0 480 360" role="img" aria-label="Double hélice d'ADN coupée par des ciseaux">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1a1018"/><stop offset="1" stop-color="#12131F"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#bg)"/><g fill="none" stroke="#d4462c" opacity=".18" stroke-width="2"><circle cx="80" cy="70" r="46"/><circle cx="420" cy="300" r="70"/><circle cx="430" cy="60" r="24"/></g>
<g class="drift"><g stroke-width="4" stroke-linecap="round" opacity=".85">${h.rungs}</g>
<path d="${h.a}" fill="none" stroke="#efe6d2" stroke-width="7" stroke-linecap="round"/>
<path d="${h.b}" fill="none" stroke="#d4462c" stroke-width="7" stroke-linecap="round"/></g>
<g transform="translate(300 120) rotate(28)"><g class="snip"><circle cx="-34" cy="62" r="17" fill="none" stroke="#efe6d2" stroke-width="7"/><circle cx="34" cy="62" r="17" fill="none" stroke="#efe6d2" stroke-width="7"/>
<path d="M-22 48 10-60l6 4-26 106zM22 48-10-60l-6 4 26 106z" fill="#efe6d2"/><circle r="5" cy="2" fill="#d4462c"/></g></g>
<text x="24" y="336" font-family="monospace" font-size="15" fill="#d39b2a">5'-GACGCATAAAGATGAGACGC-3'</text></svg>`;
  },
  'trou-noir'() {
    return `<svg viewBox="0 0 480 360" role="img" aria-label="Anneau de lumière orange autour de l'ombre d'un trou noir">
<defs><radialGradient id="ring" cx=".5" cy=".5" r=".5"><stop offset=".42" stop-color="#000"/><stop offset=".52" stop-color="#ffcf6e"/><stop offset=".62" stop-color="#e07b39"/><stop offset=".8" stop-color="#7a2410" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="hot" x1="0" x2="1" y1="1" y2="0"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#e07b39" stop-opacity="0"/></linearGradient></defs>
<rect width="480" height="360" fill="#05060b"/>${stars(60, 360)}
<g class="spin"><circle cx="240" cy="180" r="150" fill="url(#ring)"/>
<path d="M140 240a110 110 0 0 0 190 10" fill="none" stroke="url(#hot)" stroke-width="16" stroke-linecap="round" opacity=".8"/></g>
<circle cx="240" cy="180" r="62" fill="#000"/>
<g fill="none" stroke="#efe6d2" stroke-width="1" opacity=".5"><path d="M40 330h400"/><path d="M60 330v-14M140 330v-10M220 330v-16M300 330v-10M380 330v-14M420 330v-8"/></g>
<text x="40" y="352" font-family="monospace" font-size="12" fill="#a9a08c">EHT · 8 radiotélescopes · 1,3 mm</text></svg>`;
  },
  alphafold() {
    const c = chain();
    const cs = ['#1f4fd8', '#3b8bdb', '#6cc3e8', '#f2c14e', '#e07b39'];
    const beads = c.pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i % 5 ? 5 : 8}" fill="${cs[Math.min(4, Math.floor(Math.abs(Math.sin(i * 0.7)) * 5))]}"/>`).join('');
    return `<svg viewBox="0 0 480 360" role="img" aria-label="Chaîne de protéine repliée, colorée selon la confiance de la prédiction">
<rect width="480" height="360" fill="#0d1226"/>
<g stroke="#26315C">${Array.from({ length: 11 }, (_, i) => `<path d="M${i * 48} 0v360M0 ${i * 36}h480"/>`).join('')}</g>
<g class="drift"><path d="${c.d}" fill="none" stroke="#efe6d2" stroke-width="10" stroke-linejoin="round" opacity=".25"/>
<path d="${c.d}" fill="none" stroke="#6cc3e8" stroke-width="3" stroke-linejoin="round"/>${beads}</g>
<g font-family="monospace" font-size="11" fill="#a9a08c"><rect x="24" y="326" width="12" height="12" fill="#1f4fd8"/><text x="42" y="336">très sûr</text><rect x="114" y="326" width="12" height="12" fill="#e07b39"/><text x="132" y="336">incertain</text></g></svg>`;
  },
  soleil() {
    const turb = (x, y, s, k) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3 0h6l3 150h-12z" fill="#efe6d2"/><g class="rot${k}"><path d="M0 0-6-92 0-98 6-92zM0 0 82 42 82 50 74 52zM0 0-76 50-82 46-78 40z" fill="#efe6d2"/><circle r="7" fill="#2f9e83"/></g></g>`;
    let panels = '';
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) panels += `<path d="M${40 + i * 38 + j * 10} ${272 + j * 26}h34l-8 22h-34z" fill="#1d3f6e" stroke="#6cc3e8" stroke-width="1.2"/>`;
    return `<svg viewBox="0 0 480 360" role="img" aria-label="Soleil, éoliennes qui tournent et panneaux solaires">
<defs><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16374a"/><stop offset="1" stop-color="#2f9e83"/></linearGradient>
<radialGradient id="sun"><stop offset=".5" stop-color="#ffd166"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient></defs>
<rect width="480" height="360" fill="url(#d)"/><g class="spin" style="transform-origin:110px 96px" stroke="#ffd166" stroke-width="3" stroke-linecap="round" opacity=".7"><path d="M110 30V10M110 182v-20M44 96H24M196 96h-20M63 49 49 35M171 157l-14-14M157 49l14-14M49 157l14-14"/></g><circle class="pulse" cx="110" cy="96" r="80" fill="url(#sun)"/><circle cx="110" cy="96" r="38" fill="#ffd166"/>
<path d="M0 262c80-30 160-30 240-12s160 10 240-18V360H0z" fill="#1f6f5c"/>
<g fill="#efe6d2" opacity=".85" class="drift"><path d="M200 60a16 16 0 0 1 30-8 12 12 0 0 1 22 6h-52zM330 40a12 12 0 0 1 22-6 9 9 0 0 1 16 4h-38z"/></g>
<path d="M232 92q6-6 12 0q6-6 12 0M262 76q5-5 10 0q5-5 10 0" fill="none" stroke="#10131f" stroke-width="2"/>
${turb(290, 120, 1, 1)}${turb(380, 150, .75, 2)}${turb(440, 176, .5, 1)}${panels}
<path d="M0 316q30-8 60 0t60 0 60 0 60 0 60 0 60 0 60 0 60 0V360H0z" fill="#16374a"/><g stroke="#ffd166" stroke-width="2" opacity=".5"><path d="M250 330h60M270 342h40M330 336h50M60 326h40M140 340h30"/></g>
<g fill="#efe6d2" opacity=".9"><path d="M330 300l6-14 6 14zM350 304l5-11 5 11z"/></g><path d="M300 318h150" stroke="#16374a" stroke-width="3"/><text x="24" y="352" font-family="monospace" font-size="12" fill="#efe6d2">+510 GW · 2023 · AIE</text></svg>`;
  },
  ville() {
    seed = 3;
    let b = '', win = '';
    for (let i = 0; i < 9; i++) {
      const w = 40 + Math.round(rnd() * 14), h = 80 + Math.round(rnd() * 130), x = 10 + i * 52, y = 300 - h;
      b += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${i % 2 ? '#3a2b4a' : '#4a3560'}"/><path d="M${x} ${y}h${w}" stroke="#7bc96f" stroke-width="7"/><circle cx="${x + 12}" cy="${y - 8}" r="9" fill="#5fae55"/><circle cx="${x + w - 12}" cy="${y - 6}" r="7" fill="#7bc96f"/>`;
      for (let k = y + 14; k < 290; k += 22) win += `<rect x="${x + 8}" y="${k}" width="9" height="11"/><rect x="${x + w - 17}" y="${k}" width="9" height="11"${rnd() > .5 ? ' class="tw"' : ''}/>`;
    }
    return `<svg viewBox="0 0 480 360" role="img" aria-label="Ville de 2046 avec jardins sur les toits et tram">
<defs><linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12131F"/><stop offset="1" stop-color="#2c3d36"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#v)"/>${b}<g fill="#ffd98a">${win}</g>
<rect y="300" width="480" height="60" fill="#1b1430"/><path d="M0 318h480" stroke="#a9a08c" stroke-width="2"/>
<g class="tram"><rect x="-150" y="296" width="140" height="22" rx="8" fill="#efe6d2"/><path d="M-140 302h120" stroke="#2f9e83" stroke-width="7"/></g></svg>`;
  }
};

const line = {
  accueil: () => `<path d="M84 160 240 92 396 160ZM88 160h304M108 168v118M156 168v118M204 168v118M276 168v118M324 168v118M372 168v118M226 286v-52a14 14 0 0 1 28 0v52M60 286h360M46 306h388M32 318h416"/><circle cx="404" cy="62" r="24"/><g stroke-width="5"><path d="M40 40h0M120 70h0M300 30h0M460 120h0"/></g><text x="240" y="143" text-anchor="middle" font-size="15" letter-spacing="3" stroke="none" fill="currentColor">2006 · 2046</text>`,
  crispr: () => { const h = helix(0, 1); return `<path d="${h.a}"/><path d="${h.b}"/>${h.rungs}<path d="M290 70 330 210M350 70 310 210"/><circle cx="300" cy="232" r="16"/><circle cx="340" cy="232" r="16"/>`; },
  'trou-noir': () => `<circle cx="240" cy="180" r="62"/><circle cx="240" cy="180" r="80" stroke-dasharray="2 6"/><circle cx="240" cy="180" r="96" stroke-width="10"/><path d="M240 40v20M240 300v20M100 180h20M360 180h20"/><circle cx="240" cy="180" r="130" stroke-dasharray="4 10"/><g stroke-width="5"><path d="M60 50h0M420 70h0M380 290h0M90 250h0M430 200h0M150 30h0M330 20h0"/></g><path d="M140 240a110 110 0 0 0 190 10M40 330h400M60 330v-14M140 330v-10M220 330v-16M300 330v-10M380 330v-14"/><text x="40" y="352" font-size="13" stroke="none" fill="currentColor">M87* · 55 millions d'années-lumière · 6,5 milliards de soleils</text>`,
  alphafold: () => `<path d="${chain().d}" stroke-width="3"/>`,
  soleil: () => `<circle cx="110" cy="96" r="38"/><path d="M110 40V22M110 170v-18M54 96H36M184 96h-18M70 56 58 44M150 136l12 12M150 56l12-12M70 136l-12 12M0 262c80-30 160-30 240-12s160 10 240-18M290 120v150M290 120 284 28M290 120l82 42M290 120l-76 50M380 150v110M380 150l-4-70M380 150l60 30M380 150l-56 36M40 272h34l-8 22H32zM84 272h34l-8 22H76zM128 272h34l-8 22h-34z"/><text x="24" y="352" font-size="13" stroke="none" fill="currentColor">+510 GW · 2023</text>`,
  ville: () => `<path d="M120 60h40M140 40v40M380 70a20 20 0 0 1 40 0" stroke-width="2"/><path d="M10 300V180h44v120M62 300V120h50v180M120 300V200h46v100M174 300V150h44v150M226 300V90h52v210M286 300V170h44v130M338 300V130h48v170M394 300V210h40v90M0 300h480M60 318h120"/><circle cx="24" cy="170" r="9"/><circle cx="240" cy="80" r="9"/><circle cx="352" cy="120" r="9"/><path d="M72 140h10M72 162h10M72 184h10M236 110h10M236 132h10M236 154h10M348 150h10M348 172h10M60 306h120M70 300v12M170 300v12" stroke-width="2"/><text x="300" y="352" font-size="13" stroke="none" fill="currentColor">2046 · anticipation</text>`
};

// Niveau 2 : une seule forme en CSS (background), aucune balise SVG.
const emblem = {
  accueil: 'clip-path:polygon(50% 10%,95% 40%,95% 90%,5% 90%,5% 40%);background:repeating-linear-gradient(90deg,var(--c) 0 12%,transparent 0 20%)',
  crispr: 'background:repeating-linear-gradient(90deg,var(--c) 0 6px,transparent 0 18px);border-radius:40%/10%;transform:skewY(-12deg)',
  'trou-noir': 'border-radius:50%;background:radial-gradient(#000 38%,var(--c) 42%,transparent 70%)',
  alphafold: 'border-radius:50%;background:conic-gradient(var(--c),#e07b39,#f2c14e,var(--c))',
  soleil: 'border-radius:50%;background:radial-gradient(#ffd166 30%,transparent 32%),repeating-conic-gradient(var(--c) 0 8deg,transparent 0 30deg)',
  ville: 'background:linear-gradient(transparent 60%,var(--c) 0),linear-gradient(90deg,var(--c) 0 15%,transparent 0 22%,var(--c) 0 40%,transparent 0 48%,var(--c) 0 70%,transparent 0 78%,var(--c) 0)'
};

module.exports = {
  full: (id) => full[id](),
  line: (id) => `<svg viewBox="0 0 480 360" role="img" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" font-family="Georgia,serif">${line[id]()}</svg>`,
  emblem: (id) => emblem[id]
};
