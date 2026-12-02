import { expect, test } from '@playwright/test';

test('home page shows the API health result through the dev proxy', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Marvel Database' })).toBeVisible();
  await expect(page.getByTestId('health')).toContainText(/API ok: \d+ people, \d+ movies/);
});
