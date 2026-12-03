# ACHENAN · Nuit de l'Info 2026 · Défi EROOM

Le Musée des réussites 2006-2046, en version qui s'allège : chaque salle visitée pèse au moins un tiers de moins que la précédente, jusqu'au seuil de 1,7 ko.

- Site : https://kelthoum-cyber.github.io/achenan-musee/
- Rapport : [RAPPORT.md](RAPPORT.md)

## Modifier le site

Les pages HTML à la racine sont générées. On modifie les fichiers de `src/`, puis :

```
node src/build.js
```

Le script régénère les 24 pages et vérifie la règle EROOM (il échoue si une page est trop lourde).
