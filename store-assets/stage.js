// Builds the browser window around the real gallery page and stages hover states.
const WINDOW_HTML = `
  <div class="tabs">
    <div class="dots">
      <span style="background: #ff5f57"></span>
      <span style="background: #febc2e"></span>
      <span style="background: #28c840"></span>
    </div>
    <div class="tab"><img src="assets/ui/globe.svg" alt="" />Lucide Icons<img class="tab-close" src="assets/ui/x.svg" alt="" /></div>
    <div class="tab tab--active">
      <img src="svg-grabber-16.png" alt="" />svg-grabber<img class="tab-close" src="assets/ui/x.svg" alt="" />
    </div>
    <img class="tab-plus" src="assets/ui/plus.svg" alt="" />
    <div class="tab-menu"><img src="assets/ui/chevron-down.svg" alt="" /></div>
  </div>
  <div class="toolbar">
    <span class="toolbar__btn"><img src="assets/ui/arrow-left.svg" alt="" /></span>
    <span class="toolbar__btn"><img src="assets/ui/arrow-right.svg" alt="" /></span>
    <span class="toolbar__btn"><img src="assets/ui/rotate-cw.svg" alt="" /></span>
    <div class="omnibox">
      <span class="omnibox__chip"><img src="assets/ui/puzzle.svg" alt="" />svg-grabber - Grab all the SVGs from any website</span>
      <span class="omnibox__url">chrome-extension://eafjmnaiohflfhelegodfedimibnjpgp/svg-grabber.html?request=d615fb1c-4e2a-4f7b-9b1e-3c8a2f6d7e90</span>
      <img class="omnibox__star" src="assets/ui/star.svg" alt="" />
    </div>
    <span class="toolbar__btn"><img src="svg-grabber-16.png" alt="" /></span>
    <span class="toolbar__btn"><img src="assets/ui/puzzle.svg" alt="" /></span>
    <span class="avatar"></span>
    <span class="toolbar__btn"><img src="assets/ui/ellipsis-vertical.svg" alt="" /></span>
  </div>
  <iframe src="svg-grabber.html?request=demo" title="svg-grabber gallery"></iframe>
`;

// Render-only rules: stand-ins for :hover, which scripts cannot trigger.
const HOVER_CSS = `
  *, *::before, *::after { transition: none !important; }
  .btn.is-staged-hover { background-color: var(--color-hover); }
  .btn--accent.is-staged-hover { background-color: var(--color-accent-hover); }
`;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const waitForGallery = async (iframe) => {
  for (let i = 0; i < 100; i += 1) {
    const doc = iframe.contentDocument;
    if (doc && doc.querySelectorAll('.card').length > 0) return doc;
    await wait(50);
  }
  throw new Error('Gallery did not render.');
};

const center = (rect) => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });

// assets/pointer.png is 38px wide with the fingertip at (14.5, 2); it is drawn at POINTER_WIDTH.
const POINTER_WIDTH = 32;
const POINTER_SCALE = POINTER_WIDTH / 38;
const POINTER_TIP = [14.5 * POINTER_SCALE, 2 * POINTER_SCALE];

// pointAt is the spot on the target, as fractions of its box, where the fingertip lands.

window.stageImage = async ({ frame, scrollY = 0, hover, near, pointAt = [0.5, 0.5] }) => {
  const win = document.querySelector('.window');
  win.innerHTML = WINDOW_HTML;
  Object.assign(win.style, {
    left: `${frame.left}px`,
    top: `${frame.top}px`,
    width: `${frame.width}px`,
    height: `${frame.height}px`,
    transform: `scale(${frame.scale})`,
  });

  const iframe = win.querySelector('iframe');
  const doc = await waitForGallery(iframe);
  iframe.contentWindow.scrollTo(0, scrollY);

  const style = doc.createElement('style');
  style.textContent = HOVER_CSS;
  doc.head.append(style);

  // Maps a rect inside the iframe to page coordinates.
  const toPage = (rect) => ({
    left: frame.left + (iframe.offsetLeft + rect.left) * frame.scale,
    top: frame.top + (iframe.offsetTop + rect.top) * frame.scale,
    width: rect.width * frame.scale,
    height: rect.height * frame.scale,
  });

  let target = null;
  if (hover === 'card-copy') {
    const cards = [...doc.querySelectorAll('.card')];
    const distance = (card) => {
      const c = center(toPage(card.getBoundingClientRect()));
      return Math.hypot(c.x - near[0], c.y - near[1]);
    };
    const card = cards.reduce((best, item) => (distance(item) < distance(best) ? item : best));
    target = card.querySelector('button.copy');
    target.classList.add('is-staged-hover');
    target.dispatchEvent(new PointerEvent('pointerenter'));
  } else if (hover === 'download-all') {
    target = doc.querySelector('.btn--download-all');
    target.classList.add('is-staged-hover');
  }

  if (target) {
    const box = toPage(target.getBoundingClientRect());
    const cursor = document.querySelector('.cursor');
    cursor.style.width = `${POINTER_WIDTH}px`;
    cursor.style.left = `${box.left + box.width * pointAt[0] - POINTER_TIP[0]}px`;
    cursor.style.top = `${box.top + box.height * pointAt[1] - POINTER_TIP[1]}px`;
    cursor.style.display = 'block';
  }

  document.body.dataset.ready = 'true';
};
