import { expect, test } from '@playwright/test';
import { fillProfile, trackBrowserErrors } from './helpers/app.js';

test('does not truncate an unsupported surname or persist a failed home submission', async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await page.goto('/');
  await fillProfile(page);
  const before = await page.evaluate(() => localStorage.getItem('mingli-studio-v1'));
  await page.locator('input[name="surname"]').fill('欧阳');

  await expect(page.locator('.insight-panel')).toContainText('暂不支持复姓');
  await page.getByTestId('submit-profile').click();
  await expect(page).not.toHaveURL(/#workshop/);
  await expect(page.locator('.toast')).toContainText('暂不支持复姓');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('mingli-studio-v1'))).toBe(before);

  expect(errors).toEqual([]);
});

test('shows a safe partial result for an unknown birth time and blocks navigation', async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await page.goto('/');
  await fillProfile(page, { birthHour: 'unknown' });

  await expect(page.getByTestId('bazi-chart')).toContainText('可确认柱信息');
  await expect(page.getByTestId('bazi-chart')).toContainText('时柱不可用');
  await expect(page.getByTestId('bazi-chart')).toContainText('年柱、月柱、日柱不可用');
  await expect(page.getByTestId('bazi-chart')).not.toContainText('大运流年');
  await expect(page.getByTestId('bazi-chart')).not.toContainText('核心神煞');
  await page.getByTestId('submit-profile').click();
  await expect(page).not.toHaveURL(/#workshop/);
  await expect(page.locator('.toast')).toContainText('出生时刻未知');

  expect(errors).toEqual([]);
});

test('marks a solar-term boundary month unavailable when birth time is unknown', async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await page.goto('/');
  await fillProfile(page, {
    birthDate: '2024-01-25',
    birthHour: 'unknown',
    useTrueSolarTime: false
  });

  await expect(page.getByTestId('bazi-chart')).toContainText('可确认柱信息');
  await expect(page.getByTestId('bazi-chart')).toContainText('月柱不可用');
  await expect(page.getByTestId('bazi-chart')).not.toContainText('丙寅');
  await expect(page.getByTestId('bazi-chart')).not.toContainText('丁卯');

  expect(errors).toEqual([]);
});

test('requires an explicit longitude for true solar time and clears it when location changes', async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await page.goto('/');
  await fillProfile(page, { birthLongitude: '' });

  await expect(page.locator('.insight-panel')).toContainText('真太阳时需要');
  await page.locator('select[name="useTrueSolarTime"]').selectOption('false');
  await expect(page.getByTestId('bazi-chart')).toContainText('四柱命盘');
  await page.locator('select[name="useTrueSolarTime"]').selectOption('true');
  await page.locator('input[name="birthLongitude"]').fill('116.4');
  await page.locator('select[name="birthProvince"]').selectOption('新疆维吾尔自治区');
  await expect(page.locator('input[name="birthLongitude"]')).toHaveValue('');
  await page.locator('select[name="birthCity"]').selectOption('乌鲁木齐市');
  await page.locator('input[name="birthLongitude"]').fill('87.6');
  await expect(page.getByTestId('bazi-chart')).toContainText('四柱命盘');

  expect(errors).toEqual([]);
});
