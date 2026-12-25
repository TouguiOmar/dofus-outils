# Dofus outils

Outils Dofus 3 **hors jeu** (aucune interaction avec le client) :

- **Optimiseur de stuff** : trouve la meilleure combinaison d'équipements selon tes contraintes (PA, PM, résistances…) et tes priorités.
- **Élevage de montures** : à venir.

## Installation

```sh
npm install        # installe le solveur HiGHS
npm run donnees    # télécharge objets et panoplies Dofus 3 → data/ (une fois, puis après chaque mise à jour du jeu)
npm test
```

## Optimiseur : principe

Le problème est un **programme linéaire en nombres entiers**, résolu par [HiGHS](https://highs.dev) :

- une variable par objet (porté ou non), un objet par emplacement (2 anneaux, 6 Dofus/trophées) ;
- bonus de panoplie selon le nombre d'objets portés ;
- contraintes choisies (ex. PA ≥ 11, % Résistance Feu ≥ 25) et conditions des objets (ex. PA < 12) ;
- objectif : somme pondérée des stats (poids choisis par toi).

Avant la résolution, les objets inutiles pour l'objectif ou dominés par d'autres sont écartés pour accélérer le calcul.

## Données

Objets et panoplies : API publique [dofusdu.de](https://docs.dofusdu.de/) (Dofus 3, français). Non versionnées (`data/`).

## État

- [x] Optimiseur — étape 1 : données, modèle, solveur, tests
- [ ] Optimiseur — étape 2 : interface web
- [ ] Élevage de montures
