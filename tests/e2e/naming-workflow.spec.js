import { expect, test } from '@playwright/test';
import { fillProfile, readCardName, trackBrowserErrors } from './helpers/app.js';

test('naming workflow keeps the workshop interactive', async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await page.goto('/');
  await expect(page.locator('body')).not.toContainText(/Profile|Reading|Workshop|Compare|Saved|Verdict/);
  const preview = page.locator('.insight-panel');
  await expect(preview).toHaveAttribute('data-preview-phase', 'idle');
  await expect(preview).toContainText('修改出生资料后查看命局概览');
  await expect(page.getByTestId('bazi-chart')).toHaveCount(0);

  await fillProfile(page);
  await expect(page.getByTestId('count-select')).toHaveValue('20');
  await expect(page.getByTestId('bazi-chart')).toContainText('四柱命盘');
  await expect(page.getByTestId('bazi-chart')).toContainText('年柱');
  await expect(page.getByTestId('bazi-chart')).toContainText('日主');
  await expect(page.getByTestId('bazi-chart')).toContainText('上一节');
  await expect(page.getByTestId('bazi-chart')).toContainText('纳音');
  await expect(page.getByTestId('fortune-panel')).toContainText('大运流年');

  const readyChartText = await page.getByTestId('bazi-chart').innerText();
  await page.locator('select[name="style"]').selectOption('classic');
  await page.getByTestId('count-select').selectOption('40');
  await expect(preview).toHaveAttribute('data-preview-phase', 'ready');
  await expect.poll(() => page.getByTestId('bazi-chart').innerText()).toBe(readyChartText);
  await page.getByTestId('count-select').selectOption('20');

  await page.getByTestId('submit-profile').click();
  await expect(page).toHaveURL(/#workshop/);
  await expect(page.locator('.analysis-strip')).toContainText('真太阳时');
  await expect(page.getByTestId('workshop-count')).toHaveValue('20');
  await expect(page.getByTestId('result-count')).toContainText('共 20 个结果');
  await expect(page.locator('.name-card').first()).toBeVisible();
  const firstOverallName = await readCardName(page.locator('.name-card').first());
  expect(firstOverallName.length).toBeGreaterThan(1);

  await page.getByTestId('workshop-grade').selectOption('top');
  const topCountText = await page.getByTestId('result-count').innerText();
  const topCount = Number(topCountText.match(/共\s*(\d+)\s*个结果/)?.[1] ?? NaN);
  expect(Number.isFinite(topCount)).toBe(true);
  if (topCount > 0) {
    await expect(page.locator('.name-card').first()).toBeVisible();
  } else {
    await expect(page.locator('.empty.panel')).toContainText('当前没有可展示的名字');
  }

  await page.getByTestId('workshop-grade').selectOption('all');
  await expect(page.getByTestId('result-count')).toContainText('共 20 个结果');
  await page.getByTestId('workshop-sort').selectOption('shape');
  await expect(page.locator('.name-card').first()).toBeVisible();
  await page.getByTestId('workshop-sort').selectOption('overall');
  await expect(page.locator('.name-card').first()).toBeVisible();
  await page.getByTestId('workshop-need').selectOption('木');
  await expect(page.getByTestId('result-count')).toContainText('共');
  await expect(page.locator('.name-card').first()).toBeVisible();
  await page.getByTestId('workshop-length').selectOption('single');
  await expect(page.getByTestId('result-count')).toContainText('共 0 个结果');
  await expect(page.locator('.empty.panel')).toContainText('当前没有可展示的名字');
  await page.getByTestId('workshop-length').selectOption('all');
  await page.getByTestId('workshop-need').selectOption('all');
  await expect(page.getByTestId('result-count')).toContainText('共 20 个结果');
  await expect(page.locator('.name-card').first().getByTestId('wuge')).toContainText('总格');
  await expect(page.locator('.name-card').first().getByTestId('wuge')).toContainText('三才');
  await expect(page.locator('.name-card').first().getByTestId('assessment')).toContainText('专业研判');
  await expect(page.locator('.name-card').first()).not.toContainText('[object Object]');
  await expect(page.locator('.name-grid')).not.toContainText(/——见|本义[:：]|省声/);

  const searchInput = page.locator('[data-action="search"]');
  await searchInput.click();
  await searchInput.evaluate((input) => {
    input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    input.value = 'bu';
    input.dispatchEvent(new InputEvent('input', {
      bubbles: true,
      data: 'bu',
      inputType: 'insertCompositionText',
      isComposing: true
    }));
  });
  await expect(searchInput).toBeFocused();
  await expect(searchInput).toHaveValue('bu');
  await expect(page.getByTestId('result-count')).toContainText('共 20 个结果');
  await searchInput.evaluate((input) => {
    input.value = '龘';
    input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '龘' }));
  });
  await expect(searchInput).toBeFocused();
  await expect(searchInput).toHaveValue('龘');
  await expect(page.getByTestId('result-count')).toContainText('共 0 个结果');

  await searchInput.fill('');
  await searchInput.click();
  await page.keyboard.type('不存在的名字');
  await expect(searchInput).toBeFocused();
  await expect(searchInput).toHaveValue('不存在的名字');
  await expect(page.getByTestId('result-count')).toContainText('共 0 个结果');
  await searchInput.fill('');
  await expect(page.getByTestId('result-count')).toContainText('共 20 个结果');
  await expect(page.locator('.name-card').first()).toBeVisible();
  await page.getByTestId('generate').click();
  await expect(page.getByTestId('generate')).toBeDisabled();
  await expect(page.getByTestId('workshop-count')).toBeDisabled();
  await expect(page.getByTestId('workshop-sort')).toBeDisabled();
  await expect(searchInput).toBeDisabled();
  await expect(page.locator('.name-card').first().getByLabel('加入对比')).toBeDisabled();
  await expect(page.locator('.toast')).toBeVisible();
  await expect(page.locator('.toast')).toBeHidden({ timeout: 4000 });
  await expect(page.getByTestId('generate')).toBeEnabled();
  await expect(searchInput).toBeEnabled();
  await expect(searchInput).toHaveValue('');
  await expect(page.getByTestId('result-count')).toContainText('共 20 个结果');
  await expect(page.locator('.name-card').first()).toBeVisible();

  await page.getByTestId('shortlist-visible').click();
  await expect(page.getByTestId('compare-selected')).toContainText('对比已选 6');
  await page.locator('.name-card').first().getByRole('button', { name: '收藏' }).click();
  await page.getByRole('button', { name: /收藏 1/ }).click();
  await expect(page.locator('.name-card').first()).toBeVisible();
  await page.getByRole('button', { name: '清除' }).click();
  await expect(page.locator('.side-block')).toContainText('暂无记录');

  expect(errors).toEqual([]);
});
