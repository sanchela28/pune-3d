import { defineConfig } from 'vite';

// base './' makes the build work at any static host path (Netlify root, subfolders, etc.)
export default defineConfig({
  base: './',
  build: { target: 'es2020', chunkSizeWarningLimit: 1200 },
});
