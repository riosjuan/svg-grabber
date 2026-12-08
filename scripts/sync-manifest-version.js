// Copies the package.json version into public/manifest.json.
// Runs from the npm "version" lifecycle, so `npm version patch` updates both.
import { readFileSync, writeFileSync } from 'node:fs';

const MANIFEST_PATH = new URL('../public/manifest.json', import.meta.url);
const PACKAGE_PATH = new URL('../package.json', import.meta.url);

const { version } = JSON.parse(readFileSync(PACKAGE_PATH, 'utf8'));
const manifestText = readFileSync(MANIFEST_PATH, 'utf8');
const VERSION_PATTERN = /("version":\s*")[^"]*(")/;

if (!VERSION_PATTERN.test(manifestText)) {
  console.error('No "version" field found in public/manifest.json.');
  process.exit(1);
}

// Replace in place to keep the manifest's formatting.
writeFileSync(MANIFEST_PATH, manifestText.replace(VERSION_PATTERN, `$1${version}$2`));
console.log(`public/manifest.json version set to ${version}`);
