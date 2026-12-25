// Modèle d'optimisation : programme linéaire en nombres entiers (format CPLEX LP, lu par HiGHS).
//
// Variables
//   x<id>        1 si l'objet est porté
//   z<pano>_<t>  1 si exactement t objets de la panoplie sont portés
//   s_<stat>     total de la stat (continue, libre)
// Contraintes
//   capacité par emplacement ; définition des totaux ; comptage des panoplies ;
//   bornes min/max demandées ; conditions des objets (big-M) ; objets imposés ; coupes « autre solution ».
// Objectif
//   maximiser Σ poids[stat] × s_stat
import { EMPLACEMENTS } from './emplacements.js';
import { analyserConditions } from './conditions.js';
import { valeurEffet, statsBaseParDefaut } from './totaux.js';

/**
 * @typedef {object} Parametres
 * @property {number} niveau
 * @property {Record<string,number>} [statsBase]   défaut : PA 7 (6 avant niv. 100), PM 3, Invocation 1
 * @property {Record<string,number>} poids          stat → poids dans l'objectif
 * @property {{stat:string,min?:number,max?:number}[]} [contraintes]
 * @property {'max'|'moyen'|'min'} [jet]
 * @property {number[]} [imposes]  ids d'objets à porter obligatoirement
 * @property {number[]} [exclus]   ids d'objets interdits
 * @property {boolean} [garderConditionsInconnues]  défaut false : objets à condition illisible écartés
 */

export function normaliserParametres(p) {
  return {
    niveau: p.niveau ?? 200,
    statsBase: { ...statsBaseParDefaut(p.niveau ?? 200), ...(p.statsBase ?? {}) },
    poids: Object.fromEntries(Object.entries(p.poids ?? {}).filter(([, w]) => w)),
    contraintes: (p.contraintes ?? []).filter((c) => c.min != null || c.max != null),
    jet: p.jet ?? 'max',
    imposes: new Set(p.imposes ?? []),
    exclus: new Set(p.exclus ?? []),
    garderConditionsInconnues: !!p.garderConditionsInconnues,
  };
}

/** Sens « favorable » de chaque stat : '+' (plus c'est mieux), '-' (moins c'est mieux), ou les deux. */
function directions(params, clausesParObjet) {
  const dirs = new Map();
  const ajouter = (stat, d) => { if (!dirs.has(stat)) dirs.set(stat, new Set()); dirs.get(stat).add(d); };
  for (const [stat, w] of Object.entries(params.poids)) ajouter(stat, w > 0 ? '+' : '-');
  for (const c of params.contraintes) {
    if (c.min != null) ajouter(c.stat, '+');
    if (c.max != null) ajouter(c.stat, '-');
  }
  for (const clauses of clausesParObjet) {
    for (const c of clauses) {
      if (c.op === '<' || c.op === '<=') ajouter(c.stat, '-');
      else if (c.op === '>' || c.op === '>=') ajouter(c.stat, '+');
      else { ajouter(c.stat, '+'); ajouter(c.stat, '-'); }
    }
  }
  return dirs;
}

/** Un vecteur de stats {id → valeur} aide-t-il dans au moins une direction utile ? */
function aide(vecteur, dirs) {
  for (const [stat, v] of Object.entries(vecteur)) {
    const d = dirs.get(stat);
    if (!d || v === 0) continue;
    if (d.size === 2 || (d.has('+') && v > 0) || (d.has('-') && v < 0)) return true;
  }
  return false;
}

const vecteurObjet = (o, jet) => Object.fromEntries(o.stats.map((s) => [s.id, valeurEffet(s, jet)]));
const vecteurBonus = (effets) => Object.fromEntries(effets.map((b) => [b.id, b.valeur]));

/**
 * Filtre et réduit les objets candidats (niveau, exclusions, conditions, utilité, dominance).
 * @returns {{candidats:object[], panoplies:object[], stats:string[], ecartes:Record<string,number>, params:object}}
 */
export function preparer(parametres, objets, panoplies) {
  const params = normaliserParametres(parametres);
  const ecartes = { niveau: 0, emplacement: 0, exclus: 0, conditions: 0, inutiles: 0, domines: 0 };

  // 1. Filtres de base
  let base = [];
  for (const o of objets) {
    const impose = params.imposes.has(o.id);
    if (params.exclus.has(o.id) && !impose) { ecartes.exclus++; continue; }
    if (!EMPLACEMENTS[o.emplacement]) { ecartes.emplacement++; continue; }
    if (o.niveau > params.niveau && !impose) { ecartes.niveau++; continue; }
    const cond = analyserConditions(o.conditions);
    if (cond.etat === 'non_supportee' && !params.garderConditionsInconnues && !impose) { ecartes.conditions++; continue; }
    base.push({ ...o, clauses: cond.etat === 'ok' ? cond.clauses : [], conditionInconnue: cond.etat === 'non_supportee' });
  }

  const dirs = directions(params, base.map((o) => o.clauses));

  // 2. Panoplies utiles : au moins 2 objets candidats et un bonus qui aide
  const indexPano = new Map(panoplies.map((p) => [p.id, p]));
  const nbParPano = new Map();
  for (const o of base) if (o.panoplie != null) nbParPano.set(o.panoplie, (nbParPano.get(o.panoplie) ?? 0) + 1);
  const panosUtiles = new Set();
  for (const [id, nb] of nbParPano) {
    const p = indexPano.get(id);
    if (!p || nb < 2) continue;
    if (Object.values(p.bonus ?? {}).some((effets) => effets && aide(vecteurBonus(effets), dirs))) panosUtiles.add(id);
  }

  // 3. Objets utiles : ils aident eux-mêmes, ou appartiennent à une panoplie utile, ou sont imposés
  base = base.filter((o) => {
    const garder = params.imposes.has(o.id) || panosUtiles.has(o.panoplie) || aide(vecteurObjet(o, params.jet), dirs);
    if (!garder) ecartes.inutiles++;
    return garder;
  });

  // 4. Dominance (objets « simples » : ni panoplie utile, ni condition, ni imposés)
  const simple = (o) => !panosUtiles.has(o.panoplie) && o.clauses.length === 0 && !o.conditionInconnue && !params.imposes.has(o.id);
  const statsDir = [...dirs.keys()];
  const domine = (b, a) => statsDir.every((stat) => {
    const d = dirs.get(stat);
    const va = vecteurObjet(a, params.jet)[stat] ?? 0;
    const vb = vecteurObjet(b, params.jet)[stat] ?? 0;
    if (d.size === 2) return va === vb;
    return d.has('+') ? vb >= va : vb <= va;
  });
  const candidats = [];
  for (const [emp, def] of Object.entries(EMPLACEMENTS)) {
    const liste = base.filter((o) => o.emplacement === emp);
    liste.forEach((a, i) => {
      if (simple(a)) {
        // a est écarté si au moins « capacité » autres objets simples le valent (égalité : le premier gagne)
        const nbDominants = liste.filter((b, j) => j !== i && simple(b) && domine(b, a) && (!domine(a, b) || j < i)).length;
        if (nbDominants >= def.capacite) { ecartes.domines++; return; }
      }
      candidats.push(a);
    });
  }

  // Stats du modèle : objectif, contraintes, conditions des candidats
  const stats = new Set([...Object.keys(params.poids), ...params.contraintes.map((c) => c.stat)]);
  for (const o of candidats) for (const c of o.clauses) stats.add(c.stat);

  const panosModele = [...panosUtiles]
    .map((id) => ({ ...indexPano.get(id), candidats: candidats.filter((o) => o.panoplie === id).map((o) => o.id) }))
    .filter((p) => p.candidats.length >= 2);

  return { candidats, panoplies: panosModele, stats: [...stats], ecartes, params };
}

// ——— Écriture du programme linéaire ———

export const varObjet = (o) => `x${o.id}`;
const varPano = (p, t) => `z${p.id}_${t}`;
const varStat = (s) => `s_${s}`;

const nombre = (x) => String(Number(x.toFixed(6)));

/** Expression linéaire coupée en plusieurs lignes (lignes de continuation indentées). */
function expression(termes) {
  const morceaux = termes.filter(([c]) => c !== 0).map(([c, v]) => `${c < 0 ? '-' : '+'} ${nombre(Math.abs(c))} ${v}`);
  if (morceaux.length === 0) return null;
  const lignes = [];
  for (let i = 0; i < morceaux.length; i += 8) lignes.push(morceaux.slice(i, i + 8).join(' '));
  return lignes.join('\n   ');
}

/**
 * @param {ReturnType<typeof preparer>} prep
 * @param {number[][]} coupes  solutions déjà trouvées (ids), à exclure
 */
export function ecrireLP(prep, coupes = []) {
  const { candidats, panoplies, stats, params } = prep;
  const contraintes = [];
  const ajouter = (nom, termes, sens, rhs) => {
    const e = expression(termes);
    if (e) contraintes.push(` ${nom}: ${e} ${sens} ${nombre(rhs)}`);
  };

  // Capacité des emplacements
  for (const [emp, def] of Object.entries(EMPLACEMENTS)) {
    ajouter(`e_${emp}`, candidats.filter((o) => o.emplacement === emp).map((o) => [1, varObjet(o)]), '<=', def.capacite);
  }

  // Comptage des panoplies : Σ t·z_t = Σ x ; Σ z_t ≤ 1
  for (const p of panoplies) {
    const n = p.candidats.length;
    const zs = Array.from({ length: n }, (_, k) => k + 1);
    ajouter(`pc_${p.id}`, [...zs.map((t) => [t, varPano(p, t)]), ...p.candidats.map((id) => [-1, `x${id}`])], '=', 0);
    ajouter(`pu_${p.id}`, zs.map((t) => [1, varPano(p, t)]), '<=', 1);
  }

  // Définition des totaux : s - Σ a·x - Σ b·z = base ; et borne pour le big-M
  const bornes = {};
  for (const stat of stats) {
    const termes = [[1, varStat(stat)]];
    let borne = Math.abs(params.statsBase[stat] ?? 0);
    for (const o of candidats) {
      const s = o.stats.find((x) => x.id === stat);
      if (s) { const v = valeurEffet(s, params.jet); termes.push([-v, varObjet(o)]); borne += Math.abs(v); }
    }
    for (const p of panoplies) {
      for (let t = 1; t <= p.candidats.length; t++) {
        const b = (p.bonus?.[String(t)] ?? []).find((x) => x.id === stat);
        if (b) { termes.push([-b.valeur, varPano(p, t)]); borne += Math.abs(b.valeur); }
      }
    }
    bornes[stat] = borne;
    contraintes.push(` d_${stat}: ${expression(termes)} = ${nombre(params.statsBase[stat] ?? 0)}`);
  }

  // Bornes demandées
  for (const c of params.contraintes) {
    if (c.min != null) ajouter(`cmin_${c.stat}`, [[1, varStat(c.stat)]], '>=', c.min);
    if (c.max != null) ajouter(`cmax_${c.stat}`, [[1, varStat(c.stat)]], '<=', c.max);
  }

  // Conditions des objets (big-M) : si x = 1, la condition doit être vraie sur le total
  for (const o of candidats) {
    o.clauses.forEach((c, k) => {
      const M = bornes[c.stat] + Math.abs(c.valeur) + 1;
      const s = varStat(c.stat), x = varObjet(o);
      const max = (v, suffixe) => ajouter(`k${o.id}_${k}${suffixe}`, [[1, s], [M, x]], '<=', v + M);
      const min = (v, suffixe) => ajouter(`k${o.id}_${k}${suffixe}`, [[1, s], [-M, x]], '>=', v - M);
      if (c.op === '<') max(c.valeur - 1, '');
      else if (c.op === '<=') max(c.valeur, '');
      else if (c.op === '>') min(c.valeur + 1, '');
      else if (c.op === '>=') min(c.valeur, '');
      else { max(c.valeur, 'a'); min(c.valeur, 'b'); }
    });
  }

  // Objets imposés
  for (const o of candidats) if (params.imposes.has(o.id)) ajouter(`imp_${o.id}`, [[1, varObjet(o)]], '=', 1);

  // Coupes : interdire les solutions déjà trouvées
  coupes.forEach((ids, k) => ajouter(`cut_${k}`, ids.map((id) => [1, `x${id}`]), '<=', ids.length - 1));

  const objectif = expression(Object.entries(params.poids).map(([stat, w]) => [w, varStat(stat)]))
    ?? (candidats.length ? `0 ${varObjet(candidats[0])}` : '0 s_vide');

  const binaires = [...candidats.map(varObjet), ...panoplies.flatMap((p) => p.candidats.map((_, k) => varPano(p, k + 1)))];
  const lignesBinaires = [];
  for (let i = 0; i < binaires.length; i += 12) lignesBinaires.push(' ' + binaires.slice(i, i + 12).join(' '));

  return [
    'Maximize',
    ` obj: ${objectif}`,
    'Subject To',
    ...(contraintes.length ? contraintes : [' vide: 0 s_vide >= 0']),
    'Bounds',
    ...stats.map((s) => ` ${varStat(s)} free`),
    ...(binaires.length ? ['Binary', ...lignesBinaires] : []),
    'End',
    '',
  ].join('\n');
}
