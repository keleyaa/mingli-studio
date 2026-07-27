import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';

const APP_URL = 'http://127.0.0.1:4173';

export const DEFAULT_PROFILE = {
  surname: '李',
  gender: 'neutral',
  birthDate: '2024-05-20',
  birthProvince: '北京市',
  birthHour: '9',
  birthLongitude: '116.4',
  style: 'balanced',
  originalName: '李若曦'
};

export function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

export async function openFreshPage(browser) {
  const context = await browser.newContext({ baseURL: APP_URL });
  const page = await context.newPage();
  return { context, page };
}

export async function seedState(page, profileOverrides = {}) {
  const state = {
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
  await page.addInitScript((value) => {
    localStorage.setItem('mingli-studio-v1', JSON.stringify(value));
  }, state);
}

export async function observeBusyForAnimationFrame(page, testId) {
  return page.evaluate(async (targetTestId) => {
    const main = document.querySelector('main#main-content');
    const target = document.querySelector(`[data-testid="${targetTestId}"]`);
    if (!main || !target) throw new Error(`Missing busy target: ${targetTestId}`);
    if (main.getAttribute('aria-busy') !== 'false') {
      throw new Error(`Busy target ${targetTestId} did not start idle`);
    }
    if ('disabled' in target && target.disabled) {
      throw new Error(`Busy target ${targetTestId} started disabled`);
    }

    let observer;
    const busy = new Promise((resolve) => {
      observer = new MutationObserver(() => {
        if (main.getAttribute('aria-busy') === 'true') resolve();
      });
      observer.observe(main, { attributes: true, attributeFilter: ['aria-busy'] });
    });

    target.click();
    await busy;
    observer?.disconnect();
    return new Promise((resolve) => {
      requestAnimationFrame(() => resolve(main.getAttribute('aria-busy') === 'true'));
    });
  }, testId);
}

export function trackBrowserErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

export async function fillProfile(page, overrides = {}) {
  const profile = { ...DEFAULT_PROFILE, ...overrides };
  const [defaultYear, defaultMonth, defaultDay] = profile.birthDate.split('-');
  const birthYear = profile.birthYear ?? defaultYear;
  const birthMonth = profile.birthMonth ?? defaultMonth;
  const birthDay = profile.birthDay ?? defaultDay;

  await page.locator('input[name="surname"]').fill(profile.surname);
  await page.locator('select[name="gender"]').selectOption(profile.gender);
  await page.locator('select[name="birthYear"]').selectOption(birthYear);
  await page.locator('select[name="birthMonth"]').selectOption(birthMonth);
  await page.locator('select[name="birthDay"]').selectOption(birthDay);
  await page.locator('select[name="birthHour"]').selectOption(profile.birthHour);
  await page.locator('select[name="useTrueSolarTime"]').selectOption(
    String(profile.useTrueSolarTime ?? true)
  );
  await page.locator('select[name="birthProvince"]').selectOption(profile.birthProvince);
  await page.locator('select[name="birthCity"]').selectOption(profile.birthCity ?? '');
  await page.locator('input[name="birthLongitude"]').fill(profile.birthLongitude ?? '');
  await page.locator('select[name="style"]').selectOption(profile.style);
  await page.locator('input[name="generationChar"]').fill(profile.generationChar ?? '');
  await page.locator('input[name="ancestorNames"]').fill(profile.ancestorNames ?? '');
  await page.locator('select[name="count"]').selectOption(String(profile.count ?? 20));
  await page.locator('input[name="originalName"]').fill(profile.originalName);

  return profile;
}

export async function openWorkshop(page, overrides = {}) {
  await page.goto('/');
  await fillProfile(page, overrides);
  await page.getByTestId('submit-profile').click();
  await expect(page).toHaveURL(/#workshop/);
}

export async function readCardName(card) {
  const name = (await card.getAttribute('data-name'))?.trim();
  expect(name).toBeTruthy();
  return name;
}

export async function downloadText(page, testInfo, testId, artifactName) {
  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId(testId).click();
  const download = await downloadPromise;
  const artifactPath = testInfo.outputPath(artifactName);
  await download.saveAs(artifactPath);

  return {
    filename: download.suggestedFilename(),
    text: await readFile(artifactPath, 'utf8')
  };
}
