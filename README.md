# Data Detective — L'affaire du siège fantôme

Intégré au **Musée des réussites de l'Humanité** (sujet national 2026). Défi **Data Detective : peut-on faire confiance à ce résultat ?** (BGH Experts & Conseils), Nuit de l'Info 2026, équipe ACHENAN.

- Application : https://kelthoum-cyber.github.io/achenan-musee/
- Rapport : https://kelthoum-cyber.github.io/achenan-musee/rapport.html

## Fichiers
- `index.html`, `style.css` : interface
- `data.js` : données sources du résultat (à remplacer pour enquêter sur un autre résultat)
- `app.js` : détecteurs d'anomalies, comparaison avant/après, décisions, journal
- `scene.js` : salle 3D (source) ; `scene.min.js` : three.js r128 + scene.js, construit par `tools/build-3d.sh`
- `fonts/` : polices hébergées (licence OFL)

Site statique, sans serveur ni étape de build pour l'interface.
