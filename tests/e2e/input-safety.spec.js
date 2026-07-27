import { expect, test } from '@playwright/test';
import { fillProfile, trackBrowserErrors } from './helpers/app.js';

function legacyZiHourState() {
  const profile = {
    surname: '李',
    gender: 'neutral',
    birthDate: '2024-05-20',
    birthHour: 9,
    useTrueSolarTime: false,
    birthProvince: '',
    birthCity: '',
    birthLongitude: null,
    style: 'balanced',
    generationChar: '',
    count: 20,
    originalName: '李若曦',
    ancestorNames: ''
  };

  return {
    profile,
    favorites: [],
    recent: [{ key: 'legacy-zi-hour', profile: { ...profile, birthHour: 23 }, at: '2026-07-26T00:00:00.000Z' }]
  };
}

test('does not truncate an unsupported surname or persist a failed home submission', async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await page.goto('/');
  await fillProfile(page);
  const before = await page.evaluate(() => localStorage.getItem('mingli-studio-v1'));
  await page.locator('input[name="surname"]').fill('欧阳');

  await expect(page.locator('.insight-panel')).toContainText('暂不支持复姓');
  await expect(page.locator('.insight-panel')).toHaveAttribute('data-preview-phase', 'domain-error');
  await page.getByTestId('submit-profile').click();
  await expect(page).not.toHaveURL(/#workshop/);
  await expect(page.locator('.toast')).toContainText('暂不支持复姓');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('mingli-studio-v1'))).toBe(before);

  expect(errors).toEqual([]);
});

test('blocks the unresolved zi-hour boundary without navigating or persisting the profile', async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await page.goto('/');
  const before = await page.evaluate(() => localStorage.getItem('mingli-studio-v1'));
  await fillProfile(page, { birthHour: '23', useTrueSolarTime: false });

  await expect(page.locator('.insight-panel')).toContainText('子时 23:00-00:59');
  await expect(page.locator('.insight-panel')).toHaveAttribute('data-preview-phase', 'domain-error');
  await page.getByTestId('submit-profile').click();
  await expect(page).not.toHaveURL(/#workshop/);
  await expect(page.locator('.toast')).toContainText('子时 23:00-00:59');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('mingli-studio-v1'))).toBe(before);

  expect(errors).toEqual([]);
});

test('clears a stale comparison when the submitted profile enters the unresolved zi-hour boundary', async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await page.goto('/');
  await fillProfile(page, { useTrueSolarTime: false });
  await page.getByRole('button', { name: '直接对比' }).click();
  await expect(page).toHaveURL(/#compare/);
  await page.getByTestId('manual-compare-names').fill('李清言');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('export-compare')).toBeVisible();

  await page.locator('select[name="birthHour"]').selectOption('23');
  await page.getByTestId('compare-button').click();
  await expect(page.locator('.toast')).toContainText('子时 23:00-00:59');
  await expect(page.getByTestId('compare-output')).toContainText('子时 23:00-00:59');
  await expect(page.getByTestId('export-compare')).toHaveCount(0);
  await expect(page.getByTestId('export-final-advice')).toHaveCount(0);

  await page.evaluate(() => { window.location.hash = '#home'; });
  await expect(page).toHaveURL(/#home/);
  await page.evaluate(() => { window.location.hash = '#compare'; });
  await expect(page).toHaveURL(/#compare/);
  await expect(page.getByTestId('compare-output')).toContainText('填写原名后开始对比。');

  expect(errors).toEqual([]);
});

test('clears a stale comparison when the original name changes to an invalid value', async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await page.goto('/');
  await fillProfile(page, { useTrueSolarTime: false });
  await page.getByRole('button', { name: '直接对比' }).click();
  await expect(page).toHaveURL(/#compare/);
  await page.getByTestId('manual-compare-names').fill('李清言');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('export-compare')).toBeVisible();

  await page.locator('input[name="originalName"]').fill('李清风明');
  await page.getByTestId('compare-button').click();
  await expect(page.locator('.toast')).toContainText('名字最多支持两个字');
  await expect(page.getByTestId('compare-output')).toContainText('名字最多支持两个字');
  await expect(page.getByTestId('export-compare')).toHaveCount(0);
  await expect(page.getByTestId('export-final-advice')).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('clears a stale comparison when home quick compare is blocked at the zi-hour boundary', async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await page.goto('/');
  await fillProfile(page, { useTrueSolarTime: false });
  await page.getByRole('button', { name: '直接对比' }).click();
  await expect(page).toHaveURL(/#compare/);
  await page.getByTestId('manual-compare-names').fill('李清言');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('export-compare')).toBeVisible();

  await page.getByRole('button', { name: '录入' }).click();
  await fillProfile(page, { birthHour: '23', useTrueSolarTime: false });
  await page.getByRole('button', { name: '直接对比' }).click();
  await expect(page).not.toHaveURL(/#compare/);
  await expect(page.locator('.toast')).toContainText('子时 23:00-00:59');

  await page.getByRole('button', { name: '对比', exact: true }).click();
  await expect(page.getByTestId('compare-output')).toContainText('填写原名后开始对比。');
  await expect(page.getByTestId('export-compare')).toHaveCount(0);
  await expect(page.getByTestId('export-final-advice')).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('clears a stale comparison when home submission is blocked at the zi-hour boundary', async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await page.goto('/');
  await fillProfile(page, { useTrueSolarTime: false });
  await page.getByRole('button', { name: '直接对比' }).click();
  await expect(page).toHaveURL(/#compare/);
  await page.getByTestId('manual-compare-names').fill('李清言');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('export-compare')).toBeVisible();

  await page.getByRole('button', { name: '录入' }).click();
  await fillProfile(page, { birthHour: '23', useTrueSolarTime: false });
  await page.getByTestId('submit-profile').click();
  await expect(page).not.toHaveURL(/#workshop/);
  await expect(page.locator('.toast')).toContainText('子时 23:00-00:59');

  await page.getByRole('button', { name: '对比', exact: true }).click();
  await expect(page.getByTestId('compare-output')).toContainText('填写原名后开始对比。');
  await expect(page.getByTestId('export-compare')).toHaveCount(0);
  await expect(page.getByTestId('export-final-advice')).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('clears a stale comparison when a legacy zi-hour recent record is blocked', async ({ page }) => {
  const errors = trackBrowserErrors(page);
  await page.addInitScript((state) => {
    localStorage.setItem('mingli-studio-v1', JSON.stringify(state));
  }, legacyZiHourState());

  await page.goto('/');
  await fillProfile(page, { useTrueSolarTime: false });
  await page.getByRole('button', { name: '直接对比' }).click();
  await expect(page).toHaveURL(/#compare/);
  await page.getByTestId('manual-compare-names').fill('李清言');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('export-compare')).toBeVisible();

  await page.locator('.recent-list button').click();
  await expect(page.locator('.toast')).toContainText('子时 23:00-00:59');
  await expect(page.getByTestId('compare-output')).toContainText('填写原名后开始对比。');
  await expect(page.getByTestId('export-compare')).toHaveCount(0);
  await expect(page.getByTestId('export-final-advice')).toHaveCount(0);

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
  await expect(page.locator('.insight-panel')).toHaveAttribute('data-preview-phase', 'domain-error');
  await page.locator('select[name="useTrueSolarTime"]').selectOption('false');
  await expect(page.getByTestId('bazi-chart')).toContainText('四柱命盘');
  await page.locator('select[name="useTrueSolarTime"]').selectOption('true');
  await page.locator('input[name="birthLongitude"]').fill('116.4');
  await page.locator('select[name="birthProvince"]').selectOption('新疆维吾尔自治区');
  await expect(page.locator('input[name="birthLongitude"]')).toHaveValue('');
  await expect(page.locator('.insight-panel')).toContainText('真太阳时需要');
  await expect(page.locator('.insight-panel')).toHaveAttribute('data-preview-phase', 'domain-error');
  await page.locator('select[name="birthCity"]').selectOption('乌鲁木齐市');
  await page.locator('input[name="birthLongitude"]').fill('87.6');
  await expect(page.getByTestId('bazi-chart')).toContainText('四柱命盘');
  await page.locator('select[name="birthCity"]').selectOption('克拉玛依市');
  await expect(page.locator('input[name="birthLongitude"]')).toHaveValue('');
  await expect(page.locator('.insight-panel')).toContainText('真太阳时需要');
  await expect(page.locator('.insight-panel')).toHaveAttribute('data-preview-phase', 'domain-error');

  expect(errors).toEqual([]);
});
