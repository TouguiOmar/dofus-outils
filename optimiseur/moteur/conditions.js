// Lecture des conditions d'équipement (ex. « PA < 12 ») depuis l'API.
//
// Format vérifié sur les exemples réels (data/conditions-exemples.json, 25/12/2026) :
//   feuille : { is_operand: true, condition: { operator: '<', int_value: 12, element: { name: 'PA', id: 12 } } }
//   nœud    : { is_operand: false, relation: 'and' | 'or', children: [ ... ] }  (imbrications possibles)
// Opérateurs vus : '<' et '>' (stricts). Toute forme non comprise est marquée « non supportée » (jamais devinée).
//
// Seules les conditions « ET » sur des stats sont prises en compte par l'optimiseur.
import { statDepuisEffet } from '../../commun/correspondance.js';

const OPERATEURS = { '<': '<', '>': '>', '=': '=', '==': '=', '<=': '<=', '>=': '>=' };

/** @returns {{etat:'aucune'|'ok'|'non_supportee', clauses:{stat:string,op:string,valeur:number}[]}} */
export function analyserConditions(brut) {
  if (brut == null || (Array.isArray(brut) && brut.length === 0)) return { etat: 'aucune', clauses: [] };
  const clauses = [];
  if (!parcourir(brut, clauses)) return { etat: 'non_supportee', clauses: [] };
  return { etat: clauses.length ? 'ok' : 'aucune', clauses };
}

function parcourir(noeud, clauses) {
  if (Array.isArray(noeud)) return noeud.every((n) => parcourir(n, clauses));
  if (noeud === null || typeof noeud !== 'object') return false;

  if ('relation' in noeud || 'children' in noeud) {
    const relation = String(noeud.relation ?? 'and').toLowerCase();
    const enfants = noeud.children ?? [];
    const estEt = relation === 'and' || relation === 'et' || relation === '&';
    if (!estEt && enfants.length > 1) return false; // « OU » : non supporté
    return parcourir(enfants, clauses);
  }

  const c = noeud.condition ?? noeud;
  const op = OPERATEURS[c.operator];
  const valeur = c.int_value ?? c.value;
  const nom = typeof c.element === 'string' ? c.element : c.element?.name;
  if (!op || !Number.isFinite(valeur) || !nom) return false;
  const stat = statDepuisEffet(nom);
  if (!stat) return false; // niveau, classe, alignement… : non supporté
  clauses.push({ stat, op, valeur });
  return true;
}
