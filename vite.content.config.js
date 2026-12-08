import { defineConfig } from 'vite';
import { resolve } from 'path';

// content.js is injected as a classic script, so it must be a single
// self-contained file with no imports or shared chunks.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    lib: {
      entry: resolve(import.meta.dirname, 'src/content.js'),
      formats: ['iife'],
      name: 'svgGrabberContent',
      fileName: () => 'content.js',
    },
  },
});
