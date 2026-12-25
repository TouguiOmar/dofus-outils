// Télécharge les équipements et panoplies de Dofus 3 (API publique dofusdu.de) → data/
//   data/objets.json              objets utiles aux outils (stats min/max, panoplie, conditions brutes)
//   data/panoplies.json           panoplies et bonus par nombre d'objets
//   data/conditions-exemples.json exemples réels de conditions (pour ajuster le lecteur)
// À lancer une fois, puis après une mise à jour du jeu : npm run donnees

import { mkdir, writeFile } from 'node:fs/promises';
import { statDepuisEffet } from '../commun/correspondance.js';
import { emplacementDepuisType, typeIgnore } from '../optimiseur/moteur/emplacements.js';

const API = 'https://api.dofusdu.de/dofus3/v1/fr';
const DOSSIER = new URL('../data/', import.meta.url);

async function telecharger(url) {
  console.log(`Téléchargement : ${url}`);
  const rep = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'dofus-outils-local' } });
  if (!rep.ok) throw new Error(`HTTP ${rep.status} sur ${url}`);
  return rep.json();
}

const compter = (map, cle) => map.set(cle, (map.get(cle) ?? 0) + 1);

function lireStats(effets, nonReconnus) {
  const stats = [];
  for (const e of effets ?? []) {
    if (e.type?.is_active) continue; // dégâts d'arme
    const id = statDepuisEffet(e.type?.name, e.formatted);
    if (!id) { compter(nonReconnus, e.type?.name ?? '?'); continue; }
    let min = e.int_minimum;
    let max = e.ignore_int_max ? e.int_minimum : e.int_maximum;
    if (min > max) [min, max] = [max, min];
    const deja = stats.find((s) => s.id === id);
    if (deja) { deja.min += min; deja.max += max; } else stats.push({ id, min, max });
  }
  return stats;
}

const jsonLignes = (liste) => '[\n' + liste.map((x) => JSON.stringify(x)).join(',\n') + '\n]\n';

const nonReconnus = new Map();
const typesInconnus = new Map();
const exemplesConditions = [];
const exemplesMontures = [];

// Objets
const brutsObjets = await telecharger(`${API}/items/equipment/all`);
const listeObjets = Array.isArray(brutsObjets) ? brutsObjets : brutsObjets.items ?? [];
const objets = [];
for (const b of listeObjets) {
  const emplacement = emplacementDepuisType(b.type?.name, b.is_weapon);
  if (!emplacement) {
    if (!typeIgnore(b.type?.name)) compter(typesInconnus, b.type?.name || `(vide) ${b.name} #${b.ankama_id}`);
    continue;
  }
  if (b.conditions && exemplesConditions.length < 40) exemplesConditions.push({ id: b.ankama_id, nom: b.name, conditions: b.conditions });
  if (['dragodinde', 'muldo', 'volkorne'].includes((b.type?.name ?? '').toLowerCase()) && exemplesMontures.length < 3) {
    exemplesMontures.push({ id: b.ankama_id, nom: b.name, niveau: b.level, effets: (b.effects ?? []).map((e) => e.formatted) });
  }
  objets.push({
    id: b.ankama_id,
    nom: b.name,
    niveau: b.level,
    type: b.type?.name ?? null,
    emplacement,
    icone: b.image_urls?.icon ?? null,
    panoplie: b.parent_set?.id ?? null,
    stats: lireStats(b.effects, nonReconnus),
    conditions: b.conditions ?? null,
  });
}

// Panoplies
const brutsPanos = await telecharger(`${API}/sets/all`);
const listePanos = Array.isArray(brutsPanos) ? brutsPanos : brutsPanos.sets ?? brutsPanos.items ?? [];
const panoplies = listePanos.map((p) => {
  const bonus = {};
  for (const [nb, effets] of Object.entries(p.effects ?? {})) {
    if (!effets) continue;
    bonus[nb] = lireStats(effets, nonReconnus).map((s) => ({ id: s.id, valeur: s.min }));
  }
  return { id: p.ankama_id, nom: p.name, objets: p.equipment_ids ?? [], bonus };
});

objets.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
await mkdir(DOSSIER, { recursive: true });
await writeFile(new URL('objets.json', DOSSIER), jsonLignes(objets), 'utf8');
await writeFile(new URL('panoplies.json', DOSSIER), jsonLignes(panoplies), 'utf8');
await writeFile(new URL('conditions-exemples.json', DOSSIER), JSON.stringify(exemplesConditions, null, 2), 'utf8');

console.log(`\n${objets.length} objets (sur ${listeObjets.length}) et ${panoplies.length} panoplies écrits dans data/.`);
console.log(`${exemplesConditions.length} exemples de conditions dans data/conditions-exemples.json.`);
if (exemplesMontures.length) {
  console.log('\nExemples de montures (stats données par l\'API, à comparer avec le jeu) :');
  for (const m of exemplesMontures) console.log(`  ${m.nom} (niv. ${m.niveau}) : ${m.effets.join(' ; ') || 'aucun effet'}`);
}
const afficher = (titre, map) => {
  if (map.size === 0) return;
  console.log(`\n${titre}`);
  for (const [nom, n] of [...map].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(5)} × ${nom}`);
};
afficher('Types d\'objets non reconnus (ignorés) — à ajouter dans optimiseur/moteur/emplacements.js si besoin :', typesInconnus);
afficher('Effets non reconnus (ignorés) — à ajouter dans commun/correspondance.js si ce sont des stats :', nonReconnus);
