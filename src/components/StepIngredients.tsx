// The ingredients a cooking step uses, below its text (design/README.md, "Zutaten pro Schritt").
// Amounts are scaled to the chosen servings; a part of an amount also names the total.
import { formatQuantity, scaleQuantity } from '../lib/recipes/servings.ts';
import type { StepIngredient } from '../lib/recipes/step-ingredients.ts';
import styles from './StepIngredients.module.css';
import { TEXT } from './StepIngredients.texts.ts';

type Props = {
  ingredients: StepIngredient[];
  /** From the recipe's servings to the chosen ones */
  factor: number;
};

export default function StepIngredients({ ingredients, factor }: Props) {
  return (
    <div class={styles.ingredients}>
      <h2 class={styles.title}>{TEXT.title}</h2>
      <ul class={styles.list}>
        {ingredients.map((ingredient) => {
          const { amount, name, note } = rowTexts(ingredient, factor);
          return (
            <li class={styles.item}>
              <span class={styles.amount}>{amount}</span>
              <span class={styles.name}>
                {name}
                {note && <span class={styles.note}> {note}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function rowTexts({ item, share, isRest }: StepIngredient, factor: number) {
  const { quantity } = item;
  if (!quantity) return { name: item.text };
  const name = quantity.rest;
  const total = formatQuantity(scaleQuantity(quantity, factor));
  if (share === undefined && !isRest) return { amount: total, name };
  return {
    // A rest of unknown size has no amount, only the total
    amount: share && formatQuantity(scaleQuantity(quantity, factor * share)),
    name,
    note: isRest ? TEXT.restOf(total) : TEXT.partOf(total),
  };
}
