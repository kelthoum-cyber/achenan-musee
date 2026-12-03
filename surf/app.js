/* Écume : carnet de session pour surfeur·euse·s, données pour Surfrider Foundation.
   Nuit de l'Info 2026, sujet 2020. Tout tourne dans le navigateur, sans serveur. */
(function () {
  'use strict';

  // ---------- Données de référence ----------
  const SPOTS = [
    { id: 'biarritz-gp', name: 'Grande Plage', city: 'Biarritz', lat: 43.4840, lon: -1.5590, face: 300 },
    { id: 'biarritz-cdb', name: 'Côte des Basques', city: 'Biarritz', lat: 43.4775, lon: -1.5680, face: 280 },
    { id: 'anglet-cav', name: 'Les Cavaliers', city: 'Anglet', lat: 43.5210, lon: -1.5300, face: 290 },
    { id: 'guethary', name: 'Parlementia', city: 'Guéthary', lat: 43.4250, lon: -1.6110, face: 300 },
    { id: 'hossegor', name: 'La Gravière', city: 'Hossegor', lat: 43.6700, lon: -1.4440, face: 270 },
    { id: 'seignosse', name: 'Les Estagnots', city: 'Seignosse', lat: 43.6930, lon: -1.4400, face: 270 },
    { id: 'lacanau', name: 'Lacanau Océan', city: 'Lacanau', lat: 45.0010, lon: -1.2020, face: 270 },
    { id: 'latorche', name: 'La Torche', city: 'Plomeur', lat: 47.8380, lon: -4.3550, face: 250 },
    { id: 'siouville', name: 'Siouville', city: 'Siouville-Hague', lat: 49.5600, lon: -1.8460, face: 270 }
  ];
  const ACTIVITIES = ['Surf', 'Longboard', 'Bodyboard', 'Kitesurf', 'Wingfoil', 'Paddle', 'Nage'];
  const POLLUTIONS = [
    ['plastique', 'Déchets plastiques', '🛍️'], ['mousse', 'Mousse suspecte', '🫧'],
    ['trouble', 'Eau trouble / colorée', '🟤'], ['odeur', 'Mauvaise odeur', '👃'],
    ['hydrocarbure', 'Irisations / hydrocarbures', '🛢️'], ['algues', 'Algues en masse', '🌿'],
    ['rejet', 'Rejet / émissaire', '🚰'], ['rien', 'Rien à signaler', '✨']
  ];
  const PRODUCTS = [
    ['creme', 'Crème solaire'], ['parfum', 'Parfum / déodorant'], ['hydra', 'Crème hydratante'],
    ['maquillage', 'Maquillage'], ['essence', 'Essence'], ['cigarette', 'Cigarette'],
    ['engrais', 'Engrais / pesticides'], ['peinture', 'Peintures'], ['autre', 'Autre']
  ];
  const SYMPTOMS = [
    ['otite', 'Otite / mal aux oreilles', '👂'], ['gastro', 'Gastro-entérite', '🤢'],
    ['peau', 'Irritation de la peau', '🔴'], ['yeux', 'Yeux irrités', '👁️'],
    ['orl', 'Gorge / sinus', '🤧'], ['rien', 'Rien, tout va bien', '💪']
  ];
  const CROWD = [
    ['baigneurs', 'Baigneurs', 'dans l\'eau sans planche'], ['pratiquants', 'Pratiquants nautiques', 'surf, kite, paddle…'],
    ['peche', 'Bateaux de pêche', ''], ['loisir', 'Bateaux de loisir', ''], ['voile', 'Bateaux à voile', '']
  ];
  const RATINGS = [['😖', 'Sale'], ['😕', 'Bof'], ['😐', 'Moyenne'], ['🙂', 'Propre'], ['🤩', 'Cristal']];
  const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const LEVELS = [
    [0, 'Gromie'], [5, 'Rideuse du dimanche'], [15, 'Vigie de la côte'], [30, 'Sentinelle de l\'océan'], [60, 'Gardienne des vagues']
  ];

  // ---------- Petit état local ----------
  const KEY = 'ecume.v1';
  const store = {
    load() {
      try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
    },
    save() {
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* stockage indisponible */ }
    }
  };
  const state = Object.assign({ user: null, sessions: [], active: null, spot: SPOTS[0].id, activity: 'Surf' }, store.load());

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const el = (tag, attrs = {}, html = '') => {
    const n = document.createElement(tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (html) n.innerHTML = html;
    return n;
  };
  const spotById = id => SPOTS.find(s => s.id === id) || SPOTS[0];
  const pad = n => String(n).padStart(2, '0');
  const hhmm = min => `${pad(Math.floor(min / 60))}:${pad(Math.round(min % 60))}`;
  const fmtH = min => min >= 60 ? `${Math.floor(min / 60)} h ${pad(Math.round(min % 60))}` : `${Math.round(min)} min`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.add('hidden'), 3200);
  }

  // ---------- Communauté de démonstration (déterministe) ----------
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const DEMO = (function buildDemo() {
    const r = rng(2020);
    const names = ['Maïa', 'Léo', 'Inès', 'Tom', 'Nora', 'Yanis', 'Lou', 'Iban', 'Sara', 'Mathis', 'Elsa', 'Enzo', 'Aya', 'Paul', 'Jade', 'Unai'];
    // poids mensuels : on surfe toute l'année, l'hiver aussi (grosses houles)
    const monthW = [0.8, 0.8, 0.9, 1.0, 1.0, 1.1, 1.3, 1.3, 1.2, 1.2, 1.0, 0.8];
    const spotPol = { 'biarritz-gp': .42, 'biarritz-cdb': .38, 'anglet-cav': .30, guethary: .22, hossegor: .25, seignosse: .18, lacanau: .15, latorche: .12, siouville: .20 };
    const now = new Date();
    const out = [];
    for (let i = 0; i < 520; i++) {
      let m;
      do { m = Math.floor(r() * 12); } while (r() > monthW[m] / 1.3);
      const d = new Date(now.getFullYear(), now.getMonth() - m, 1 + Math.floor(r() * 28), 7 + Math.floor(r() * 11), Math.floor(r() * 4) * 15);
      if (d > now) d.setFullYear(d.getFullYear() - 1);
      const spot = SPOTS[Math.floor(Math.pow(r(), 1.3) * SPOTS.length)];
      const winter = [10, 11, 0, 1, 2].includes(d.getMonth());
      const rainy = r() < (winter ? .45 : .2);
      const p = spotPol[spot.id] * (rainy ? 1.8 : 1);
      const pollution = [];
      if (r() < p) pollution.push('plastique');
      if (r() < p * .55) pollution.push('mousse');
      if (r() < p * (rainy ? .9 : .35)) pollution.push('trouble');
      if (r() < p * .3) pollution.push('odeur');
      if (r() < .04) pollution.push('hydrocarbure');
      if (r() < .08) pollution.push('algues');
      if (rainy && r() < p * .4) pollution.push('rejet');
      if (!pollution.length) pollution.push('rien');
      const dur = Math.round(45 + r() * 110 + (winter ? -10 : 10));
      const products = [];
      if (r() < (winter ? .25 : .75)) products.push('creme');
      if (r() < .3) products.push('parfum');
      if (r() < .2) products.push('hydra');
      if (r() < .06) products.push('maquillage');
      if (r() < .12) products.push('essence');
      if (r() < .1) products.push('cigarette');
      if (r() < .02) products.push('engrais');
      if (r() < .03) products.push('peinture');
      const bad = pollution.length > 1 || pollution[0] !== 'rien';
      const health = [];
      const risk = (bad ? .34 : .14) * (rainy ? 1.4 : 1);
      if (r() < risk * .55) health.push('otite');
      if (r() < risk * .35) health.push('gastro');
      if (r() < risk * .45) health.push('peau');
      if (r() < risk * .25) health.push('yeux');
      if (r() < risk * .2) health.push('orl');
      if (!health.length) health.push('rien');
      const summer = [5, 6, 7, 8].includes(d.getMonth());
      out.push({
        id: 'demo' + i, demo: true, spot: spot.id, waterman: names[Math.floor(r() * names.length)],
        start: d.toISOString(), end: new Date(+d + dur * 60000).toISOString(), durationMin: dur,
        activity: ACTIVITIES[Math.floor(Math.pow(r(), 2) * 6)],
        pollution, waterRating: Math.max(1, Math.min(5, Math.round(4.3 - pollution.filter(x => x !== 'rien').length * 1.1 - (rainy ? .6 : 0) + (r() - .5)))),
        crowd: {
          baigneurs: summer ? Math.floor(r() * 120) : Math.floor(r() * 8),
          pratiquants: Math.floor(5 + r() * (summer ? 60 : 30)),
          peche: Math.floor(r() * 3), loisir: summer ? Math.floor(r() * 8) : Math.floor(r() * 2), voile: Math.floor(r() * (summer ? 5 : 2))
        },
        products, health, healthAsked: true
      });
    }
    return out;
  })();

  // ---------- Conditions (Open-Meteo, sans clé) ----------
  const condCache = {};
  async function fetchConditions(spot) {
    if (condCache[spot.id]) return condCache[spot.id];
    const lonSea = (spot.lon - 0.05).toFixed(3);
    const marine = `https://marine-api.open-meteo.com/v1/marine?latitude=${spot.lat}&longitude=${lonSea}&current=wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_period,sea_surface_temperature&hourly=sea_level_height_msl&forecast_hours=25&timezone=auto`;
    const meteo = `https://api.open-meteo.com/v1/forecast?latitude=${spot.lat}&longitude=${spot.lon}&current=temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,weather_code&hourly=precipitation&past_days=2&forecast_days=1&wind_speed_unit=kmh&timezone=auto`;
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 7000);
      const [a, b] = await Promise.all([fetch(marine, { signal: ctrl.signal }), fetch(meteo, { signal: ctrl.signal })]);
      clearTimeout(to);
      if (!a.ok || !b.ok) throw new Error('http');
      const m = await a.json(), w = await b.json();
      const rain48 = (w.hourly && w.hourly.precipitation || []).slice(0, 48 + new Date().getHours()).slice(-48).reduce((s, x) => s + (x || 0), 0);
      let tide = (m.hourly && m.hourly.sea_level_height_msl || []).slice(0, 25);
      if (tide.filter(x => x != null).length < 10) tide = simTide(spot);
      const c = {
        live: true,
        wave: m.current.swell_wave_height ?? m.current.wave_height,
        waveAll: m.current.wave_height,
        period: m.current.swell_wave_period ?? m.current.wave_period,
        waveDir: m.current.wave_direction,
        water: m.current.sea_surface_temperature,
        air: w.current.temperature_2m,
        wind: w.current.wind_speed_10m,
        gust: w.current.wind_gusts_10m,
        windDir: w.current.wind_direction_10m,
        code: w.current.weather_code,
        rain48, tide
      };
      condCache[spot.id] = c;
      return c;
    } catch (e) {
      const r = rng(spot.id.length * 97 + new Date().getDate());
      const c = {
        live: false, wave: +(0.6 + r() * 1.8).toFixed(1), period: Math.round(8 + r() * 6), waveDir: 285 + Math.round(r() * 30),
        water: +(13 + r() * 3).toFixed(1), air: +(10 + r() * 6).toFixed(0), wind: Math.round(5 + r() * 25), gust: 0,
        windDir: Math.round(r() * 360), code: 2, rain48: +(r() * 18).toFixed(1), tide: simTide(spot)
      };
      condCache[spot.id] = c;
      return c;
    }
  }
  function simTide(spot) {
    const t0 = Date.now() / 3600000 + spot.lon;
    return Array.from({ length: 25 }, (_, h) => 1.6 * Math.cos(2 * Math.PI * (t0 + h) / 12.42));
  }
  const compass = d => ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(((d % 360) / 45)) % 8];
  const arrow = d => `<svg viewBox="0 0 24 24" style="transform:rotate(${d + 180}deg)"><path d="M12 3v18M6 9l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function windKind(spot, dir) {
    // vent qui vient de la terre = offshore (idéal), de la mer = onshore
    const fromLand = (spot.face + 180) % 360;
    let diff = Math.abs(((dir - fromLand) + 540) % 360 - 180);
    if (diff < 50) return ['offshore', 2];
    if (diff < 110) return ['side-shore', 0.5];
    return ['onshore', -1];
  }
  function scoreFor(spot, c) {
    let s = 2.5;
    if (c.wave < 0.4) s -= 1.6; else if (c.wave < 0.8) s -= .4; else if (c.wave <= 2.5) s += 1; else if (c.wave > 3.5) s -= .8;
    if (c.period >= 12) s += 1; else if (c.period >= 9) s += .5; else s -= .5;
    const [, wk] = windKind(spot, c.windDir);
    s += c.wind < 10 ? .6 : wk * Math.min(1, c.wind / 20);
    if (c.wind > 30) s -= 1;
    return Math.max(0, Math.min(5, s));
  }

  // ---------- Écran AVANT ----------
  function renderSpotStrip() {
    const strip = $('#spotStrip');
    strip.innerHTML = '';
    const recent = reportsBySpot(7);
    SPOTS.forEach(s => {
      const rep = recent[s.id] || { n: 0, bad: 0 };
      const col = rep.n === 0 ? '#9aa7ad' : rep.bad / rep.n > .5 ? 'var(--coral)' : rep.bad / rep.n > .25 ? 'var(--sun)' : 'var(--kelp)';
      const b = el('button', { class: 'spot', role: 'option', 'aria-selected': String(s.id === state.spot), 'data-id': s.id },
        `<b>${esc(s.name)}</b><span><i class="dot" style="background:${col}"></i>${esc(s.city)}</span>`);
      b.onclick = () => { state.spot = s.id; store.save(); renderSpotStrip(); renderConditions(); };
      strip.appendChild(b);
    });
    const sel = strip.querySelector('[aria-selected="true"]');
    if (sel) sel.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  async function renderConditions() {
    const spot = spotById(state.spot);
    $('#condSpot').textContent = spot.name;
    $('#condMeta').textContent = `${spot.city} · chargement…`;
    const c = await fetchConditions(spot);
    if (state.spot !== spot.id) return;
    const sc = scoreFor(spot, c);
    const label = sc >= 4 ? 'Ça envoie' : sc >= 3 ? 'Bonne session' : sc >= 2 ? 'Surfable' : sc >= 1 ? 'Petit jour' : 'Flat';
    $('#condMeta').textContent = `${spot.city} · ${label}`;
    $('#condScore').innerHTML = `<div class="num">${sc.toFixed(1)}<small>/5</small></div><div class="lbl">note du jour</div>`;
    $('#mWave').textContent = `${(+c.wave).toFixed(1)} m`;
    $('#mWaveSub').innerHTML = `${arrow(c.waveDir)} ${Math.round(c.period)} s · ${compass(c.waveDir)}`;
    const [wk] = windKind(spot, c.windDir);
    $('#mWind').textContent = `${Math.round(c.wind)} km/h`;
    $('#mWindSub').innerHTML = `${arrow(c.windDir)} ${compass(c.windDir)} · ${wk}`;
    $('#mWater').textContent = c.water != null ? `${(+c.water).toFixed(0)}°` : '–';
    $('#mWaterSub').textContent = c.water != null ? (c.water < 14 ? 'combi 5/4' : c.water < 17 ? 'combi 4/3' : c.water < 20 ? 'combi 3/2' : 'shorty') : '';
    $('#mAir').textContent = `${Math.round(c.air)}°`;
    $('#mAirSub').textContent = `pluie 48 h : ${(+c.rain48).toFixed(0)} mm`;
    drawTide(c.tide);

    // Alerte qualité : pluie récente + signalements de la communauté (7 jours)
    const rep = reportsBySpot(7)[spot.id] || { n: 0, bad: 0, sick: 0 };
    let cls = 'ok', ico = '💧', msg = 'Aucun signalement de pollution ces 7 derniers jours.';
    const rainRisk = c.rain48 > 10;
    if (rep.n && rep.bad / rep.n > .5) { cls = 'bad'; ico = '⚠️'; msg = `${rep.bad} signalement${rep.bad > 1 ? 's' : ''} de pollution sur ${rep.n} session${rep.n > 1 ? 's' : ''} cette semaine.`; }
    else if (rep.bad > 0 || rainRisk) { cls = 'warn'; ico = '🌧️'; msg = rep.bad ? `${rep.bad} signalement${rep.bad > 1 ? 's' : ''} de pollution cette semaine.` : 'Eau à surveiller.'; }
    if (rainRisk) msg += ` Il est tombé ${(+c.rain48).toFixed(0)} mm de pluie en 48 h : les rejets d'eaux usées augmentent le risque bactériologique.`;
    if (rep.sick) msg += ` ${rep.sick} surfeur${rep.sick > 1 ? 's ont' : ' a'} déclaré des symptômes après une session ici.`;
    $('#qualityBox').className = 'quality ' + cls;
    $('#qualityBox').innerHTML = `<span class="qi">${ico}</span><span>${msg}</span>`;
    $('#condSrc').textContent = c.live
      ? 'Houle, vent, marée : Open-Meteo (modèles Météo-France / ECMWF), en direct. Qualité : signalements Écume.'
      : 'Hors ligne : conditions simulées pour la démo. Qualité : signalements Écume.';
  }

  function drawTide(arr) {
    const svg = $('#tideSvg');
    const vals = arr.map(v => v ?? 0);
    const min = Math.min(...vals), max = Math.max(...vals), span = (max - min) || 1;
    const pts = vals.map((v, i) => [i * (320 / (vals.length - 1)), 70 - ((v - min) / span) * 58]);
    const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    let hi = 0, lo = 0;
    vals.forEach((v, i) => { if (v > vals[hi]) hi = i; if (v < vals[lo]) lo = i; });
    const now = new Date();
    const at = h => { const d = new Date(+now + h * 3600000); return `${pad(d.getHours())}h${pad(d.getMinutes())}`; };
    svg.innerHTML = `
      <defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fe3ec" stop-opacity=".45"/><stop offset="1" stop-color="#6fe3ec" stop-opacity="0"/></linearGradient></defs>
      <path d="${line} L320 80 L0 80Z" fill="url(#tg)"/>
      <path d="${line}" fill="none" stroke="#6fe3ec" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="${pts[0][0] + 3}" cy="${pts[0][1]}" r="5" fill="#ffd27a" stroke="#021a2e" stroke-width="2"/>
      <text x="${Math.min(290, Math.max(20, pts[hi][0]))}" y="${pts[hi][1] - 4}" font-size="10" text-anchor="middle" fill="#f2fbff">PM ${at(hi)}</text>
      <text x="${Math.min(290, Math.max(20, pts[lo][0]))}" y="${Math.min(78, pts[lo][1] + 12)}" font-size="10" text-anchor="middle" fill="#f2fbff">BM ${at(lo)}</text>`;
    const rising = vals[1] > vals[0];
    $('#tideNow').textContent = rising ? '↗ marée montante' : '↘ marée descendante';
  }

  function allSessions() {
    const mine = state.sessions.filter(s => s.shared !== false);
    return DEMO.concat(mine);
  }
  function reportsBySpot(days) {
    const since = Date.now() - days * 864e5;
    const res = {};
    allSessions().forEach(s => {
      if (+new Date(s.start) < since) return;
      const r = res[s.spot] || (res[s.spot] = { n: 0, bad: 0, sick: 0 });
      r.n++;
      if (s.pollution && s.pollution.some(p => p !== 'rien')) r.bad++;
      if (s.health && s.health.some(h => h !== 'rien')) r.sick++;
    });
    return res;
  }

  // ---------- Suivi santé 48 h après ----------
  function renderHealthCard() {
    const box = $('#healthCard');
    const pending = state.sessions.filter(s => !s.healthAsked && !(s.snooze && Date.now() < s.snooze) && Date.now() - +new Date(s.start) < 7 * 864e5).sort((a, b) => +new Date(b.start) - +new Date(a.start))[0];
    if (!pending) { box.classList.add('hidden'); return; }
    const spot = spotById(pending.spot);
    const d = new Date(pending.start);
    box.classList.remove('hidden');
    box.innerHTML = `<h3>Suivi santé : comment tu te sens ?</h3>
      <p>${esc(spot.name)}, ${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}. Un tiers des surfeurs ont déjà eu des symptômes après une session : ta réponse aide Surfrider à le prouver. Les symptômes peuvent apparaître jusqu'à 48 h après.</p>
      <div class="chips" id="hChips"></div><button class="btn" id="hSave">Envoyer</button><button class="btn later" id="hLater">Plus tard</button>`;
    const sel = new Set();
    SYMPTOMS.forEach(([k, l, i]) => {
      const c = el('button', { class: 'chip', type: 'button', 'aria-pressed': 'false' }, `${i} ${l}`);
      c.onclick = () => {
        if (k === 'rien') { sel.clear(); $$('#hChips .chip').forEach(x => x.setAttribute('aria-pressed', 'false')); }
        else { sel.delete('rien'); $$('#hChips .chip').slice(-1)[0].setAttribute('aria-pressed', 'false'); }
        sel.has(k) ? sel.delete(k) : sel.add(k);
        c.setAttribute('aria-pressed', String(sel.has(k)));
      };
      $('#hChips').appendChild(c);
    });
    $('#hLater').onclick = () => { pending.snooze = Date.now() + 12 * 3600000; store.save(); renderHealthCard(); toast('On te redemande dans quelques heures.'); };
    $('#hSave').onclick = () => {
      pending.health = sel.size ? Array.from(sel) : ['rien'];
      pending.healthAsked = true;
      store.save();
      toast(pending.health[0] === 'rien' ? 'Super, merci ! 🤙' : 'Merci. Prends soin de toi, et consulte si ça dure.');
      renderHealthCard(); renderLog(); renderData();
    };
  }

  // ---------- Écran SESSION ----------
  function initSession() {
    const sel = $('#sessSpot');
    SPOTS.forEach(s => sel.appendChild(el('option', { value: s.id }, `${esc(s.name)} · ${esc(s.city)}`)));
    sel.onchange = () => { state.spot = sel.value; store.save(); renderSpotStrip(); renderConditions(); };
    const acts = $('#sessActivity');
    ACTIVITIES.forEach(a => {
      const c = el('button', { class: 'chip', type: 'button', 'aria-pressed': String(a === state.activity) }, a);
      c.onclick = () => { state.activity = a; store.save(); $$('.chip', acts).forEach(x => x.setAttribute('aria-pressed', String(x === c))); };
      acts.appendChild(c);
    });
    $('#btnStart').onclick = startSession;
    $('#btnStop').onclick = stopSession;
  }
  function renderSession() {
    $('#sessSpot').value = state.spot;
    const live = !!state.active;
    $('#sessionIdle').classList.toggle('hidden', live);
    $('#sessionLive').classList.toggle('hidden', !live);
    $('.tab[data-screen="session"]').classList.toggle('live', live);
    if (live && window.Ocean && $('#screen-session').classList.contains('active')) window.Ocean.setView('session');
    if (live) {
      const sp = spotById(state.active.spot);
      $('#liveSpot').textContent = `${state.active.activity} · ${sp.name}`;
      $('#liveStart').textContent = `Entrée dans l'eau à ${new Date(state.active.start).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}. Tu peux fermer l'appli, le chrono continue.`;
      tick();
    }
  }
  let tickT;
  function tick() {
    clearTimeout(tickT);
    if (!state.active) return;
    const sec = Math.floor((Date.now() - +new Date(state.active.start)) / 1000);
    $('#timer').textContent = `${pad(Math.floor(sec / 3600))}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`;
    $('#ringFg').style.strokeDashoffset = String(553 - 553 * ((sec % 3600) / 3600));
    tickT = setTimeout(tick, 1000);
  }
  function startSession() {
    state.active = { start: new Date().toISOString(), spot: $('#sessSpot').value, activity: state.activity };
    const c = condCache[state.active.spot];
    if (c) state.active.cond = { wave: c.wave, period: c.period, wind: c.wind, water: c.water, rain48: c.rain48 };
    store.save();
    renderSession();
    toast('Bonne session ! 🌊');
  }
  function stopSession() {
    const a = state.active;
    const end = new Date();
    openDebrief({
      spot: a.spot, activity: a.activity, start: a.start, end: end.toISOString(),
      durationMin: Math.max(1, Math.round((+end - +new Date(a.start)) / 60000)), cond: a.cond
    }, false);
  }

  // ---------- Débrief (3 étapes, ~20 s) ----------
  let draft = null, stepIdx = 0, pastMode = false;
  function chipGroup(container, list, key, exclusive) {
    container.innerHTML = '';
    list.forEach(([k, l, i]) => {
      const c = el('button', { class: 'chip', type: 'button', 'aria-pressed': String(draft[key].includes(k)), 'data-k': k }, (i ? i + ' ' : '') + l);
      c.onclick = () => {
        let arr = draft[key];
        if (k === exclusive) arr = arr.includes(k) ? [] : [k];
        else { arr = arr.filter(x => x !== exclusive); arr = arr.includes(k) ? arr.filter(x => x !== k) : arr.concat(k); }
        draft[key] = arr;
        $$('.chip', container).forEach(x => x.setAttribute('aria-pressed', String(arr.includes(x.dataset.k))));
      };
      container.appendChild(c);
    });
  }
  function openDebrief(base, past) {
    pastMode = past;
    draft = Object.assign({ pollution: [], products: [], waterRating: 0, crowd: { baigneurs: 0, pratiquants: 0, peche: 0, loisir: 0, voile: 0 }, note: '' }, base);
    stepIdx = 0;
    $('#pastFields').classList.toggle('hidden', !past);
    if (past) {
      const today = new Date();
      $('#pDate').value = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
      $('#pDate').max = $('#pDate').value;
      $('#pSpot').value = state.spot;
      $('#debriefMeta').textContent = 'Ajoute une session que tu n\'as pas chronométrée.';
    } else {
      $('#debriefMeta').textContent = `${fmtH(draft.durationMin)} à ${spotById(draft.spot).name}. Trois écrans, vingt secondes.`;
    }
    const rr = $('#waterRating');
    rr.innerHTML = '';
    RATINGS.forEach(([e, l], i) => {
      const b = el('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': l }, `<i>${e}</i>${l}`);
      b.onclick = () => { draft.waterRating = i + 1; $$('button', rr).forEach((x, j) => x.setAttribute('aria-pressed', String(j === i))); };
      rr.appendChild(b);
    });
    chipGroup($('#pollution'), POLLUTIONS, 'pollution', 'rien');
    chipGroup($('#products'), PRODUCTS, 'products', null);
    const cr = $('#crowd');
    cr.innerHTML = '';
    CROWD.forEach(([k, l, sub]) => {
      const row = el('div', { class: 'stepper' }, `<span class="lab">${l}${sub ? `<small>${sub}</small>` : ''}</span>
        <span class="ctl"><button type="button" aria-label="Moins">−</button><output>0</output><button type="button" aria-label="Plus">+</button></span>`);
      const [minus, plus] = $$('button', row), out = $('output', row);
      const step = k === 'baigneurs' || k === 'pratiquants' ? 5 : 1;
      const set = v => { draft.crowd[k] = Math.max(0, v); out.textContent = draft.crowd[k]; };
      minus.onclick = () => set(draft.crowd[k] - step);
      plus.onclick = () => set(draft.crowd[k] + step);
      cr.appendChild(row);
    });
    $('#note').value = '';
    showStep();
    $('#sheet').classList.remove('hidden');
  }
  function showStep() {
    $$('.step').forEach(s => s.classList.toggle('hidden', +s.dataset.step !== stepIdx));
    $$('#steps span').forEach((s, i) => s.classList.toggle('on', i <= stepIdx));
    $('#btnBack').textContent = stepIdx === 0 ? 'Plus tard' : 'Retour';
    $('#btnNext').textContent = stepIdx === 2 ? 'Enregistrer 🤙' : 'Suivant';
    $('#sheet .sheet').scrollTop = 0;
  }
  function closeDebrief() { $('#sheet').classList.add('hidden'); }

  function saveDebrief() {
    draft.note = $('#note').value.trim().slice(0, 280);
    if (!draft.pollution.length) draft.pollution = ['rien'];
    if (pastMode) {
      const d = $('#pDate').value, s = $('#pStart').value || '09:00', e = $('#pEnd').value || '10:00';
      const start = new Date(`${d}T${s}`), end = new Date(`${d}T${e}`);
      if (end <= start) end.setDate(end.getDate() + 1);
      draft.spot = $('#pSpot').value;
      draft.start = start.toISOString(); draft.end = end.toISOString();
      draft.durationMin = Math.round((+end - +start) / 60000);
      draft.activity = state.activity;
    }
    const before = earnedBadges().map(b => b.id);
    const s = Object.assign({ id: 's' + Date.now(), waterman: state.user ? state.user.name : 'Anonyme', health: null, healthAsked: false, shared: state.user ? state.user.share : true }, draft);
    state.sessions.push(s);
    if (!pastMode) state.active = null;
    store.save();
    closeDebrief();
    const newB = earnedBadges().filter(b => !before.includes(b.id));
    confetti();
    if (window.Ocean) window.Ocean.splash();
    toast(newB.length ? `Nouveau badge : ${newB[0].icon} ${newB[0].name} !` : `Session enregistrée : ${fmtH(s.durationMin)}. Merci pour l'océan 🌊`);
    renderAll();
    go('log');
  }

  // ---------- Carnet ----------
  const BADGES = [
    { id: 'first', icon: '🌊', name: 'Première vague', test: S => S.length >= 1 },
    { id: 'ten', icon: '🔟', name: '10 sessions', test: S => S.length >= 10 },
    { id: 'winter', icon: '❄️', name: 'Surfeur d\'hiver', test: S => S.some(s => [11, 0, 1].includes(new Date(s.start).getMonth())) },
    { id: 'dawn', icon: '🌅', name: 'Dawn patrol', test: S => S.some(s => new Date(s.start).getHours() < 8) },
    { id: 'long', icon: '⏳', name: 'Marathon (2 h+)', test: S => S.some(s => s.durationMin >= 120) },
    { id: 'sentinel', icon: '🔎', name: 'Sentinelle (3 alertes)', test: S => S.filter(s => s.pollution && s.pollution.some(p => p !== 'rien')).length >= 3 },
    { id: 'health', icon: '🩺', name: 'Suivi santé', test: S => S.some(s => s.healthAsked) },
    { id: 'nomad', icon: '🧭', name: '3 spots', test: S => new Set(S.map(s => s.spot)).size >= 3 }
  ];
  const earnedBadges = () => BADGES.filter(b => b.test(state.sessions));

  function renderLog() {
    const S = state.sessions.slice().sort((a, b) => +new Date(b.start) - +new Date(a.start));
    const totalMin = S.reduce((s, x) => s + x.durationMin, 0);
    const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
    const thisMonth = S.filter(s => new Date(s.start) >= monthStart);
    const reports = S.filter(s => s.pollution && s.pollution.some(p => p !== 'rien')).length;
    // série de semaines consécutives avec au moins une session
    const weekOf = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return +x; };
    const weeks = new Set(S.map(s => weekOf(s.start)));
    let streak = 0, w = weekOf(new Date());
    if (!weeks.has(w)) w -= 7 * 864e5;
    while (weeks.has(w)) { streak++; w -= 7 * 864e5; }

    const n = S.length;
    let li = 0; LEVELS.forEach((l, i) => { if (n >= l[0]) li = i; });
    const next = LEVELS[li + 1];
    const pct = next ? ((n - LEVELS[li][0]) / (next[0] - LEVELS[li][0])) * 100 : 100;
    $('#levelCard').innerHTML = `<div class="level-badge">${li + 1}</div><div style="flex:1">
      <b>${LEVELS[li][1]}</b><p>${next ? `Encore ${next[0] - n} session${next[0] - n > 1 ? 's' : ''} pour devenir « ${next[1]} »` : 'Niveau max. L\'océan te dit merci.'}</p>
      <div class="bar"><i style="width:${pct}%"></i></div></div>`;
    $('#statsGrid').innerHTML = [
      [fmtH(totalMin), 'dans l\'eau au total'], [n, n > 1 ? 'sessions' : 'session'],
      [thisMonth.length, 'ce mois-ci'], [streak + ' sem.', 'série en cours'],
    ].map(([v, l]) => `<div class="stat"><div class="stat-val">${v}</div><div class="stat-lbl">${l}</div></div>`).join('');

    // heures / mois
    const now = new Date(), data = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const min = S.filter(s => { const x = new Date(s.start); return x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear(); }).reduce((a, s) => a + s.durationMin, 0);
      data.push([MONTHS[d.getMonth()], min / 60, d.getMonth()]);
    }
    barChart($('#myChart'), data, { h: 140, unit: 'h', color: '#6fe3ec' });

    $('#badges').innerHTML = BADGES.map(b => `<div class="badge ${b.test(state.sessions) ? 'got' : ''}"><div class="ico">${b.icon}</div>${b.name}</div>`).join('');

    const list = $('#sessList');
    if (!S.length) { list.innerHTML = '<li class="empty">Pas encore de session. Lance le chrono à ta prochaine mise à l\'eau !</li>'; return; }
    list.innerHTML = S.slice(0, 30).map(s => {
      const d = new Date(s.start), sp = spotById(s.spot);
      const bad = s.pollution && s.pollution.some(p => p !== 'rien');
      const sick = s.health && s.health.some(h => h !== 'rien');
      return `<li><div class="sess-date"><b>${d.getDate()}</b><span>${MONTHS[d.getMonth()]}</span></div>
        <div class="sess-info"><b>${esc(sp.name)}</b><span>${esc(s.activity || 'Surf')} · ${fmtH(s.durationMin)} · ${pad(d.getHours())}h${pad(d.getMinutes())}</span></div>
        ${sick ? '<span class="tag bad">symptômes</span>' : ''}<span class="tag ${bad ? 'bad' : 'ok'}">${bad ? 'pollution' : 'eau ok'}</span></li>`;
    }).join('');
  }

  function barChart(svg, data, o) {
    const W = 340, H = o.h, padL = 26, padB = 22, padT = 14;
    const max = Math.max(1, ...data.map(d => d[1]));
    const nice = max <= 1 ? 1 : max <= 5 ? Math.ceil(max) : Math.ceil(max / 10) * 10;
    const bw = (W - padL) / data.length;
    let g = '';
    if (o.band) {
      const idx = data.map((d, i) => o.band.includes(d[2]) ? i : -1).filter(i => i >= 0);
      idx.forEach(i => { g += `<rect x="${padL + i * bw}" y="${padT - 6}" width="${bw}" height="${H - padB - padT + 6}" fill="#ffd27a" opacity=".14"/>`; });
      if (idx.length) g += `<text x="${padL + idx[0] * bw + 3}" y="${padT + 2}" font-size="8.5" fill="#ffd27a">surveillance officielle</text>`;
    }
    [0, .5, 1].forEach(f => {
      const y = H - padB - f * (H - padB - padT);
      g += `<line x1="${padL}" x2="${W}" y1="${y}" y2="${y}" stroke="rgba(214,238,250,.18)" stroke-dasharray="${f ? '3 3' : ''}"/>`;
      g += `<text x="${padL - 4}" y="${y + 3}" font-size="9" text-anchor="end" fill="rgba(214,238,250,.7)">${nice * f % 1 ? (nice * f).toFixed(1) : nice * f}</text>`;
    });
    data.forEach((d, i) => {
      const h = (d[1] / nice) * (H - padB - padT);
      const x = padL + i * bw + bw * .18, w = bw * .64, y = H - padB - h;
      const col = typeof o.color === 'function' ? o.color(d) : o.color;
      g += `<rect x="${x}" y="${y}" width="${w}" height="${Math.max(0, h)}" rx="3" fill="${col}"><title>${d[0]} : ${d[1].toFixed(1)} ${o.unit}</title></rect>`;
      g += `<text x="${x + w / 2}" y="${H - 8}" font-size="8.5" text-anchor="middle" fill="rgba(214,238,250,.7)">${d[0].replace('.', '')}</text>`;
    });
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = g;
  }

  // ---------- Espace SURFRIDER ----------
  let map, mapLayer;
  function initData() {
    const fs = $('#fSpot');
    fs.appendChild(el('option', { value: '' }, 'Tous les spots'));
    SPOTS.forEach(s => fs.appendChild(el('option', { value: s.id }, `${s.name} (${s.city})`)));
    fs.onchange = renderData;
    $('#fPeriod').onchange = renderData;
    $('#btnCsv').onclick = () => download('ecume-surfrider.csv', toCSV(filtered()), 'text/csv;charset=utf-8');
    $('#btnJson').onclick = () => download('ecume-surfrider.json', JSON.stringify(filtered().map(exportRow), null, 2), 'application/json');
  }
  function filtered() {
    const spot = $('#fSpot').value, months = +$('#fPeriod').value;
    const since = new Date(); since.setMonth(since.getMonth() - months); since.setDate(1);
    return allSessions().filter(s => (!spot || s.spot === spot) && new Date(s.start) >= since);
  }
  function hbars(box, rows, total, color) {
    const max = Math.max(1, ...rows.map(r => r[1]));
    box.innerHTML = rows.map(([l, v]) => `<div class="hbar"><span>${l}</span><span class="track"><span class="fill" style="width:${(v / max) * 100}%;background:${color}"></span></span><span class="v">${total ? Math.round((v / total) * 100) + '%' : v}</span></div>`).join('');
  }
  function renderData() {
    if (!$('#fSpot').options.length) return;
    const D = filtered();
    const hours = D.reduce((a, s) => a + s.durationMin, 0) / 60;
    const withHealth = D.filter(s => s.health);
    const sick = withHealth.filter(s => s.health.some(h => h !== 'rien'));
    const bad = D.filter(s => s.pollution && s.pollution.some(p => p !== 'rien'));
    $('#kpis').innerHTML = [
      [D.length.toLocaleString('fr-FR'), 'sessions déclarées'],
      [Math.round(hours).toLocaleString('fr-FR') + ' h', 'd\'exposition à l\'eau'],
      [withHealth.length ? Math.round(sick.length / withHealth.length * 100) + ' %' : '–', 'avec symptômes après'],
      [D.length ? Math.round(bad.length / D.length * 100) + ' %' : '–', 'avec pollution visible']
    ].map(([v, l]) => `<div class="kpi"><div class="kpi-val">${v}</div><div class="kpi-lbl">${l}</div></div>`).join('');

    const months = +$('#fPeriod').value, now = new Date(), data = [];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const min = D.filter(s => { const x = new Date(s.start); return x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear(); }).reduce((a, s) => a + s.durationMin, 0);
      data.push([MONTHS[d.getMonth()], min / 60, d.getMonth()]);
    }
    const SUMMER = [5, 6, 7, 8];
    barChart($('#monthChart'), data, { h: 170, unit: 'h', band: SUMMER, color: d => SUMMER.includes(d[2]) ? 'rgba(242,251,255,.45)' : '#6fe3ec' });
    const outH = D.filter(s => !SUMMER.includes(new Date(s.start).getMonth())).reduce((a, s) => a + s.durationMin, 0) / 60;
    $('#winterInsight').innerHTML = hours
      ? `<b>${Math.round(outH / hours * 100)} %</b> des heures passées dans l'eau tombent <b>hors de la saison de surveillance officielle</b>. Pendant ce temps, personne ne contrôle la qualité de l'eau.`
      : 'Pas encore de données sur cette période.';

    const cnt = (arr, key, list) => list.filter(([k]) => k !== 'rien').map(([k, l]) => [l, arr.filter(s => s[key] && s[key].includes(k)).length]).sort((a, b) => b[1] - a[1]);
    hbars($('#symChart'), cnt(withHealth, 'health', SYMPTOMS), withHealth.length, 'var(--coral)');
    hbars($('#polChart'), cnt(D, 'pollution', POLLUTIONS), D.length, 'var(--lagoon)');
    hbars($('#prodChart'), cnt(D, 'products', PRODUCTS), D.length, 'var(--sun)');

    $('#crowdBox').innerHTML = CROWD.map(([k, l]) => {
      const avg = D.length ? D.reduce((a, s) => a + (s.crowd ? s.crowd[k] || 0 : 0), 0) / D.length : 0;
      return `<div><b>${avg < 10 ? avg.toFixed(1) : Math.round(avg)}</b><span>${l}</span></div>`;
    }).join('');

    renderMap(D);
  }
  function renderMap(D) {
    if (!window.L || !$('#screen-data').classList.contains('active')) return;
    if (!map) {
      map = L.map('map', { scrollWheelZoom: false, attributionControl: true }).setView([46.2, -2.2], 5);
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        maxZoom: 13, subdomains: 'abcd', attribution: '© OpenStreetMap, © CARTO'
      }).addTo(map);
      mapLayer = L.layerGroup().addTo(map);
    }
    setTimeout(() => map.invalidateSize(), 50);
    mapLayer.clearLayers();
    SPOTS.forEach(sp => {
      const S = D.filter(s => s.spot === sp.id);
      if (!S.length) return;
      const h = S.reduce((a, s) => a + s.durationMin, 0) / 60;
      const badPct = S.filter(s => s.pollution.some(p => p !== 'rien')).length / S.length;
      const H = S.filter(s => s.health);
      const sickPct = H.length ? H.filter(s => s.health.some(x => x !== 'rien')).length / H.length : 0;
      const col = badPct > .45 ? '#ff6a4d' : badPct > .3 ? '#ffd27a' : '#7be0a8';
      L.circleMarker([sp.lat, sp.lon], { radius: 6 + Math.sqrt(h) * 1.1, color: '#f2fbff', weight: 1.5, fillColor: col, fillOpacity: .8 })
        .bindPopup(`<b>${esc(sp.name)}</b> · ${esc(sp.city)}<br>${S.length} sessions, ${Math.round(h)} h dans l'eau<br>Pollution signalée : <b>${Math.round(badPct * 100)} %</b><br>Symptômes : <b>${Math.round(sickPct * 100)} %</b>`)
        .addTo(mapLayer);
    });
  }
  function exportRow(s) {
    const sp = spotById(s.spot), a = new Date(s.start), b = new Date(s.end);
    const t = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    return {
      ville: sp.city, spot: sp.name, latitude: sp.lat, longitude: sp.lon, waterman: s.demo ? 'communauté (démo)' : s.waterman,
      date: `${a.getFullYear()}-${pad(a.getMonth() + 1)}-${pad(a.getDate())}`, heure_debut: t(a), heure_fin: t(b), duree: hhmm(s.durationMin),
      pratique: s.activity, qualite_eau_1a5: s.waterRating || '', pollution_visible: (s.pollution || []).join('|'),
      baigneurs: s.crowd ? s.crowd.baigneurs : '', pratiquants_nautiques: s.crowd ? s.crowd.pratiquants : '',
      bateaux_peche: s.crowd ? s.crowd.peche : '', bateaux_loisir: s.crowd ? s.crowd.loisir : '', bateaux_voile: s.crowd ? s.crowd.voile : '',
      produits: (s.products || []).join('|'), symptomes: s.health ? s.health.join('|') : 'non renseigné', note: s.note || ''
    };
  }
  function toCSV(rows) {
    const R = rows.map(exportRow);
    if (!R.length) return '';
    const cols = Object.keys(R[0]);
    const q = v => /[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v;
    return '﻿' + [cols.join(';')].concat(R.map(r => cols.map(c => q(r[c])).join(';'))).join('\n');
  }
  function download(name, text, type) {
    const a = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
    document.body.appendChild(a); a.click(); a.remove();
    toast('Export prêt ✔');
  }

  // ---------- Profil ----------
  function initProfile() {
    const ps = $('#profSpot'), pp = $('#pSpot');
    SPOTS.forEach(s => { ps.appendChild(el('option', { value: s.id }, `${s.name} · ${s.city}`)); pp.appendChild(el('option', { value: s.id }, `${s.name} · ${s.city}`)); });
    $('#btnProfile').onclick = openProfile;
    $('#btnSaveProfile').onclick = () => {
      const name = $('#profName').value.trim() || 'Waterman';
      state.user = { name, share: $('#profShare').checked };
      state.spot = $('#profSpot').value;
      store.save();
      $('#profileSheet').classList.add('hidden');
      renderAll();
    };
    $('#btnReset').onclick = () => {
      if (!$('#btnReset').dataset.sure) { $('#btnReset').dataset.sure = '1'; $('#btnReset').textContent = 'Sûr ? Toucher à nouveau'; return; }
      try { localStorage.removeItem(KEY); } catch (e) { /* rien */ }
      location.reload();
    };
  }
  function openProfile() {
    $('#profName').value = state.user ? state.user.name : '';
    $('#profSpot').value = state.spot;
    $('#profShare').checked = state.user ? state.user.share !== false : true;
    $('#profileTitle').textContent = state.user ? 'Mon profil' : 'Bienvenue sur Écume';
    $('#btnSaveProfile').textContent = state.user ? 'Enregistrer' : 'C\'est parti';
    $('#btnReset').classList.toggle('hidden', !state.user);
    $('#profileSheet').classList.remove('hidden');
  }

  // ---------- Confettis (écume) ----------
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = $('#confetti'), x = c.getContext('2d');
    c.width = innerWidth; c.height = innerHeight;
    const cols = ['#ff6a4d', '#ffd27a', '#6fe3ec', '#f2fbff', '#7be0a8'];
    const P = Array.from({ length: 90 }, () => ({ x: innerWidth / 2, y: innerHeight * .7, vx: (Math.random() - .5) * 12, vy: -Math.random() * 14 - 4, r: 3 + Math.random() * 5, c: cols[Math.floor(Math.random() * 5)], a: 1 }));
    let f = 0;
    (function frame() {
      x.clearRect(0, 0, c.width, c.height);
      P.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .35; p.a -= .012; x.globalAlpha = Math.max(0, p.a); x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); });
      if (++f < 90) requestAnimationFrame(frame); else x.clearRect(0, 0, c.width, c.height);
    })();
  }

  // ---------- Navigation ----------
  function go(name) {
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));
    $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.screen === name));
    if (window.Ocean) window.Ocean.setView(name);
    if (name === 'data') renderData();
    if (name === 'session') renderSession();
    window.scrollTo({ top: 0 });
    try { history.replaceState(null, '', '#' + name); } catch (e) { /* rien */ }
  }

  function renderAll() {
    const name = state.user ? state.user.name : '';
    $('#avatarInitial').textContent = name ? name[0].toUpperCase() : '?';
    $('#helloName').textContent = name ? `Salut ${name}` : 'Salut';
    $('#helloDate').textContent = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    renderSpotStrip(); renderConditions(); renderHealthCard(); renderSession(); renderLog();
    if ($('#screen-data').classList.contains('active')) renderData();
  }

  function init() {
    initSession(); initData(); initProfile();
    $$('.tab').forEach(t => { t.onclick = () => go(t.dataset.screen); });
    $('#btnGo').onclick = () => { $('#sessSpot').value = state.spot; go('session'); };
    $('#btnPast').onclick = () => openDebrief({ spot: state.spot, activity: state.activity }, true);
    $('#btnBack').onclick = () => { if (stepIdx === 0) closeDebrief(); else { stepIdx--; showStep(); } };
    $('#btnNext').onclick = () => { if (stepIdx < 2) { stepIdx++; showStep(); } else saveDebrief(); };
    $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeDebrief(); });
    $('#profileSheet').addEventListener('click', e => { if (e.target.id === 'profileSheet' && state.user) $('#profileSheet').classList.add('hidden'); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeDebrief(); if (state.user) $('#profileSheet').classList.add('hidden'); } });
    renderAll();
    const h = location.hash.slice(1);
    if (['spots', 'session', 'log', 'data'].includes(h)) go(h);
    if (!state.user) openProfile();
  }
  init();
})();
