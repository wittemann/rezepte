// The steps of a recipe as one flat list for cooking mode, one card per step.

import type { IngredientLine } from './ingredients.ts';
import type { Method } from './method.ts';
import { matchStepIngredients, type StepIngredient } from './step-ingredients.ts';

export type CookingStep = {
  text: string;
  section?: string; // shown next to the step number: "Schritt 2 von 11 · Teig"
  ingredients: StepIngredient[]; // what the step uses, shown below its text
};

export function cookingSteps(method: Method, ingredients: IngredientLine[]) {
  const steps = method.sections.flatMap((section) =>
    section.steps.map((step) => ({ ...step, section: section.title })),
  );
  const ingredientsByStep = matchStepIngredients(steps, ingredients);
  return steps.map((step, index) => ({ ...step, ingredients: ingredientsByStep[index] }));
}
