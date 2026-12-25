// Calcul des totaux de stats d'un stuff (objets + bonus de panoplie + stats de base).

export const JETS = ['max', 'moyen', 'min'];

export function valeurEffet(stat, jet = 'max') {
  if (jet === 'min') return stat.min;
  if (jet === 'moyen') return Math.floor((stat.min + stat.max) / 2);
  return stat.max;
}

export function statsBaseParDefaut(niveau) {
  return { pa: niveau >= 100 ? 7 : 6, pm: 3, invocation: 1 };
}

/** Nombre d'objets portés par panoplie. */
export function compterPanoplies(objets) {
  const n = new Map();
  for (const o of objets) if (o.panoplie != null) n.set(o.panoplie, (n.get(o.panoplie) ?? 0) + 1);
  return n;
}

export function bonusPanoplie(panoplie, nb) {
  return panoplie?.bonus?.[String(nb)] ?? [];
}

/**
 * @param {object[]} objets objets portés
 * @param {Map<number,object>} indexPanoplies
 * @param {Record<string,number>} base stats de base
 */
export function calculerTotaux(objets, indexPanoplies, base = {}, jet = 'max') {
  const totaux = { ...base };
  const ajouter = (id, v) => { totaux[id] = (totaux[id] ?? 0) + v; };
  for (const o of objets) for (const s of o.stats) ajouter(s.id, valeurEffet(s, jet));
  const actives = [];
  for (const [id, nb] of compterPanoplies(objets)) {
    const p = indexPanoplies.get(id);
    const bonus = bonusPanoplie(p, nb);
    for (const b of bonus) ajouter(b.id, b.valeur);
    if (p && nb >= 2) actives.push({ id, nom: p.nom, nb, total: p.objets.length, bonus });
  }
  return { totaux, panopliesActives: actives };
}
