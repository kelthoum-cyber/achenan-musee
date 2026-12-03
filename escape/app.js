/* CHAMBRE FORTE 2046 · les six énigmes de cybersécurité
   Défi « Cyber Escape Challenge » (Aman Technologies) · Équipe ACHENAN · Nuit de l'Info 2026
   Chaque verrou = une famille de la cybersécurité : Web, Crypto, Forensic, Réseau, Reverse, Pwn.
   Tout tourne dans le navigateur : aucune vraie faille, aucun vrai serveur attaqué.
   Après chaque énigme, un « débrief » explique la vraie faille et comment s'en protéger. */

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = s => String(s).trim().toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/* ============================================================
   THE SIX PUZZLES
============================================================ */
const PUZZLES = [
  {
    cat: "Web", title: "Le guichet des archives",
    story: "Le portail des conservateurs demande un identifiant. OUBLI a changé tous les mots de passe… mais la page a été codée à la va-vite : elle colle votre texte directement dans sa requête SQL.",
    hint: "Une apostrophe ' ferme le texte de la requête. Ensuite, ajoutez une condition toujours vraie : OR '1'='1",
    debrief: "<b>Injection SQL.</b> Le site fabriquait sa requête en collant le texte du visiteur. En tapant <code>' OR '1'='1</code>, la condition devient toujours vraie et la base ouvre la porte. <b>Parade :</b> requêtes préparées (paramètres), jamais de concaténation, et des comptes base de données aux droits minimaux.",
    render(el, done) {
      el.innerHTML = `
        <form class="pz-form" autocomplete="off">
          <label>Identifiant <input name="u" spellcheck="false" placeholder="conservateur"></label>
          <label>Mot de passe <input name="p" spellcheck="false" placeholder="••••••"></label>
          <p class="pz-label">Requête envoyée à la base (en direct)</p>
          <pre class="pz-code sql" aria-live="polite"></pre>
          <button class="pz-btn">Se connecter</button>
          <p class="pz-msg" role="status"></p>
        </form>`;
      const f = el.querySelector("form"), pre = el.querySelector(".sql"), msg = el.querySelector(".pz-msg");
      const draw = () => {
        const u = f.u.value, p = f.p.value;
        pre.innerHTML = `SELECT * FROM conservateurs\nWHERE nom = '<mark>${esc(u)}</mark>' AND mdp = '<mark>${esc(p)}</mark>';`;
      };
      f.addEventListener("input", draw); draw();
      f.addEventListener("submit", e => {
        e.preventDefault();
        const q = `nom='${f.u.value}' AND mdp='${f.p.value}'`;
        const taut = /'\s*or\s+(?:'([^']*)'\s*=\s*'\1|(\d+)\s*=\s*\2\b|true\b)/i.test(q);
        const comment = /^\s*(admin|conservateur|lumi)\s*'\s*(--|#)/i.test(f.u.value);
        if (taut || comment) { msg.textContent = "Bienvenue, conservateur·rice. La base a dit oui à tout le monde…"; msg.className = "pz-msg ok"; done(); }
        else { msg.textContent = "Accès refusé. Nom ou mot de passe inconnu."; msg.className = "pz-msg ko"; fail(); }
      });
    },
  },
  {
    cat: "Crypto", title: "La plaque de Jules",
    story: "Sur la porte, une plaque de laiton gravée par OUBLI. Les lettres semblent au hasard… Un vieux truc de Romain : chaque lettre a été décalée dans l'alphabet. Tournez la molette pour trouver le bon décalage.",
    hint: "César décalait de 3. Ramenez chaque lettre 3 rangs en arrière : O → L, H → E…",
    debrief: "<b>Chiffre de César.</b> Il n'y a que 25 clés possibles : on les essaie toutes en quelques secondes (« force brute »). <b>Parade :</b> utiliser des algorithmes modernes et éprouvés (AES, ChaCha20) avec des clés longues, et ne jamais inventer son propre chiffrement.",
    render(el, done) {
      const cipher = "OH PRW GH SDVVH HVW PHPRLUH";
      el.innerHTML = `
        <p class="pz-plaque" aria-label="Texte chiffré">${cipher}</p>
        <label class="pz-dial">Décalage <input type="range" min="0" max="25" value="0"> <output>0</output></label>
        <p class="pz-label">Lecture</p>
        <p class="pz-code big" aria-live="polite"></p>
        <form class="pz-form inline" autocomplete="off"><label>Mot de passe trouvé <input name="a" spellcheck="false"></label><button class="pz-btn">Valider</button></form>
        <p class="pz-msg" role="status"></p>`;
      const r = el.querySelector("input[type=range]"), o = el.querySelector("output"), out = el.querySelector(".big"), msg = el.querySelector(".pz-msg");
      const shift = (s, k) => s.replace(/[A-Z]/g, c => String.fromCharCode((c.charCodeAt(0) - 65 - k + 26) % 26 + 65));
      const draw = () => { o.textContent = r.value; out.textContent = shift(cipher, +r.value); };
      r.addEventListener("input", draw); draw();
      el.querySelector("form").addEventListener("submit", e => {
        e.preventDefault();
        if (norm(e.target.a.value) === "MEMOIRE") { msg.textContent = "La plaque glisse. Premier mot de passe : MÉMOIRE."; msg.className = "pz-msg ok"; done(); }
        else { msg.textContent = "Ce n'est pas le mot de passe."; msg.className = "pz-msg ko"; fail(); }
      });
    },
  },
  {
    cat: "Forensic", title: "Le journal de la nuit",
    story: "Le serveur du musée a tout noté cette nuit. Quelqu'un a essayé des dizaines de mots de passe avant d'entrer dans /coffre. Trouvez son adresse IP pour bloquer l'intrus.",
    hint: "Filtrez sur « 401 » (mot de passe refusé). Une seule adresse en a beaucoup, puis réussit et va sur /coffre.",
    debrief: "<b>Analyse de journaux (logs).</b> Une rafale d'échecs de connexion depuis la même adresse, suivie d'un succès : c'est une attaque par force brute. <b>Parade :</b> limiter les essais, ajouter la double authentification, et garder des journaux horodatés qu'on surveille.",
    render(el, done) {
      const L = []; const ips = ["196.200.81.14", "41.188.64.9", "197.231.12.77", "102.68.3.201", "41.223.98.5"];
      const pages = ["/", "/salles/crispr", "/salles/comete", "/salles/trou-noir", "/casse.html", "/salles/alphafold", "/plan"];
      let h = 2, m = 41, s = 3;
      const tick = n => { s += n; while (s >= 60) { s -= 60; m++; } while (m >= 60) { m -= 60; h++; } return `03/12/2046 ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`; };
      let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
      for (let i = 0; i < 14; i++) L.push(`${tick(5 + (rnd() * 20 | 0))} ${ips[rnd() * 5 | 0]} GET ${pages[rnd() * 7 | 0]} 200`);
      for (let i = 0; i < 11; i++) {
        L.push(`${tick(1)} 203.0.113.46 POST /login 401`);
        if (i % 4 === 1) L.push(`${tick(2)} ${ips[rnd() * 5 | 0]} GET ${pages[rnd() * 7 | 0]} 200`);
      }
      L.push(`${tick(2)} 41.188.64.9 POST /login 401`);
      L.push(`${tick(1)} 203.0.113.46 POST /login 200`);
      L.push(`${tick(3)} 203.0.113.46 GET /coffre 200`);
      L.push(`${tick(1)} 203.0.113.46 GET /coffre/archives-2046.zip 200`);
      for (let i = 0; i < 6; i++) L.push(`${tick(9 + (rnd() * 30 | 0))} ${ips[rnd() * 5 | 0]} GET ${pages[rnd() * 7 | 0]} 200`);
      el.innerHTML = `
        <label class="pz-grep">grep <input spellcheck="false" placeholder="filtrer : 401, /coffre, une IP…"></label>
        <pre class="pz-code logs" tabindex="0" aria-label="Journal du serveur"></pre>
        <form class="pz-form inline" autocomplete="off"><label>IP de l'intrus <input name="a" spellcheck="false" inputmode="decimal"></label><button class="pz-btn">Bloquer</button></form>
        <p class="pz-msg" role="status"></p>`;
      const g = el.querySelector(".pz-grep input"), pre = el.querySelector(".logs"), msg = el.querySelector(".pz-msg");
      const draw = () => {
        const q = g.value.trim();
        const rows = L.filter(l => !q || l.includes(q));
        pre.innerHTML = rows.map(l => {
          const e = esc(l).replace(/ (\d{3})$/, (_, c) => ` <span class="st s${c[0]}">${c}</span>`);
          return q ? e.split(esc(q)).join(`<mark>${esc(q)}</mark>`) : e;
        }).join("\n") || "(aucune ligne)";
      };
      g.addEventListener("input", draw); draw();
      el.querySelector("form").addEventListener("submit", e => {
        e.preventDefault();
        if (e.target.a.value.trim() === "203.0.113.46") { msg.textContent = "Adresse bloquée. L'intrus est coupé du musée."; msg.className = "pz-msg ok"; done(); }
        else { msg.textContent = "Cette adresse est un visiteur normal (ou n'existe pas)."; msg.className = "pz-msg ko"; fail(); }
      });
    },
  },
  {
    cat: "Réseau", title: "Écoute sur le câble",
    story: "Vous branchez un analyseur sur le câble du musée. La plupart des échanges sont chiffrés… sauf un vieux formulaire oublié. Trouvez le paquet qui transporte le mot de passe en clair.",
    hint: "Les paquets TLS sont illisibles. Cherchez un paquet HTTP de type POST.",
    debrief: "<b>Trafic en clair.</b> En HTTP sans « S », tout ce qui passe sur le réseau se lit comme une carte postale, mots de passe compris. <b>Parade :</b> HTTPS partout (TLS), HSTS, et ne jamais envoyer de secrets sur un canal non chiffré, même en interne.",
    render(el, done) {
      const P = [
        ["10.0.0.12", "10.0.0.1", "DNS", "Requête A archives.musee.local"],
        ["10.0.0.1", "10.0.0.12", "DNS", "Réponse A 10.0.0.40"],
        ["10.0.0.12", "10.0.0.40", "TCP", "SYN"],
        ["10.0.0.40", "10.0.0.12", "TCP", "SYN, ACK"],
        ["10.0.0.12", "10.0.0.40", "TLS", "Application Data (chiffré) 17 03 03 00 4a 9f e2 51 0c d8 7b…"],
        ["10.0.0.40", "10.0.0.12", "TLS", "Application Data (chiffré) 17 03 03 01 c3 2a 66 f0 91 e4 3d…"],
        ["10.0.0.23", "10.0.0.41", "HTTP", "GET /badges/plan.png HTTP/1.1"],
        ["10.0.0.41", "10.0.0.23", "HTTP", "HTTP/1.1 200 OK (image/png)"],
        ["10.0.0.23", "10.0.0.41", "HTTP", "POST /ancien-intranet/login HTTP/1.1\nHost: 10.0.0.41\nContent-Type: application/x-www-form-urlencoded\n\nuser=lumi&pass=Ch4mbr3-F0rt3"],
        ["10.0.0.41", "10.0.0.23", "HTTP", "HTTP/1.1 302 Found  Location: /coffre"],
        ["10.0.0.12", "10.0.0.40", "TLS", "Application Data (chiffré) 17 03 03 00 31 0b 77 aa e1 54 c9…"],
        ["10.0.0.30", "10.0.0.1", "ICMP", "Echo request (ping)"],
      ];
      el.innerHTML = `
        <div class="pz-table" role="table" aria-label="Paquets capturés">
          <div class="tr th" role="row"><span>#</span><span>Source</span><span>Destination</span><span>Proto</span><span>Résumé</span></div>
          ${P.map((p, i) => `<button class="tr" role="row" data-i="${i}"><span>${i + 1}</span><span>${p[0]}</span><span>${p[1]}</span><span class="proto ${p[2]}">${p[2]}</span><span>${esc(p[3].split("\n")[0])}</span></button>`).join("")}
        </div>
        <p class="pz-label">Contenu du paquet</p>
        <pre class="pz-code payload" aria-live="polite">Cliquez sur un paquet.</pre>
        <form class="pz-form inline" autocomplete="off"><label>Mot de passe intercepté <input name="a" spellcheck="false"></label><button class="pz-btn">Valider</button></form>
        <p class="pz-msg" role="status"></p>`;
      const pay = el.querySelector(".payload"), msg = el.querySelector(".pz-msg");
      el.querySelectorAll(".tr[data-i]").forEach(b => b.addEventListener("click", () => {
        el.querySelectorAll(".tr.sel").forEach(x => x.classList.remove("sel")); b.classList.add("sel");
        const p = P[+b.dataset.i]; pay.textContent = `${p[0]} → ${p[1]}  [${p[2]}]\n\n${p[3]}`;
      }));
      el.querySelector("form").addEventListener("submit", e => {
        e.preventDefault();
        if (e.target.a.value.trim() === "Ch4mbr3-F0rt3") { msg.textContent = "Mot de passe valide. Le vieux formulaire est enfin débranché."; msg.className = "pz-msg ok"; done(); }
        else { msg.textContent = "Ce n'est pas ça. Attention aux majuscules et aux chiffres."; msg.className = "pz-msg ko"; fail(); }
      });
    },
  },
  {
    cat: "Reverse", title: "Le cadenas qui se vérifie tout seul",
    story: "Le clavier du coffre vérifie le code dans le navigateur. Erreur fatale : le code de vérification est lisible. Lisez la fonction, remontez à l'envers, et trouvez le code à 4 chiffres.",
    hint: "Le premier chiffre c vérifie (c × 3) % 10 = 2. Essayez c = 0, 1, 2… lequel donne un résultat qui finit par 2 ?",
    debrief: "<b>Rétro-ingénierie.</b> Tout ce qui s'exécute chez le visiteur peut être lu et inversé : ici, multiplier puis garder le dernier chiffre se « défait » facilement. <b>Parade :</b> vérifier les secrets côté serveur, jamais dans le navigateur, et limiter le nombre d'essais.",
    render(el, done) {
      el.innerHTML = `
        <pre class="pz-code fn"><span class="kw">function</span> verifier(code) {
  <span class="kw">const</span> cle     = [3, 7, 9, 1];
  <span class="kw">const</span> attendu = [2, 0, 4, 6];   <span class="cm">// joli, non ?</span>
  <span class="kw">return</span> [...code].every((c, i) =>
    (Number(c) * cle[i]) % 10 === attendu[i]);
}</pre>
        <p class="pz-label">Console du navigateur</p>
        <form class="pz-form inline console" autocomplete="off"><label><span class="prompt">&gt; verifier("</span><input name="a" maxlength="4" inputmode="numeric" spellcheck="false" placeholder="0000" aria-label="Code à 4 chiffres"><span class="prompt">")</span></label><button class="pz-btn">Exécuter</button></form>
        <pre class="pz-code trace" aria-live="polite"></pre>
        <p class="pz-msg" role="status"></p>`;
      const tr = el.querySelector(".trace"), msg = el.querySelector(".pz-msg");
      const k = [3, 7, 9, 1], want = [2, 0, 4, 6];
      el.querySelector("form").addEventListener("submit", e => {
        e.preventDefault();
        const c = e.target.a.value.trim();
        if (!/^\d{4}$/.test(c)) { tr.textContent = "Erreur : il faut 4 chiffres."; return; }
        const lines = [...c].map((d, i) => { const v = (d * k[i]) % 10; return `${d} × ${k[i]} = ${d * k[i]} → ${v} ${v === want[i] ? "✓" : "✗ (attendu " + want[i] + ")"}`; });
        const ok = c === "4066";
        tr.textContent = lines.join("\n") + `\n< ${ok}`;
        if (ok) { msg.textContent = "Clic. Le cadenas s'ouvre : 4066."; msg.className = "pz-msg ok"; done(); }
        else { msg.textContent = ""; fail(); }
      });
    },
  },
  {
    cat: "Pwn", title: "Le badge trop long",
    story: "Le lecteur de badge copie votre nom dans une case de 8 lettres… sans vérifier la longueur. Juste après, en mémoire, il y a votre niveau d'accès. Il faut le niveau 65 (« A » comme Admin) pour passer.",
    hint: "8 lettres remplissent la case. La 9e lettre déborde sur « niveau ». En ASCII, la lettre A vaut 65. Essayez LUMILUMIA.",
    debrief: "<b>Dépassement de tampon (buffer overflow).</b> Un programme qui copie sans vérifier la taille écrase la mémoire voisine, ici le niveau d'accès. <b>Parade :</b> toujours borner les copies (strncpy, langages sûrs comme Rust), et les protections du système (canaris, ASLR).",
    render(el, done) {
      el.innerHTML = `
        <pre class="pz-code fn"><span class="kw">char</span> badge[8];     <span class="cm">// le nom du visiteur</span>
<span class="kw">char</span> niveau = 0;   <span class="cm">// 0 = visiteur, 65 = admin</span>
strcpy(badge, nom);  <span class="cm">// copie… sans limite !</span></pre>
        <p class="pz-label">Mémoire (un octet par case)</p>
        <div class="pz-mem" aria-live="polite"></div>
        <form class="pz-form inline" autocomplete="off"><label>Nom sur le badge <input name="a" maxlength="14" spellcheck="false" placeholder="LUMI"></label><button class="pz-btn">Badger</button></form>
        <p class="pz-msg" role="status"></p>`;
      const mem = el.querySelector(".pz-mem"), inp = el.querySelector("input"), msg = el.querySelector(".pz-msg");
      const draw = () => {
        const v = inp.value; let html = "";
        for (let i = 0; i < 12; i++) {
          const ch = v[i];
          const cls = i < 8 ? "buf" : i === 8 ? "lvl" : "next";
          const val = ch === undefined ? (i === 8 ? "0" : i === 9 ? "ret" : "·") : ch.charCodeAt(0);
          const lab = i < 8 ? `badge[${i}]` : i === 8 ? "niveau" : i === 9 ? "retour" : "";
          html += `<div class="cell ${cls}${ch !== undefined && i >= 8 ? " over" : ""}"><b>${ch === undefined ? "&nbsp;" : esc(ch)}</b><small>${val}</small><i>${lab}</i></div>`;
        }
        mem.innerHTML = html;
      };
      inp.addEventListener("input", draw); draw();
      el.querySelector("form").addEventListener("submit", e => {
        e.preventDefault();
        const v = inp.value, lvl = v.length > 8 ? v.charCodeAt(8) : 0;
        if (v.length > 9) { msg.textContent = "Crash ! Vous avez aussi écrasé l'adresse de retour. Le lecteur redémarre…"; msg.className = "pz-msg ko"; fail(); return; }
        if (lvl === 65) { msg.textContent = "niveau = 65. Bip vert : bienvenue, Admin."; msg.className = "pz-msg ok"; done(); }
        else if (lvl) { msg.textContent = `niveau = ${lvl}. La mémoire a débordé… mais ce n'est pas 65.`; msg.className = "pz-msg ko"; fail(); }
        else { msg.textContent = "niveau = 0. Bonjour visiteur, accès refusé."; msg.className = "pz-msg ko"; fail(); }
      });
    },
  },
];

/* ============================================================
   GAME STATE, TIMER, UI
============================================================ */
const solved = new Set();
let started = 0, penalty = 0, finished = 0, current = -1, timerId = 0;
// the 3D door loads on its own: if the 3D library can't load (offline, old phone), the game still works
let vault = null;
import("./vault.js").then(m => { vault = m.createVault($("#vault"), { onPick: i => started && openPuzzle(i) }); })
  .catch(() => document.body.classList.add("no3d"));

function fmt(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return `${String(s / 60 | 0).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; }
function elapsed() { return (finished || Date.now()) - started + penalty * 1000; }
function fail() { vault?.alarm(); const d = $("#dialog"); d.classList.remove("shake"); void d.offsetWidth; d.classList.add("shake"); }

// the six lock buttons at the bottom (also reachable by keyboard)
const locksEl = $("#locks");
locksEl.innerHTML = PUZZLES.map((p, i) => `<button class="lock" data-i="${i}" style="--k:${i}"><span class="lock-dot"></span><span class="lock-cat">${p.cat}</span><span class="lock-title">${p.title}</span></button>`).join("");
locksEl.addEventListener("click", e => { const b = e.target.closest(".lock"); if (b) openPuzzle(+b.dataset.i); });
locksEl.addEventListener("focusin", e => { const b = e.target.closest(".lock"); vault?.focus(b ? +b.dataset.i : -1); });
locksEl.addEventListener("focusout", () => vault?.focus(-1));

$("#start").addEventListener("click", () => {
  $("#intro").hidden = true; document.body.classList.add("playing");
  started = Date.now();
  timerId = setInterval(() => { $("#timer").textContent = fmt(elapsed()); }, 250);
  locksEl.querySelector(".lock").focus();
});

function openPuzzle(i) {
  if (!started || finished) return;
  current = i; const p = PUZZLES[i];
  const d = $("#dialog");
  d.querySelector(".pz-cat").textContent = `Verrou ${i + 1} · ${p.cat}`;
  d.querySelector(".pz-title").textContent = p.title;
  d.querySelector(".pz-story").textContent = p.story;
  const hintBtn = d.querySelector(".pz-hint-btn"), hint = d.querySelector(".pz-hint");
  hint.hidden = true; hint.textContent = p.hint; hintBtn.hidden = solved.has(i);
  const body = d.querySelector(".pz-body"), deb = d.querySelector(".pz-debrief");
  deb.hidden = !solved.has(i); deb.innerHTML = `<p class="pz-label">Débrief sécurité</p><p>${p.debrief}</p>`;
  p.render(body, () => onSolved(i));
  if (solved.has(i)) body.classList.add("done"); else body.classList.remove("done");
  d.showModal();
  vault?.focus(i);
  (body.querySelector("input,button") || d.querySelector(".pz-close")).focus();
}
$("#dialog .pz-hint-btn").addEventListener("click", e => {
  penalty += 60; $("#dialog .pz-hint").hidden = false; e.target.hidden = true;
  $("#penalty").textContent = `+${penalty / 60} min d'indice`;
});
$("#dialog .pz-close").addEventListener("click", () => $("#dialog").close());
$("#dialog").addEventListener("close", () => vault?.focus(-1));

function onSolved(i) {
  if (solved.has(i)) return;
  solved.add(i);
  vault?.solve(i);
  locksEl.querySelector(`[data-i="${i}"]`).classList.add("ok");
  $("#count").textContent = `${solved.size}/6`;
  const d = $("#dialog");
  d.querySelector(".pz-debrief").hidden = false;
  d.querySelector(".pz-hint-btn").hidden = true;
  if (solved.size === 6) setTimeout(finish, 1400);
}

function finish() {
  finished = Date.now(); clearInterval(timerId);
  $("#dialog").close();
  document.body.classList.add("open");
  vault?.open();
  const t = elapsed();
  $("#final-time").textContent = fmt(t);
  const grade = t < 8 * 60e3 ? "Expert·e en sécurité" : t < 15 * 60e3 ? "Gardien·ne confirmé·e" : "Apprenti·e gardien·ne";
  $("#final-grade").textContent = grade;
  $("#report").innerHTML = PUZZLES.map(p => `<li><b>${p.cat}</b> ${p.debrief.replace(/<b>[^<]*<\/b>\s*/, "")}</li>`).join("");
  setTimeout(() => { $("#outro").hidden = false; $("#outro h2").focus(); }, reduceMotion() ? 0 : 4200);
}
function reduceMotion() { return matchMedia("(prefers-reduced-motion: reduce)").matches; }
$("#replay").addEventListener("click", () => location.reload());

// keyboard: 1 to 6 opens a lock
addEventListener("keydown", e => {
  if ($("#dialog").open || !started || finished) return;
  const n = +e.key; if (n >= 1 && n <= 6) openPuzzle(n - 1);
});
