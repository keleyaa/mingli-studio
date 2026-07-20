import { expect, test } from '@playwright/test';
import { trackBrowserErrors } from './helpers/app.js';

test('skip link preserves the active view and moves focus to main content', async ({ page }) => {
  const errors = trackBrowserErrors(page);
  await page.goto('/#workshop');
  const main = page.locator('main#main-content');

  await expect(page.getByRole('heading', { name: '李姓候选' })).toBeVisible();
  const skipLink = page.getByRole('link', { name: '跳到主要内容' });
  await skipLink.focus();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/#main-content$/);
  await expect(page.getByRole('heading', { name: '李姓候选' })).toBeVisible();
  await expect(main).toBeFocused();
  expect(errors).toEqual([]);
});
