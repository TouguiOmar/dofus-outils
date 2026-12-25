import { test } from 'node:test';
import assert from 'node:assert/strict';
import loadHighs from 'highs';
import { optimiser } from '../optimiseur/moteur/solveur.js';
import { preparer, ecrireLP } from '../optimiseur/moteur/modele.js';

const highs = await loadHighs();

// Fabrique d'objets de test : stats { force: 10 } ou { force: [8, 12] }
const O = (id, emplacement, stats, extra = {}) => ({
  id, nom: `Objet ${id}`, niveau: 100, emplacement, panoplie: null, conditions: null,
  stats: Object.entries(stats).map(([sid, v]) => ({ id: sid, min: Array.isArray(v) ? v[0] : v, max: Array.isArray(v) ? v[1] : v })),
  ...extra,
});
const ids = (solution) => solution.objets.map((o) => o.id).sort((a, b) => a - b);
const lancer = (objets, params, panoplies = [], options) =>
  optimiser(highs, { niveau: 200, ...params }, { objets, panoplies }, options);

test('choisit le meilleur objet de l\'emplacement', () => {
  const r = lancer([O(1, 'chapeau', { force: 10 }), O(2, 'chapeau', { force: 20 })], { poids: { force: 1 } });
  assert.equal(r.statut, 'Optimal');
  assert.deepEqual(ids(r.solutions[0]), [2]);
  assert.equal(r.solutions[0].totaux.force, 20);
});

test('deux anneaux au maximum', () => {
  const r = lancer([O(1, 'anneau', { force: 10 }), O(2, 'anneau', { force: 20 }), O(3, 'anneau', { force: 30 })], { poids: { force: 1 } });
  assert.deepEqual(ids(r.solutions[0]), [2, 3]);
});

test('un bonus de panoplie peut battre de meilleurs objets isolés', () => {
  const objets = [
    O(10, 'chapeau', { force: 10 }, { panoplie: 1 }),
    O(11, 'bottes', { force: 10 }, { panoplie: 1 }),
    O(12, 'chapeau', { force: 15 }),
    O(13, 'bottes', { force: 15 }),
  ];
  const panoplies = [{ id: 1, nom: 'Panoplie test', objets: [10, 11], bonus: { 2: [{ id: 'force', valeur: 30 }] } }];
  const r = lancer(objets, { poids: { force: 1 } }, panoplies);
  assert.deepEqual(ids(r.solutions[0]), [10, 11]);
  assert.equal(r.solutions[0].totaux.force, 50);
  assert.equal(r.solutions[0].panopliesActives[0].nom, 'Panoplie test');
});

test('contrainte minimale (PA ≥ 8 avec 7 PA de base)', () => {
  const objets = [O(20, 'amulette', { force: 50 }), O(21, 'amulette', { force: 10, pa: 1 })];
  assert.deepEqual(ids(lancer(objets, { poids: { force: 1 } }).solutions[0]), [20]);
  const r = lancer(objets, { poids: { force: 1 }, contraintes: [{ stat: 'pa', min: 8 }] });
  assert.deepEqual(ids(r.solutions[0]), [21]);
  assert.equal(r.solutions[0].totaux.pa, 8);
  assert.deepEqual(r.solutions[0].contraintesNonRespectees, []);
});

test('condition d\'objet « PA < 8 » respectée', () => {
  const pa8 = { relation: 'and', children: [{ condition: { operator: '<', int_value: 8, element: { name: 'PA' } } }] };
  const objets = [
    O(30, 'chapeau', { force: 50 }, { conditions: pa8 }),
    O(31, 'chapeau', { force: 20 }),
    O(32, 'amulette', { pa: 1 }),
  ];
  assert.deepEqual(ids(lancer(objets, { poids: { force: 1 } }).solutions[0]), [30]);
  const r = lancer(objets, { poids: { force: 1 }, contraintes: [{ stat: 'pa', min: 8 }] });
  assert.deepEqual(ids(r.solutions[0]), [31, 32], 'le chapeau 30 exige PA < 8');
});

test('contraintes impossibles → pas de solution', () => {
  const r = lancer([O(1, 'chapeau', { pa: 1 })], { poids: { force: 1 }, contraintes: [{ stat: 'pa', min: 20 }] });
  assert.notEqual(r.statut, 'Optimal');
  assert.equal(r.solutions.length, 0);
});

test('alternatives : solutions différentes, de valeur décroissante', () => {
  const objets = [O(1, 'chapeau', { force: 30 }), O(2, 'chapeau', { intelligence: 25 })];
  const r = lancer(objets, { poids: { force: 1, intelligence: 1 } }, [], { alternatives: 1 });
  assert.equal(r.solutions.length, 2);
  assert.deepEqual(ids(r.solutions[0]), [1]);
  assert.deepEqual(ids(r.solutions[1]), [2]);
  assert.ok(r.solutions[0].valeur >= r.solutions[1].valeur);
});

test('niveau, exclusions et objets imposés', () => {
  const objets = [O(1, 'chapeau', { force: 99 }, { niveau: 150 }), O(2, 'chapeau', { force: 20 }), O(3, 'chapeau', { force: 5 })];
  assert.deepEqual(ids(lancer(objets, { niveau: 100, poids: { force: 1 } }).solutions[0]), [2]);
  assert.deepEqual(ids(lancer(objets, { niveau: 100, poids: { force: 1 }, exclus: [2] }).solutions[0]), [3]);
  assert.deepEqual(ids(lancer(objets, { niveau: 100, poids: { force: 1 }, imposes: [3] }).solutions[0]), [3]);
});

test('jet moyen ou minimum', () => {
  const objets = [O(1, 'chapeau', { force: [10, 30] }), O(2, 'chapeau', { force: 25 })];
  assert.deepEqual(ids(lancer(objets, { poids: { force: 1 }, jet: 'max' }).solutions[0]), [1]);
  assert.deepEqual(ids(lancer(objets, { poids: { force: 1 }, jet: 'moyen' }).solutions[0]), [2]);
});

test('préparation : objets inutiles et dominés écartés', () => {
  const objets = [
    O(1, 'chapeau', { sagesse: 50 }), // inutile pour l'objectif Force
    O(2, 'chapeau', { force: 10 }), // dominé par 3
    O(3, 'chapeau', { force: 20 }),
  ];
  const prep = preparer({ niveau: 200, poids: { force: 1 } }, objets, []);
  assert.deepEqual(prep.candidats.map((o) => o.id), [3]);
  assert.equal(prep.ecartes.inutiles, 1);
  assert.equal(prep.ecartes.domines, 1);
});

test('condition illisible : objet écarté par défaut', () => {
  const objets = [O(1, 'chapeau', { force: 50 }, { conditions: { relation: 'or', children: [{}, {}] } })];
  assert.equal(preparer({ niveau: 200, poids: { force: 1 } }, objets, []).ecartes.conditions, 1);
  assert.equal(preparer({ niveau: 200, poids: { force: 1 }, garderConditionsInconnues: true }, objets, []).candidats.length, 1);
});

test('programme linéaire bien formé', () => {
  const prep = preparer({ niveau: 200, poids: { force: 1, vitalite: 0.2 } }, [O(1, 'chapeau', { force: 10, vitalite: 50 })], []);
  const lp = ecrireLP(prep);
  for (const mot of ['Maximize', 'Subject To', 'Bounds', 'Binary', 'End', 's_force free', 'x1']) assert.ok(lp.includes(mot), mot);
});
