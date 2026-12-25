// Résolution : prépare le modèle, appelle HiGHS, relit la solution, cherche des alternatives.
// Le solveur (instance HiGHS) est injecté : chargé par Node dans les tests, par la page dans le navigateur.
import { preparer, ecrireLP, varObjet } from './modele.js';
import { calculerTotaux } from './totaux.js';

/**
 * @param {{solve:(lp:string, opts?:object)=>any}} highs
 * @param {import('./modele.js').Parametres} parametres
 * @param {{objets:object[], panoplies:object[]}} donnees
 * @param {{alternatives?:number}} [options]
 */
export function optimiser(highs, parametres, donnees, { alternatives = 0 } = {}) {
  const prep = preparer(parametres, donnees.objets, donnees.panoplies);
  const indexPano = new Map(donnees.panoplies.map((p) => [p.id, p]));
  const solutions = [];
  const coupes = [];
  let statut = 'Optimal';

  for (let n = 0; n <= alternatives; n++) {
    const lp = ecrireLP(prep, coupes);
    const r = highs.solve(lp, { output_flag: false });
    if (r.Status !== 'Optimal') {
      if (n === 0) statut = r.Status;
      break;
    }
    const portes = prep.candidats.filter((o) => (r.Columns[varObjet(o)]?.Primal ?? 0) > 0.5);
    solutions.push(decrireSolution(portes, prep.params, indexPano));
    if (portes.length === 0) break;
    coupes.push(portes.map((o) => o.id));
  }

  return { statut, solutions, ecartes: prep.ecartes, nbCandidats: prep.candidats.length };
}

export function decrireSolution(objets, params, indexPano) {
  const { totaux, panopliesActives } = calculerTotaux(objets, indexPano, params.statsBase, params.jet);
  const valeur = Object.entries(params.poids).reduce((t, [stat, w]) => t + w * (totaux[stat] ?? 0), 0);
  const nonRespectees = params.contraintes.filter((c) =>
    (c.min != null && (totaux[c.stat] ?? 0) < c.min) || (c.max != null && (totaux[c.stat] ?? 0) > c.max));
  return {
    objets: objets.map(({ clauses, conditionInconnue, ...o }) => o),
    totaux,
    panopliesActives,
    valeur: Math.round(valeur * 100) / 100,
    contraintesNonRespectees: nonRespectees,
  };
}
