# coffee-loading-achenan ☕

Un loader animé : une tasse de café qui se remplit pendant que votre page charge, avec de la vapeur qui monte.
Créé pour la Nuit de l'Info 2026 (défi « Coffee Loading ») par l'équipe ACHENAN, et utilisé sur notre
[Musée des Souvenirs du Futur](https://kelthoum-cyber.github.io/achenan-musee/).

- Zéro dépendance, un seul fichier.
- Accessible : rôle `progressbar`, pourcentage lu par les lecteurs d'écran, animations coupées si l'utilisateur préfère moins de mouvement.
- Couleurs personnalisables avec des variables CSS.

## Installation

```bash
npm install coffee-loading-achenan
```

Ou sans npm :

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/coffee-loading-achenan/index.js"></script>
```

## Utilisation

**1. En balise HTML**

```html
<coffee-loader progress="0.4" label="Chargement du musée"></coffee-loader>
```

Changez `progress` (de 0 à 1) pour remplir la tasse.

**2. En plein écran, en JavaScript**

```js
import { createCoffeeLoader } from 'coffee-loading-achenan';

const loader = createCoffeeLoader({ label: 'Café en préparation' });
// ... votre page charge ...
loader.setProgress(0.7); // optionnel
loader.done();           // la tasse se remplit puis disparaît
```

Options : `target`, `label`, `background`, `auto` (la tasse se remplit doucement toute seule tant qu'on ne lui donne pas de vraie progression).

## Personnalisation

```css
coffee-loader {
  --coffee-size: 160px;
  --coffee-color: #6F4A2E;
  --coffee-foam: #C89B6D;
  --coffee-cup: #F3EDE2;
  --coffee-steam: rgba(243, 237, 226, .55);
  --coffee-text: #F3EDE2;
}
```

## Licence

MIT
