import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    rollupOptions: {
      // content.js is built separately by vite.content.config.js.
      input: {
        background: resolve(__dirname, 'src/background.js'),
        manager: resolve(__dirname, 'src/svg-core/manager.js'),
        styles: resolve(__dirname, 'src/styles.css'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: '[name].js',
        assetFileNames: '[name].[ext]',
      },
    },
    outDir: 'dist',
  },
  publicDir: 'public',
});
