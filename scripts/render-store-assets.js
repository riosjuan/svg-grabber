// Renders the Chrome Web Store images from the HTML templates in store-assets/.
// Serves store-assets/ and the built dist/ from one local server, injects a stub of the
// extension API into the gallery page, and screenshots each template with headless Chrome.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { promisify } from 'node:util';

const ROOT = new URL('..', import.meta.url).pathname;
const STORE_ASSETS_DIR = join(ROOT, 'store-assets');
const DIST_DIR = join(ROOT, 'dist');
const IMAGES_DIR = join(ROOT, 'images');
const GALLERY_PAGE = '/svg-grabber.html';
const STUB_SCRIPT_TAG = '<script src="/chrome-stub.js"></script>';
const MANAGER_SCRIPT_TAG = '<script type="module" src="manager.js"></script>';
const DEFAULT_CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const RENDER_TIME_BUDGET_MS = 5000;

const IMAGES = [
  { template: 'screenshot-01.html', output: 'svg-grabber-screenshot-01.png', size: [1280, 800] },
  { template: 'screenshot-02.html', output: 'svg-grabber-screenshot-02.png', size: [1280, 800] },
  { template: 'screenshot-03.html', output: 'svg-grabber-screenshot-03.png', size: [1280, 800] },
  { template: 'marquee.html', output: 'svg-grabber-marquee.png', size: [1400, 560] },
];

const MIME_TYPES = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
};

const run = promisify(execFile);

// store-assets/ wins over dist/, so templates and the stub sit beside the built app.
const findFile = (pathname) => {
  const safePath = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
  for (const dir of [STORE_ASSETS_DIR, DIST_DIR]) {
    const file = join(dir, safePath);
    if (file.startsWith(dir) && existsSync(file)) return file;
  }
  return null;
};

const serveFile = async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  const file = findFile(pathname);
  if (!file) {
    response.writeHead(404).end();
    return;
  }

  let body = await readFile(file);
  if (pathname === GALLERY_PAGE) {
    body = body.toString().replace(MANAGER_SCRIPT_TAG, `${STUB_SCRIPT_TAG}\n${MANAGER_SCRIPT_TAG}`);
  }
  response.writeHead(200, { 'Content-Type': MIME_TYPES[extname(file)] ?? 'text/plain' });
  response.end(body);
};

const startServer = () =>
  new Promise((resolve) => {
    const server = createServer((request, response) => {
      serveFile(request, response).catch((error) => {
        console.error(`Failed to serve ${request.url}.`, error);
        response.writeHead(500).end();
      });
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });

const renderImage = async ({ chromePath, profileDir, baseUrl, image }) => {
  const outputPath = join(IMAGES_DIR, image.output);
  await run(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    `--user-data-dir=${profileDir}`,
    `--window-size=${image.size.join(',')}`,
    `--virtual-time-budget=${RENDER_TIME_BUDGET_MS}`,
    `--screenshot=${outputPath}`,
    `${baseUrl}/${image.template}`,
  ]);
  console.log(`Rendered images/${image.output}`);
};

const main = async () => {
  const chromePath = process.env.CHROME_PATH || DEFAULT_CHROME_PATH;
  if (!existsSync(chromePath)) {
    throw new Error(`Chrome not found at ${chromePath}. Set CHROME_PATH to its executable.`);
  }
  if (!existsSync(join(DIST_DIR, GALLERY_PAGE))) {
    throw new Error('dist/ is missing. Run npm run build first.');
  }

  const server = await startServer();
  const profileDir = await mkdtemp(join(tmpdir(), 'svg-grabber-store-assets-'));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    for (const image of IMAGES) {
      await renderImage({ chromePath, profileDir, baseUrl, image });
    }
  } finally {
    server.close();
    await rm(profileDir, { recursive: true, force: true });
  }
};

main().catch((error) => {
  console.error('Failed to render store images.', error);
  process.exitCode = 1;
});
