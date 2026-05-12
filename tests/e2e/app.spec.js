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
  await page.locator('input[name="birthDate"]').fill('2024-05-20');
  await page.locator('select[name="birthHour"]').selectOption('9');
  await page.locator('select[name="style"]').selectOption('balanced');
  await page.locator('input[name="originalName"]').fill('李若曦');
  await expect(page.getByTestId('count-select')).toHaveValue('20');
  await expect(page.getByTestId('bazi-chart')).toContainText('四柱命盘');
  await expect(page.getByTestId('bazi-chart')).toContainText('年柱');
  await expect(page.getByTestId('bazi-chart')).toContainText('日主');

  await page.getByTestId('submit-profile').click();
  await expect(page).toHaveURL(/#workshop/);
  await expect(page.getByTestId('workshop-count')).toHaveValue('20');
  await expect(page.getByTestId('result-count')).toContainText('共 20 个结果');
  await expect(page.locator('.name-card').first()).toBeVisible();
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
  await page.getByTestId('compare-button').click();
  await expect(page.getByTestId('compare-ranking')).toContainText(batchNames[0]);
  await expect(page.getByTestId('compare-output')).toContainText(batchNames[0]);
  await expect(page.getByTestId('compare-output')).toContainText(batchNames[1]);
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
  await page.locator('input[name="birthDate"]').fill('2024-05-20');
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
