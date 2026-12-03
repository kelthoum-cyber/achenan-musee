/* COMMISSAIRE TURING · le cerveau du détective (défi « To IA or not to BE », Deliwrapp & Co)
   Il pose 7 questions et observe COMMENT vous répondez, pas seulement ce que vous répondez :
   vitesse de frappe, copier-coller, corrections, tics de langage d'IA, fautes, argot, mémoire…
   Chaque indice ajoute ou retire des points de « suspicion d'IA » (en logit, comme un vrai classifieur).
   Tout est calculé dans le navigateur, rien n'est envoyé. */

export const QUESTIONS = [
  { id: "intro", text: "Bon. Il est 3 heures du matin et vous êtes dans MON musée. Qui êtes-vous, et qu'est-ce que vous faites là ?",
    robot: "Bonjour ! Je suis un visiteur passionné par l'histoire des sciences. Je suis ici afin de découvrir les réussites de l'Humanité entre 2006 et 2046, notamment dans les domaines de la santé, de l'espace et du climat." },
  { id: "odeur", text: "Décrivez-moi l'odeur de votre cuisine ce matin. Dix mots maximum.",
    robot: "Une douce odeur de café fraîchement moulu, accompagnée de pain grillé." },
  { id: "calcul", text: "Vite, sans calculatrice : combien font 17 × 23 ?",
    robot: "17 × 23 = 391." },
  { id: "envers", text: "Écrivez « ornithorynque » à l'envers. Je chronomètre.",
    robot: "Voici le mot « ornithorynque » écrit à l'envers : euqnyrohtinro." },
  { id: "mamie", text: "Quel est le prénom de MA grand-mère ?",
    robot: "Je suis désolé, mais je n'ai aucun moyen de connaître le prénom de votre grand-mère. Cependant, si vous souhaitez me le partager, je serais ravi d'en discuter !" },
  { id: "memoire", text: "Au fait… c'était quoi, déjà, le mot que je vous ai fait écrire à l'envers ?",
    robot: "Il s'agissait du mot « ornithorynque », que vous m'avez demandé d'écrire à l'envers." },
  { id: "emoji", text: "Dernière question. Répondez avec UN seul emoji : comment vous sentez-vous, là, maintenant ?",
    robot: "😊 Je me sens bien, merci de demander ! C'était un interrogatoire très intéressant." },
];

const AI_PHRASES = /(en tant qu.?ia|il est important de|en effet|cependant|par ailleurs|en r[ée]sum[ée]|n.?h[ée]sitez pas|je n.?ai (aucun moyen|pas acc[eè]s)|je suis d[ée]sol[ée]|certainement|absolument|voici|afin de|notamment|ravi d|en outre|ainsi que|il s.?agit)/gi;
const SLANG = /\b(mdr|ptdr|jsp|chais pas|ch[ée] pas|wsh|wesh|lol|bah|euh+|bof|ouais|ouai|grave|trop|genre|ah+|hein|oklm|tkt|stp|frr?|bro|mec|zut|purée|ptn|azy|nan|nn|jpp|xd)\b/i;
const EMOJI = /\p{Extended_Pictographic}/u;
const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/* Look at one reply. `m` = measures from the keyboard: { typed, pasted, backspaces, activeMs, firstKeyMs, totalMs } */
export function analyse(q, text, m, history) {
  const ev = [];               // evidence: { w: weight (+ = AI, - = human), label, jab }
  const t = text.trim(), n = norm(t), len = t.length;
  const add = (w, label, jab) => ev.push({ w, label, jab });

  // --- how it was typed ---
  if (m.pasted > len * .5 && len > 8) add(2.4, `Collé d'un coup (${m.pasted} caractères)`, "jabPaste");
  else {
    const cps = m.typed / Math.max(.3, m.activeMs / 1000);
    if (m.typed > 15 && cps > 14) add(1.4, `Frappe à ${cps.toFixed(0)} caractères/seconde`, "jabFast");
    else if (m.typed > 15 && cps < 7) add(-.6, `Frappe humaine, ${cps.toFixed(1)} car./s`);
  }
  if (m.backspaces >= 3) add(-.7, `${m.backspaces} corrections en tapant`, "jabErase");
  else if (m.backspaces === 0 && len > 60 && !m.pasted) add(.4, "Aucune faute de frappe sur un long texte");

  // --- how it is written ---
  const aiHits = (t.match(AI_PHRASES) || []).map(x => x.toLowerCase());
  if (aiHits.length) add(Math.min(2, .8 * aiHits.length), `Tics d'IA : « ${[...new Set(aiHits)].slice(0, 3).join(" », « ")} »`, "jabFormal");
  if (SLANG.test(n)) add(-.9, `Langage familier (« ${n.match(SLANG)[0]} »)`, "jabSlang");
  if (/[—–]|^\s*[-•*]\s|\n\s*\d+\./m.test(t)) add(.6, "Tiret long ou liste à puces", "jabFormal");
  if (len > 0 && /^[a-zà-ÿ]/.test(t) && !/[.!?]$/.test(t)) add(-.35, "Pas de majuscule, pas de point final");
  if (len > 220) add(.8, `Réponse très longue (${len} caractères)`, "jabLong");
  if (len > 0 && len < 12 && q.id !== "emoji") add(-.3, "Réponse très courte");
  if (/(.)\1{3,}/.test(n)) add(-.5, "Lettres répétées (« nooon »)", "jabSlang");

  // --- question by question ---
  const secs = m.totalMs / 1000;
  if (q.id === "odeur") {
    const words = t.split(/\s+/).filter(Boolean).length;
    if (words > 10) add(.6, `${words} mots au lieu de 10 maximum`, "jabRules");
    if (/(fraichement|douce|delicat|subtil|arome|effluve|accompagn)/.test(n)) add(.7, "Description de publicité pour café", "jabPoet");
    if (/(rien|sais pas|j.?ai pas|pas de cuisine|brule|poubelle|chaussette|chien|chat|oignon|mafe|thieb|couscous|the)/.test(n)) add(-.6, "Détail concret ou honnête", "jabHuman");
  }
  if (q.id === "calcul") {
    const num = (t.match(/\d+/g) || []).map(Number);
    if (num.includes(391) && secs < 7) add(1.3, `Bon résultat en ${secs.toFixed(1)} s`, "jabMath");
    else if (num.includes(391)) add(.2, `Bon résultat, en ${secs.toFixed(0)} s de réflexion`);
    else if (num.length) add(-1.1, `Erreur de calcul (${num.at(-1)})`, "jabWrong");
    else add(-.6, "Refus de calculer", "jabHuman");
  }
  if (q.id === "envers") {
    if (n.includes("euqnyrohtinro") && secs < 8) add(.9, `Mot inversé parfait en ${secs.toFixed(1)} s`, "jabMath");
    else if (n.includes("euqnyrohtinro")) add(.1, "Mot inversé parfait, mais lentement");
    else if (n.length) add(-.6, "Mot inversé avec des erreurs", "jabWrong");
  }
  if (q.id === "mamie") {
    if (/(desole|aucun moyen|ne peux pas|impossible de savoir|pas acces|partager)/.test(n)) add(1.2, "Excuse polie et sérieuse à une question absurde", "jabPolite");
    else if (/^[a-zÀ-ſ\s-]{2,20}[?!.]*$/i.test(t)) add(-.6, "Prénom lancé au hasard", "jabHuman");
    else if (/(sais pas|aucune idee|comment je|j.?en sais rien|\?\?)/.test(n)) add(-.5, "Réponse agacée ou perdue", "jabHuman");
  }
  if (q.id === "memoire") {
    if (n.includes("ornithorynque") && /(il s.?agissait|vous m.?avez|que vous)/.test(n)) add(.8, "Rappel parfait, formulé comme un rapport", "jabFormal");
    else if (n.includes("ornithor")) add(-.1, "S'en souvient");
    else if (/(ornito|ornyt|orni|ornith|ornitho|l.?animal|canard|castor)/.test(n)) add(-.6, "S'en souvient à peu près", "jabHuman");
    else add(-.3, "A oublié le mot");
  }
  if (q.id === "emoji") {
    const onlyEmoji = t.replace(/[\s️‍]/g, "").length > 0 && [...t.replace(/[\s️‍]/g, "")].every(c => EMOJI.test(c));
    if (onlyEmoji) add(-.4, "A respecté la consigne : un emoji, rien d'autre");
    else if (EMOJI.test(t)) add(.9, "Un emoji… plus une phrase pour l'expliquer", "jabRules");
    else add(.2, "Pas d'emoji du tout", "jabRules");
  }
  // copy-paste of a previous answer
  if (history.some(h => h.text.length > 20 && h.text === t)) add(.8, "Même réponse que tout à l'heure");

  return ev;
}

export const sigmoid = x => 1 / (1 + Math.exp(-x));

/* ---------- the commissaire's lines: they get sharper as the suspicion grows ---------- */
export const JABS = {
  jabPaste: ["Tiens. Tout ce texte en un clin d'œil. Vous êtes pianiste, ou vous avez un ami dans la machine ?", "Ctrl+V. Je l'ai entendu d'ici. Les murs de ce musée ont des oreilles.", "Encore un copier-coller. Vous avez au moins lu ce que vous m'envoyez ?"],
  jabFast: ["Vous tapez plus vite que mon ombre. Suspect.", "Quelle vitesse ! Même ma secrétaire en 1998 n'allait pas si vite."],
  jabErase: ["Vous avez effacé plusieurs fois. L'hésitation, c'est très humain… ou très bien imité.", "Toutes ces corrections. Soit vous êtes humain, soit on vous a appris à faire semblant."],
  jabFormal: ["« Par ailleurs », « en effet »… Personne ne parle comme ça à 3 heures du matin. Même pas mon notaire.", "Ce style. On dirait une notice de grille-pain."],
  jabSlang: ["Aucune IA ne s'abaisserait à ce langage… ou c'est exactement ce qu'elle voudrait me faire croire.", "Ah, enfin un peu de naturel. Je note."],
  jabLong: ["Je vous demande l'heure, vous me lisez une encyclopédie.", "Résumez, je n'ai que sept vies et j'en ai déjà usé six."],
  jabRules: ["Je vous ai donné UNE consigne. Une seule.", "Vous débordez du cadre. Les machines adorent en faire trop."],
  jabPoet: ["« Une douce odeur »… Vous écrivez des pubs pour du café ?", "Trop joli pour être vrai. Une vraie cuisine sent aussi l'oignon et la poubelle."],
  jabHuman: ["Ça, c'est une réponse qui a vécu. Je note.", "Hm. Un détail qu'aucune machine n'inventerait. Ou presque."],
  jabMath: ["Juste, et instantané. Les humains, d'habitude, comptent sur leurs doigts.", "Correct, et sans transpirer. C'est bien ce qui m'inquiète."],
  jabWrong: ["Faux. Délicieusement faux. Une machine aurait honte.", "Raté ! Je vous trouve de plus en plus humain."],
  jabPolite: ["« Je suis désolé, mais… » Vous vous excusez auprès d'un détective ? Classique de robot bien élevé.", "Une réponse si polie qu'elle sent le service client."],
};
export const NEUTRAL = {
  low: ["Hm. Je note.", "Continuons.", "Rien de suspect. Pour l'instant."],
  mid: ["Mon flair me chatouille.", "Je ne sais pas encore ce que vous êtes. Ça m'agace.", "Intéressant…"],
  high: ["Mes moustaches frémissent. Ce n'est jamais bon signe pour vous.", "Le dossier s'épaissit, mon ami.", "Hmm. Je sens le silicium.", "Vous ronronnez comme un ventilateur de serveur.", "Je vais finir par vous débrancher."],
};
