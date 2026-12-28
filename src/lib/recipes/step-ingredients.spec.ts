import { describe, expect, it } from 'vitest';
import { parseIngredients } from './ingredients.ts';
import { matchStepIngredients } from './step-ingredients.ts';

type StepInput = string | { text: string; section?: string };

/** The ingredient lines of each step as written, with share and rest: "1 kg Mehl (0.2, rest)". */
function match(ingredientsText: string, steps: StepInput[]) {
  const matched = matchStepIngredients(
    steps.map((step) => (typeof step === 'string' ? { text: step } : step)),
    parseIngredients(ingredientsText),
  );
  return matched.map((ingredients) =>
    ingredients.map(({ item, share, isRest }) => {
      const notes = [share && String(Number(share.toFixed(2))), isRest && 'rest'].filter(Boolean);
      return notes.length > 0 ? `${item.text} (${notes.join(', ')})` : item.text;
    }),
  );
}

describe('matchStepIngredients', () => {
  it('finds the ingredients named in a step, in the order of the ingredients', () => {
    expect(match('200 g Mehl\n2 Eier\n100 g Butter', ['Butter und Mehl verrühren.'])).toEqual([
      ['200 g Mehl', '100 g Butter'],
    ]);
  });

  it.each([
    ['2 Zwiebeln', 'Zwiebel würfeln.'],
    ['3 Äpfel', 'Den Apfel schälen.'],
    ['500 g Weizenmehl', 'Mehl sieben.'],
    ['2 EL Kakaopulver', 'Kakao zugeben.'],
    ['1 Knoblauchzehe', 'Knoblauch pressen.'],
    ['3 EL Olivenöl', 'Öl erhitzen.'],
    ['4 Eier, getrennt', 'Eiweiß steif schlagen.'],
    ['200 g zerdrückte, reife Bananen', 'Bananen unterrühren.'],
  ])('finds "%s" in „%s“', (ingredient, step) => {
    expect(match(ingredient, [step])).toEqual([[ingredient]]);
  });

  it.each([
    ['1 TL Salz', 'Nudeln in Salzwasser kochen.'],
    ['2 Eier', 'Eine Springform fetten.'],
    ['500 g Mehl', 'Mit etwas Mehl bestäuben.'],
    ['6 EL Öl', 'Pro Runde 3 EL Öl erhitzen.'],
  ])('does not show "%s" for „%s“', (ingredient, step) => {
    expect(match(ingredient, [step])).toEqual([[]]);
  });

  it('shows an ingredient only in the first step that uses it', () => {
    const steps = ['Zwiebeln würfeln.', 'Zwiebeln anbraten.'];
    expect(match('2 Zwiebeln', steps)).toEqual([['2 Zwiebeln'], []]);
  });

  it('shows nothing when no ingredient of the step has an amount', () => {
    expect(match('Salz\nPfeffer', ['Mit Salz und Pfeffer abschmecken.'])).toEqual([[]]);
  });

  describe('parts of an amount', () => {
    it.each([
      ['80 % des Mehls', '0.8', '0.2'],
      ['die Hälfte des Mehls', '0.5', '0.5'],
      ['Ein Drittel des Mehls', '0.33', '0.67'],
      ['2/3 des Mehls', '0.67', '0.33'],
    ])('gives „%s“ its share and the rest to a later step', (part, share, rest) => {
      const steps = [`${part} sieben.`, 'Das restliche Mehl zugeben.'];
      expect(match('1 kg Mehl', steps)).toEqual([
        [`1 kg Mehl (${share})`],
        [`1 kg Mehl (${rest}, rest)`],
      ]);
    });

    it('keeps a rest without share when the part before is not known', () => {
      const steps = ['Hefe mit etwas Milch verrühren.', 'Die restliche Milch zugeben.'];
      expect(match('250 ml Milch', steps)).toEqual([[], ['250 ml Milch (rest)']]);
    });

    it('is the whole amount when one step uses a part and the rest', () => {
      const step = 'Etwas Mehl abnehmen. Das restliche Mehl unterrühren.';
      expect(match('280 g Mehl', [step])).toEqual([['280 g Mehl']]);
      const halves = 'Die Hälfte des Mehls sieben, dann das restliche Mehl zugeben.';
      expect(match('280 g Mehl', [halves])).toEqual([['280 g Mehl']]);
    });

    it('carries a share over „und der“, but not to other ingredients', () => {
      const step = '70 % der Schokolade und der Nüsse mit dem Mehl mischen.';
      expect(match('100 g Schokolade\n50 g Nüsse\n200 g Mehl', [step])).toEqual([
        ['100 g Schokolade (0.7)', '50 g Nüsse (0.7)', '200 g Mehl'],
      ]);
    });
  });

  describe('the same ingredient in several lines', () => {
    const twoGroups = 'Für den Teig:\n100 g Zucker\n200 g Mehl\nFür die Creme:\n50 g Zucker';

    it('uses the section of the step', () => {
      const steps = [{ text: 'Zucker einrühren.', section: 'Creme' }];
      expect(match(twoGroups, steps)).toEqual([['50 g Zucker']]);
    });

    it('uses the group named in the text', () => {
      expect(match(twoGroups, ['Zucker für die Creme sieben.'])).toEqual([['50 g Zucker']]);
    });

    it('uses the group of the other ingredients in the step', () => {
      expect(match(twoGroups, ['Mehl und Zucker mischen.'])).toEqual([
        ['100 g Zucker', '200 g Mehl'],
      ]);
    });

    it('leaves it out when it could be any of them', () => {
      expect(match(twoGroups, ['Zucker abwiegen.'])).toEqual([[]]);
    });

    it('uses the adjective', () => {
      expect(match('100 g Zucker\n80 g brauner Zucker', ['Den braunen Zucker zugeben.'])).toEqual([
        ['80 g brauner Zucker'],
      ]);
    });

    it('uses what the line is for', () => {
      const steps = ['Ei unterrühren.', 'Mit dem Ei bestreichen.'];
      expect(match('1 Ei\n1 Ei zum Bestreichen', steps)).toEqual([
        ['1 Ei'],
        ['1 Ei zum Bestreichen'],
      ]);
    });

    it('takes all of „beide Mehlsorten“', () => {
      expect(match('150 g Mehl\n70 g Roggenmehl', ['Beide Mehlsorten mischen.'])).toEqual([
        ['150 g Mehl', '70 g Roggenmehl'],
      ]);
    });
  });

  describe('„alle Zutaten“', () => {
    const groups =
      'Für den Teig:\n10 g Hefe\n200 g Mehl\nBackpapier\nFür den Guss:\n50 g Puderzucker';

    it('takes everything of a recipe without groups', () => {
      expect(match('200 g Mehl\nSalz', ['Alle Zutaten verrühren.'])).toEqual([
        ['200 g Mehl', 'Salz'],
      ]);
    });

    it('takes what is left of the named group', () => {
      const steps = ['Hefe auflösen.', 'Mit allen übrigen Teigzutaten verkneten.'];
      expect(match(groups, steps)).toEqual([['10 g Hefe'], ['200 g Mehl']]);
    });

    it('takes everything for „Alles“ in the first step, but not later on', () => {
      expect(match('200 g Mehl\n2 Eier', ['Alles vermischen.'])).toEqual([
        ['200 g Mehl', '2 Eier'],
      ]);
      expect(match('200 g Mehl\n2 Eier', ['Mehl sieben.', 'Alles vermischen.'])).toEqual([
        ['200 g Mehl'],
        [],
      ]);
    });

    it('takes nothing when it is not clear which group is meant', () => {
      expect(match(groups, ['Alle Zutaten bereitstellen.'])).toEqual([[]]);
    });
  });
});
