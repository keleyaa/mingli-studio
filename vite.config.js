import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  base: '/',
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
        }
      }
    }
  }
});
