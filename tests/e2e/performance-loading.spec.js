import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { DEFAULT_PROFILE, fillProfile } from './helpers/app.js';

const APP_URL = 'http://127.0.0.1:4173';
const viteConfigSource = await readFile(new URL('../../vite.config.js', import.meta.url), 'utf8');
const hasLegacyDataClassifier = viteConfigSource.includes("id.includes('data.js')");
const ASSET_PATTERNS = {
  data: /^\/assets\/(?:data|naming-data)-[^/]+\.js$/,
  preview: /^\/assets\/preview-runtime-[^/]+\.js$/,
  naming: /^\/assets\/naming-runtime-[^/]+\.js$/
};

function classifyAsset(url) {
  const pathname = new URL(url).pathname;
  return Object.entries(ASSET_PATTERNS).find(([, pattern]) => pattern.test(pathname))?.[0] ?? null;
}

function createDeferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function persistedState(profileOverrides = {}) {
  return {
    profile: {
      ...DEFAULT_PROFILE,
      birthCity: '北京市',
      useTrueSolarTime: false,
      count: 20,
      ...profileOverrides
    },
    favorites: [],
    recent: []
  };
}

async function seedState(page, profileOverrides = {}) {
  await page.addInitScript((state) => {
    localStorage.setItem('mingli-studio-v1', JSON.stringify(state));
  }, persistedState(profileOverrides));
}

async function openFreshPage(browser) {
  const context = await browser.newContext({ baseURL: APP_URL });
  const page = await context.newPage();
  return { context, page };
}

test('loads analysis and naming runtimes only when their behavior is requested', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  const requested = [];
  page.on('request', (request) => {
    const kind = classifyAsset(request.url());
    if (kind) requested.push(kind);
  });

  try {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);

    await expect(page.locator('.insight-panel')).toHaveAttribute('data-preview-phase', 'idle');
    expect(requested).not.toContain('preview');
    expect(requested).not.toContain('naming');

    await fillProfile(page);
    await expect(page.getByTestId('bazi-chart')).toBeVisible();
    expect(requested).toContain('preview');
    expect(requested).not.toContain('naming');

    const previewRequestCount = requested.filter((kind) => kind === 'preview').length;
    await page.locator('select[name="style"]').selectOption('classic');
    await page.getByTestId('count-select').selectOption('40');
    await page.waitForTimeout(400);
    await expect(page.getByTestId('bazi-chart')).toBeVisible();
    expect(requested.filter((kind) => kind === 'preview')).toHaveLength(previewRequestCount);

    await page.getByTestId('submit-profile').click();
    await expect(page).toHaveURL(/#workshop/);
    expect(requested).toContain('naming');
  } finally {
    await context.close();
  }
});

test('keeps heavy naming data behind the explicit generation action', async ({ browser }) => {
  test.skip(hasLegacyDataClassifier, 'Task 9 must correct the legacy data.js substring chunk classifier.');
  const { context, page } = await openFreshPage(browser);
  const requested = [];
  page.on('request', (request) => {
    if (classifyAsset(request.url()) === 'data') requested.push(new URL(request.url()).pathname);
  });

  try {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    expect(requested).toHaveLength(0);

    await fillProfile(page);
    await expect(page.getByTestId('bazi-chart')).toBeVisible();
    expect(requested).toHaveLength(0);

    await page.getByTestId('submit-profile').click();
    await expect(page).toHaveURL(/#workshop/);
    expect(requested.length).toBeGreaterThan(0);
  } finally {
    await context.close();
  }
});

test('latches an analysis runtime load failure behind a reload command', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  await page.route(/\/assets\/preview-runtime-[^/]+\.js(?:\?.*)?$/, async (route) => {
    await route.fulfill({
      status: 503,
      contentType: 'application/javascript',
      headers: { 'cache-control': 'no-store' },
      body: ''
    });
  }, { times: 1 });

  try {
    await page.goto('/');
    await fillProfile(page);

    await expect(page.locator('.insight-panel')).toHaveAttribute('data-preview-phase', 'load-error');
    await expect(page.getByTestId('reload-runtime')).toBeVisible();
    await expect(page.getByTestId('quick-compare')).toBeDisabled();

    await page.locator('input[name="surname"]').fill('王');
    await page.waitForTimeout(400);
    await expect(page.locator('.insight-panel')).toHaveAttribute('data-preview-phase', 'load-error');
    await expect(page.getByTestId('reload-runtime')).toBeVisible();
  } finally {
    await context.close();
  }
});

test('latches a naming runtime load failure without mutating or navigating', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  await page.route(/\/assets\/naming-runtime-[^/]+\.js(?:\?.*)?$/, async (route) => {
    await route.fulfill({
      status: 503,
      contentType: 'application/javascript',
      headers: { 'cache-control': 'no-store' },
      body: ''
    });
  }, { times: 1 });

  try {
    await page.goto('/');
    await fillProfile(page);
    await expect(page.getByTestId('bazi-chart')).toBeVisible();
    const persistedBefore = await page.evaluate(() => localStorage.getItem('mingli-studio-v1'));

    await page.getByTestId('submit-profile').click();
    await expect(page).not.toHaveURL(/#workshop/);
    await expect(page.getByTestId('reload-naming-runtime')).toBeVisible();
    await expect(page.getByTestId('submit-profile')).toBeDisabled();
    await expect(page.locator('main#main-content')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('input[name="surname"]')).toBeEnabled();
    await page.locator('input[name="surname"]').fill('王');
    await expect(page.locator('.insight-panel')).toHaveAttribute('data-preview-phase', 'ready');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('mingli-studio-v1'))).toBe(persistedBefore);
  } finally {
    await context.close();
  }
});

test('keeps the sidebar usable and ignores a naming result that arrives after navigation', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  const requestStarted = createDeferred();
  const requestFinished = createDeferred();
  const releaseRequest = createDeferred();

  page.on('requestfinished', (request) => {
    if (classifyAsset(request.url()) === 'naming') requestFinished.resolve();
  });

  await page.route(/\/assets\/naming-runtime-[^/]+\.js(?:\?.*)?$/, async (route) => {
    requestStarted.resolve();
    await releaseRequest.promise;
    await route.continue();
  }, { times: 1 });

  try {
    await page.goto('/');
    await fillProfile(page);
    await expect(page.getByTestId('bazi-chart')).toBeVisible();
    const persistedBefore = await page.evaluate(() => localStorage.getItem('mingli-studio-v1'));

    await page.getByTestId('submit-profile').click();
    await requestStarted.promise;
    await expect(page.getByTestId('submit-profile')).toBeDisabled();
    await expect(page.locator('main#main-content')).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('main#main-content')).toHaveAttribute('inert', '');

    await page.getByRole('button', { name: '对比', exact: true }).click();
    await expect(page).toHaveURL(/#compare/);
    releaseRequest.resolve();

    await requestFinished.promise;
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    }));
    await expect(page).toHaveURL(/#compare/);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('mingli-studio-v1'))).toBe(persistedBefore);

    await page.getByRole('button', { name: '工作台', exact: true }).click();
    await expect(page.getByTestId('result-count')).toContainText('共 0 个结果');
  } finally {
    releaseRequest.resolve();
    await context.close();
  }
});

test('keeps a workshop count draft visible until a deferred generation succeeds', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  const requestStarted = createDeferred();
  const releaseRequest = createDeferred();

  await seedState(page);
  await page.route(/\/assets\/naming-runtime-[^/]+\.js(?:\?.*)?$/, async (route) => {
    requestStarted.resolve();
    await releaseRequest.promise;
    await route.continue();
  }, { times: 1 });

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
  await page.route(/\/assets\/naming-runtime-[^/]+\.js(?:\?.*)?$/, async (route) => {
    requestStarted.resolve();
    await releaseRequest.promise;
    await route.continue();
  }, { times: 1 });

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

test('rolls a workshop count draft back and keeps existing filters usable after a naming load failure', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  await seedState(page);
  await page.route(/\/assets\/naming-runtime-[^/]+\.js(?:\?.*)?$/, async (route) => {
    await route.fulfill({
      status: 503,
      contentType: 'application/javascript',
      headers: { 'cache-control': 'no-store' },
      body: ''
    });
  }, { times: 1 });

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

test('keeps compare preferences local until an explicit submit requests the naming runtime', async ({ browser }) => {
  const { context, page } = await openFreshPage(browser);
  const requested = [];
  const requestStarted = createDeferred();
  const releaseRequest = createDeferred();

  await seedState(page);
  page.on('request', (request) => {
    const kind = classifyAsset(request.url());
    if (kind) requested.push(kind);
  });
  await page.route(/\/assets\/naming-runtime-[^/]+\.js(?:\?.*)?$/, async (route) => {
    requestStarted.resolve();
    await releaseRequest.promise;
    await route.continue();
  }, { times: 1 });

  try {
    await page.goto('/#compare', { waitUntil: 'networkidle' });
    await page.getByTestId('compare-preference').selectOption('business');
    await page.getByTestId('compare-secondary-preference').selectOption('element');
    await page.getByTestId('compare-preference-mix').fill('80');
    await page.getByTestId('manual-compare-names').fill('李清言');
    expect(requested.filter((kind) => kind === 'naming')).toHaveLength(0);
    if (!hasLegacyDataClassifier) expect(requested.filter((kind) => kind === 'data')).toHaveLength(0);

    await page.getByTestId('compare-button').click();
    await requestStarted.promise;
    await expect(page.getByTestId('compare-button')).toBeDisabled();
    await expect(page.locator('input[name="originalName"]')).toBeDisabled();
    await expect(page.getByTestId('compare-preference')).toBeDisabled();
    releaseRequest.resolve();

    await expect(page.getByTestId('export-compare')).toBeVisible();
    expect(requested).toContain('naming');
    if (!hasLegacyDataClassifier) expect(requested).toContain('data');
  } finally {
    releaseRequest.resolve();
    await context.close();
  }
});
