// Liste des stats (identifiants communs à tous les outils) et leur nom affiché.

const ELEMENTS = [['neutre', 'Neutre'], ['terre', 'Terre'], ['feu', 'Feu'], ['eau', 'Eau'], ['air', 'Air']];

export const STATS = [
  { id: 'vitalite', nom: 'Vitalité', groupe: 'Caractéristiques' },
  { id: 'force', nom: 'Force', groupe: 'Caractéristiques' },
  { id: 'intelligence', nom: 'Intelligence', groupe: 'Caractéristiques' },
  { id: 'chance', nom: 'Chance', groupe: 'Caractéristiques' },
  { id: 'agilite', nom: 'Agilité', groupe: 'Caractéristiques' },
  { id: 'sagesse', nom: 'Sagesse', groupe: 'Caractéristiques' },
  { id: 'puissance', nom: 'Puissance', groupe: 'Caractéristiques' },
  { id: 'pa', nom: 'PA', groupe: 'Principales' },
  { id: 'pm', nom: 'PM', groupe: 'Principales' },
  { id: 'po', nom: 'Portée', groupe: 'Principales' },
  { id: 'invocation', nom: 'Invocations', groupe: 'Principales' },
  { id: 'critique', nom: '% Critique', groupe: 'Principales' },
  { id: 'initiative', nom: 'Initiative', groupe: 'Divers' },
  { id: 'prospection', nom: 'Prospection', groupe: 'Divers' },
  { id: 'pods', nom: 'Pods', groupe: 'Divers' },
  { id: 'soins', nom: 'Soins', groupe: 'Dommages' },
  { id: 'dommages', nom: 'Dommages', groupe: 'Dommages' },
  ...ELEMENTS.map(([id, nom]) => ({ id: `do_${id}`, nom: `Dommages ${nom}`, groupe: 'Dommages' })),
  { id: 'do_critiques', nom: 'Dommages Critiques', groupe: 'Dommages' },
  { id: 'do_poussee', nom: 'Dommages Poussée', groupe: 'Dommages' },
  { id: 'do_pieges', nom: 'Dommages Pièges', groupe: 'Dommages' },
  { id: 'pui_pieges', nom: 'Puissance Pièges', groupe: 'Dommages' },
  { id: 'renvoi', nom: 'Renvoi de dommages', groupe: 'Dommages' },
  { id: 'pct_do_armes', nom: '% Dommages d\'armes', groupe: 'Dommages' },
  { id: 'pct_do_sorts', nom: '% Dommages aux sorts', groupe: 'Dommages' },
  { id: 'pct_do_melee', nom: '% Dommages mêlée', groupe: 'Dommages' },
  { id: 'pct_do_distance', nom: '% Dommages distance', groupe: 'Dommages' },
  ...ELEMENTS.map(([id, nom]) => ({ id: `re_${id}`, nom: `Résistance ${nom}`, groupe: 'Résistances' })),
  ...ELEMENTS.map(([id, nom]) => ({ id: `pct_re_${id}`, nom: `% Résistance ${nom}`, groupe: 'Résistances' })),
  { id: 're_poussee', nom: 'Résistance Poussée', groupe: 'Résistances' },
  { id: 're_critiques', nom: 'Résistance Critiques', groupe: 'Résistances' },
  { id: 'pct_re_melee', nom: '% Résistance mêlée', groupe: 'Résistances' },
  { id: 'pct_re_distance', nom: '% Résistance distance', groupe: 'Résistances' },
  { id: 'tacle', nom: 'Tacle', groupe: 'Divers' },
  { id: 'fuite', nom: 'Fuite', groupe: 'Divers' },
  { id: 'esquive_pa', nom: 'Esquive PA', groupe: 'Divers' },
  { id: 'esquive_pm', nom: 'Esquive PM', groupe: 'Divers' },
  { id: 'retrait_pa', nom: 'Retrait PA', groupe: 'Divers' },
  { id: 'retrait_pm', nom: 'Retrait PM', groupe: 'Divers' },
];

const INDEX = new Map(STATS.map((s) => [s.id, s]));

export function nomStat(id) {
  return INDEX.get(id)?.nom ?? id;
}

export function estStatConnue(id) {
  return INDEX.has(id);
}
