# CLAUDE.md

## Règles de travail (important)

- **Ne lance aucune commande** (Bash, PowerShell, git, npm, node…). L'utilisateur exécute tout lui-même.
  Écris ou modifie les fichiers directement, puis termine par un bloc de commandes PowerShell à lancer,
  et demande-lui de coller la sortie si tu en as besoin.
- Réponds en **français**. Interface et code (noms de variables, commentaires) en français.
- Avance **étape par étape** : propose un plan, code une étape, l'utilisateur teste et commit, puis étape suivante.
- Aucune interaction avec le client Dofus : pas de clic/touche automatique, pas d'overlay, pas de lecture mémoire
  ou réseau. Ce sont des outils **hors jeu**.

## Projet

Outils Dofus 3 hors jeu, en pages web statiques (sans serveur applicatif), moteur séparé de l'interface et testé.

- **Optimiseur de stuff** (`optimiseur/`) : programme linéaire en nombres entiers résolu par HiGHS (`highs` sur npm).
- **Élevage de montures** (`elevage/`) : pas encore commencé.
- `commun/` : liste des stats (`stats.js`) et correspondance noms d'effets de l'API → ids de stats (`correspondance.js`).
- `scripts/telecharger-donnees.mjs` : télécharge objets et panoplies depuis l'API publique dofusdu.de
  (`/dofus3/v1/fr/items/equipment/all` et `/sets/all`) vers `data/` (non versionné).

Commandes (lancées par l'utilisateur) : `npm install`, `npm test` (node:test), `npm run donnees`,
`python -m http.server 8000` pour servir les pages (les modules ES ne marchent pas en `file://`).

## Optimiseur : modèle (`optimiseur/moteur/`)

- `modele.js` : `preparer()` filtre les objets (niveau, exclusions, conditions illisibles, objets inutiles,
  dominance par emplacement) ; `ecrireLP()` écrit le programme au format CPLEX LP.
  Variables `x<id>` (objet porté), `z<pano>_<t>` (exactement t objets de la panoplie), `s_<stat>` (totaux).
  Conditions d'objets via big-M. Coupes pour les solutions alternatives.
- `solveur.js` : `optimiser(highs, params, {objets, panoplies}, {alternatives})` ; l'instance HiGHS est injectée.
- `totaux.js` : totaux de stats (objets + bonus de panoplie + stats de base), jet max/moyen/min.
- `emplacements.js` : emplacements et capacités (2 anneaux, 6 Dofus/trophées) ; type API → emplacement.
- `conditions.js` : lecteur de conditions — format vérifié sur de vrais objets. Les conditions « OU »
  (ex. Dagues Lassay : Agi > 249 ou Force > 249) et celles hors stats (« Niveau d'alignement ») sont
  « non supportées » : l'objet est écarté par défaut.

## État (au 25/12/2026)

- [x] Étape 1 : données, modèle, solveur, tests — 16 tests OK, 3569 objets / 961 panoplies téléchargés.
- [x] Format des conditions vérifié sur `data/conditions-exemples.json`.
- [x] Types non reconnus traités : montures (Dragodinde, Muldo, Volkorne) → emplacement familier ;
      Compagnon et objets de Percepteur ignorés (`TYPES_IGNORES`). Effets non reconnus restants = modificateurs
      de sorts ou textes, pas des stats : rien à ajouter.
- [ ] Vérifier que les stats de montures données par l'API correspondent au jeu (niveau max ?).
- [ ] Étape 2 : interface web (niveau, profils de poids Terre/Feu/Eau/Air/multi/tank, contraintes, objets
      imposés/exclus, résultat avec icônes, totaux, panoplies actives, alternatives). HiGHS dans le navigateur :
      charger le build de `node_modules/highs` avec `locateFile` pour le `.wasm`, idéalement dans un Web Worker.
- [ ] Limites connues : arme à deux mains + bouclier non géré, conditions de classe ignorées,
      unicité des trophées non gérée.
- [ ] Élevage de montures : règles de Dofus 3 (refonte 3.5, interface « Génétique ») à vérifier ; mettre
      croisements et probabilités dans un fichier de configuration marqué approximatif, ne rien inventer.

## Historique

Projet précédent abandonné : `C:\Users\hp\Desktop\forger` (solveur de forgemagie). La correspondance des
effets et l'approche dofusdu.de viennent de là.
