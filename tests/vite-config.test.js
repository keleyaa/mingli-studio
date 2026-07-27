import { describe, expect, it, vi } from 'vitest';
import viteConfig, {
  classifyManualChunk,
  createBundleAuditPlugin,
  normalizeModuleId,
  projectRelativeId
} from '../vite.config.js';

describe('Vite chunk classification', () => {
  it('uses portable relative asset URLs for Pages project sites', () => {
    expect(viteConfig.base).toBe('./');
  });

  it('normalizes separators and strips query parameters', () => {
    expect(normalizeModuleId('C:\\repo\\src\\domain\\data.js?commonjs-proxy'))
      .toBe('C:/repo/src/domain/data.js');
  });

  it.each([
    ['/repo/src/domain/data.js', 'naming-data'],
    ['C:\\repo\\src\\domain\\data.js?commonjs-proxy', 'naming-data'],
    ['/repo/src/domain/strokes.js', 'strokes'],
    ['/repo/node_modules/lunar-javascript/index.js', 'lunar'],
    ['/repo/src/domain/wuge-data.js', undefined],
    ['/repo/src/domain/naming-metadata.js', undefined],
    ['/repo/src/data.js', undefined],
    ['/repo/src/domain/not-data.js', undefined]
  ])('classifies %s as %s', (id, expected) => {
    expect(classifyManualChunk(id)).toBe(expected);
  });

  it('keeps only normalized module ids inside the project root', () => {
    expect(projectRelativeId('/repo/src/main.js?direct', '/repo')).toBe('src/main.js');
    expect(projectRelativeId('C:\\repo\\src\\main.js', 'C:\\repo')).toBe('src/main.js');
    expect(projectRelativeId('/Users/li/private.js', '/repo')).toBeUndefined();
    expect(projectRelativeId('D:\\outside\\private.js', 'C:\\repo')).toBeUndefined();
    expect(projectRelativeId('/repo//Users/li/private.js', '/repo')).toBeUndefined();
    expect(projectRelativeId('C:\\repo\\\\D:\\private.js', 'C:\\repo')).toBeUndefined();
    expect(projectRelativeId('/repo/src/..', '/repo')).toBeUndefined();
    expect(projectRelativeId('/repo-other/src/main.js', '/repo')).toBeUndefined();
    expect(projectRelativeId('\0virtual:module', '/repo')).toBeUndefined();
  });
});

describe('bundle audit plugin', () => {
  it('emits deterministic chunk metadata without absolute or parent paths', async () => {
    const emitFile = vi.fn();
    const plugin = createBundleAuditPlugin({ projectRoot: '/repo' });
    const bundle = {
      'assets/index-a1.js': {
        type: 'chunk',
        fileName: 'assets/index-a1.js',
        name: 'index',
        isEntry: true,
        isDynamicEntry: false,
        imports: ['assets/lunar-l1.js'],
        dynamicImports: ['assets/naming-runtime-n1.js'],
        modules: {
          '/repo/src/main.js': {},
          '/repo/src/App.vue?vue&type=script': {},
          '/Users/li/private.js': {}
        }
      },
      'assets/naming-runtime-n1.js': {
        type: 'chunk',
        fileName: 'assets/naming-runtime-n1.js',
        name: 'naming-runtime',
        isEntry: false,
        isDynamicEntry: true,
        imports: ['assets/naming-data-d1.js'],
        dynamicImports: [],
        modules: {
          '/repo/src/application/naming-runtime.js': {},
          'D:\\outside\\private.js': {}
        }
      },
      'assets/index-a1.css': {
        type: 'asset',
        fileName: 'assets/index-a1.css',
        source: ''
      }
    };

    await plugin.generateBundle.call({ emitFile }, {}, bundle);

    expect(emitFile).toHaveBeenCalledOnce();
    const emitted = emitFile.mock.calls[0][0];
    expect(emitted.type).toBe('asset');
    expect(emitted.fileName).toBe('.vite/bundle-audit.json');
    expect(JSON.parse(emitted.source)).toEqual([
      {
        fileName: 'assets/index-a1.js',
        name: 'index',
        isEntry: true,
        isDynamicEntry: false,
        imports: ['assets/lunar-l1.js'],
        dynamicImports: ['assets/naming-runtime-n1.js'],
        modules: ['src/App.vue', 'src/main.js']
      },
      {
        fileName: 'assets/naming-runtime-n1.js',
        name: 'naming-runtime',
        isEntry: false,
        isDynamicEntry: true,
        imports: ['assets/naming-data-d1.js'],
        dynamicImports: [],
        modules: ['src/application/naming-runtime.js']
      }
    ]);
    expect(emitted.source).not.toMatch(/\/Users\//);
    expect(emitted.source).not.toMatch(/[A-Za-z]:[\\/]/);
    expect(emitted.source).not.toContain('../');
  });

  it('wires the classifier, manifest, and audit plugin into the production build', () => {
    expect(viteConfig.build.manifest).toBe(true);
    const codeSplitting = viteConfig.build.rollupOptions.output.codeSplitting;
    expect(viteConfig.build.rollupOptions.output.strictExecutionOrder).toBe(true);
    expect(codeSplitting.includeDependenciesRecursively).toBe(false);
    expect(codeSplitting.groups[0].name('/repo/src/domain/data.js'))
      .toBe('naming-data');
    expect(viteConfig.build.rollupOptions.output.manualChunks).toBeUndefined();
    expect(viteConfig.plugins.some((plugin) => plugin.name === 'mingli-bundle-audit')).toBe(true);
  });
});
