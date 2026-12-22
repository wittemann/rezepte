// „Foto hinzufügen“ in the recipe header. The e2e token can only read, so saving always fails: the
// test checks that the page says so and offers another try. This runs the whole path (picker,
// resize in a real browser, action, Airtable) without writing anything. Asserts no recipe data.
import { test, expect } from '@playwright/test';
import { TEXT } from '../src/components/AddPhoto.texts.ts';
import { login } from './login.ts';

test('a photo that cannot be saved brings the button back for another try', async ({ page }) => {
  await login(page);
  await page.goto('/recipes');
  const ids = await page
    .locator('a[data-recipe-id]')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-recipe-id') ?? ''));
  let withoutPhoto: string | undefined;
  for (const id of ids) {
    const html = await (await page.request.get(`/recipes/${id}`)).text();
    if (html.includes(TEXT.add)) {
      withoutPhoto = id;
      break;
    }
  }
  test.skip(!withoutPhoto, 'every recipe has a photo');

  await page.goto(`/recipes/${withoutPhoto}`);
  // The button only works once the island is hydrated
  await page.waitForLoadState('networkidle');
  // Without the request, the failure would be the resize and not the read-only token
  const upload = page.waitForRequest((request) => request.url().includes('/_actions/addPhoto'));
  await page.getByLabel(TEXT.add).setInputFiles('public/icon-192.png');
  await upload;

  await expect(page.getByRole('status').getByText(TEXT.failed)).toBeVisible();
  await expect(page.getByLabel(TEXT.retry)).toBeAttached();
});
