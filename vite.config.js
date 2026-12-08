import { readFileSync } from 'fs';
import { defineConfig } from 'vite';
import { resolve } from 'path';

const readJson = (path) => JSON.parse(readFileSync(resolve(import.meta.dirname, path), 'utf8'));

// Fails the build when package.json and the manifest disagree on the version.
const checkManifestVersion = () => ({
  name: 'check-manifest-version',
  buildStart() {
    const packageVersion = readJson('package.json').version;
    const manifestVersion = readJson('public/manifest.json').version;
    if (packageVersion !== manifestVersion) {
      this.error(
        `Version mismatch: package.json is ${packageVersion}, manifest.json is ${manifestVersion}. ` +
          'Run `node scripts/sync-manifest-version.js`.'
      );
    }
  },
});

export default defineConfig({
  plugins: [checkManifestVersion()],
  test: {
    environment: 'jsdom',
  },
  build: {
    rollupOptions: {
      // content.js is built separately by vite.content.config.js.
      input: {
        background: resolve(import.meta.dirname, 'src/background.js'),
        manager: resolve(import.meta.dirname, 'src/svg-core/manager.js'),
        styles: resolve(import.meta.dirname, 'src/styles.css'),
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
