// Emplacements d'équipement et nombre d'objets portables par emplacement.

export const EMPLACEMENTS = {
  amulette: { nom: 'Amulette', capacite: 1 },
  anneau: { nom: 'Anneaux', capacite: 2 },
  chapeau: { nom: 'Chapeau', capacite: 1 },
  cape: { nom: 'Cape', capacite: 1 },
  ceinture: { nom: 'Ceinture', capacite: 1 },
  bottes: { nom: 'Bottes', capacite: 1 },
  arme: { nom: 'Arme', capacite: 1 },
  bouclier: { nom: 'Bouclier', capacite: 1 },
  dofus: { nom: 'Dofus / Trophées', capacite: 6 },
  familier: { nom: 'Familier / Monture', capacite: 1 },
};

const norm = (t) => (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// Nom de type de l'API (normalisé) → emplacement. Les types inconnus sont listés par le script.
const PAR_TYPE = {
  amulette: 'amulette',
  anneau: 'anneau',
  chapeau: 'chapeau',
  casque: 'chapeau',
  cape: 'cape',
  'sac a dos': 'cape',
  ceinture: 'ceinture',
  bottes: 'bottes',
  bouclier: 'bouclier',
  dofus: 'dofus',
  trophee: 'dofus',
  prysmaradite: 'dofus',
  familier: 'familier',
  montilier: 'familier',
  monture: 'familier',
  // Montures : même emplacement que le familier. Stats telles que données par l'API (à contrôler en jeu).
  dragodinde: 'familier',
  muldo: 'familier',
  volkorne: 'familier',
};

// Types connus mais sans intérêt pour le stuff du personnage : ignorés sans être signalés.
const TYPES_IGNORES = [
  'compagnon',
  'fers de percepteur',
  'tunique de percepteur',
  'banniere de percepteur',
  'poignards de percepteur',
  'cuirasses de percepteur',
  'coffres de percepteur',
  'sacoches de percepteur',
];

export function emplacementDepuisType(nomType, estArme = false) {
  if (estArme) return 'arme';
  return PAR_TYPE[norm(nomType)] ?? null;
}

export function typeIgnore(nomType) {
  return TYPES_IGNORES.includes(norm(nomType));
}
