import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5183,
    strictPort: false,
    host: '0.0.0.0',
  },
  build: {
    target: 'esnext',
    outDir: 'dist',
  },
});
