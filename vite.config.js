import { defineConfig } from 'vite';

export default defineConfig({
  base: '/mingli-studio/',
  server: {
    host: '127.0.0.1',
    port: 5173
  },
  preview: {
    host: '127.0.0.1',
    port: 4173
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('lunar-javascript')) return 'lunar';
          if (id.includes('strokes.js')) return 'strokes';
          if (id.includes('data.js')) return 'data';
          if (id.includes('china-division')) return 'places-data';
        }
      }
    }
  }
});
