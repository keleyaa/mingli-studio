import { access, readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import playwrightConfig from '../playwright.config.js';

const rootFile = (path) => new URL(`../${path}`, import.meta.url);
const readRootFile = (path) => readFile(rootFile(path), 'utf8');

function readJobBlock(ci, jobName) {
  const lines = ci.split('\n');
  const start = lines.indexOf(`  ${jobName}:`);
  if (start === -1) return '';

  const nextJobOffset = lines
    .slice(start + 1)
    .findIndex((line) => /^  [a-zA-Z0-9_-]+:$/.test(line));
  const end = nextJobOffset === -1 ? lines.length : start + 1 + nextJobOffset;
  return lines.slice(start, end).join('\n');
}

function readNamedStep(jobBlock, stepName) {
  const lines = jobBlock.split('\n');
  const start = lines.indexOf(`      - name: ${stepName}`);
  if (start === -1) return '';

  const nextStepOffset = lines
    .slice(start + 1)
    .findIndex((line) => line.startsWith('      - '));
  const end = nextStepOffset === -1 ? lines.length : start + 1 + nextStepOffset;
  return lines.slice(start, end).join('\n');
}

describe('release gates', () => {
  it('builds and verifies one production artifact before every E2E run', async () => {
    const pkg = JSON.parse(await readRootFile('package.json'));
    expect(pkg.scripts['verify:bundle']).toBe('node scripts/verify-bundle-boundaries.mjs');
    expect(pkg.scripts['test:e2e'])
      .toBe('npm run build && npm run verify:bundle && playwright test');
    expect(playwrightConfig.webServer.command)
      .toBe('npm run preview -- --host 127.0.0.1 --port 4173 --strictPort');
    expect(playwrightConfig.webServer.command).not.toMatch(/\bbuild\b|test:e2e|verify:bundle/);
  });

  it('documents the bundle gate and preview-only E2E contract', async () => {
    const readme = await readRootFile('README.md');

    expect(readme).toContain('npm run verify:bundle # 校验生产分块边界');
    expect(readme).toContain('`npm run test:e2e` 会先执行生产构建和 bundle gate');
    expect(readme).toContain('Playwright 只预览并测试这份现有 `dist`');
    expect(readme).toContain('生产构建使用相对资源基址 `./`');
  });

  it('runs CI on a supported Node LTS', async () => {
    const pkg = JSON.parse(await readRootFile('package.json'));
    const ci = await readRootFile('.github/workflows/ci.yml');

    expect(pkg.engines).toEqual({ node: '>=22.12.0' });
    expect(ci).toContain("          node-version: '24'");
    expect(ci).not.toContain("          node-version: '20'");
  });

  it('never reuses an unknown preview server', () => {
    expect(playwrightConfig.webServer.reuseExistingServer).toBe(false);
    expect(playwrightConfig.webServer.command).toContain('--strictPort');
  });

  it('blocks Pages deployment on the test-and-build job', async () => {
    const ci = await readRootFile('.github/workflows/ci.yml');
    const testJob = readJobBlock(ci, 'test-and-build');
    const deployJob = readJobBlock(ci, 'deploy');
    const staticStep = readNamedStep(testJob, 'Gate ① Static check');
    const unitStep = readNamedStep(testJob, 'Gate ② Unit tests');
    const buildStep = readNamedStep(testJob, 'Gate ③ Build');
    const bundleStep = readNamedStep(testJob, 'Gate ④ Bundle boundaries');
    const e2eStep = readNamedStep(testJob, 'Gate ⑤ E2E tests');
    const uploadStep = readNamedStep(testJob, 'Upload Pages artifact');
    const staticGate = staticStep ? testJob.indexOf(staticStep) : -1;
    const unitGate = unitStep ? testJob.indexOf(unitStep) : -1;
    const buildGate = buildStep ? testJob.indexOf(buildStep) : -1;
    const bundleGate = bundleStep ? testJob.indexOf(bundleStep) : -1;
    const e2eGate = e2eStep ? testJob.indexOf(e2eStep) : -1;
    const uploadArtifact = uploadStep ? testJob.indexOf(uploadStep) : -1;
    const deployStepsStart = deployJob.indexOf('    steps:');

    expect(ci).not.toContain('continue-on-error: true');
    expect(ci).toMatch(/\n  deploy:\n/);
    expect(ci).not.toMatch(/^permissions:/m);
    expect(ci).not.toContain('actions/configure-pages@');
    expect(testJob).toContain('    permissions:\n      contents: read\n\n    steps:');
    expect(testJob).not.toContain('pages: write');
    expect(testJob).not.toContain('id-token: write');
    expect(staticStep.trimEnd()).toBe(`      - name: Gate ① Static check
        run: |
          git status --porcelain
          npm audit --audit-level=moderate`);
    expect(unitStep.trimEnd()).toBe(`      - name: Gate ② Unit tests
        run: npx vitest run`);
    expect(buildStep.trimEnd()).toBe(`      - name: Gate ③ Build
        run: npm run build`);
    expect(bundleStep.trimEnd()).toBe(`      - name: Gate ④ Bundle boundaries
        run: npm run verify:bundle`);
    expect(e2eStep.trimEnd()).toBe(`      - name: Gate ⑤ E2E tests
        run: |
          npx playwright install --with-deps chromium
          npx playwright test`);
    expect(e2eStep).not.toMatch(/\bbuild\b|verify:bundle|npm run test:e2e/);
    expect(uploadStep.trimEnd()).toBe(`      - name: Upload Pages artifact
        if: github.event_name == 'push' && github.ref == 'refs/heads/main'
        uses: actions/upload-pages-artifact@v3
        with:
          path: dist`);
    expect(staticGate).toBeGreaterThan(-1);
    expect(unitGate).toBeGreaterThan(-1);
    expect(buildGate).toBeGreaterThan(-1);
    expect(bundleGate).toBeGreaterThan(-1);
    expect(e2eGate).toBeGreaterThan(-1);
    expect(uploadArtifact).toBeGreaterThan(-1);
    expect(unitGate).toBeGreaterThan(staticGate);
    expect(buildGate).toBeGreaterThan(unitGate);
    expect(bundleGate).toBeGreaterThan(buildGate);
    expect(e2eGate).toBeGreaterThan(bundleGate);
    expect(uploadArtifact).toBeGreaterThan(e2eGate);
    expect(deployJob).toContain("    if: github.event_name == 'push' && github.ref == 'refs/heads/main'");
    expect(deployJob).toContain('    needs: test-and-build\n');
    expect(deployJob).toContain('    permissions:\n      pages: write\n      id-token: write\n    environment:');
    expect(deployJob).toContain('    environment:\n      name: github-pages\n      url: ${{ steps.deployment.outputs.page_url }}');
    expect(deployStepsStart).toBeGreaterThan(-1);
    expect(deployJob.slice(deployStepsStart).trimEnd()).toBe(`    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4`);
    await expect(access(rootFile('.github/workflows/deploy.yml'))).rejects.toThrow();
  });
});
