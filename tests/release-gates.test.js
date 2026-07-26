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
    const testJob = readJobBlock(ci, 'test-and-build');
    const deployJob = readJobBlock(ci, 'deploy');
    const staticGate = testJob.indexOf('      - name: Gate ① Static check');
    const unitGate = testJob.indexOf('      - name: Gate ② Unit tests');
    const buildGate = testJob.indexOf('      - name: Gate ③ Build');
    const e2eGate = testJob.indexOf('      - name: Gate ④ E2E tests');
    const uploadArtifact = testJob.indexOf('      - name: Upload Pages artifact');
    const deployStepsStart = deployJob.indexOf('    steps:');

    expect(ci).not.toContain('continue-on-error: true');
    expect(ci).toMatch(/\n  deploy:\n/);
    expect(ci).not.toMatch(/^permissions:/m);
    expect(ci).not.toContain('actions/configure-pages@');
    expect(testJob).toContain('    permissions:\n      contents: read\n\n    steps:');
    expect(testJob).not.toContain('pages: write');
    expect(testJob).not.toContain('id-token: write');
    expect(staticGate).toBeGreaterThan(-1);
    expect(unitGate).toBeGreaterThan(-1);
    expect(buildGate).toBeGreaterThan(-1);
    expect(e2eGate).toBeGreaterThan(-1);
    expect(uploadArtifact).toBeGreaterThan(-1);
    expect(unitGate).toBeGreaterThan(staticGate);
    expect(buildGate).toBeGreaterThan(unitGate);
    expect(e2eGate).toBeGreaterThan(buildGate);
    expect(uploadArtifact).toBeGreaterThan(e2eGate);
    expect(testJob).toContain('          npm audit --audit-level=moderate');
    expect(testJob).toContain('        run: npx vitest run');
    expect(testJob).toContain('        run: npx vite build');
    expect(testJob).toContain('          npm run test:e2e');
    expect(testJob).toContain(`      - name: Upload Pages artifact
        if: github.event_name == 'push' && github.ref == 'refs/heads/main'
        uses: actions/upload-pages-artifact@v3
        with:
          path: dist`);
    expect(deployJob).toContain("    if: github.event_name == 'push' && github.ref == 'refs/heads/main'");
    expect(deployJob).toContain('    needs: test-and-build');
    expect(deployJob).toContain('    permissions:\n      pages: write\n      id-token: write');
    expect(deployJob).toContain('    environment:\n      name: github-pages\n      url: ${{ steps.deployment.outputs.page_url }}');
    expect(deployStepsStart).toBeGreaterThan(-1);
    expect(deployJob.slice(deployStepsStart).trimEnd()).toBe(`    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4`);
    await expect(access(rootFile('.github/workflows/deploy.yml'))).rejects.toThrow();
  });
});
