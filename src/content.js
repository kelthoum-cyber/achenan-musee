// Contenu du musée : 6 salles, 4 niveaux de poids (0 = faste, 3 = essentiel).
// Chaque salle garde à tous les niveaux son titre, son année et son fait clé.
module.exports = [
  {
    id: 'accueil', year: '2006', title: 'Le hall du musée', kicker: 'Entrée · 2006 → 2046', accent: '#d39b2a',
    lead: "Vous revenez de 2046. Ce musée raconte quarante ans de réussites de l'humanité, et il obéit à une loi étrange : la loi d'EROOM.",
    body: [
      "La loi de Moore disait que la puissance des puces doublait tous les deux ans. EROOM, c'est Moore à l'envers : au lieu d'attendre du matériel plus puissant, on optimise le logiciel, et la puissance disponible double quand même.",
      "Ici, chaque salle que vous visitez pèse au moins un tiers de moins que la précédente. Le décor s'efface peu à peu : la peinture devient esquisse, l'esquisse devient trait, le trait devient texte. Les faits, eux, restent.",
      "En bas de l'écran, la balance du musée pèse chaque page en direct : le poids de la page, le total de votre visite, et le budget de la salle suivante."
    ],
    reperes: [['1965', "Gordon Moore prédit le doublement régulier des transistors"], ['2006', "le musée ouvre sa première salle"], ['2046', "vous revenez nous raconter la suite"]],
    sources: "Concept EROOM : Boavizta, boavizta.org/eroom",
    fact: "Seuil d'engagement : aucune page ne dépassera le seuil une fois l'essentiel atteint.",
    essential: "Musée des réussites 2006-2046. Chaque salle pèse au moins 1/3 de moins que la précédente, jusqu'au seuil."
  },
  {
    id: 'crispr', year: '2012', title: 'Les ciseaux génétiques', kicker: 'Salle 1 · Biologie', accent: '#d4462c',
    lead: "En juin 2012, Emmanuelle Charpentier et Jennifer Doudna publient CRISPR-Cas9 : un outil qui coupe l'ADN à l'endroit exact qu'on lui indique.",
    body: [
      "CRISPR vient d'un système de défense des bactéries contre les virus. Les deux chercheuses l'ont transformé en ciseaux programmables : un petit ARN guide la protéine Cas9 jusqu'à la bonne séquence.",
      "Éditer un gène devient rapide et peu coûteux. Les laboratoires du monde entier s'en emparent, pour la recherche, l'agriculture et la médecine.",
      "En 2023, le Royaume-Uni autorise le premier traitement fondé sur CRISPR, contre la drépanocytose et la bêta-thalassémie."
    ],
    reperes: [['1987', "des répétitions étranges repérées dans l'ADN d'une bactérie"], ['2012', "publication de CRISPR-Cas9 dans la revue Science"], ['2023', "premier traitement CRISPR autorisé au Royaume-Uni"]],
    sources: "Science, 17 août 2012 ; NobelPrize.org, chimie 2020",
    fact: "Prix Nobel de chimie 2020 pour Charpentier et Doudna.",
    essential: "2012 : Charpentier et Doudna publient CRISPR-Cas9, des ciseaux qui coupent l'ADN avec précision. Nobel 2020."
  },
  {
    id: 'trou-noir', year: '2019', title: "La première image d'un trou noir", kicker: 'Salle 2 · Astronomie', accent: '#e07b39',
    lead: "Le 10 avril 2019, l'Event Horizon Telescope dévoile la silhouette du trou noir géant de la galaxie M87, à 55 millions d'années-lumière.",
    body: [
      "Aucun télescope n'était assez grand. Alors huit radiotélescopes répartis sur la planète ont observé ensemble, comme une seule antenne de la taille de la Terre.",
      "Il a fallu des pétaoctets de données, transportées par avion sur des disques durs, puis des années d'analyse pour obtenir l'anneau de lumière autour de l'ombre.",
      "Le trou noir pèse environ 6,5 milliards de soleils. En 2022, la même équipe photographie Sagittarius A*, celui du centre de notre galaxie."
    ],
    reperes: [['2017', "8 observatoires observent M87 pendant une semaine"], ['2019', "publication de l'image, le 10 avril"], ['2022', "image de Sagittarius A*, au centre de la Voie lactée"]],
    sources: "Event Horizon Telescope Collaboration, ApJ Letters 2019",
    fact: "Une antenne virtuelle de la taille de la Terre.",
    essential: "2019 : première image d'un trou noir (M87*), obtenue par 8 radiotélescopes reliés en un télescope de la taille de la Terre."
  },
  {
    id: 'alphafold', year: '2020', title: 'Le pliage des protéines', kicker: 'Salle 3 · Intelligence artificielle', accent: '#3b5bdb',
    lead: "En novembre 2020, AlphaFold 2 prédit la forme 3D des protéines presque aussi bien que les expériences de laboratoire. Un problème vieux de 50 ans.",
    body: [
      "Une protéine est une chaîne d'acides aminés qui se replie sur elle-même. Sa forme décide de son rôle : digérer, défendre, transporter.",
      "Mesurer cette forme pouvait prendre des années. AlphaFold la prédit en quelques minutes, et son concours de référence, CASP14, le confirme.",
      "En 2022, une base ouverte publie plus de 200 millions de structures prédites, offertes gratuitement à tous les chercheurs."
    ],
    reperes: [['1972', "Anfinsen : la séquence détermine la forme, Nobel"], ['2020', "AlphaFold 2 domine le concours CASP14"], ['2024', "Nobel de chimie pour le calcul des protéines"]],
    sources: "CASP14 (2020) ; AlphaFold DB (EMBL-EBI) ; NobelPrize.org 2024",
    fact: "Prix Nobel de chimie 2024 pour Hassabis, Jumper et Baker.",
    essential: "2020 : AlphaFold 2 prédit la forme des protéines. 200 millions de structures ouvertes en 2022. Nobel 2024."
  },
  {
    id: 'soleil', year: '2023', title: "L'année record du renouvelable", kicker: 'Salle 4 · Énergie', accent: '#2f9e83',
    lead: "En 2023, le monde ajoute près de 510 gigawatts de capacités renouvelables, un record. Les trois quarts viennent du solaire.",
    body: [
      "Le prix des panneaux solaires a été divisé par dix en une décennie. L'énergie la moins chère à produire devient souvent la plus propre.",
      "Éoliennes en mer, toits solaires, batteries : les réseaux apprennent à vivre avec une énergie qui varie avec le vent et les nuages.",
      "Économiser l'énergie compte autant que la produire. Un site web plus léger, c'est moins de serveurs, de réseau et de batterie consommés."
    ],
    reperes: [['2010', "le solaire coûte encore dix fois plus cher qu'aujourd'hui"], ['2023', "près de 510 GW renouvelables ajoutés en un an"], ['2023', "la COP28 vise le triplement des renouvelables d'ici 2030"]],
    sources: "AIE, Renewables 2023 ; COP28, Dubaï",
    fact: "Environ 510 GW ajoutés en 2023, selon l'Agence internationale de l'énergie.",
    essential: "2023 : record de 510 GW de renouvelables ajoutés dans le monde, dont trois quarts de solaire."
  },
  {
    id: 'ville', year: '2046', title: 'La ville sobre', kicker: "Salle 5 · Anticipation", accent: '#8a4f9e',
    lead: "Salle d'anticipation. En 2046, la ville a appris la sobriété : on rénove plutôt que de démolir, et chaque octet compte.",
    body: [
      "Les toits portent des jardins et des panneaux. Le tram a remplacé la plupart des voitures. La chaleur des serveurs chauffe les logements voisins.",
      "Les appareils durent quinze ans parce que les logiciels ne les rendent plus obsolètes. Les sites web suivent la loi d'EROOM, comme ce musée.",
      "Ce n'est pas une prophétie : c'est la suite logique des salles précédentes, si on choisit de la construire."
    ],
    reperes: [['2026', "la Nuit de l'Info pèse ses pages"], ['2035', "la rénovation dépasse la construction neuve (fiction)"], ['2046', "le web suit la loi d'EROOM (fiction)"]],
    sources: "Anticipation écrite par l'équipe ACHENAN",
    fact: "Fiction d'anticipation, construite à partir de tendances réelles.",
    essential: "2046 (anticipation) : une ville qui rénove, partage et économise chaque octet."
  }
];
