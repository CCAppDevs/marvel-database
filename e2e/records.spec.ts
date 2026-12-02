import { expect, test } from '@playwright/test';

test('Person page shows the name and a carousel of Movies', async ({ page }) => {
  await page.goto('/people/1');
  await expect(page.getByRole('heading', { level: 1, name: 'Robert Downey Jr.' })).toBeVisible();
  const movies = page.getByRole('region', { name: 'Movies' });
  await expect(movies).toBeVisible();
  await expect(movies.getByRole('link', { name: 'Iron Man', exact: true }).first()).toHaveAttribute('href', '/movies/1');
  await expect(page).toHaveTitle(/Robert Downey Jr\./);
});

test('Character page shows the name and a carousel of Movies', async ({ page }) => {
  await page.goto('/characters/1');
  await expect(page.getByRole('heading', { level: 1, name: 'Iron Man' })).toBeVisible();
  const movies = page.getByRole('region', { name: 'Movies' });
  await expect(movies).toBeVisible();
  await expect(movies.getByRole('link', { name: 'Robert Downey Jr.' }).first()).toHaveAttribute('href', '/people/1');
});

test('carousel arrows page through a row that overflows', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await page.goto('/characters/1');
  const carousel = page.locator('app-carousel').first();
  const next = carousel.getByRole('button', { name: 'Next' });
  await expect(next).toBeEnabled();
  await expect(carousel.getByRole('button', { name: /^Page 1 of/ })).toHaveAttribute('aria-current', 'true');
  await next.click();
  await expect(carousel.getByRole('button', { name: /^Page 2 of/ })).toHaveAttribute('aria-current', 'true');
});

test('an unknown id shows Not found', async ({ page }) => {
  await page.goto('/people/999999');
  await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible();
});
