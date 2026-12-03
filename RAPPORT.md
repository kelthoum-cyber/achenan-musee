# Rapport · Défi EROOM (Numérique Essentiel) · équipe ACHENAN

**Site :** https://kelthoum-cyber.github.io/achenan-musee/
**Idée :** une visite du Musée des réussites 2006-2046, colorée et animée, qui s'allège à chaque salle. Le gala devient croquis, le croquis devient pop, le pop devient l'essentiel. Les faits restent, et même la page la plus légère garde de la couleur et du mouvement, en CSS pur.

## Les éléments attendus, un par un

| Élément attendu | Notre réponse |
|---|---|
| Information visible tout au long du parcours : poids total de la session et poids de la page courante | La **balance EROOM**, fixée en bas de chaque page : poids de la page, verdict ✓/✗ et règle appliquée, total de la session et nombre de pages, budget de la page suivante, mini-histogramme de toute la visite. |
| Chaque page pèse ≤ 2/3 de la précédente, ou ≤ le seuil | 4 niveaux de poids. Chaque lien d'une page de niveau N mène au niveau N+1. Le build vérifie la règle pour **toutes** les paires possibles (pire cas : la plus lourde du niveau N+1 contre la plus légère du niveau N), avec une marge : ratio ≤ 0,655 au lieu de 0,667. |
| Choisir un seuil minimum que les pages s'engagent à atteindre | **Seuil : 2 ko** (compressé). Toutes les pages du niveau « Essentiel » pèsent entre 1,92 et 1,96 ko. |
| La première page ne doit pas être gonflée artificiellement | Le hall (5,7 ko) n'a ni rembourrage ni données cachées : uniquement son texte, son illustration SVG dessinée en code et sa feuille de style. Les niveaux suivants retirent du décor, jamais n'ajoutent. |

## Poids mesurés (octets compressés gzip, identiques dans le navigateur)

| Niveau | Contenu | Poids des 6 salles |
|---|---|---|
| 0 · Gala | texte complet, illustration SVG animée dans une arche, taches de couleur flottantes, bandeau défilant, cartes colorées | 5,23 à 5,66 ko |
| 1 · Croquis | texte, dessin au trait qui se trace tout seul, fond pastel | 3,28 à 3,41 ko |
| 2 · Pop | aplat de couleur vive, emblème CSS qui danse | 2,08 à 2,13 ko |
| 3 · Essentiel | la phrase clé, sur des rayures animées | 1,92 à 1,96 ko |

Ratios dans le pire cas : N0→N1 **0,652**, N1→N2 **0,649**, puis seuil. Aussi vérifié en gzip -1, gzip -9 et brotli.

Parcours réel mesuré dans Chromium : 5,66 → 3,41 → 2,11 → 1,95 ko… Après 4 pages, la session pèse 13,1 ko, contre 22,6 ko si chaque page pesait autant que la première. Aucune requête en dehors du document HTML : zéro image, zéro police, zéro script externe, favicon vide pour éviter le 404.

## Comment on mesure

- **Dans la page :** l'API Performance du navigateur (`encodedBodySize`) donne les octets compressés réellement reçus pour le document et toutes ses ressources. Ce chiffre ne dépend pas du cache, donc une page en cache ne « triche » pas en pesant 0.
- **Au build :** `node src/build.js` génère les 24 pages, compresse chacune en gzip (niveaux 1, 6 et 9) et brotli, vérifie la règle et échoue si elle est violée. Le résultat est dans `audit.json`.
- **Sans JavaScript :** chaque page affiche quand même son poids mesuré au build et le seuil, et les liens suivent la règle puisqu'ils sont écrits en dur.

## Cas limites testés

- **Retour arrière ou URL tapée vers une page plus lourde :** la balance redirige vers la version allégée de la même salle (le niveau ne remonte jamais pendant une visite).
- **Rechargement :** la page n'est pas comptée deux fois.
- **« Nouvelle visite » :** remet la session à zéro et ramène au hall complet.
- **Mobile 390 px :** pas de défilement horizontal, balance lisible.
- **Accessibilité :** `lang="fr"`, lien d'évitement, focus visible, textes alternatifs des SVG, `prefers-reduced-motion` respecté, région `aria-live` pour la balance.

## Limites, en toute honnêteté

- Si un visiteur tape à la main l'adresse d'une page lourde en cours de visite, le navigateur la télécharge avant que la balance ne le redirige. Ces octets ne sont pas comptés.
- Sans compression serveur (fichier ouvert en local), les pages pèsent 2 à 3 fois plus et le dernier palier n'est pas sous le seuil. GitHub Pages compresse toujours le HTML.
- La salle 2046 est une fiction d'anticipation, signalée comme telle.

## Fichiers

- `src/content.js` : textes des salles · `src/art.js` : illustrations · `src/balance.js` : la balance · `src/build.js` : génération + audit
- Pages générées à la racine : `index.html` (hall complet) et `<salle>-<niveau>.html`
