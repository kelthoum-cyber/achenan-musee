/* Data Detective — moteur d'enquête.
   1) Détecteurs = vraies fonctions sur les données (pas de résultat écrit en dur).
   2) Chaque anomalie peut être rejouée : avant / après, effet sur le résultat.
   3) L'utilisateur accepte la correction ou laisse l'anomalie signalée, avec une raison.
   4) Tout est consigné dans un journal (conservé dans le navigateur, exportable). */
(function () {
  const SRC = window.DD_SOURCE;
  const KEY = 'datadetective.v1';
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- état ---------- */
  let lastFocus = [];
  let state = load() || { injected: [], decisions: {}, journal: [] };
  function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  const rows = () => SRC.reservations.concat(state.injected);

  /* ---------- détecteurs ---------- */
  const normEmail = e => (e || '').trim().toLowerCase();
  const DETECTORS = [
    {
      type: 'doublon', icone: '👥', titre: 'Réservation en double',
      regle: 'Deux lignes avec le même e-mail (après nettoyage : espaces et majuscules ignorés) = une seule personne. On garde la première, les suivantes sont des doublons.',
      run(list) {
        const first = {}, out = [];
        list.forEach(r => {
          const k = normEmail(r.email);
          if (!k) return;
          if (first[k]) out.push({ ids: [r.id], ref: first[k].id, detail: `${r.id} répète ${first[k].id} (${first[k].nom}, ${ecart(first[k].heure, r.heure)} d'écart)` });
          else first[k] = r;
        });
        return out;
      }
    },
    {
      type: 'annulee', icone: '🚫', titre: 'Annulation encore comptée',
      regle: 'Une ligne au statut « annulée » ne doit pas occuper de place. La règle affichée compte toutes les lignes, y compris celles-ci.',
      run(list) { return list.filter(r => r.statut === 'annulée').map(r => ({ ids: [r.id], detail: `${r.id} (${r.nom}) est annulée mais occupe un siège` })); }
    },
    {
      type: 'incomplete', icone: '❓', titre: 'Donnée manquante',
      regle: 'Une réservation sans nom ni e-mail ne peut être rattachée à personne (ligne de test ou formulaire vide). Elle ne doit pas compter tant qu\'elle n\'est pas complétée.',
      run(list) { return list.filter(r => !r.nom.trim() || !normEmail(r.email)).map(r => ({ ids: [r.id], detail: `${r.id} : ${!r.nom.trim() ? 'nom vide' : ''}${!r.nom.trim() && !normEmail(r.email) ? ', ' : ''}${!normEmail(r.email) ? 'e-mail vide' : ''}` })); }
    }
  ];
  function ecart(a, b) { const s = Math.abs(new Date(b.replace(' ', 'T')) - new Date(a.replace(' ', 'T'))) / 1000; return s < 60 ? `${s} s` : `${Math.round(s / 60)} min`; }

  function cases() {
    const list = rows(), out = [];
    DETECTORS.forEach(d => d.run(list).forEach(c => out.push(Object.assign({ key: d.type + ':' + c.ids.join('+'), type: d.type, icone: d.icone, titre: d.titre, regle: d.regle }, c))));
    return out;
  }

  /* ---------- calculs ---------- */
  const naive = () => SRC.capacite - rows().length;                     // résultat d'origine
  function shown() {                                                    // résultat affiché après décisions
    const removed = new Set();
    cases().forEach(c => { const d = state.decisions[c.key]; if (d && d.choix === 'acceptée') c.ids.forEach(i => removed.add(i)); });
    return SRC.capacite - rows().filter(r => !removed.has(r.id)).length;
  }
  function estimated() {                                                // si toutes les corrections étaient acceptées
    const bad = new Set(); cases().forEach(c => c.ids.forEach(i => bad.add(i)));
    return SRC.capacite - rows().filter(r => !bad.has(r.id)).length;
  }
  function statusMap() {
    const m = {};
    cases().forEach(c => { const d = state.decisions[c.key]; c.ids.forEach(i => { m[i] = d && d.choix === 'acceptée' ? 'removed' : 'suspect'; }); });
    return m;
  }

  /* ---------- rendu ---------- */
  function animateNumber(el, to) {
    const from = +el.dataset.v || to; el.dataset.v = to;
    if (from === to) { el.textContent = to; return; }
    const t0 = performance.now();
    (function step() {
      const k = Math.min(1, (performance.now() - t0) / 700);
      el.textContent = Math.round(from + (to - from) * k);
      if (k < 1) requestAnimationFrame(step);
    })();
  }

  function renderResult() {
    const cs = cases();
    const pending = cs.filter(c => !state.decisions[c.key] || state.decisions[c.key].choix === 'signalée').length;
    const accepted = cs.filter(c => state.decisions[c.key] && state.decisions[c.key].choix === 'acceptée').length;
    animateNumber($('#res-value'), shown());
    $('#res-origin').textContent = naive();
    $('#res-est').textContent = estimated();
    const b = $('#res-badge');
    if (pending) { b.className = 'badge warn'; b.textContent = `⚠ ${pending} anomalie${pending > 1 ? 's' : ''} non corrigée${pending > 1 ? 's' : ''}`; }
    else { b.className = 'badge ok'; b.textContent = '✓ résultat vérifié'; }
    $('#res-acc').textContent = accepted ? `${accepted} correction${accepted > 1 ? 's' : ''} acceptée${accepted > 1 ? 's' : ''}` : 'aucune correction acceptée';
  }

  function renderSource() {
    const st = statusMap(), list = rows();
    $('#rule-shown').textContent = SRC.regleAffichee;
    $('#rule-fixed').textContent = SRC.regleCorrigee;
    $('#calc-shown').innerHTML = `${SRC.capacite} − ${list.length} lignes = <b>${naive()}</b>`;
    const valid = list.filter(r => !st[r.id]).length;
    $('#calc-fixed').innerHTML = `${SRC.capacite} − ${valid} réservations valides = <b>${estimated()}</b>`;
    $('#src-count').textContent = list.length;
    const tag = { removed: '<span class="tag gone">retirée</span>', suspect: '<span class="tag sus">suspecte</span>' };
    $('#src-body').innerHTML = list.map(r => `<tr data-id="${r.id}" class="${st[r.id] || ''}${lastFocus.includes(r.id) ? ' flash' : ''}">
      <td>${r.id}</td><td>${esc(r.nom) || '<i>vide</i>'}</td><td><code>${esc(r.email) || '<i>vide</i>'}</code></td>
      <td>${esc(r.statut)}</td><td>${r.heure.slice(5)}</td><td>${tag[st[r.id]] || ''}</td></tr>`).join('');
  }

  function renderCases() {
    const cs = cases();
    $('#case-count').textContent = cs.length;
    $('#cases').innerHTML = cs.map((c, n) => {
      const d = state.decisions[c.key];
      const chip = d ? `<span class="chip ${d.choix === 'acceptée' ? 'ok' : 'warn'}">${d.choix === 'acceptée' ? '✓ correction acceptée' : '⚠ laissée signalée'}</span>` : '<span class="chip">à décider</span>';
      const acc = d && d.choix === 'acceptée';
      const avant = acc ? shown() - c.ids.length : shown(), apres = avant + c.ids.length;
      return `<article class="case" data-key="${esc(c.key)}">
        <header><span class="ico">${c.icone}</span><div><h3>Indice ${n + 1} · ${c.titre}</h3><p class="detail">${esc(c.detail)}</p></div>${chip}</header>
        <p class="rule">${c.regle}</p>
        <button class="btn replay">▶ Rejouer le cas</button>
        <div class="compare" hidden>
          <div class="col"><span>Sans cette correction</span><b class="n-before">${avant}</b><small>places libres</small></div>
          <div class="arrow">→</div>
          <div class="col fix"><span>Avec la correction</span><b class="n-after">${apres}</b><small>places libres</small></div>
          <p class="effect">Effet : <b>+${c.ids.length}</b> place${c.ids.length > 1 ? 's' : ''} libre${c.ids.length > 1 ? 's' : ''}. ${effectText(c)}</p>
        </div>
        ${d ? `<div class="decided"><p><b>Décision :</b> ${d.choix} · <time>${fmt(d.date)}</time></p><p><b>Raison :</b> « ${esc(d.raison)} »</p><button class="btn ghost reopen">Revenir sur la décision</button></div>`
            : `<form class="decide">
          <fieldset><legend>Votre décision</legend>
            <label><input type="radio" name="c${n}" value="acceptée" required> Accepter la correction</label>
            <label><input type="radio" name="c${n}" value="signalée"> Laisser l'anomalie signalée</label></fieldset>
          <label class="reason">Raison (obligatoire)<textarea required minlength="5" placeholder="Ex. : même personne, double clic sur « Réserver » à 4 s d'intervalle."></textarea></label>
          <button class="btn primary">Enregistrer la décision</button></form>`}
      </article>`;
    }).join('') || '<p class="empty">Aucune anomalie détectée. Injectez-en une dans le labo ci-dessous pour tester les détecteurs.</p>';
  }
  function effectText(c) {
    return { doublon: 'La même personne occupait deux sièges : un siège fantôme est libéré.', annulee: 'Le siège de la personne qui a annulé redevient disponible.', incomplete: 'La ligne vide ne correspond à personne : son siège est libéré (ou à compléter).' }[c.type];
  }

  function renderJournal() {
    $('#journal').innerHTML = state.journal.slice().reverse().map(j => `<li class="${j.choix === 'acceptée' ? 'ok' : j.choix === 'signalée' ? 'warn' : ''}">
      <time>${fmt(j.date)}</time><b>${esc(j.action)}</b> ${j.cas ? '· ' + esc(j.cas) : ''}
      ${j.avant !== undefined ? `<span class="delta">${j.avant} → ${j.apres} places libres</span>` : ''}
      ${j.raison ? `<q>${esc(j.raison)}</q>` : ''}</li>`).join('') || '<li class="empty">Aucune action pour l\'instant.</li>';
  }

  function fmt(iso) { const d = new Date(iso); return d.toLocaleDateString('fr-FR') + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); }

  // Seuls le résultat et l'onglet ouvert sont dessinés : les autres onglets le sont à leur ouverture.
  const paneOpen = id => !document.getElementById(id).hidden;
  function renderAll() {
    renderResult(); renderCases();
    if (paneOpen('p-source')) renderSource();
    if (paneOpen('p-journal')) renderJournal();
    if (window.DDScene) DDScene.update(rows(), statusMap());
  }

  function log(entry) { state.journal.push(Object.assign({ date: new Date().toISOString() }, entry)); save(); }

  /* ---------- interactions ---------- */
  document.addEventListener('click', e => {
    const tab = e.target.closest('[data-tab]');
    if (tab) {
      document.querySelectorAll('[data-tab]').forEach(t => t.setAttribute('aria-selected', t === tab));
      document.querySelectorAll('.pane').forEach(p => p.hidden = p.id !== tab.dataset.tab);
      if (tab.dataset.tab === 'p-source') renderSource();
      if (tab.dataset.tab === 'p-journal') renderJournal();
      $('#panel').classList.add('open');
      return;
    }
    if (e.target.closest('#investigate')) { $('[data-tab="p-cases"]').click(); if (innerWidth <= 860) $('#panel').scrollIntoView({ behavior: 'smooth' }); return; }
    if (e.target.closest('#close-panel')) { $('#panel').classList.remove('open'); return; }

    const card = e.target.closest('.case');
    if (!card) return;
    const c = cases().find(x => x.key === card.dataset.key);
    if (e.target.closest('.replay')) {
      card.querySelector('.compare').hidden = false;
      window.DDScene && DDScene.focus(c.ids.concat(c.ref ? [c.ref] : []));
      lastFocus = c.ids.concat(c.ref ? [c.ref] : []);
      document.querySelectorAll('#src-body tr').forEach(tr => tr.classList.toggle('flash', lastFocus.includes(tr.dataset.id)));
      const nb = card.querySelector('.n-after'); nb.classList.remove('pop'); void nb.offsetWidth; nb.classList.add('pop');
      const acc = state.decisions[c.key] && state.decisions[c.key].choix === 'acceptée';
      const av = acc ? shown() - c.ids.length : shown();
      log({ action: 'Cas rejoué', cas: c.titre + ' (' + c.ids.join(', ') + ')', avant: av, apres: av + c.ids.length });
      renderJournal();
    }
    if (e.target.closest('.reopen')) {
      const old = state.decisions[c.key];
      const avant = shown();
      delete state.decisions[c.key];
      log({ action: 'Décision annulée', cas: c.titre + ' (' + c.ids.join(', ') + ')', avant, apres: shown(), raison: 'Décision précédente : ' + old.choix });
      renderAll();
    }
  });

  document.addEventListener('submit', e => {
    const form = e.target.closest('.decide'); if (!form) return;
    e.preventDefault();
    const card = form.closest('.case');
    const c = cases().find(x => x.key === card.dataset.key);
    const choix = (form.querySelector('input[type=radio]:checked') || {}).value;
    const raison = form.querySelector('textarea').value.trim();
    if (!choix || raison.length < 5) return;
    const avant = shown();
    state.decisions[c.key] = { choix, raison, date: new Date().toISOString() };
    log({ action: choix === 'acceptée' ? 'Correction acceptée' : 'Anomalie laissée signalée', choix, cas: c.titre + ' (' + c.ids.join(', ') + ')', avant, apres: shown(), raison });
    renderAll();
  });

  $('#inject').addEventListener('click', () => {
    const base = SRC.reservations.filter(r => r.statut === 'confirmée' && r.nom);
    const src = base[Math.floor(Math.random() * base.length)];
    const n = rows().length + 1;
    const t = new Date(src.heure.replace(' ', 'T')); t.setSeconds(t.getSeconds() + 3);
    const clone = { id: 'R-' + String(n).padStart(3, '0'), nom: src.nom, email: src.email.toUpperCase(), statut: 'confirmée', heure: t.toISOString().slice(0, 19).replace('T', ' '), injecte: true };
    if (rows().length >= SRC.capacite) return;
    const avant = shown();
    state.injected.push(clone);
    log({ action: 'Doublon injecté (labo)', cas: `${clone.id} copie de ${src.id}`, avant, apres: shown() });
    renderAll();
    $('[data-tab="p-cases"]').click();
    window.DDScene && DDScene.focus([clone.id, src.id]);
  });

  $('#reset').addEventListener('click', () => {
    state = { injected: [], decisions: {}, journal: [] };
    log({ action: 'Enquête réinitialisée' });
    renderAll();
  });

  $('#export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ resultat: SRC.titre, capacite: SRC.capacite, origine: naive(), affiche: shown(), corrigeEstime: estimated(), decisions: state.decisions, journal: state.journal }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'data-detective-journal.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  /* ---------- démarrage ---------- */
  $('#res-title').textContent = SRC.titre;
  $('#res-cap').textContent = SRC.capacite;
  $('#res-value').dataset.v = shown();
  const tip = $('#tip');
  /* La 3D est chargée APRÈS l'affichage du résultat (chargement différé) :
     le chiffre et le dossier sont utilisables tout de suite, même sur un appareil lent. */
  function boot3D() {
    const s = document.createElement('script');
    s.src = 'scene.min.js';
    s.onload = () => {
      const has3D = window.DDScene && DDScene.init($('#room'), SRC.capacite, row => {
        if (!row) { tip.hidden = true; return; }
        const st = statusMap()[row.id];
        tip.hidden = false;
        tip.innerHTML = `<b>${row.id}</b> ${esc(row.nom) || '<i>sans nom</i>'}<br><small>${esc(row.statut)}${st ? ' · ' + (st === 'removed' ? 'retirée' : 'suspecte') : ''}</small>`;
      });
      if (has3D) DDScene.update(rows(), statusMap()); else document.body.classList.add('no3d');
    };
    s.onerror = () => document.body.classList.add('no3d');
    document.body.appendChild(s);
  }
  const later = window.requestIdleCallback || (f => setTimeout(f, 200));
  if (document.readyState === 'complete') later(boot3D); else addEventListener('load', () => later(boot3D));
  document.addEventListener('pointermove', e => { tip.style.left = e.clientX + 14 + 'px'; tip.style.top = e.clientY + 14 + 'px'; });
  if (!state.journal.length) log({ action: 'Ouverture de l\'enquête', avant: naive(), apres: naive() });
  renderAll();
})();
