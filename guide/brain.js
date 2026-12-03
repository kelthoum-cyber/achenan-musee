/* LUMI DE POCHE · le « cerveau » du guide, 100 % hors-ligne
   Défis Frugal AI Challenge (Université de Nouakchott) et Copilote Responsable (École Polytechnique de Sousse)

   Comment ça marche, sans GPU ni serveur ni Internet :
   1. On nettoie la question (minuscules, accents, harakat arabes, petites variantes d'écriture).
   2. On cherche les fiches qui partagent le plus de mots-clés avec elle (score BM25, comme un moteur de recherche).
   3. On ajoute une recherche par morceaux de 3 lettres, qui pardonne les fautes de frappe.
   4. Si le meilleur score est trop faible, Lumi dit honnêtement qu'elle ne sait pas, et propose des pistes.
   5. Une compétence spéciale construit un parcours de visite selon le temps et les besoins du visiteur.
   Tout tient dans ce fichier (quelques dizaines de Ko) : aucune donnée ne quitte le téléphone. */

/* ============================================================
   KNOWLEDGE CARDS (edit the texts freely)
   k = keywords FR, ka = keywords AR, q = example questions, a = answer {fr, ar}
============================================================ */
export const CARDS = [
  { id: "crispr", room: 1, min: 3, tags: ["sante", "science"],
    k: "crispr adn gene genetique ciseaux charpentier doudna victoria gray drepanocytose maladie sante medecine nobel 2012 femme",
    ka: "كريسبر الحمض النووي جين جينات مقص شاربنتييه دودنا مرض فقر الدم المنجلي صحة طب نوبل",
    q: ["c'est quoi crispr ?", "qui a inventé les ciseaux à ADN ?", "ما هو كريسبر"],
    a: { fr: "Salle 1 (2012) : Emmanuelle Charpentier et Jennifer Doudna transforment CRISPR, une arme des bactéries, en ciseaux qui coupent l'ADN à la lettre près. En 2019, Victoria Gray, atteinte de drépanocytose, est la première patiente soignée ainsi. Nobel de chimie 2020.",
         ar: "القاعة 1 (2012): حوّلت إيمانويل شاربنتييه وجينيفر دودنا تقنية كريسبر، وهي سلاح تستعمله البكتيريا، إلى مقص يقطع الحمض النووي بدقة الحرف. في 2019 كانت فيكتوريا غراي، المصابة بفقر الدم المنجلي، أول مريضة تُعالج بها. جائزة نوبل للكيمياء 2020." } },
  { id: "comete", room: 2, min: 3, tags: ["espace", "science"],
    k: "comete philae rosetta 67p robot rebondi atterrir poser falaise batterie espace 2014",
    ka: "مذنب فيلاي روزيتا روبوت هبوط فضاء بطارية",
    q: ["philae c'est quoi ?", "le robot sur la comète", "ماذا حدث على المذنب"],
    a: { fr: "Salle 2 (2014) : après dix ans de voyage, le petit robot Philae se pose sur la comète 67P, à 500 millions de km. Ses harpons ratent, il rebondit deux fois et finit à l'ombre d'une falaise. Il travaille 60 heures sur batterie avant de s'endormir.",
         ar: "القاعة 2 (2014): بعد عشر سنوات من السفر، هبط الروبوت الصغير فيلاي على المذنب 67P على بعد 500 مليون كلم. لم تعمل خطافاته فارتدّ مرتين واستقر في ظل جرف، واشتغل 60 ساعة بالبطارية قبل أن ينام." } },
  { id: "trounoir", room: 3, min: 3, tags: ["espace", "science"],
    k: "trou noir photo image telescope radiotelescope event horizon ombre m87 2019 disque dur avion",
    ka: "ثقب أسود صورة تلسكوب مرصد فضاء أقراص طائرة",
    q: ["la photo du trou noir", "comment on a photographié un trou noir", "صورة الثقب الأسود"],
    a: { fr: "Salle 3 (2019) : huit radiotélescopes, du Groenland au pôle Sud, forment un télescope de la taille de la Terre et photographient l'ombre d'un trou noir de 6,5 milliards de soleils. Les données (5 millions de Go) ont voyagé en avion, sur des disques durs !",
         ar: "القاعة 3 (2019): ثمانية تلسكوبات راديوية من غرينلاند إلى القطب الجنوبي شكّلت تلسكوبا بحجم الأرض وصوّرت ظل ثقب أسود كتلته 6,5 مليار شمس. سافرت البيانات (5 ملايين جيغابايت) بالطائرة على أقراص صلبة!" } },
  { id: "alphafold", room: 4, min: 3, tags: ["ia", "science", "sante"],
    k: "alphafold ia intelligence artificielle proteine forme vivant prediction deepmind 2020 nobel 2024",
    ka: "ألفافولد ذكاء اصطناعي بروتين بروتينات شكل تنبؤ",
    q: ["c'est quoi alphafold ?", "l'ia dans le musée", "ما هو ألفافولد"],
    a: { fr: "Salle 4 (2020) : une protéine se replie sur elle-même et sa forme décide de son rôle. AlphaFold prédit cette forme en minutes au lieu d'années. En 2022, 200 millions de structures sont offertes à tous les chercheurs. Nobel de chimie 2024.",
         ar: "القاعة 4 (2020): البروتين سلسلة تنطوي على نفسها، وشكلها يحدد دورها. يتنبأ ألفافولد بهذا الشكل في دقائق بدل سنوات. في 2022 نُشرت 200 مليون بنية مجانا لكل الباحثين. نوبل للكيمياء 2024." } },
  { id: "mars", room: 5, min: 3, tags: ["espace", "science"],
    k: "mars ingenuity helicoptere vol planete nasa wright 2021 voler drone",
    ka: "المريخ هليكوبتر مروحية طيران كوكب ناسا",
    q: ["l'hélicoptère sur mars", "ingenuity", "طائرة على المريخ"],
    a: { fr: "Salle 5 (2021) : Ingenuity, un hélicoptère de 1,8 kg, vole sur Mars où l'air est cent fois plus léger. Prévu pour 5 vols, il en fait 72 en presque trois ans. Il portait un bout de tissu de l'avion des frères Wright.",
         ar: "القاعة 5 (2021): إنجينيويتي مروحية وزنها 1,8 كلغ طارت على المريخ حيث الهواء أخف بمئة مرة. كان مقررا لها 5 رحلات فأنجزت 72 رحلة في قرابة ثلاث سنوات." } },
  { id: "energie", room: 6, min: 3, tags: ["climat"],
    k: "energie renouvelable solaire soleil eolien climat electricite 2023 panneaux gigawatt",
    ka: "طاقة متجددة شمسية شمس رياح مناخ كهرباء ألواح",
    q: ["les énergies renouvelables", "le solaire", "الطاقة الشمسية"],
    a: { fr: "Salle 6 (2023) : le monde ajoute 510 gigawatts d'énergie renouvelable en un an, 50 % de plus que l'année d'avant. Les trois quarts viennent du solaire, devenu l'électricité la moins chère jamais produite.",
         ar: "القاعة 6 (2023): أضاف العالم 510 جيغاواط من الطاقة المتجددة في سنة واحدة، أي 50% أكثر من السنة السابقة. ثلاثة أرباعها من الطاقة الشمسية، التي أصبحت أرخص كهرباء على الإطلاق." } },
  { id: "corail", room: 7, min: 3, tags: ["climat", "futur"],
    k: "ocean mer corail coraux haute mer traite plongeur 2034 futur poisson",
    ka: "محيط بحر مرجان شعاب معاهدة غواص مستقبل",
    q: ["le retour des coraux", "l'océan", "الشعاب المرجانية"],
    a: { fr: "Salle 7 (2034, souvenir du futur) : grâce au traité de la haute mer signé en 2023 (lui est bien réel), 30 % des océans sont protégés et des coraux résistants à la chaleur sont replantés. Le corail vivant repart à la hausse.",
         ar: "القاعة 7 (2034، ذكرى من المستقبل): بفضل معاهدة أعالي البحار الموقعة في 2023 (وهي حقيقية)، أصبحت 30% من المحيطات محمية، وتُعاد زراعة شعاب مرجانية تقاوم الحرارة." } },
  { id: "ville", room: 8, min: 3, tags: ["futur", "climat"],
    k: "ville 2046 futur tram velo potager toit arbre quartier voisins",
    ka: "مدينة مستقبل ترام دراجة حديقة أسطح أشجار حي جيران 2046",
    q: ["la ville de 2046", "à quoi ressemble le futur", "مدينة المستقبل"],
    a: { fr: "Salle 8 (2046, souvenir du futur) : plus de pétrole en ville, des potagers sur les toits, des rues pour les enfants et les vélos, un tram toutes les trois minutes, et des arbres plantés en 2026 qui rafraîchissent les places.",
         ar: "القاعة 8 (2046، ذكرى من المستقبل): لا نفط في المدينة، حدائق خضروات فوق الأسطح، شوارع للأطفال والدراجات، ترام كل ثلاث دقائق، وأشجار غُرست في 2026 تلطف الساحات." } },
  { id: "acces-moteur", tags: ["acces"],
    k: "fauteuil roulant handicap mobilite marcher pmr accessible accessibilite moteur",
    ka: "كرسي متحرك إعاقة حركة مشي ولوج",
    q: ["je suis en fauteuil", "le musée est-il accessible ?", "أنا على كرسي متحرك"],
    a: { fr: "Le musée est en ligne : tout se visite depuis un téléphone ou un ordinateur, sans déplacement. Tout fonctionne au clavier (Tab, Entrée, flèches) et avec les commandes vocales du téléphone. Je peux aussi lancer une visite guidée automatique.",
         ar: "المتحف على الإنترنت: يمكن زيارته كاملا من الهاتف أو الحاسوب دون تنقل. كل شيء يعمل بلوحة المفاتيح وبالأوامر الصوتية للهاتف، ويمكنني تشغيل جولة تلقائية." } },
  { id: "acces-vue", tags: ["acces"],
    k: "aveugle malvoyant vue voir lire texte gros grand taille lecture voix vocal ecouter audio contraste",
    ka: "أعمى ضعيف البصر رؤية قراءة نص كبير صوت استماع",
    q: ["je vois mal", "lire à voix haute", "agrandir le texte", "لا أرى جيدا"],
    a: { fr: "Appuyez sur le bouton 🔊 sous chaque réponse : je la lis à voix haute, en français ou en arabe, même sans Internet. Le bouton « A+ » en haut agrandit le texte. Le musée respecte aussi le zoom du navigateur et les lecteurs d'écran.",
         ar: "اضغط على زر 🔊 تحت كل جواب: سأقرؤه بصوت عال بالعربية أو الفرنسية حتى دون إنترنت. زر «A+» في الأعلى يكبّر النص." } },
  { id: "simple", tags: ["acces"],
    k: "simple facile comprendre falc difficile compliquer enfant explique lent",
    ka: "بسيط سهل فهم صعب طفل اشرح",
    q: ["explique plus simplement", "c'est trop compliqué", "اشرح ببساطة"],
    a: { fr: "Bien sûr ! Choisissez le mode « Phrases simples » en haut : mes réponses deviennent plus courtes, avec des mots faciles. Vous pouvez aussi me demander « explique la salle 3 simplement ».",
         ar: "بالتأكيد! اختر وضع «جمل بسيطة» في الأعلى: تصبح أجوبتي أقصر وبكلمات سهلة." } },
  { id: "enfant", tags: ["acces"],
    k: "enfant enfants famille petit jeune ecole classe jouer jeu kid",
    ka: "طفل أطفال عائلة صغير مدرسة لعب لعبة",
    q: ["je viens avec des enfants", "qu'est-ce qui plaît aux enfants ?", "مع أطفال"],
    a: { fr: "Avec des enfants : commencez par la comète (le robot qui rebondit) et l'hélicoptère sur Mars, puis jouez à Casse-Oubli, le casse-briques du musée. Les plus grands peuvent tenter la Chambre forte 2046, l'escape game.",
         ar: "مع الأطفال: ابدؤوا بالمذنب (الروبوت الذي يرتد) والمروحية على المريخ، ثم العبوا «كاس-أوبلي» لعبة كسر الطوب. ويمكن للكبار تجربة غرفة 2046 المحصنة." } },
  { id: "jeux", tags: ["jeu"],
    k: "jeu jouer casse brique escape game chambre forte enigme cyber securite hacker",
    ka: "لعبة لعب طوب ألغاز أمن سيبراني غرفة",
    q: ["il y a des jeux ?", "l'escape game", "ألعاب"],
    a: { fr: "Deux jeux : Casse-Oubli, un casse-briques où l'on brise le mur de l'oubli (bouton « Jouer » sur l'accueil), et la Chambre forte 2046, un escape game de cybersécurité en six verrous.",
         ar: "لعبتان: «كاس-أوبلي» لكسر جدار النسيان، و«الغرفة المحصنة 2046» لعبة هروب في الأمن السيبراني من ستة أقفال." } },
  { id: "horsligne", tags: ["lumi"],
    k: "internet hors ligne connexion reseau offline avion wifi donnees batterie",
    ka: "إنترنت بدون اتصال شبكة واي فاي بيانات بطارية",
    q: ["ça marche sans internet ?", "pas de réseau", "بدون إنترنت"],
    a: { fr: "Oui. Après une première visite, je suis gardée dans votre téléphone. Je réponds en mode avion, sans serveur et sans envoyer vos questions nulle part. Je pèse moins qu'une photo.",
         ar: "نعم. بعد أول زيارة أُحفظ في هاتفك، وأجيب في وضع الطيران، دون خادم ودون إرسال أسئلتك إلى أي مكان. وزني أقل من صورة واحدة." } },
  { id: "qui", tags: ["lumi"],
    k: "qui es tu lumi toi robot ia intelligence comment marche fonctionne chatgpt cerveau",
    ka: "من أنت لومي ذكاء اصطناعي كيف تعمل روبوت",
    q: ["qui es-tu ?", "tu es une IA ?", "comment tu marches ?", "من أنت"],
    a: { fr: "Je suis Lumi, la guide du musée depuis 2006. Je ne suis pas un grand modèle de langage : je compare votre question à mes fiches, comme un moteur de recherche de poche, et je vous montre toujours d'où vient ma réponse. Si je ne sais pas, je le dis.",
         ar: "أنا لومي، مرشدة المتحف منذ 2006. لست نموذجا لغويا ضخما: أقارن سؤالك ببطاقاتي مثل محرك بحث صغير، وأبيّن لك دائما مصدر جوابي. وإن لم أعرف أقول ذلك." } },
  { id: "limites", tags: ["lumi"],
    k: "limite erreur tromper faux confiance verifier sur fiable invente",
    ka: "حدود خطأ ثقة صحيح موثوق",
    q: ["tu peux te tromper ?", "est-ce fiable ?", "هل تخطئين"],
    a: { fr: "Oui, je peux me tromper sur le sens d'une question. Mais je n'invente rien : chaque phrase vient d'une fiche écrite et vérifiée par l'équipe, avec ses sources (Nobel, NASA, Agence de l'énergie…). Les salles 2034 et 2046 sont des souvenirs du futur, et je le signale.",
         ar: "نعم، قد أخطئ في فهم سؤال. لكني لا أختلق شيئا: كل جملة من بطاقة كتبها الفريق وتحقق منها. قاعتا 2034 و2046 ذكريات من المستقبل وأنبّه إلى ذلك." } },
  { id: "vieprivee", tags: ["lumi"],
    k: "donnees personnelles vie privee rgpd cookies enregistre espionne securite stocke",
    ka: "بيانات شخصية خصوصية تسجيل أمان",
    q: ["tu gardes mes questions ?", "vie privée", "هل تحفظين أسئلتي"],
    a: { fr: "Vos questions restent dans votre appareil : rien n'est envoyé, rien n'est enregistré sur un serveur, aucun cookie de suivi. Fermez la page et la conversation disparaît.",
         ar: "أسئلتك تبقى في جهازك: لا يُرسل شيء ولا يُخزن على أي خادم، ولا توجد ملفات تتبع. أغلق الصفحة وتختفي المحادثة." } },
  { id: "prix", tags: ["pratique"],
    k: "prix payer gratuit billet ticket tarif cout argent horaires ouvert heure",
    ka: "سعر دفع مجاني تذكرة ثمن ساعات مفتوح",
    q: ["c'est gratuit ?", "les horaires", "كم الثمن"],
    a: { fr: "Le musée est gratuit et ouvert jour et nuit, puisqu'il est en ligne. Pas de billet, pas de compte à créer.",
         ar: "المتحف مجاني ومفتوح ليلا ونهارا لأنه على الإنترنت. لا تذكرة ولا حساب." } },
  { id: "equipe", tags: ["pratique"],
    k: "equipe achenan createur auteur fait nuit info contact qui a fait",
    ka: "فريق أشنان صانع من صنع ليلة الإعلام",
    q: ["qui a fait ce musée ?", "contact", "من صنع المتحف"],
    a: { fr: "Le musée a été créé par l'équipe ACHENAN pour la Nuit de l'Info 2026 : le Musée des réussites de l'Humanité, de 2006 à 2046.",
         ar: "أنشأ المتحفَ فريقُ أشنان في ليلة الإعلام 2026: متحف إنجازات البشرية من 2006 إلى 2046." } },
  { id: "salut", tags: ["lumi"],
    k: "bonjour salut coucou hello bonsoir merci",
    ka: "مرحبا السلام عليكم أهلا شكرا صباح مساء",
    q: ["bonjour", "merci", "السلام عليكم"],
    a: { fr: "Bonjour ! Je suis Lumi. Demandez-moi une salle, un parcours (« j'ai 10 minutes »), ou comment rendre la visite plus facile pour vous.",
         ar: "أهلا! أنا لومي. اسألني عن قاعة، أو عن مسار («لدي 10 دقائق»)، أو كيف أجعل الزيارة أسهل لك." } },
];

/* ============================================================
   TEXT CLEANING (French + Arabic, no library)
============================================================ */
const STOP = new Set(("le la les un une des de du d l a au aux et ou en est ce c qu que qui quoi quel quelle sur dans pour par pas plus je tu il elle on nous vous ils me te se moi toi y ne s ca cela ces son sa ses mon ma mes ton ta tes avec sans est-ce suis es sont ai as avez etre faire peux peut veux voudrais comment combien pourquoi " +
  "في من على إلى عن مع هل ما ماذا كيف هذا هذه ذلك التي الذي هو هي أنا أنت لي لك و يا").split(" "));

export function isArabic(s) { const ar = (s.match(/[؀-ۿ]/g) || []).length; return ar > s.replace(/\s/g, "").length * .3; }

export function clean(s) {
  return s.toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")       // French accents
    .replace(/[ً-ٰٟـ]/g, "")              // Arabic harakat + tatweel
    .replace(/[إأآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[^a-z0-9؀-ۿ\s]/g, " ");
}
function stem(w) {
  if (/[؀-ۿ]/.test(w)) {                           // Arabic: drop common prefixes (al-, wa-, bi-, li-)
    w = w.replace(/^(وال|بال|فال|كال|لل|ال)/, "");
    if (w.length > 4) w = w.replace(/^[وفبل]/, "");
    return w.replace(/(ات|ون|ين|ها)$/, "") || w;
  }
  if (w.length > 4) w = w.replace(/(ements|ement|ations|ation|euses|euse|eaux|aux|es|s|x)$/, "");
  return w;
}
export function tokens(s) { return clean(s).split(/\s+/).filter(w => w && !STOP.has(w)).map(stem); }
function grams(s) { const t = " " + clean(s).replace(/\s+/g, " ") + " ", g = new Map(); for (let i = 0; i < t.length - 2; i++) { const x = t.slice(i, i + 3); g.set(x, (g.get(x) || 0) + 1); } return g; }
function cosine(a, b) { let d = 0, na = 0, nb = 0; for (const [k, v] of a) { na += v * v; if (b.has(k)) d += v * b.get(k); } for (const v of b.values()) nb += v * v; return d / (Math.sqrt(na * nb) || 1); }

/* ============================================================
   INDEX (built once, in a few milliseconds)
============================================================ */
const DOCS = CARDS.map(c => {
  const text = `${c.k} ${c.ka} ${c.q.join(" ")}`;
  const t = tokens(text); const tf = new Map(); t.forEach(w => tf.set(w, (tf.get(w) || 0) + 1));
  return { card: c, tf, len: t.length, grams: grams(c.q.join(" ") + " " + c.k) };
});
const AVG = DOCS.reduce((s, d) => s + d.len, 0) / DOCS.length;
const DF = new Map(); DOCS.forEach(d => d.tf.forEach((_, w) => DF.set(w, (DF.get(w) || 0) + 1)));
const idf = w => Math.log(1 + (DOCS.length - (DF.get(w) || 0) + .5) / ((DF.get(w) || 0) + .5));
export const STATS = { cards: CARDS.length, words: DF.size };

// typo fixer: a word we don't know is replaced by the closest known word (at most 2 letters different)
function lev(a, b) { const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9; let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[n]; }
function fix(qt) {
  const fixed = [];
  const out = qt.map(w => { if (DF.has(w) || w.length < 4) return w; let best = w, bd = w.length > 6 ? 2 : 1;
    for (const v of DF.keys()) { const d = lev(w, v); if (d <= bd && d > 0) { best = v; bd = d - 1; if (bd < 0) break; } }
    if (best !== w) fixed.push(`${w}→${best}`); return best; });
  return { out, fixed };
}

function bm25(qt, d) {
  let s = 0; const hits = [];
  for (const w of new Set(qt)) {
    const f = d.tf.get(w); if (!f) continue;
    s += idf(w) * f * 2.2 / (f + 1.2 * (.25 + .75 * d.len / AVG)); hits.push(w);
  }
  return { s, hits };
}

/* ============================================================
   SKILL: build a visit route from time + needs
============================================================ */
const ROUTE_WORDS = /(parcours|itineraire|visite|programme|commencer|par ou|ou aller|minute|min\b|heure|\bh\b|temps|مسار|جولة|زيارة|دقيقه|دقائق|ساعه|وقت|ابدا)/;
const THEMES = { espace: /(espace|planete|etoile|astronom|fusee|فضاء|كوكب|نجوم)/, ia: /(\bia\b|intelligence|robot|ذكاء)/, climat: /(climat|ecolo|nature|planete verte|ocean|energie|مناخ|بيئه|طاقه|بحر)/, sante: /(sante|medec|corps|صحه|طب)/, futur: /(futur|demain|2046|مستقبل)/ };
const ROOM_TITLES = { 1: ["CRISPR, 2012", "كريسبر، 2012"], 2: ["La comète, 2014", "المذنب، 2014"], 3: ["Le trou noir, 2019", "الثقب الأسود، 2019"], 4: ["AlphaFold, 2020", "ألفافولد، 2020"], 5: ["Mars, 2021", "المريخ، 2021"], 6: ["Le soleil, 2023", "الشمس، 2023"], 7: ["Les coraux, 2034", "المرجان، 2034"], 8: ["La ville, 2046", "المدينة، 2046"] };

function routeSkill(q, ar) {
  const c = clean(q);
  if (!ROUTE_WORDS.test(c)) return null;
  const toNum = c.replace(/(\d+)\s*(h|heure|ساعه)/, (_, n) => ` ${n * 60} `).replace(/une demi|نصف/, " 30 ").replace(/un quart|ربع/, " 15 ");
  const m = toNum.match(/\b(\d{1,3})\b/);
  let budget = m ? Math.min(180, +m[1]) : 25;
  const kids = /(enfant|famille|petit|طفل|اطفال)/.test(c);
  const themes = Object.entries(THEMES).filter(([, re]) => re.test(c)).map(([k]) => k);
  let rooms = CARDS.filter(x => x.room);
  if (themes.length) { const th = rooms.filter(r => themes.some(t => r.tags.includes(t))); if (th.length) rooms = th; }
  if (kids) { const fun = [2, 5, 3, 8, 7]; rooms = rooms.filter(r => fun.includes(r.room)).sort((a, b) => fun.indexOf(a.room) - fun.indexOf(b.room)); }
  const per = budget < 12 ? 1.5 : 3;
  const pick = []; let used = 0;
  for (const r of rooms) { if (used + per > budget) break; pick.push(r); used += per; }
  if (!pick.length) pick.push(rooms[0]), used = per;
  pick.sort((a, b) => a.room - b.room);
  const extra = budget - used >= 8 ? (kids ? "casse" : "escape") : null;
  const names = pick.map(p => ROOM_TITLES[p.room][ar ? 1 : 0]);
  const why = [m ? (ar ? `وقت: ${budget} دقيقة` : `temps : ${budget} min`) : (ar ? "وقت غير محدد، افترضت 25 دقيقة" : "temps non précisé, j'ai supposé 25 min")];
  if (themes.length) why.push((ar ? "مواضيع: " : "thèmes : ") + themes.join(", "));
  if (kids) why.push(ar ? "مع أطفال" : "avec des enfants");
  const text = ar
    ? `اقتراحي (${Math.round(used)} دقيقة تقريبا): ${names.join(" ← ")}.${extra === "casse" ? " ثم 10 دقائق من لعبة كاس-أوبلي." : extra === "escape" ? " وإن بقي وقت: الغرفة المحصنة 2046." : ""}`
    : `Mon parcours (environ ${Math.round(used)} min) : ${names.join(" → ")}.${extra === "casse" ? " Puis 10 minutes de Casse-Oubli." : extra === "escape" ? " S'il vous reste du temps : la Chambre forte 2046." : ""}`;
  return { kind: "route", text, rooms: pick.map(p => p.room), confidence: m ? .9 : .7, why, hits: [], source: ar ? "مهارة «المسار» (حساب محلي)" : "Compétence « parcours » (calcul local)" };
}

/* ============================================================
   ASK: the whole pipeline, with an explanation of every answer
============================================================ */
export function ask(question, { simple = false } = {}) {
  const t0 = performance.now();
  const ar = isArabic(question);
  const lang = ar ? "ar" : "fr";
  const route = routeSkill(question, ar);
  if (route) return { ...route, lang, ms: performance.now() - t0, simple };

  const { out: qt, fixed } = fix(tokens(question)), qg = grams(question);
  const scored = DOCS.map(d => {
    const b = bm25(qt, d), fuzzy = cosine(qg, d.grams);
    return { d, score: b.s + fuzzy * 3, bm: b.s, fuzzy, hits: b.hits };
  }).sort((a, b) => b.score - a.score);
  const best = scored[0], second = scored[1];
  // confidence: how strong the best match is, and how far ahead of the second one
  const conf = Math.max(0, Math.min(1, (best.score / 4) * .7 + Math.min(1, (best.score - second.score) / 2) * .3));
  const ms = performance.now() - t0;
  const suggestions = scored.slice(0, 3).map(s => s.d.card);
  if (best.score < 1.1 || !qt.length && best.fuzzy < .3) {
    return { kind: "unknown", lang, confidence: conf, ms, suggestions,
      text: ar ? "لا أعرف الجواب، ولا أريد أن أختلق واحدا. هل تقصد أحد هذه المواضيع؟" : "Je ne sais pas répondre à ça, et je préfère ne pas inventer. Vous pensiez peut-être à l'un de ces sujets ?",
      why: [ar ? "لا توجد بطاقة قريبة بما يكفي" : "aucune fiche assez proche"], hits: best.hits };
  }
  let text = best.d.card.a[lang];
  if (simple) text = simplify(text);
  return { kind: "answer", lang, card: best.d.card, text, confidence: conf, ms, suggestions: suggestions.slice(1),
    hits: best.hits, why: [`BM25 ${best.bm.toFixed(2)}`, `${ar ? "تشابه الحروف" : "ressemblance des lettres"} ${(best.fuzzy * 100 | 0)} %`, ...(fixed.length ? [(ar ? "تصحيح: " : "faute corrigée : ") + fixed.join(", ")] : [])],
    source: best.d.card.room ? (ar ? `بطاقة القاعة ${best.d.card.room}` : `Fiche de la salle ${best.d.card.room}`) : (ar ? `بطاقة «${best.d.card.id}»` : `Fiche « ${best.d.card.id} »`) };
}

// "Phrases simples": keep the first two sentences, cut long parentheses, round big numbers
function simplify(t) {
  return t.replace(/\s*\([^)]*\)/g, "").split(/(?<=[.!?])\s+/).slice(0, 2).join(" ")
    .replace(/\b(\d+),\d+\b/g, "$1");
}
