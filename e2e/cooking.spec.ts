// Cooking mode: from the recipe page through the steps. Reads the live base, writes nothing, and
// asserts no recipe data (the repo is public): it uses the first recipe that has instructions.
import { test, expect, type Page } from '@playwright/test';
import { TEXT } from '../src/components/CookingMode.texts.ts';
import { TEXT as COOK_BUTTON_TEXT } from '../src/components/CookButton.texts.ts';
import { TEXT as INGREDIENTS_TEXT } from '../src/components/Ingredients.texts.ts';
import { TEXT as RATING_STEP_TEXT } from '../src/components/RatingStep.texts.ts';
import { TEXT as STEP_INGREDIENTS_TEXT } from '../src/components/StepIngredients.texts.ts';
import { login } from './login.ts';

/**
 * The first recipe with instructions, so its page links to cooking mode, and with every text in
 * `alsoContaining` on its page.
 */
async function findCookableRecipe(page: Page, alsoContaining: string[] = []) {
  await page.goto('/recipes');
  const ids = await page
    .locator('a[data-recipe-id]')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-recipe-id') ?? ''));
  for (const id of ids) {
    const response = await page.request.get(`/recipes/${id}`);
    const html = await response.text();
    const matches = [`/recipes/${id}/cook`, ...alsoContaining].every((text) => html.includes(text));
    if (matches) return id;
  }
  throw new Error('No recipe with instructions');
}

test('cooking mode steps forward and back and ends at the recipe', async ({ page }) => {
  await login(page);
  const cookable = await findCookableRecipe(page);

  await page.goto(`/recipes/${cookable}`);
  // The launcher island only takes over the link once it is hydrated
  await page.waitForLoadState('networkidle');
  // Cooking mode opens on the recipe page (for the wake lock): the marker survives, no page load
  await page.evaluate(() => Object.assign(window, { samePage: true }));
  await page.getByRole('link', { name: COOK_BUTTON_TEXT.label }).click();
  await expect(page).toHaveURL(/\/cook$/);

  const previous = page.getByRole('button', { name: TEXT.previous });
  await expect(page.getByText(/^Schritt 1 von \d+/)).toBeVisible();
  await expect(previous).toBeDisabled();

  const next = page.getByRole('button', { name: TEXT.next });
  if (await next.isVisible()) {
    await next.click();
    await expect(page.getByText(/^Schritt 2 von \d+/)).toBeVisible();
    await previous.click();
    await expect(page.getByText(/^Schritt 1 von \d+/)).toBeVisible();
  }

  while (await page.getByRole('button', { name: TEXT.next }).isVisible()) {
    await page.getByRole('button', { name: TEXT.next }).click();
  }
  // The last step asks for the rating (and a photo, if the recipe has none) and can be skipped
  await expect(page.getByText(RATING_STEP_TEXT.label)).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: /^Bewertung: / })).toBeVisible();
  const end = page
    .getByRole('link', { name: TEXT.done })
    .or(page.getByRole('link', { name: TEXT.skip }));
  await end.click();
  await expect(page).toHaveURL(new RegExp(`/recipes/${cookable}$`));
  await expect(page.getByRole('link', { name: COOK_BUTTON_TEXT.label })).toBeVisible();
  expect(await page.evaluate(() => 'samePage' in window)).toBe(true);
});

test('the back button closes cooking mode', async ({ page }) => {
  await login(page);
  const cookable = await findCookableRecipe(page);

  await page.goto(`/recipes/${cookable}`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('link', { name: COOK_BUTTON_TEXT.label }).click();
  await expect(page.getByRole('button', { name: TEXT.previous })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/recipes/${cookable}$`));
  await expect(page.getByRole('button', { name: TEXT.previous })).toBeHidden();
  await expect(page.getByRole('link', { name: COOK_BUTTON_TEXT.label })).toBeVisible();
});

test('cooking mode shows the ingredients for the servings chosen on the recipe page', async ({
  page,
}) => {
  await login(page);
  // A recipe with servings has the stepper
  const cookable = await findCookableRecipe(page, [INGREDIENTS_TEXT.moreServings]);

  await page.goto(`/recipes/${cookable}`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: INGREDIENTS_TEXT.moreServings }).click();
  const chosen = await page.locator('[aria-live="polite"] span').first().textContent();
  await page.getByRole('link', { name: COOK_BUTTON_TEXT.label }).click();
  await expect(page).toHaveURL(/\/cook\?servings=/);

  await page.getByRole('button', { name: TEXT.ingredients }).click();
  await expect(
    page.getByRole('heading', { name: `${TEXT.ingredients} · ${chosen} ` }),
  ).toBeVisible();
});

test('cooking mode shows the ingredients a step uses below it', async ({ page }) => {
  await login(page);
  const cookable = await findCookableRecipe(page, [INGREDIENTS_TEXT.moreServings]);
  await page.goto(`/recipes/${cookable}/cook`);
  await page.waitForLoadState('networkidle');

  // Not every step uses ingredients: go on until one does
  const title = page.getByRole('heading', { name: STEP_INGREDIENTS_TEXT.title });
  const next = page.getByRole('button', { name: TEXT.next });
  while (!(await title.isVisible()) && (await next.isVisible())) await next.click();
  await expect(title).toBeVisible();
  // At least one row starts with an amount
  await expect(page.locator('main li').filter({ hasText: /^\D{0,6}[\d¼½¾]/ })).not.toHaveCount(0);

  // A tap on the row ticks it off, and a reload keeps that
  const firstRow = page.locator('main li').first();
  await firstRow.click();
  await expect(firstRow.getByRole('checkbox')).toBeChecked();
  await page.reload();
  await expect(firstRow.getByRole('checkbox')).toBeChecked();
});

test('cooking mode continues at the same step after a reload', async ({ page }) => {
  await login(page);
  const cookable = await findCookableRecipe(page);
  await page.goto(`/recipes/${cookable}/cook`);
  await page.waitForLoadState('networkidle');

  const stepLabel = page.getByRole('heading', { level: 1 });
  await expect(stepLabel).toHaveText(/^Schritt 1 von \d+/);
  const stepCount = Number(/von (\d+)/.exec((await stepLabel.textContent()) ?? '')?.[1]);
  test.skip(stepCount < 2, 'The first recipe has a single step');

  await page.getByRole('button', { name: TEXT.next }).click();
  await expect(stepLabel).toHaveText(/^Schritt 2 von/);
  await page.reload();
  await expect(stepLabel).toHaveText(/^Schritt 2 von/);
});

test('with the phone held sideways, a step and its ingredients sit side by side', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await login(page);
  const cookable = await findCookableRecipe(page, [INGREDIENTS_TEXT.moreServings]);
  await page.goto(`/recipes/${cookable}/cook`);
  await page.waitForLoadState('networkidle');

  const title = page.getByRole('heading', { name: STEP_INGREDIENTS_TEXT.title });
  const next = page.getByRole('button', { name: TEXT.next });
  while (!(await title.isVisible()) && (await next.isVisible())) {
    await expect(next).toBeInViewport({ ratio: 1 }); // without scrolling
    await next.click();
  }
  const label = await page.getByRole('heading', { level: 1 }).boundingBox();
  const ingredients = await title.boundingBox();
  expect(ingredients!.x).toBeGreaterThan(label!.x + label!.width - 1);
  expect(Math.abs(ingredients!.y - label!.y)).toBeLessThan(5);
  // Maulti makes room for the ingredients
  await expect(page.locator('main > svg').filter({ visible: true })).toHaveCount(0);
});
