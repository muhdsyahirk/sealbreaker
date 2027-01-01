import { defineConfig } from 'vitest/config';

// base './' keeps every asset path relative, so the same build works on GitHub Pages
// (under /sealbreaker/) and anywhere else it gets copied to.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', target: 'es2022', sourcemap: false },
  server: { port: 5173, strictPort: true, host: '127.0.0.1' },
  preview: { port: 4173, strictPort: true, host: '127.0.0.1' },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
