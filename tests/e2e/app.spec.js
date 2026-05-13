import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

test('complete naming workflow stays interactive', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');
  await expect(page.locator('body')).not.toContainText(/Profile|Reading|Workshop|Compare|Saved|Verdict/);
  await page.locator('input[name="surname"]').fill('李');
  await page.locator('select[name="gender"]').selectOption('neutral');
  await page.locator('select[name="birthYear"]').selectOption('2024');
  await page.locator('select[name="birthMonth"]').selectOption('05');
  await page.locator('select[name="birthDay"]').selectOption('20');
  await page.locator('select[name="birthProvince"]').selectOption('北京市');
  await page.locator('select[name="birthHour"]').selectOption('9');
  await page.locator('select[name="style"]').selectOption('balanced');
  await page.locator('input[name="originalName"]').fill('李若曦');
  await expect(page.getByTestId('count-select')).toHaveValue('20');
  await expect(page.getByTestId('bazi-chart')).toContainText('四柱命盘');
  await expect(page.getByTestId('bazi-chart')).toContainText('年柱');
  await expect(page.getByTestId('bazi-chart')).toContainText('日主');
  await expect(page.getByTestId('bazi-chart')).toContainText('上一节');
  await expect(page.getByTestId('bazi-chart')).toContainText('纳音');
  await expect(page.getByTestId('fortune-panel')).toContainText('大运流年');

  await page.getByTestId('submit-profile').click();
  await expect(page).toHaveURL(/#workshop/);
  await expect(page.getByTestId('workshop-count')).toHaveValue('20');
  await expect(page.getByTestId('result-count')).toContainText('共 20 个结果');
  await expect(page.locator('.name-card').first()).toBeVisible();
  await expect(page.locator('.name-card h2').first()).toHaveText('李邦诚');
  await page.getByTestId('workshop-grade').selectOption('top');
  await expect(page.getByTestId('result-count')).toContainText('共 1 个结果');
  await expect(page.locator('.name-card h2').first()).toHaveText('李邦诚');
  await page.getByTestId('workshop-grade').selectOption('all');
  await expect(page.getByTestId('result-count')).toContainText('共 20 个结果');
  await page.getByTestId('workshop-sort').selectOption('shape');
  await expect(page.locator('.name-card h2').first()).toHaveText('李承书');
  await page.getByTestId('workshop-sort').selectOption('overall');
  await expect(page.locator('.name-card h2').first()).toHaveText('李邦诚');
  await page.getByTestId('workshop-need').selectOption('木');
  await expect(page.getByTestId('result-count')).toContainText('共 7 个结果');
  await expect(page.locator('.name-card h2').first()).toHaveText('李康源');
  await page.getByTestId('workshop-length').selectOption('single');
  await expect(page.getByTestId('result-count')).toContainText('共 0 个结果');
  await expect(page.locator('.empty.panel')).toContainText('当前没有可展示的名字');
  await page.getByTestId('workshop-length').selectOption('all');
  await page.getByTestId('workshop-need').selectOption('all');
  await expect(page.getByTestId('result-count')).toContainText('共 20 个结果');
  await expect(page.locator('.name-card').first().getByTestId('wuge')).toContainText('总格');
  await expect(page.locator('.name-card').first().getByTestId('wuge')).toContainText('三才');
  await expect(page.locator('.name-card').first().getByTestId('assessment')).toContainText('专业研判');

  const batchNames = [
    await page.locator('.name-card h2').nth(0).innerText(),
    await page.locator('.name-card h2').nth(1).innerText()
  ];
  await page.locator('.name-card').nth(0).getByLabel('加入对比').check();
  await page.locator('.name-card').nth(1).getByLabel('加入对比').check();
  await expect(page.getByTestId('compare-selected')).toContainText('对比已选 2');
  await page.getByTestId('compare-selected').click();
  await expect(page).toHaveURL(/#compare/);
  await expect(page.getByTestId('selected-compare')).toContainText(batchNames[0]);
  await expect(page.getByTestId('selected-compare')).toContainText(batchNames[1]);
  await page.getByTestId('compare-preference').selectOption('business');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('compare-ranking')).toContainText(batchNames[0]);
  await expect(page.getByTestId('compare-output')).toContainText(batchNames[0]);
  await expect(page.getByTestId('compare-output')).toContainText(batchNames[1]);
  await expect(page.getByTestId('compare-summary')).toContainText('决策总结');
  await expect(page.getByTestId('compare-summary')).toContainText('场景建议');
  await expect(page.getByTestId('compare-summary')).toContainText('偏商务正式');
  await expect(page.getByTestId('final-advice-board')).toContainText('首选');
  await expect(page.getByTestId('final-advice-board')).toContainText('次选');
  await page.getByRole('button', { name: '工作台' }).click();

  const candidateName = await page.locator('.name-card h2').first().innerText();
  await page.locator('.name-card').first().getByRole('button', { name: '拿去对比' }).click();
  await expect(page).toHaveURL(/#compare/);
  await expect(page.getByTestId('selected-compare')).toContainText(candidateName);
  await expect(page.locator('input[name="originalName"]')).toHaveValue('李若曦');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('compare-output')).toContainText('用户原名');
  await expect(page.getByTestId('compare-output')).toContainText('当前推荐名');
  await expect(page.getByTestId('compare-output')).toContainText('李若曦');
  await expect(page.getByTestId('compare-output')).toContainText(candidateName);
  await expect(page.getByTestId('compare-output')).toContainText('适用建议');
  await expect(page.getByTestId('compare-output')).not.toContainText('推荐替代');
  await expect(page.getByTestId('compare-summary')).toContainText('综合最强');
  const compareDownloadPromise = page.waitForEvent('download');
  await page.getByTestId('export-compare').click();
  const compareDownload = await compareDownloadPromise;
  expect(compareDownload.suggestedFilename()).toContain('李-2024-05-20-对比报告.txt');
  const comparePath = join(tmpdir(), `mingli-compare-${Date.now()}.txt`);
  await compareDownload.saveAs(comparePath);
  const compareText = await readFile(comparePath, 'utf8');
  expect(compareText).toContain('明理起名工作台对比报告');
  expect(compareText).toContain('用户原名');
  expect(compareText).toContain(candidateName);
  expect(compareText).toContain('决策偏好：偏商务正式');
  expect(compareText).toContain('日常使用');
  const finalAdvicePromise = page.waitForEvent('download');
  await page.getByTestId('export-final-advice').click();
  const finalAdviceDownload = await finalAdvicePromise;
  expect(finalAdviceDownload.suggestedFilename()).toContain('李-2024-05-20-最终建议单.txt');
  const finalAdvicePath = join(tmpdir(), `mingli-final-${Date.now()}.txt`);
  await finalAdviceDownload.saveAs(finalAdvicePath);
  const finalAdviceText = await readFile(finalAdvicePath, 'utf8');
  expect(finalAdviceText).toContain('明理起名工作台最终建议单');
  expect(finalAdviceText).toContain('决策偏好：偏商务正式');
  expect(finalAdviceText).toContain('商务气质');
  expect(finalAdviceText).toContain('首选');
  expect(finalAdviceText).toContain('保留观察');
  await expect(page.getByTestId('compare-alternatives')).toContainText('推荐替代');
  await expect(page.getByTestId('compare-alternatives').locator('.name-card').first()).toBeVisible();

  await page.getByTestId('manual-compare-names').fill('李建华、李明远');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('compare-ranking')).toContainText('李建华');
  await expect(page.getByTestId('compare-output')).toContainText('李明远');

  await page.getByRole('button', { name: '工作台' }).click();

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
  await page.getByTestId('generate').click();
  await expect(page.locator('.toast')).toBeVisible();
  await expect(page.locator('.toast')).toBeHidden({ timeout: 4000 });
  await expect(searchInput).toHaveValue('');
  await expect(page.getByTestId('result-count')).toContainText('共 20 个结果');
  await expect(page.locator('.name-card').first()).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('export-visible').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain('李-2024-05-20-候选名.txt');
  const exportPath = join(tmpdir(), `mingli-export-${Date.now()}.txt`);
  await download.saveAs(exportPath);
  const exportText = await readFile(exportPath, 'utf8');
  expect(exportText).toContain('明理起名工作台候选导出');
  expect(exportText).toContain('李邦诚');

  await page.getByTestId('shortlist-visible').click();
  await expect(page.getByTestId('compare-selected')).toContainText('对比已选 6');

  await page.locator('.name-card').first().getByRole('button', { name: '收藏' }).click();
  await page.getByRole('button', { name: /收藏 1/ }).click();
  await expect(page.locator('.name-card').first()).toBeVisible();

  await page.getByRole('button', { name: '对比' }).click();
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('compare-alternatives')).toContainText('推荐替代');
  await expect(page.getByTestId('compare-alternatives').locator('.name-card').first()).toBeVisible();

  await page.getByRole('button', { name: '清除' }).click();
  await expect(page.locator('.side-block')).toContainText('暂无记录');
  expect(errors).toEqual([]);
});

test('manual external names can be compared directly', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');
  await page.locator('input[name="surname"]').fill('李');
  await page.locator('select[name="birthYear"]').selectOption('2024');
  await page.locator('select[name="birthMonth"]').selectOption('05');
  await page.locator('select[name="birthDay"]').selectOption('20');
  await page.locator('select[name="birthProvince"]').selectOption('北京市');
  await page.locator('select[name="birthHour"]').selectOption('9');
  await page.locator('input[name="originalName"]').fill('李若曦');
  await page.getByRole('button', { name: '直接对比' }).click();
  await expect(page).toHaveURL(/#compare/);
  await expect(page.locator('input[name="originalName"]')).toHaveValue('李若曦');

  await page.getByTestId('manual-compare-names').fill('李建华\n李俊玗(玙)');
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('compare-ranking')).toContainText('李建华');
  await expect(page.getByTestId('compare-output')).toContainText('李若曦');
  await expect(page.getByTestId('compare-output')).toContainText('李俊玗');
  await expect(page.getByTestId('compare-output')).toContainText('李俊玙');
  expect(errors).toEqual([]);
});

test('birth date selects clamp day counts by month and leap year', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[name="surname"]').fill('李');
  await page.locator('select[name="birthYear"]').selectOption('2024');
  await page.locator('select[name="birthMonth"]').selectOption('02');
  await page.locator('select[name="birthDay"]').selectOption('29');
  await expect(page.locator('select[name="birthDay"]')).toHaveValue('29');

  await page.locator('select[name="birthYear"]').selectOption('2023');
  await expect(page.locator('select[name="birthDay"]')).toHaveValue('28');
  await expect(page.locator('select[name="birthDay"]')).not.toContainText('29日');

  await page.locator('select[name="birthMonth"]').selectOption('04');
  await expect(page.locator('select[name="birthDay"]')).not.toContainText('31日');
});
