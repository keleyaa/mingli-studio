import { access, readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import playwrightConfig from '../playwright.config.js';

const rootFile = (path) => new URL(`../${path}`, import.meta.url);
const readRootFile = (path) => readFile(rootFile(path), 'utf8');

describe('release gates', () => {
  it('builds the current source before every E2E run', async () => {
    const pkg = JSON.parse(await readRootFile('package.json'));
    expect(pkg.scripts['test:e2e']).toBe('npm run build && playwright test');
  });

  it('never reuses an unknown preview server', () => {
    expect(playwrightConfig.webServer.reuseExistingServer).toBe(false);
    expect(playwrightConfig.webServer.command).toContain('--strictPort');
  });

  it('blocks Pages deployment on the test-and-build job', async () => {
    const ci = await readRootFile('.github/workflows/ci.yml');
    expect(ci).not.toContain('continue-on-error: true');
    expect(ci).toMatch(/\n  deploy:\n/);
    expect(ci).toMatch(/deploy:\n[\s\S]*needs: test-and-build/);
    expect(ci).toContain('actions/upload-pages-artifact@v3');
    expect(ci).toContain('actions/deploy-pages@v4');
    await expect(access(rootFile('.github/workflows/deploy.yml'))).rejects.toThrow();
  });
});
