import { expect, test } from '@playwright/test';
import { trackBrowserErrors } from './helpers/app.js';

async function assertLeapSecondMonthClampsDay(page) {
  await page.locator('select[name="birthYear"]').selectOption('2023');
  await page.locator('select[name="birthMonth"]').selectOption('02');
  await page.locator('select[name="birthDay"]').selectOption('30');
  await expect(page.locator('select[name="birthDay"]')).toHaveValue('30');
  await expect(page.locator('select[name="birthMonth"] option[value="L02"]')).toHaveCount(1);
  await page.locator('select[name="birthMonth"]').selectOption('L02');
  await expect(page.locator('select[name="birthDay"]')).toHaveValue('29');
}

test('HomeView clamps a selected day when switching to leap second month', async ({ page }) => {
  const errors = trackBrowserErrors(page);
  await page.goto('/');
  await assertLeapSecondMonthClampsDay(page);
  expect(errors).toEqual([]);
});

test('CompareView clamps a selected day when switching to leap second month', async ({ page }) => {
  const errors = trackBrowserErrors(page);
  await page.goto('/#compare');
  await assertLeapSecondMonthClampsDay(page);
  expect(errors).toEqual([]);
});
