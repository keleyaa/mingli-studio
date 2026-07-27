import { readFile } from 'node:fs/promises';

const PREVIEW_RUNTIME_MODULE = 'src/application/preview-runtime.js';
const NAMING_RUNTIME_MODULE = 'src/application/naming-runtime.js';
const NAMING_DATA_MODULE = 'src/domain/data.js';
const STROKES_MODULE = 'src/domain/strokes.js';

function assertArtifact(condition, message) {
  if (!condition) throw new Error(`[bundle-assets] ${message}`);
}

function findModuleOwners(chunks, moduleId) {
  return chunks.filter((chunk) => chunk.modules.includes(moduleId));
}

function requireUniqueOwner(chunks, moduleId) {
  const owners = findModuleOwners(chunks, moduleId);
  assertArtifact(
    owners.length === 1,
    `${moduleId} belongs to ${owners.length} chunks: ${owners.map(({ fileName }) => fileName).join(', ') || 'none'}`
  );
  return owners[0];
}

function optionalUniqueOwner(chunks, moduleId) {
  const owners = findModuleOwners(chunks, moduleId);
  assertArtifact(
    owners.length <= 1,
    `${moduleId} belongs to ${owners.length} chunks: ${owners.map(({ fileName }) => fileName).join(', ')}`
  );
  return owners[0] ?? null;
}

function manifestEntriesByName(manifest, name) {
  return Object.values(manifest).filter((entry) => entry.name === name);
}

function toPathname(value) {
  return new URL(value, 'http://bundle.invalid/').pathname;
}

const [manifest, chunks] = await Promise.all([
  readFile(new URL('../../../dist/.vite/manifest.json', import.meta.url), 'utf8').then(JSON.parse),
  readFile(new URL('../../../dist/.vite/bundle-audit.json', import.meta.url), 'utf8').then(JSON.parse)
]);

assertArtifact(Array.isArray(chunks), 'bundle audit must contain a chunk array');
for (const chunk of chunks) {
  assertArtifact(Array.isArray(chunk.modules), `${chunk.fileName} has invalid modules`);
}

const analysisOwner = requireUniqueOwner(chunks, PREVIEW_RUNTIME_MODULE);
const namingOwner = requireUniqueOwner(chunks, NAMING_RUNTIME_MODULE);
const namingDataOwner = requireUniqueOwner(chunks, NAMING_DATA_MODULE);
const strokesOwner = optionalUniqueOwner(chunks, STROKES_MODULE);

assertArtifact(
  manifest[PREVIEW_RUNTIME_MODULE]?.file === analysisOwner.fileName,
  `manifest ${PREVIEW_RUNTIME_MODULE} does not match ${analysisOwner.fileName}`
);
assertArtifact(
  manifest[NAMING_RUNTIME_MODULE]?.file === namingOwner.fileName,
  `manifest ${NAMING_RUNTIME_MODULE} does not match ${namingOwner.fileName}`
);

const manifestNamingData = manifestEntriesByName(manifest, 'naming-data');
assertArtifact(
  manifestNamingData.length === 1 && manifestNamingData[0].file === namingDataOwner.fileName,
  `manifest naming-data does not match ${namingDataOwner.fileName}`
);

const manifestStrokes = manifestEntriesByName(manifest, 'strokes');
if (strokesOwner) {
  assertArtifact(
    manifestStrokes.length === 1 && manifestStrokes[0].file === strokesOwner.fileName,
    `manifest strokes does not match ${strokesOwner.fileName}`
  );
} else {
  assertArtifact(manifestStrokes.length === 0, 'manifest contains strokes without a module owner');
}

export const bundleAssets = Object.freeze({
  analysisRuntime: analysisOwner.fileName,
  namingRuntime: namingOwner.fileName,
  namingData: namingDataOwner.fileName,
  strokes: strokesOwner?.fileName ?? null
});

export async function trackAssetRequests(page) {
  const requestedPaths = new Set();
  page.on('request', (request) => {
    requestedPaths.add(new URL(request.url()).pathname);
  });
  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize(2000);
  });
  return requestedPaths;
}

export async function resourceWasRequested(page, fileName) {
  if (!fileName) return false;
  const expectedPath = toPathname(fileName);
  return page.evaluate(
    (pathname) => performance.getEntriesByType('resource')
      .some((entry) => new URL(entry.name).pathname === pathname),
    expectedPath
  );
}

export async function routeFirstFailure(page, fileName) {
  const expectedPath = toPathname(fileName);
  await page.route(
    (url) => url.pathname === expectedPath,
    (route) => route.fulfill({
      status: 503,
      contentType: 'application/javascript',
      headers: { 'cache-control': 'no-store' },
      body: ''
    }),
    { times: 1 }
  );
}
