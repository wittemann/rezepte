import { describe, expect, it } from 'vitest';
import { cookingSteps } from './cooking-steps.ts';
import { parseIngredients } from './ingredients.ts';
import { parseMethod } from './method.ts';

describe('cookingSteps', () => {
  it('flattens the sections and tags each step with its section', () => {
    const method = parseMethod('1. Vorbereiten.\nTeig:\n2. Kneten.\n3. 10 Minuten ruhen lassen.');
    expect(cookingSteps(method, [])).toEqual([
      { text: 'Vorbereiten.', section: undefined, ingredients: [] },
      { text: 'Kneten.', section: 'Teig', ingredients: [] },
      { text: '10 Minuten ruhen lassen.', section: 'Teig', ingredients: [] },
    ]);
  });

  it('adds the ingredients each step uses', () => {
    const ingredients = parseIngredients('200 g Mehl\n2 Eier');
    const steps = cookingSteps(parseMethod('1. Mehl sieben.\n2. Eier zugeben.'), ingredients);
    expect(steps.map((step) => step.ingredients)).toEqual([
      [{ item: ingredients[0] }],
      [{ item: ingredients[1] }],
    ]);
  });

  it('is empty without steps', () => {
    expect(cookingSteps(parseMethod(''), [])).toEqual([]);
  });
});
