import { expect, test } from '@playwright/test';
import {
  createDeferred,
  fillProfile,
  observeBusyForAnimationFrame,
  openFreshPage,
  seedState
} from './helpers/app.js';
import {
  bundleAssets,
  resourceWasRequested,
  routeFirstFailure,
  trackAssetRequests
} from './helpers/bundle.js';

const HEAVY_ASSETS = [bundleAssets.namingData, bundleAssets.strokes].filter(Boolean);

function assetPath(fileName) {
  return fileName ? new URL(fileName, 'http://bundle.invalid/').pathname : null;
}

function requestWasTracked(requests, fileName) {
  return Boolean(fileName) && requests.has(assetPath(fileName));
}

function expectNotTracked(requests, fileNames) {
  for (const fileName of fileNames.filter(Boolean)) {
    expect(requestWasTracked(requests, fileName), `${fileName} should not be requested`).toBe(false);
  }
}

async function expectResourceRequested(page, fileName) {
  await expect.poll(() => resourceWasRequested(page, fileName)).toBe(true);
}

async function expectResourceNotRequested(page, fileName) {
  expect(await resourceWasRequested(page, fileName)).toBe(false);
}

async function routeDeferredAsset(page, fileName, handler) {
  const expectedPath = assetPath(fileName);
  await page.route((url) => url.pathname === expectedPath, handler, { times: 1 });
}

async function reloadViaCommand(page, requests, testId) {
  requests.clear();
  const navigated = page.waitForEvent(
    'framenavigated',
    (frame) => frame === page.mainFrame()
  );
  await page.getByTestId(testId).click();
  await navigated;
  await page.waitForLoadState('networkidle');
}

async function readPersistedState(page) {
  return page.evaluate(() => localStorage.getItem('mingli-studio-v1'));
}

test('resolves performance assets from the current production artifact', () => {
  expect(bundleAssets.analysisRuntime).toMatch(/^assets\/.+\.js$/);
  expect(bundleAssets.namingRuntime).toMatch(/^assets\/.+\.js$/);
  expect(bundleAssets.namingData).toMatch(/^assets\/.+\.js$/);
  expect(bundleAssets.strokes === null || /^assets\/.+\.js$/.test(bundleAssets.strokes)).toBe(true);
});

test('loads preview and naming assets only at their exact interaction stages', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  const requests = await trackAssetRequests(page);

  try {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('select[name="birthMonth"]')).toBeEnabled();
    await page.waitForTimeout(400);

    await expect(page.getByTestId('analysis-preview')).toHaveAttribute('data-preview-phase', 'idle');
    expectNotTracked(requests, [
      bundleAssets.analysisRuntime,
      bundleAssets.namingRuntime,
      ...HEAVY_ASSETS
    ]);

    await fillProfile(page);
    await expect(page.getByTestId('bazi-chart')).toBeVisible();
    await expectResourceRequested(page, bundleAssets.analysisRuntime);
    expectNotTracked(requests, [bundleAssets.namingRuntime, ...HEAVY_ASSETS]);
    await expectResourceNotRequested(page, bundleAssets.namingData);

    requests.clear();
    await page.locator('select[name="style"]').selectOption('classic');
    await page.getByTestId('count-select').selectOption('40');
    await page.waitForTimeout(400);
    await expect(page.getByTestId('analysis-preview')).toHaveAttribute('data-preview-phase', 'ready');
    expectNotTracked(requests, [bundleAssets.analysisRuntime, bundleAssets.namingRuntime, ...HEAVY_ASSETS]);

    await page.getByTestId('submit-profile').click();
    await expect(page).toHaveURL(/#workshop/);
    await expect(page.getByTestId('result-count')).toContainText('共 40 个结果');
    await expectResourceRequested(page, bundleAssets.namingRuntime);
    await expectResourceRequested(page, bundleAssets.namingData);
  } finally {
    await context.close();
  }
});

test('keeps naming data out of the homepage quick-compare transition', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  const requests = await trackAssetRequests(page);

  try {
    await page.goto('/', { waitUntil: 'networkidle' });
    await fillProfile(page);
    await expect(page.getByTestId('bazi-chart')).toBeVisible();
    await expectResourceRequested(page, bundleAssets.analysisRuntime);
    expectNotTracked(requests, HEAVY_ASSETS);

    await page.getByTestId('quick-compare').click();
    await expect(page).toHaveURL(/#compare/);
    expectNotTracked(requests, [bundleAssets.namingRuntime, ...HEAVY_ASSETS]);
    await expectResourceNotRequested(page, bundleAssets.namingData);

    await page.getByTestId('manual-compare-names').fill('李清言');
    await page.getByTestId('compare-button').click();
    await expect(page.getByTestId('export-compare')).toBeVisible();
    await expectResourceRequested(page, bundleAssets.namingRuntime);
    await expectResourceRequested(page, bundleAssets.namingData);
  } finally {
    await context.close();
  }
});

test('recovers an analysis runtime failure only through a new document', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  const requests = await trackAssetRequests(page);
  await routeFirstFailure(page, bundleAssets.analysisRuntime);

  try {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    expectNotTracked(requests, [bundleAssets.analysisRuntime, ...HEAVY_ASSETS]);

    await fillProfile(page);
    await expect(page.getByTestId('analysis-preview')).toHaveAttribute('data-preview-phase', 'load-error');
    await expect(page.getByTestId('reload-runtime')).toBeVisible();
    await expect(page.getByTestId('quick-compare')).toBeDisabled();
    await expect(page.getByTestId('submit-profile')).toBeEnabled();
    expect(requestWasTracked(requests, bundleAssets.analysisRuntime)).toBe(true);

    requests.clear();
    await page.locator('input[name="surname"]').fill('王');
    await page.waitForTimeout(400);
    await expect(page.getByTestId('analysis-preview')).toHaveAttribute('data-preview-phase', 'load-error');
    expectNotTracked(requests, [bundleAssets.analysisRuntime, ...HEAVY_ASSETS]);

    await reloadViaCommand(page, requests, 'reload-runtime');
    await page.waitForTimeout(400);
    await expect(page.getByTestId('analysis-preview')).toHaveAttribute('data-preview-phase', 'idle');
    await expect(page.locator('select[name="birthMonth"]')).toBeEnabled();
    expectNotTracked(requests, [bundleAssets.analysisRuntime, ...HEAVY_ASSETS]);
    await expectResourceNotRequested(page, bundleAssets.analysisRuntime);
    await expectResourceNotRequested(page, bundleAssets.namingData);

    await fillProfile(page, { surname: '王' });
    await expect(page.getByTestId('bazi-chart')).toBeVisible();
    await expectResourceRequested(page, bundleAssets.analysisRuntime);
    await expectResourceNotRequested(page, bundleAssets.namingData);
  } finally {
    await context.close();
  }
});

test('recovers a naming runtime failure without blocking analysis', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  const requests = await trackAssetRequests(page);
  await routeFirstFailure(page, bundleAssets.namingRuntime);

  try {
    await page.goto('/', { waitUntil: 'networkidle' });
    await fillProfile(page);
    await expect(page.getByTestId('bazi-chart')).toBeVisible();
    const persistedBefore = await readPersistedState(page);
    const chartBefore = await page.getByTestId('bazi-chart').innerText();

    await page.getByTestId('submit-profile').click();
    await expect(page).not.toHaveURL(/#workshop/);
    await expect(page.getByTestId('reload-naming-runtime')).toBeVisible();
    await expect(page.getByTestId('submit-profile')).toBeDisabled();
    await expect(page.getByTestId('quick-compare')).toBeEnabled();
    await expect(page.locator('main#main-content')).toHaveAttribute('aria-busy', 'false');
    await expect.poll(() => readPersistedState(page)).toBe(persistedBefore);

    requests.clear();
    await page.locator('select[name="birthHour"]').selectOption('15');
    await expect(page.getByTestId('analysis-preview')).toHaveAttribute('data-preview-phase', 'ready');
    await expect.poll(() => page.getByTestId('bazi-chart').innerText()).not.toBe(chartBefore);
    expectNotTracked(requests, [bundleAssets.namingRuntime, bundleAssets.namingData]);

    await page.getByRole('button', { name: '工作台', exact: true }).click();
    await expect(page.getByTestId('result-count')).toContainText('共 0 个结果');
    await expect(page.getByTestId('generate')).toBeDisabled();
    await expect(page.getByTestId('reload-naming-runtime')).toBeVisible();

    await page.getByRole('button', { name: '对比', exact: true }).click();
    await expect(page.getByTestId('compare-button')).toBeDisabled();
    await expect(page.getByTestId('reload-naming-runtime')).toBeVisible();

    await page.getByRole('button', { name: '录入', exact: true }).click();
    await expect(page.getByTestId('submit-profile')).toBeDisabled();
    await expect(page.getByTestId('reload-naming-runtime')).toBeVisible();
    expectNotTracked(requests, [bundleAssets.namingRuntime, bundleAssets.namingData]);

    await reloadViaCommand(page, requests, 'reload-naming-runtime');
    await page.waitForTimeout(400);
    await expect(page.getByTestId('analysis-preview')).toHaveAttribute('data-preview-phase', 'idle');
    expectNotTracked(requests, [
      bundleAssets.analysisRuntime,
      bundleAssets.namingRuntime,
      ...HEAVY_ASSETS
    ]);

    await fillProfile(page);
    await expect(page.getByTestId('bazi-chart')).toBeVisible();
    await page.getByTestId('submit-profile').click();
    await expect(page).toHaveURL(/#workshop/);
    await expect(page.getByTestId('result-count')).toContainText('共 20 个结果');
    await expectResourceRequested(page, bundleAssets.namingRuntime);
    await expectResourceRequested(page, bundleAssets.namingData);
  } finally {
    await context.close();
  }
});

test('ignores a naming result that arrives after sidebar navigation', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  await trackAssetRequests(page);
  const requestStarted = createDeferred();
  const requestFinished = createDeferred();
  const releaseRequest = createDeferred();

  page.on('requestfinished', (request) => {
    if (new URL(request.url()).pathname === assetPath(bundleAssets.namingRuntime)) {
      requestFinished.resolve();
    }
  });
  await routeDeferredAsset(page, bundleAssets.namingRuntime, async (route) => {
    requestStarted.resolve();
    await releaseRequest.promise;
    await route.continue();
  });

  try {
    await page.goto('/');
    await fillProfile(page);
    await expect(page.getByTestId('bazi-chart')).toBeVisible();
    const persistedBefore = await readPersistedState(page);

    await page.getByTestId('submit-profile').click();
    await requestStarted.promise;
    await expect(page.getByTestId('submit-profile')).toBeDisabled();
    await expect(page.locator('main#main-content')).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('main#main-content')).toHaveAttribute('inert', '');

    await page.getByRole('button', { name: '对比', exact: true }).click();
    await expect(page).toHaveURL(/#compare/);
    releaseRequest.resolve();

    await requestFinished.promise;
    await expectResourceRequested(page, bundleAssets.namingRuntime);
    await expectResourceRequested(page, bundleAssets.namingData);
    await page.waitForLoadState('networkidle');
    await page.evaluate(async (runtimePath) => {
      await import(runtimePath);
      await new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
    }, assetPath(bundleAssets.namingRuntime));
    await expect(page).toHaveURL(/#compare/);
    await expect.poll(() => readPersistedState(page)).toBe(persistedBefore);

    await page.getByRole('button', { name: '工作台', exact: true }).click();
    await expect(page.getByTestId('result-count')).toContainText('共 0 个结果');
  } finally {
    releaseRequest.resolve();
    await context.close();
  }
});

test('latches a naming failure that arrives after route cancellation', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  const requests = await trackAssetRequests(page);
  const requestStarted = createDeferred();
  const releaseFailure = createDeferred();
  const failureDelivered = createDeferred();

  await routeDeferredAsset(page, bundleAssets.namingRuntime, async (route) => {
    requestStarted.resolve();
    await releaseFailure.promise;
    await route.fulfill({
      status: 503,
      contentType: 'application/javascript',
      headers: { 'cache-control': 'no-store' },
      body: ''
    });
    failureDelivered.resolve();
  });

  try {
    await page.goto('/');
    await fillProfile(page);
    await expect(page.getByTestId('bazi-chart')).toBeVisible();

    await page.getByTestId('submit-profile').click();
    await requestStarted.promise;
    await expect(page.locator('main#main-content')).toHaveAttribute('aria-busy', 'true');
    await page.getByRole('button', { name: /^收藏/ }).click();
    await expect(page).toHaveURL(/#favorites/);

    releaseFailure.resolve();
    await failureDelivered.promise;
    await page.getByRole('button', { name: '录入', exact: true }).click();
    await expect(page.getByTestId('reload-naming-runtime')).toBeVisible();
    await expect(page.getByTestId('submit-profile')).toBeDisabled();
    await expect(page.getByTestId('quick-compare')).toBeEnabled();

    requests.clear();
    await fillProfile(page, { birthHour: '15' });
    await expect(page.getByTestId('bazi-chart')).toBeVisible();
    await expect(page.getByTestId('analysis-preview')).toHaveAttribute('data-preview-phase', 'ready');
    expectNotTracked(requests, [bundleAssets.namingRuntime, bundleAssets.namingData]);

    await page.getByRole('button', { name: '对比', exact: true }).click();
    await expect(page.getByTestId('reload-naming-runtime')).toBeVisible();
    await expect(page.getByTestId('compare-button')).toBeDisabled();
    expectNotTracked(requests, [bundleAssets.namingRuntime, bundleAssets.namingData]);
  } finally {
    releaseFailure.resolve();
    await context.close();
  }
});

test('keeps a workshop count draft visible until deferred generation succeeds', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  const requestStarted = createDeferred();
  const releaseRequest = createDeferred();

  await seedState(page);
  await routeDeferredAsset(page, bundleAssets.namingRuntime, async (route) => {
    requestStarted.resolve();
    await releaseRequest.promise;
    await route.continue();
  });

  try {
    await page.goto('/#workshop');
    await page.getByTestId('workshop-count').selectOption('40');
    await requestStarted.promise;
    await expect(page.getByTestId('workshop-count')).toHaveValue('40');
    await expect(page.getByTestId('workshop-count')).toBeDisabled();
    await expect(page.getByTestId('generate')).toBeDisabled();
    await expect(page.locator('main#main-content')).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('main#main-content')).toHaveAttribute('inert', '');

    releaseRequest.resolve();
    await expect(page.getByTestId('result-count')).toContainText('共 40 个结果');
    await expect(page.getByTestId('workshop-count')).toHaveValue('40');
    await expect(page.locator('main#main-content')).toHaveAttribute('aria-busy', 'false');
  } finally {
    releaseRequest.resolve();
    await context.close();
  }
});

test('rolls a workshop count draft back after a domain failure', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  const requestStarted = createDeferred();
  const releaseRequest = createDeferred();

  await seedState(page, { birthHour: 23, useTrueSolarTime: false });
  await routeDeferredAsset(page, bundleAssets.namingRuntime, async (route) => {
    requestStarted.resolve();
    await releaseRequest.promise;
    await route.continue();
  });

  try {
    await page.goto('/#workshop');
    await page.getByTestId('workshop-count').selectOption('40');
    await requestStarted.promise;
    await expect(page.getByTestId('workshop-count')).toHaveValue('40');
    releaseRequest.resolve();

    await expect(page.locator('.toast')).toContainText('子时 23:00-00:59');
    await expect(page.getByTestId('workshop-count')).toHaveValue('20');
    await expect(page.locator('main#main-content')).toHaveAttribute('aria-busy', 'false');
  } finally {
    releaseRequest.resolve();
    await context.close();
  }
});

test('rolls a workshop draft back and preserves filters after a naming load failure', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  await seedState(page);
  await routeFirstFailure(page, bundleAssets.namingRuntime);

  try {
    await page.goto('/#workshop');
    await page.getByTestId('workshop-count').selectOption('40');

    await expect(page.getByTestId('reload-naming-runtime')).toBeVisible();
    await expect(page.getByTestId('workshop-count')).toHaveValue('20');
    await expect(page.getByTestId('workshop-count')).toBeDisabled();
    await expect(page.getByTestId('generate')).toBeDisabled();
    await expect(page.getByTestId('workshop-sort')).toBeEnabled();
    await expect(page.locator('[data-action="search"]')).toBeEnabled();
    await expect(page.locator('main#main-content')).toHaveAttribute('aria-busy', 'false');
  } finally {
    await context.close();
  }
});

test('keeps deep-link compare inputs local until an exact naming request', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  const requests = await trackAssetRequests(page);
  const requestStarted = createDeferred();
  const releaseRequest = createDeferred();

  await seedState(page);
  await routeDeferredAsset(page, bundleAssets.namingRuntime, async (route) => {
    requestStarted.resolve();
    await releaseRequest.promise;
    await route.continue();
  });

  try {
    await page.goto('/#compare', { waitUntil: 'networkidle' });
    expectNotTracked(requests, [bundleAssets.namingRuntime, ...HEAVY_ASSETS]);
    await expectResourceNotRequested(page, bundleAssets.namingData);

    await page.getByTestId('compare-preference').selectOption('business');
    await page.getByTestId('compare-secondary-preference').selectOption('element');
    await page.getByTestId('compare-preference-mix').fill('80');
    await page.getByTestId('manual-compare-names').fill('李清言');
    expectNotTracked(requests, [bundleAssets.namingRuntime, ...HEAVY_ASSETS]);

    await page.getByTestId('compare-button').click();
    await requestStarted.promise;
    await expect(page.getByTestId('compare-button')).toBeDisabled();
    await expect(page.locator('input[name="originalName"]')).toBeDisabled();
    await expect(page.getByTestId('compare-preference')).toBeDisabled();
    releaseRequest.resolve();

    await expect(page.getByTestId('export-compare')).toBeVisible();
    await expectResourceRequested(page, bundleAssets.namingRuntime);
    await expectResourceRequested(page, bundleAssets.namingData);
  } finally {
    releaseRequest.resolve();
    await context.close();
  }
});

test('keeps a hot-cache generation busy for a paint frame without refetching runtime', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  const requests = await trackAssetRequests(page);
  await seedState(page);

  try {
    await page.goto('/#workshop');
    await page.getByTestId('generate').click();
    await expect(page.getByTestId('result-count')).toContainText('共 20 个结果');
    await expectResourceRequested(page, bundleAssets.namingRuntime);

    requests.clear();
    await expect(page.locator('main#main-content')).toHaveAttribute('aria-busy', 'false');
    await expect(page.getByTestId('generate')).toBeEnabled();
    expect(await observeBusyForAnimationFrame(page, 'generate')).toBe(true);
    await expect(page.locator('main#main-content')).toHaveAttribute('aria-busy', 'false');
    await expect(page.getByTestId('result-count')).toContainText('共 20 个结果');
    expectNotTracked(requests, [bundleAssets.namingRuntime, bundleAssets.namingData]);
  } finally {
    await context.close();
  }
});
