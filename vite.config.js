import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const PROJECT_ROOT = fileURLToPath(new URL('.', import.meta.url));

export function normalizeModuleId(id) {
  return String(id ?? '').replaceAll('\\', '/').split('?')[0];
}

export function classifyManualChunk(id) {
  const value = normalizeModuleId(id);
  if (value.includes('/node_modules/lunar-javascript/')) return 'lunar';
  if (value.endsWith('/src/domain/strokes.js')) return 'strokes';
  if (value.endsWith('/src/domain/data.js')) return 'naming-data';
}

export function projectRelativeId(id, projectRoot = PROJECT_ROOT) {
  const value = normalizeModuleId(id);
  const root = normalizeModuleId(projectRoot).replace(/\/+$/, '');
  const caseInsensitive = /^[A-Za-z]:\//.test(root);
  const comparableValue = caseInsensitive ? value.toLowerCase() : value;
  const comparableRoot = caseInsensitive ? root.toLowerCase() : root;

  if (comparableValue === comparableRoot) return '.';
  if (!comparableValue.startsWith(`${comparableRoot}/`)) return undefined;

  const relative = value.slice(root.length + 1);
  const segments = relative.split('/');
  if (
    !relative
    || relative.startsWith('/')
    || /^[A-Za-z]:\//.test(relative)
    || segments.includes('..')
  ) {
    return undefined;
  }
  return relative;
}

export function createBundleAuditPlugin({ projectRoot = PROJECT_ROOT } = {}) {
  return {
    name: 'mingli-bundle-audit',
    generateBundle(_outputOptions, bundle) {
      const audit = Object.values(bundle)
        .filter((item) => item.type === 'chunk')
        .map((chunk) => ({
          fileName: chunk.fileName,
          name: chunk.name,
          isEntry: Boolean(chunk.isEntry),
          isDynamicEntry: Boolean(chunk.isDynamicEntry),
          imports: [...chunk.imports].sort(),
          dynamicImports: [...chunk.dynamicImports].sort(),
          modules: [...new Set(
            Object.keys(chunk.modules)
              .map((id) => projectRelativeId(id, projectRoot))
              .filter(Boolean)
          )].sort()
        }))
        .sort((left, right) => left.fileName.localeCompare(right.fileName));

      this.emitFile({
        type: 'asset',
        fileName: '.vite/bundle-audit.json',
        source: `${JSON.stringify(audit, null, 2)}\n`
      });
    }
  };
}

export default defineConfig({
  plugins: [vue(), createBundleAuditPlugin()],
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173
  },
  preview: {
    host: '127.0.0.1',
    port: 4173
  },
  build: {
    manifest: true,
    rollupOptions: {
      output: {
        strictExecutionOrder: true,
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [{ name: classifyManualChunk }]
        }
      }
    }
  }
});
