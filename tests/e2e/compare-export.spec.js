import { expect, test } from '@playwright/test';
import {
  downloadText,
  fillProfile,
  openWorkshop,
  readCardName,
  trackBrowserErrors
} from './helpers/app.js';

async function openCompletedManualCompare(page, manualNames = '李清言') {
  await page.goto('/');
  await fillProfile(page);
  await page.getByRole('button', { name: '直接对比' }).click();
  await expect(page).toHaveURL(/#compare/);
  await page.getByTestId('manual-compare-names').fill(manualNames);
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('export-compare')).toBeVisible();
}

async function startOperationWithHeldPaint(page, testId) {
  await page.evaluate(async (targetTestId) => {
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const queuedCallbacks = [];
    let holding = true;

    window.requestAnimationFrame = (callback) => {
      if (!holding) return originalRequestAnimationFrame.call(window, callback);
      queuedCallbacks.push(callback);
      return queuedCallbacks.length;
    };
    window.__releaseHeldOperationPaint = () => {
      holding = false;
      window.requestAnimationFrame = originalRequestAnimationFrame;
      for (const callback of queuedCallbacks.splice(0)) callback(performance.now());
      delete window.__releaseHeldOperationPaint;
    };

    const target = document.querySelector(`[data-testid="${targetTestId}"]`);
    if (!target) throw new Error(`Missing operation target: ${targetTestId}`);
    target.click();
    await Promise.resolve();
  }, testId);
}

async function releaseHeldOperationPaint(page) {
  await page.evaluate(() => window.__releaseHeldOperationPaint?.());
}

test('compares workshop candidates and exports decision artifacts', async ({ page }, testInfo) => {
  const errors = trackBrowserErrors(page);

  await openWorkshop(page);
  const candidateExport = await downloadText(page, testInfo, 'export-visible', 'candidate-names.txt');
  expect(candidateExport.filename).toBe('李-2024-05-20-候选名.txt');
  expect(candidateExport.text).toContain('明理起名工作台候选导出');
  expect(candidateExport.text).toContain('李');
  expect(candidateExport.text).toContain('出生（农历输入）：');
  expect(candidateExport.text).toContain('排盘农历：');
  expect(candidateExport.text).toContain('换算公历：');
  expect(candidateExport.text).toContain('时辰：输入');
  expect(candidateExport.text).toContain('时制：真太阳时');

  const batchNames = [
    await readCardName(page.locator('.name-card').nth(0)),
    await readCardName(page.locator('.name-card').nth(1))
  ];
  await page.locator('.name-card').nth(0).getByLabel('加入对比').check();
  await page.locator('.name-card').nth(1).getByLabel('加入对比').check();
  await expect(page.getByTestId('compare-selected')).toContainText('对比已选 2');
  await page.getByTestId('compare-selected').click();
  await expect(page).toHaveURL(/#compare/);
  await expect(page.getByTestId('selected-compare')).toContainText(batchNames[0]);
  await expect(page.getByTestId('selected-compare')).toContainText(batchNames[1]);
  await page.getByTestId('compare-preference').selectOption('business');
  await page.getByTestId('compare-secondary-preference').selectOption('element');
  await page.getByTestId('compare-preference-mix').fill('80');
  await expect(page.getByTestId('compare-preference-mix-label')).toContainText('主/次 80/20');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('compare-ranking')).toContainText(batchNames[0]);
  await expect(page.getByTestId('compare-output')).toContainText(batchNames[0]);
  await expect(page.getByTestId('compare-output')).toContainText(batchNames[1]);
  await expect(page.getByTestId('compare-summary')).toContainText('决策总结');
  await expect(page.getByTestId('compare-summary')).toContainText('权重口径');
  await expect(page.getByTestId('compare-summary')).toContainText('偏商务正式 + 偏补命局（80/20）');
  await expect(page.getByTestId('final-advice-board')).toContainText('首选');
  await expect(page.getByTestId('final-advice-board')).toContainText('次选');
  await expect(page.getByTestId('final-advice-board')).toContainText('偏好命中');

  await page.getByRole('button', { name: '工作台' }).click();
  const candidateName = await readCardName(page.locator('.name-card').first());
  await page.locator('.name-card').first().getByRole('button', { name: '拿去对比' }).click();
  await expect(page).toHaveURL(/#compare/);
  await expect(page.getByTestId('export-compare')).toHaveCount(0);
  await expect(page.getByTestId('selected-compare')).toContainText(candidateName);
  await expect(page.locator('input[name="originalName"]')).toHaveValue('李若曦');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('compare-output')).toContainText('用户原名');
  await expect(page.getByTestId('compare-output')).toContainText('当前推荐名');
  await expect(page.getByTestId('compare-output')).toContainText('李若曦');
  await expect(page.getByTestId('compare-output')).toContainText(candidateName);
  await expect(page.getByTestId('compare-output')).toContainText('适用建议');
  await expect(page.getByTestId('compare-output')).toContainText('维度差值（相对原名）');
  await expect(page.getByTestId('compare-output')).not.toContainText('推荐替代');
  await expect(page.getByTestId('compare-summary')).toContainText('综合最强');

  const compareReport = await downloadText(page, testInfo, 'export-compare', 'compare-report.txt');
  expect(compareReport.filename).toContain('李-2024-05-20-对比报告.txt');
  expect(compareReport.text).toContain('明理起名工作台对比报告');
  expect(compareReport.text).toContain('用户原名');
  expect(compareReport.text).toContain(candidateName);
  expect(compareReport.text).toContain('维度差值（相对原名）');
  expect(compareReport.text).toContain('适用建议：');
  expect(compareReport.text).toMatch(/当前推荐名：.+\d+分/);
  expect(compareReport.text).toContain('出生（农历输入）：');
  expect(compareReport.text).toContain('排盘农历：');
  expect(compareReport.text).toContain('换算公历：');
  expect(compareReport.text).toContain('时辰：输入');
  expect(compareReport.text).toContain('决策偏好：偏商务正式 + 偏补命局（80/20）');
  expect(compareReport.text).toContain('权重口径：');
  expect(compareReport.text).toContain('时制：真太阳时');
  expect(compareReport.text).not.toContain('日常使用');

  const finalAdvice = await downloadText(page, testInfo, 'export-final-advice', 'final-advice.txt');
  expect(finalAdvice.filename).toContain('李-2024-05-20-最终建议单.txt');
  expect(finalAdvice.text).toContain('明理起名工作台最终建议单');
  expect(finalAdvice.text).toContain('决策偏好：偏商务正式 + 偏补命局（80/20）');
  expect(finalAdvice.text).toContain('出生（农历输入）：');
  expect(finalAdvice.text).toContain('排盘农历：');
  expect(finalAdvice.text).toContain('换算公历：');
  expect(finalAdvice.text).toContain('时辰：输入');
  expect(finalAdvice.text).toContain('权重口径：');
  expect(finalAdvice.text).toContain('时制：真太阳时');
  expect(finalAdvice.text).toContain(candidateName);
  expect(finalAdvice.text).toContain('总建议：');
  expect(finalAdvice.text).not.toContain('商务气质');
  expect(finalAdvice.text).toContain('首选');
  expect(finalAdvice.text).toContain('保留观察');
  await expect(page.getByTestId('compare-alternatives')).toContainText('推荐替代');
  await expect(page.getByTestId('compare-alternatives').locator('.name-card').first()).toBeVisible();

  await page.getByTestId('manual-compare-names').fill('李建华、李明远');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('compare-ranking')).toContainText('李建华');
  await expect(page.getByTestId('compare-output')).toContainText('李明远');

  await page.getByRole('button', { name: '工作台' }).click();
  await page.getByTestId('shortlist-visible').click();
  await expect(page.getByTestId('compare-selected')).toContainText('对比已选 6');
  await page.getByRole('button', { name: '对比', exact: true }).click();
  await expect(page).toHaveURL(/#compare/);
  await expect(page.getByTestId('export-compare')).toHaveCount(0);
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('compare-summary')).toContainText('场景建议');
  await expect(page.getByTestId('compare-alternatives')).toContainText('推荐替代');
  await expect(page.getByTestId('compare-alternatives').locator('.name-card').first()).toBeVisible();

  expect(errors).toEqual([]);
});

test('invalidates calculation inputs immediately while preference-only edits preserve results', async ({ page }) => {
  const errors = trackBrowserErrors(page);
  await openCompletedManualCompare(page);

  await page.getByTestId('compare-preference').selectOption('business');
  await page.getByTestId('compare-secondary-preference').selectOption('element');
  await page.getByTestId('compare-preference-mix').fill('80');
  await expect(page.getByTestId('export-compare')).toBeVisible();
  await expect(page.getByTestId('compare-summary')).toContainText('偏商务正式 + 偏补命局（80/20）');

  await page.locator('input[name="originalName"]').fill('李清雅');
  await expect(page.getByTestId('export-compare')).toHaveCount(0);
  await expect(page.getByTestId('compare-output')).toContainText('填写原名后开始对比。');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('export-compare')).toBeVisible();

  await page.locator('select[name="birthHour"]').selectOption('11');
  await expect(page.getByTestId('export-compare')).toHaveCount(0);
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('export-compare')).toBeVisible();

  await page.getByTestId('manual-compare-names').fill('李明远');
  await expect(page.getByTestId('export-compare')).toHaveCount(0);
  await expect(page.getByTestId('compare-output')).toContainText('填写原名后开始对比。');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('compare-output')).toContainText('李明远');

  expect(errors).toEqual([]);
});

test('disables existing comparison artifacts while a hot-cache recompute is busy', async ({ page }) => {
  const errors = trackBrowserErrors(page);
  await openCompletedManualCompare(page);
  const alternative = page.getByTestId('compare-alternatives').locator('.name-card').first();
  await expect(alternative).toBeVisible();

  await startOperationWithHeldPaint(page, 'compare-button');
  try {
    await expect(page.locator('main#main-content')).toHaveAttribute('aria-busy', 'true');
    await expect(page.getByTestId('compare-button')).toBeDisabled();
    await expect(page.getByTestId('print-report')).toBeDisabled();
    await expect(page.getByTestId('export-compare')).toBeDisabled();
    await expect(page.getByTestId('export-final-advice')).toBeDisabled();
    await expect(alternative.getByLabel('朗读名字')).toBeDisabled();
    await expect(alternative.getByLabel('加入对比')).toBeDisabled();
    await expect(alternative.getByRole('button', { name: '收藏' })).toBeDisabled();
    await expect(alternative.getByRole('button', { name: '拿去对比' })).toBeDisabled();
  } finally {
    await releaseHeldOperationPaint(page);
  }

  await expect(page.getByTestId('export-compare')).toBeEnabled();
  await expect(page.locator('main#main-content')).toHaveAttribute('aria-busy', 'false');
  expect(errors).toEqual([]);
});

test('invalidates results whenever the selected candidate collection changes', async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await openWorkshop(page);
  await page.locator('.name-card').nth(0).getByLabel('加入对比').check();
  await page.locator('.name-card').nth(1).getByLabel('加入对比').check();
  await page.getByTestId('compare-selected').click();
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('export-compare')).toBeVisible();

  await page.getByTestId('selected-compare').getByRole('button', { name: '移除' }).first().click();
  await expect(page.getByTestId('export-compare')).toHaveCount(0);
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('export-compare')).toBeVisible();

  await page.getByRole('button', { name: '工作台', exact: true }).click();
  await page.locator('.name-card input[type="checkbox"]:not(:checked)').first().check();
  await page.getByRole('button', { name: '对比', exact: true }).click();
  await expect(page.getByTestId('export-compare')).toHaveCount(0);
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('export-compare')).toBeVisible();

  await page.getByRole('button', { name: '工作台', exact: true }).click();
  await page.getByTestId('compare-selected').click();
  await expect(page.getByTestId('export-compare')).toHaveCount(0);
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('export-compare')).toBeVisible();

  await page.getByRole('button', { name: '工作台', exact: true }).click();
  await page.getByTestId('shortlist-visible').click();
  await page.getByRole('button', { name: '对比', exact: true }).click();
  await expect(page.getByTestId('export-compare')).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('compares manual external names from the home profile', async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await page.goto('/');
  await fillProfile(page);
  await page.getByRole('button', { name: '直接对比' }).click();
  await expect(page).toHaveURL(/#compare/);
  await expect(page.locator('input[name="originalName"]')).toHaveValue('李若曦');

  await page.getByTestId('manual-compare-names').fill('李建华\n李俊玙');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('compare-ranking')).toContainText('李建华');
  await expect(page.getByTestId('compare-output')).toContainText('李若曦');
  await expect(page.getByTestId('compare-output')).toContainText('李俊玙');

  expect(errors).toEqual([]);
});
