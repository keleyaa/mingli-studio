import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import {
  collectDynamicReachable,
  collectStaticClosure,
  sumGzipBytes,
  verifyBundleBoundaries
} from '../scripts/verify-bundle-boundaries.mjs';

function chunk(fileName, { imports = [], dynamicImports = [] } = {}) {
  return { fileName, imports, dynamicImports };
}

const tempDirs = [];

async function createDist({ namingDataOwner = 'assets/naming-data.js', namingImportsData = true } = {}) {
  const distDir = await mkdtemp(join(tmpdir(), 'mingli-bundle-boundaries-'));
  tempDirs.push(distDir);
  await mkdir(join(distDir, '.vite'), { recursive: true });
  await mkdir(join(distDir, 'assets'), { recursive: true });

  const chunks = [
    {
      fileName: 'assets/index.js',
      name: 'index',
      isEntry: true,
      isDynamicEntry: false,
      imports: [],
      dynamicImports: [
        'assets/preview.js',
        'assets/naming.js',
        ...(!namingImportsData ? ['assets/naming-data.js'] : []),
        ...(namingDataOwner === 'assets/data-owner.js' ? ['assets/data-owner.js'] : [])
      ],
      modules: ['index.html']
    },
    {
      fileName: 'assets/preview.js',
      name: 'preview-runtime',
      isEntry: false,
      isDynamicEntry: true,
      imports: [],
      dynamicImports: [],
      modules: ['src/application/preview-runtime.js']
    },
    {
      fileName: 'assets/naming.js',
      name: 'naming-runtime',
      isEntry: false,
      isDynamicEntry: true,
      imports: namingImportsData ? ['assets/naming-data.js'] : [],
      dynamicImports: [],
      modules: ['src/application/naming-runtime.js']
    },
    {
      fileName: 'assets/naming-data.js',
      name: 'naming-data',
      isEntry: false,
      isDynamicEntry: false,
      imports: [],
      dynamicImports: [],
      modules: namingDataOwner === 'assets/naming-data.js' ? ['src/domain/data.js'] : []
    }
  ];

  if (namingDataOwner === 'assets/data-owner.js') {
    chunks.push({
      fileName: 'assets/data-owner.js',
      name: 'unexpected-data-owner',
      isEntry: false,
      isDynamicEntry: false,
      imports: [],
      dynamicImports: [],
      modules: ['src/domain/data.js']
    });
  }

  const manifest = {
    'index.html': { file: 'assets/index.js', name: 'index', isEntry: true },
    'src/application/preview-runtime.js': {
      file: 'assets/preview.js',
      name: 'preview-runtime',
      isDynamicEntry: true
    },
    'src/application/naming-runtime.js': {
      file: 'assets/naming.js',
      name: 'naming-runtime',
      isDynamicEntry: true
    },
    '_naming-data.js': { file: 'assets/naming-data.js', name: 'naming-data' }
  };

  await Promise.all([
    writeFile(join(distDir, '.vite', 'manifest.json'), JSON.stringify(manifest)),
    writeFile(join(distDir, '.vite', 'bundle-audit.json'), JSON.stringify(chunks)),
    writeFile(join(distDir, 'index.html'), '<!doctype html><script src="/assets/index.js"></script>'),
    ...chunks.map(({ fileName }) => writeFile(join(distDir, fileName), 'export {};\n'))
  ]);
  return distDir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((path) => rm(path, { recursive: true, force: true })));
});

describe('bundle boundary graph helpers', () => {
  const chunks = [
    chunk('assets/index.js', {
      imports: ['assets/shared.js', 'assets/vendor.js'],
      dynamicImports: ['assets/preview.js', 'assets/naming.js']
    }),
    chunk('assets/shared.js', { imports: ['assets/vendor.js'] }),
    chunk('assets/vendor.js', { imports: ['assets/shared.js'] }),
    chunk('assets/preview.js', { imports: ['assets/bazi.js'] }),
    chunk('assets/naming.js', {
      imports: ['assets/bazi.js', 'assets/naming-data.js'],
      dynamicImports: ['assets/optional.js']
    }),
    chunk('assets/bazi.js', { imports: ['assets/shared.js'] }),
    chunk('assets/naming-data.js'),
    chunk('assets/optional.js', { imports: ['assets/naming-data.js'] })
  ];

  it('collects and deduplicates a static import closure with cycles', () => {
    expect([...collectStaticClosure('assets/index.js', chunks)].sort()).toEqual([
      'assets/index.js',
      'assets/shared.js',
      'assets/vendor.js'
    ]);
  });

  it('reports the source and target when a static edge is missing', () => {
    expect(() => collectStaticClosure('assets/index.js', [
      chunk('assets/index.js', { imports: ['assets/missing.js'] })
    ])).toThrow('assets/index.js references missing chunk assets/missing.js');
  });

  it('collects chunks reachable only after crossing a dynamic import edge', () => {
    expect([...collectDynamicReachable('assets/index.js', chunks)].sort()).toEqual([
      'assets/bazi.js',
      'assets/naming-data.js',
      'assets/naming.js',
      'assets/optional.js',
      'assets/preview.js'
    ]);
  });

  it('gzips each HTTP chunk separately before summing bytes', () => {
    const contents = [
      Buffer.from('const a = "alpha";\n'.repeat(200)),
      Buffer.from('const b = "beta";\n'.repeat(200))
    ];
    const expected = contents.reduce(
      (total, content) => total + gzipSync(content, { level: 9 }).byteLength,
      0
    );
    const incorrectlyCombined = gzipSync(Buffer.concat(contents), { level: 9 }).byteLength;

    expect(sumGzipBytes(contents)).toBe(expected);
    expect(sumGzipBytes(contents)).not.toBe(incorrectlyCombined);
  });

  it('rejects a naming-data label that does not own the canonical data module', async () => {
    const distDir = await createDist({ namingDataOwner: 'assets/data-owner.js' });

    await expect(verifyBundleBoundaries({ distDir, logger: () => {} }))
      .rejects.toThrow(/src\/domain\/data\.js.*assets\/data-owner\.js|assets\/data-owner\.js.*src\/domain\/data\.js/);
  });

  it('requires naming-data to belong to the naming runtime static closure', async () => {
    const distDir = await createDist({ namingImportsData: false });

    await expect(verifyBundleBoundaries({ distDir, logger: () => {} }))
      .rejects.toThrow(/naming.*static closure.*assets\/naming-data\.js/i);
  });
});
