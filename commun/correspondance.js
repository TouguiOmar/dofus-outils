// Correspondance entre les noms d'effets de l'API dofusdu.de (Dofus 3, en français) et nos stats.
// Les noms varient (« Dommage Air » / « dommages Air », pluriels, accents, %), d'où la normalisation.
// Les effets non reconnus sont listés par le script de téléchargement : ajoute un alias ici si besoin.

export function normaliser(texte) {
  return texte
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[%()'’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((mot) => (mot.length >= 4 && mot.endsWith('s') ? mot.slice(0, -1) : mot)) // pluriels
    .join(' ');
}

const ELEMENTS = [['neutre', 'Neutre'], ['terre', 'Terre'], ['feu', 'Feu'], ['eau', 'Eau'], ['air', 'Air']];

// statId → noms possibles. Un « % » dans le nom distingue les stats en pourcentage.
const ALIAS = {
  vitalite: ['Vitalité'],
  force: ['Force'],
  intelligence: ['Intelligence'],
  chance: ['Chance'],
  agilite: ['Agilité'],
  sagesse: ['Sagesse'],
  puissance: ['Puissance'],
  initiative: ['Initiative'],
  pods: ['Pods'],
  prospection: ['Prospection'],
  pa: ['PA'],
  pm: ['PM'],
  po: ['Portée', 'PO'],
  invocation: ['Invocation', 'Invocations', 'Invocation(s)'],
  critique: ['% Critique', 'Critique', '% Coups critiques', 'Coups critiques', '% Coup critique'],
  soins: ['Soins'],
  dommages: ['Dommages'],
  do_critiques: ['Dommages Critiques'],
  do_poussee: ['Dommages Poussée'],
  do_pieges: ['Dommages Pièges', 'Dommages aux pièges'],
  pui_pieges: ['Puissance (pièges)', 'Puissance pièges', 'Puissance aux pièges', '% Puissance pièges', '% Puissance aux pièges'],
  renvoi: ['Renvoi de dommages', 'Renvoie dommages', 'Renvoi dommages', 'Dommages renvoyés'],
  pct_do_armes: ['% Dommages d\'armes', '% Dommages aux armes', '% Dommages armes'],
  pct_do_sorts: ['% Dommages aux sorts', '% Dommages sorts', '% Dommages de sorts'],
  pct_do_melee: ['% Dommages mêlée', '% Dommages en mêlée', '% Dommages de mêlée'],
  pct_do_distance: ['% Dommages distance', '% Dommages à distance', '% Dommages de distance'],
  re_poussee: ['Résistance Poussée', 'Résistances Poussée'],
  re_critiques: ['Résistance Critiques', 'Résistances Critiques', 'Résistance aux critiques'],
  pct_re_melee: ['% Résistance mêlée', '% Résistance en mêlée', '% Résistance de mêlée'],
  pct_re_distance: ['% Résistance distance', '% Résistance à distance', '% Résistance de distance'],
  tacle: ['Tacle'],
  fuite: ['Fuite'],
  esquive_pa: ['Esquive PA'],
  esquive_pm: ['Esquive PM'],
  retrait_pa: ['Retrait PA'],
  retrait_pm: ['Retrait PM'],
};
for (const [id, nom] of ELEMENTS) {
  ALIAS[`do_${id}`] = [`Dommages ${nom}`];
  ALIAS[`re_${id}`] = [`Résistance ${nom}`, `Résistances ${nom}`];
  ALIAS[`pct_re_${id}`] = [`% Résistance ${nom}`, `% Résistances ${nom}`];
}
// Toujours en % : accepté avec ou sans « % ».
const TOUJOURS_POURCENT = new Set(['critique', 'pui_pieges']);

const cle = (nom, pourcent) => normaliser(nom) + (pourcent ? '|%' : '');

const TABLE = new Map();
for (const [id, noms] of Object.entries(ALIAS)) {
  for (const nom of noms) {
    const pct = nom.includes('%');
    TABLE.set(cle(nom, pct), id);
    if (TOUJOURS_POURCENT.has(id)) TABLE.set(cle(nom, !pct), id);
  }
}

/**
 * @param {string} nomEffet  ex. « Résistance Feu »
 * @param {string} [formate] ex. « 7 à 10% Résistance Feu » (sert à repérer les %)
 * @returns {string|null} id de stat, ou null si non reconnu
 */
export function statDepuisEffet(nomEffet, formate = '') {
  if (!nomEffet || typeof nomEffet !== 'string') return null;
  const pourcent = nomEffet.includes('%') || /\d\s*%/.test(formate ?? '');
  return TABLE.get(cle(nomEffet, pourcent)) ?? null;
}
