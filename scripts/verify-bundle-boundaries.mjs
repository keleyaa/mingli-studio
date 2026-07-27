import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const DEFAULT_BUDGET_BYTES = 220 * 1024;
const PREVIEW_RUNTIME_MODULE = 'src/application/preview-runtime.js';
const NAMING_RUNTIME_MODULE = 'src/application/naming-runtime.js';
const NAMING_DATA_MODULE = 'src/domain/data.js';
const STROKES_MODULE = 'src/domain/strokes.js';
const WUGE_DATA_MODULE = 'src/domain/wuge-data.js';

function chunkMap(chunks) {
  if (chunks instanceof Map) return chunks;
  return new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
}

function startFiles(value) {
  return typeof value === 'string' ? [value] : [...value];
}

export function collectStaticClosure(start, chunks) {
  const byFile = chunkMap(chunks);
  const closure = new Set();
  const queue = startFiles(start).map((fileName) => ({ fileName, importedBy: 'start' }));

  while (queue.length) {
    const { fileName, importedBy } = queue.shift();
    if (closure.has(fileName)) continue;
    const chunk = byFile.get(fileName);
    assertBoundary(chunk, `${importedBy} references missing chunk ${fileName}`);
    closure.add(fileName);
    queue.push(...chunk.imports.map((imported) => ({
      fileName: imported,
      importedBy: fileName
    })));
  }

  return closure;
}

export function collectDynamicReachable(start, chunks) {
  const byFile = chunkMap(chunks);
  const initialStatic = collectStaticClosure(start, byFile);
  const reachable = new Set();
  const visitedDynamicRoots = new Set();
  const queue = [];

  for (const fileName of initialStatic) {
    queue.push(...(byFile.get(fileName)?.dynamicImports || []));
  }

  while (queue.length) {
    const dynamicRoot = queue.shift();
    if (visitedDynamicRoots.has(dynamicRoot)) continue;
    visitedDynamicRoots.add(dynamicRoot);

    const dynamicStatic = collectStaticClosure(dynamicRoot, byFile);
    for (const fileName of dynamicStatic) {
      if (!initialStatic.has(fileName)) reachable.add(fileName);
      queue.push(...(byFile.get(fileName)?.dynamicImports || []));
    }
  }

  return reachable;
}

export function sumGzipBytes(contents) {
  return [...contents].reduce(
    (total, content) => total + gzipSync(content, { level: 9 }).byteLength,
    0
  );
}

function assertBoundary(condition, message) {
  if (!condition) throw new Error(`[bundle-boundary] ${message}`);
}

function isSafeRelativePath(value) {
  const normalized = String(value).replaceAll('\\', '/');
  return normalized.length > 0
    && !normalized.startsWith('/')
    && !/^[A-Za-z]:\//.test(normalized)
    && !normalized.split('/').includes('..');
}

function modulesInClosure(files, byFile) {
  const modules = [];
  for (const fileName of files) {
    const chunk = byFile.get(fileName);
    if (!chunk) continue;
    for (const module of chunk.modules) modules.push({ fileName, module });
  }
  return modules;
}

function forbiddenNamingModule(module) {
  return module === 'src/engine.js'
    || module === 'src/data.js'
    || module === NAMING_DATA_MODULE
    || module === STROKES_MODULE
    || module === PREVIEW_RUNTIME_MODULE
    || module === NAMING_RUNTIME_MODULE
    || module === 'src/application/naming-workflow.js'
    || module === 'src/domain/generation.js'
    || module.startsWith('src/domain/generation/')
    || module.startsWith('src/domain/scoring/');
}

function forbiddenPreviewModule(module) {
  return module === 'src/engine.js'
    || module === 'src/data.js'
    || module === NAMING_DATA_MODULE
    || module === STROKES_MODULE
    || module === NAMING_RUNTIME_MODULE
    || module === 'src/application/naming-workflow.js'
    || module === 'src/domain/generation.js'
    || module.startsWith('src/domain/generation/')
    || module.startsWith('src/domain/scoring/');
}

function formatModuleOwners(items) {
  return items.map(({ fileName, module }) => `${module} in ${fileName}`).join(', ');
}

function findModuleOwners(chunks, module) {
  return chunks.filter((chunk) => chunk.modules.includes(module));
}

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

export async function verifyBundleBoundaries({
  distDir = resolve('dist'),
  budgetBytes = DEFAULT_BUDGET_BYTES,
  logger = console.log
} = {}) {
  const manifestPath = join(distDir, '.vite', 'manifest.json');
  const auditPath = join(distDir, '.vite', 'bundle-audit.json');
  const htmlPath = join(distDir, 'index.html');
  const [manifest, chunks, html] = await Promise.all([
    readJson(manifestPath),
    readJson(auditPath),
    readFile(htmlPath, 'utf8')
  ]);

  assertBoundary(Array.isArray(chunks), `${auditPath} must contain a chunk array`);
  const byFile = chunkMap(chunks);
  assertBoundary(byFile.size === chunks.length, 'bundle audit contains duplicate fileName values');

  for (const chunk of chunks) {
    assertBoundary(isSafeRelativePath(chunk.fileName), `unsafe chunk fileName: ${chunk.fileName}`);
    assertBoundary(Array.isArray(chunk.imports), `${chunk.fileName} has invalid imports`);
    assertBoundary(Array.isArray(chunk.dynamicImports), `${chunk.fileName} has invalid dynamicImports`);
    assertBoundary(Array.isArray(chunk.modules), `${chunk.fileName} has invalid modules`);
    for (const module of chunk.modules) {
      assertBoundary(isSafeRelativePath(module), `${chunk.fileName} leaked module path: ${module}`);
    }
    for (const imported of [...chunk.imports, ...chunk.dynamicImports]) {
      assertBoundary(byFile.has(imported), `${chunk.fileName} references missing chunk ${imported}`);
    }
  }

  const entries = chunks.filter((chunk) => chunk.isEntry);
  assertBoundary(entries.length === 1, `expected one entry chunk, found ${entries.length}`);
  const entry = entries[0];
  const manifestEntries = Object.values(manifest).filter((item) => item.isEntry);
  assertBoundary(
    manifestEntries.length === 1 && manifestEntries[0].file === entry.fileName,
    `manifest entry does not match audit entry ${entry.fileName}`
  );

  const entryStatic = collectStaticClosure(entry.fileName, byFile);
  const dynamicReachable = collectDynamicReachable(entry.fileName, byFile);
  const entryModules = modulesInClosure(entryStatic, byFile);

  const namedNamingDataChunks = chunks.filter((chunk) => chunk.name === 'naming-data');
  assertBoundary(
    namedNamingDataChunks.length === 1,
    `expected exactly one naming-data chunk, found ${namedNamingDataChunks.map((chunk) => chunk.fileName).join(', ') || 'none'}`
  );
  const namingDataOwners = findModuleOwners(chunks, NAMING_DATA_MODULE);
  assertBoundary(
    namingDataOwners.length === 1,
    `${NAMING_DATA_MODULE} belongs to ${namingDataOwners.length} chunks: ${namingDataOwners.map((chunk) => chunk.fileName).join(', ') || 'none'}`
  );
  const namingData = namingDataOwners[0];
  assertBoundary(
    namedNamingDataChunks[0].fileName === namingData.fileName,
    `${NAMING_DATA_MODULE} belongs to ${namingData.fileName}, but naming-data is ${namedNamingDataChunks[0].fileName}`
  );
  assertBoundary(
    !entryStatic.has(namingData.fileName),
    `entry static closure contains naming-data chunk ${namingData.fileName}`
  );
  assertBoundary(
    dynamicReachable.has(namingData.fileName),
    `naming-data chunk ${namingData.fileName} is not dynamically reachable from ${entry.fileName}`
  );

  const manifestNamingData = Object.values(manifest).filter((item) => item.name === 'naming-data');
  assertBoundary(
    manifestNamingData.length === 1 && manifestNamingData[0].file === namingData.fileName,
    `manifest naming-data does not match audit chunk ${namingData.fileName}`
  );

  const strokesChunks = chunks.filter(
    (chunk) => chunk.name === 'strokes' || chunk.modules.includes(STROKES_MODULE)
  );
  for (const strokes of strokesChunks) {
    assertBoundary(
      !entryStatic.has(strokes.fileName),
      `entry static closure contains strokes chunk ${strokes.fileName}`
    );
  }

  const previewOwners = findModuleOwners(chunks, PREVIEW_RUNTIME_MODULE);
  const namingOwners = findModuleOwners(chunks, NAMING_RUNTIME_MODULE);
  assertBoundary(
    previewOwners.length === 1,
    `${PREVIEW_RUNTIME_MODULE} belongs to ${previewOwners.length} chunks: ${previewOwners.map((chunk) => chunk.fileName).join(', ')}`
  );
  assertBoundary(
    namingOwners.length === 1,
    `${NAMING_RUNTIME_MODULE} belongs to ${namingOwners.length} chunks: ${namingOwners.map((chunk) => chunk.fileName).join(', ')}`
  );
  const previewRuntime = previewOwners[0];
  const namingRuntime = namingOwners[0];
  assertBoundary(
    previewRuntime.fileName !== namingRuntime.fileName,
    `preview and naming runtimes share chunk ${previewRuntime.fileName}`
  );

  for (const [module, runtime] of [
    [PREVIEW_RUNTIME_MODULE, previewRuntime],
    [NAMING_RUNTIME_MODULE, namingRuntime]
  ]) {
    assertBoundary(runtime.isDynamicEntry, `${module} chunk ${runtime.fileName} is not a dynamic entry`);
    assertBoundary(
      dynamicReachable.has(runtime.fileName),
      `${module} chunk ${runtime.fileName} is not dynamically reachable from ${entry.fileName}`
    );
    assertBoundary(
      !entryStatic.has(runtime.fileName),
      `${module} chunk ${runtime.fileName} is in the entry static closure`
    );
    assertBoundary(
      manifest[module]?.file === runtime.fileName,
      `manifest ${module} does not match audit chunk ${runtime.fileName}`
    );
  }

  const previewStatic = collectStaticClosure(previewRuntime.fileName, byFile);
  const namingStatic = collectStaticClosure(namingRuntime.fileName, byFile);
  const previewModules = modulesInClosure(previewStatic, byFile);
  assertBoundary(
    !previewStatic.has(namingData.fileName),
    `preview static closure contains naming-data chunk ${namingData.fileName}`
  );
  assertBoundary(
    namingStatic.has(namingData.fileName),
    `naming runtime static closure does not contain naming-data chunk ${namingData.fileName}`
  );
  for (const strokes of strokesChunks) {
    assertBoundary(
      !previewStatic.has(strokes.fileName),
      `preview static closure contains strokes chunk ${strokes.fileName}`
    );
  }

  const entryForbidden = entryModules.filter(({ module }) => forbiddenNamingModule(module));
  assertBoundary(
    entryForbidden.length === 0,
    `entry static closure contains forbidden modules: ${formatModuleOwners(entryForbidden)}`
  );
  const previewForbidden = previewModules.filter(({ module }) => forbiddenPreviewModule(module));
  assertBoundary(
    previewForbidden.length === 0,
    `preview static closure contains forbidden modules: ${formatModuleOwners(previewForbidden)}`
  );

  assertBoundary(
    !namingData.modules.includes(WUGE_DATA_MODULE),
    `${WUGE_DATA_MODULE} was assigned to ${namingData.fileName}`
  );

  for (const heavyChunk of [namingData, ...strokesChunks]) {
    assertBoundary(
      !html.includes(heavyChunk.fileName),
      `index.html preloads heavy chunk ${heavyChunk.fileName}`
    );
  }

  const entryJavaScript = [...entryStatic].filter((fileName) => fileName.endsWith('.js'));
  const entryContents = await Promise.all(
    entryJavaScript.map((fileName) => readFile(join(distDir, fileName)))
  );
  const entryGzipBytes = sumGzipBytes(entryContents);
  assertBoundary(
    entryGzipBytes <= budgetBytes,
    `entry static JavaScript gzip is ${entryGzipBytes} bytes, budget is ${budgetBytes} bytes; files: ${entryJavaScript.join(', ')}`
  );

  const summary = {
    entryFile: entry.fileName,
    entryGzipBytes,
    budgetBytes,
    previewRuntime: previewRuntime.fileName,
    namingRuntime: namingRuntime.fileName,
    namingData: namingData.fileName,
    strokes: strokesChunks.map((chunk) => chunk.fileName)
  };
  logger(
    `Bundle boundaries verified: entry_gzip_bytes=${entryGzipBytes} `
      + `budget_bytes=${budgetBytes} preview_runtime=${summary.previewRuntime} `
      + `naming_runtime=${summary.namingRuntime} naming_data=${summary.namingData}`
  );
  return summary;
}

const invokedAsScript = process.argv[1]
  && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (invokedAsScript) {
  try {
    await verifyBundleBoundaries();
  } catch (error) {
    console.error(error instanceof Error ? error.stack : error);
    process.exitCode = 1;
  }
}
