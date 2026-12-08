import { checkmarkIcon, copyIcon, downloadIcon } from './icons';
import {
  downloadSvg,
  getSourceLabelFromUrl,
  hideTooltip,
  initTooltip,
  showTooltip,
  toSafeFilename,
} from '../helpers';

const COPY_BUTTON_FEEDBACK_DURATION = 1000;
const COPY_TOOLTIP_TEXT = 'Copy SVG';
const COPY_FEEDBACK_TEXT = 'Copied!';
const COPY_ERROR_TEXT = 'Copy failed';
const COPY_LABEL_FALLBACK_TEXT = 'Copy';
const DOWNLOAD_TOOLTIP_TEXT = 'Download SVG';

const getElements = () => ({
  svgCount: document.getElementById('svg-count'),
  senderLink: document.getElementById('sender-url'),
  senderTextSecondary: document.getElementById('sender-url-secondary'),
  svgGallery: document.getElementById('gallery-svg'),
  controls: document.querySelector('.header__controls'),
  downloadAllButton: document.querySelector('.btn--download-all'),
  previewControls: document.querySelector('.slider'),
});

const SVG_DATA_URL_PREFIX = 'data:image/svg+xml;charset=utf-8,';
const PREVIEW_ALT_TEXT = 'SVG preview';

// Rendering through <img> sandboxes page-derived SVG: no scripts, no external
// requests, and no styles or ids leaking into the gallery page.
const createSvgPreview = (svg) => {
  const image = document.createElement('img');
  image.src = `${SVG_DATA_URL_PREFIX}${encodeURIComponent(svg)}`;
  image.alt = PREVIEW_ALT_TEXT;
  image.decoding = 'async';
  image.loading = 'lazy';
  return image;
};

// Unique file names: the SVG's own name, else the site, plus a suffix on clashes.
const createFilenames = (items, sourceLabel) => {
  const usedNames = new Set();
  return items.map(({ name }, index) => {
    const baseName =
      (name && toSafeFilename(name, '')) || `${toSafeFilename(sourceLabel)}-${index}`;
    let filename = baseName;
    for (let suffix = 2; usedNames.has(filename); suffix += 1) {
      filename = `${baseName}-${suffix}`;
    }
    usedNames.add(filename);
    return `${filename}.svg`;
  });
};

const getCountText = (count, failedCount) => {
  const countText = count === 0 ? 'No SVGs found 🙃' : `${count} ${count === 1 ? 'SVG' : 'SVGs'}`;
  if (!failedCount) return countText;
  return `${countText} · ${failedCount} could not be loaded`;
};

const createSvgCard = (svg, filename, index) => {
  const element = document.createElement('div');
  element.classList.add('card');
  element.dataset.rawSvg = svg;
  element.dataset.filename = filename;

  const content = document.createElement('div');
  content.classList.add('card__content');
  content.append(createSvgPreview(svg));

  const actions = document.createElement('div');
  actions.classList.add('card__actions');

  const copyButton = document.createElement('button');
  copyButton.classList.add('btn', 'btn--icon', 'copy');
  copyButton.type = 'button';
  copyButton.setAttribute('aria-label', COPY_TOOLTIP_TEXT);
  copyButton.id = `copy-btn-${index}`;
  copyButton.innerHTML = copyIcon;

  const downloadButton = document.createElement('button');
  downloadButton.classList.add('btn', 'btn--icon', 'download');
  downloadButton.type = 'button';
  downloadButton.setAttribute('aria-label', DOWNLOAD_TOOLTIP_TEXT);
  downloadButton.id = `download-btn-${index}`;
  downloadButton.innerHTML = downloadIcon;

  copyButton.dataset.tooltip = COPY_TOOLTIP_TEXT;
  downloadButton.dataset.tooltip = DOWNLOAD_TOOLTIP_TEXT;
  initTooltip(copyButton);
  initTooltip(downloadButton);
  actions.append(downloadButton, copyButton);
  element.append(content, actions);
  return element;
};

const showCopyButtonFeedback = (button, isSuccess = true) => {
  if (!button) return;
  const hintTooltip = button.dataset.tooltipId
    ? document.getElementById(button.dataset.tooltipId)
    : null;
  const icon = button.querySelector('svg');
  const label = button.querySelector('span');
  if (!button.dataset.originalIcon && icon) {
    button.dataset.originalIcon = icon.outerHTML;
  }

  if (!button.dataset.originalText && label) {
    button.dataset.originalText = label.textContent;
  }

  if (isSuccess) {
    if (icon) icon.outerHTML = checkmarkIcon;
    button.classList.add('is-success');
  }

  if (hintTooltip) {
    hintTooltip.textContent = isSuccess ? COPY_FEEDBACK_TEXT : COPY_ERROR_TEXT;
    hintTooltip.setAttribute('role', 'status');
    hintTooltip.setAttribute('aria-live', 'polite');
    hintTooltip.dataset.locked = 'true';
    showTooltip(hintTooltip, button);
  }

  if (label) {
    label.textContent = '';
    label.hidden = true;
  }

  const existingTimeoutId = Number(button.dataset.resetTimeoutId);
  if (existingTimeoutId) clearTimeout(existingTimeoutId);

  const timeoutId = window.setTimeout(() => {
    if (button.dataset.originalIcon) {
      const currentIcon = button.querySelector('svg');
      if (currentIcon) {
        currentIcon.outerHTML = button.dataset.originalIcon;
      } else {
        button.insertAdjacentHTML('afterbegin', button.dataset.originalIcon);
      }
    }

    if (label) {
      label.textContent = button.dataset.originalText || COPY_LABEL_FALLBACK_TEXT;
      label.hidden = false;
    }

    button.classList.remove('is-success');
    if (hintTooltip) {
      hintTooltip.textContent = hintTooltip.dataset.originalText || COPY_TOOLTIP_TEXT;
      hintTooltip.setAttribute('role', 'tooltip');
      hintTooltip.removeAttribute('aria-live');
      delete hintTooltip.dataset.locked;
      hideTooltip(hintTooltip);
    }
    delete button.dataset.resetTimeoutId;
  }, COPY_BUTTON_FEEDBACK_DURATION);

  button.dataset.resetTimeoutId = String(timeoutId);
};

export const setSvgUrl = (data, sender, pageUrl, failedCount = 0) => {
  const { senderLink, senderTextSecondary, svgGallery, svgCount, controls } = getElements();
  let sourceLabel = sender;

  if (senderLink) {
    senderLink.textContent = pageUrl.replace(/\/$/, '');
    senderLink.href = pageUrl;
    // The visible text may be truncated; expose the full URL on hover.
    senderLink.title = pageUrl;
  }
  if (senderTextSecondary) {
    sourceLabel = getSourceLabelFromUrl(pageUrl, pageUrl);
    senderTextSecondary.textContent = sourceLabel;
  }
  // Accept plain strings too, from any older message format.
  const items = data
    .map((item) => (typeof item === 'string' ? { svg: item, name: '' } : item))
    .filter((item) => typeof item?.svg === 'string');
  if (svgCount) svgCount.textContent = getCountText(items.length, failedCount);

  if (svgGallery) svgGallery.innerHTML = '';

  if (items.length > 0) {
    const filenames = createFilenames(items, sourceLabel);
    items.forEach(({ svg }, index) => {
      if (svgGallery) {
        const card = createSvgCard(svg, filenames[index], index);
        svgGallery.appendChild(card);
      }
    });

    if (controls) controls.classList.remove('hidden');
  }
};

const LOAD_ERROR_TEXT = 'SVGs are no longer available. Click the extension icon on the page again.';

export const showLoadError = () => {
  const { svgCount } = getElements();
  if (svgCount) svgCount.textContent = LOAD_ERROR_TEXT;
};

const copySvg = (event) => {
  const copyButton = event.target.closest('button.copy');
  const svgCard = event.target.closest('.card');
  const rawSvg = svgCard?.dataset.rawSvg;

  if (!rawSvg) {
    console.error('SVG content not found');
    return;
  }

  // Promise.resolve keeps a missing clipboard API on the same failure path.
  Promise.resolve()
    .then(() => navigator.clipboard.writeText(rawSvg))
    .then(() => showCopyButtonFeedback(copyButton))
    .catch((err) => {
      console.error('Failed to copy SVG to the clipboard.', err);
      showCopyButtonFeedback(copyButton, false);
    });
};

const downloadCardSvg = (event) => {
  const svgCard = event.target.closest('.card');
  const rawSvg = svgCard?.dataset.rawSvg;

  if (!rawSvg) {
    console.error('SVG content not found');
    return;
  }

  downloadSvg(rawSvg, svgCard.dataset.filename);
};

export const setupCardButtons = () => {
  document.addEventListener('click', (event) => {
    if (event.target.closest('button.copy')) {
      copySvg(event);
    } else if (event.target.closest('button.download')) {
      downloadCardSvg(event);
    }
  });
};
