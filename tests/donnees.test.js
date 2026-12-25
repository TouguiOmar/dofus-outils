import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statDepuisEffet } from '../commun/correspondance.js';
import { analyserConditions } from '../optimiseur/moteur/conditions.js';
import { emplacementDepuisType, typeIgnore } from '../optimiseur/moteur/emplacements.js';
import { calculerTotaux, valeurEffet } from '../optimiseur/moteur/totaux.js';

test('correspondance des effets', () => {
  assert.equal(statDepuisEffet('Vitalité', '251 à 300 Vitalité'), 'vitalite');
  assert.equal(statDepuisEffet('Dommage Air'), 'do_air');
  assert.equal(statDepuisEffet('Résistance Feu', '7 à 10% Résistance Feu'), 'pct_re_feu');
  assert.equal(statDepuisEffet('Résistance Feu', '10 Résistance Feu'), 're_feu');
  assert.equal(statDepuisEffet('Inconnu'), null);
});

test('emplacements', () => {
  assert.equal(emplacementDepuisType('Anneau'), 'anneau');
  assert.equal(emplacementDepuisType('Sac à dos'), 'cape');
  assert.equal(emplacementDepuisType('Trophée'), 'dofus');
  assert.equal(emplacementDepuisType('Épée', true), 'arme');
  assert.equal(emplacementDepuisType('Idole'), null);
  assert.equal(emplacementDepuisType('Muldo'), 'familier');
  assert.equal(emplacementDepuisType('Volkorne'), 'familier');
  assert.equal(emplacementDepuisType('Dragodinde'), 'familier');
  assert.equal(emplacementDepuisType('Compagnon'), null);
  assert.equal(typeIgnore('Compagnon'), true);
  assert.equal(typeIgnore('Bannière de Percepteur'), true);
  assert.equal(typeIgnore('Idole'), false);
});

test('conditions : ET de stats lu, OU et inconnus refusés', () => {
  const et = { relation: 'and', children: [
    { condition: { operator: '<', int_value: 12, element: { name: 'PA' } } },
    { condition: { operator: '>', int_value: 100, element: { name: 'Force' } } },
  ] };
  assert.deepEqual(analyserConditions(et), { etat: 'ok', clauses: [{ stat: 'pa', op: '<', valeur: 12 }, { stat: 'force', op: '>', valeur: 100 }] });
  assert.equal(analyserConditions(null).etat, 'aucune');
  assert.equal(analyserConditions({ relation: 'or', children: [et, et] }).etat, 'non_supportee');
  assert.equal(analyserConditions({ condition: { operator: '<', int_value: 5, element: { name: 'Niveau d\'alignement' } } }).etat, 'non_supportee');
});

test('totaux : objets + bonus de panoplie + base', () => {
  const objets = [
    { id: 1, panoplie: 7, stats: [{ id: 'force', min: 10, max: 20 }] },
    { id: 2, panoplie: 7, stats: [{ id: 'pa', min: 1, max: 1 }] },
  ];
  const panos = new Map([[7, { id: 7, nom: 'P', objets: [1, 2], bonus: { 2: [{ id: 'force', valeur: 15 }] } }]]);
  const { totaux, panopliesActives } = calculerTotaux(objets, panos, { pa: 7 }, 'max');
  assert.equal(totaux.force, 35);
  assert.equal(totaux.pa, 8);
  assert.equal(panopliesActives.length, 1);
  assert.equal(valeurEffet({ min: 10, max: 21 }, 'moyen'), 15);
});
