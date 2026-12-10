import JSZip from 'jszip';
import {
  downloadBlob,
  getSourceLabelFromUrl,
  sanitizeFilename,
  setupThemeToggle,
} from '../helpers';
import { setSvgUrl, setupCardButtons, showLoadError } from './gallery-handler';

const DEFAULT_NAME = 'collection';
const GET_SVGS_MESSAGE_TYPE = 'get_svgs';
const REQUEST_ID_PARAM = 'request';
const CARD_SIZE_STORAGE_KEY = 'card-size';
const CARD_SIZES = ['small', 'medium', 'large'];
const DEFAULT_CARD_SIZE = 'medium';
const PREVIEW_BG_STORAGE_KEY = 'preview-bg';
const LEGACY_PREVIEW_BG_STORAGE_KEY = 'preview-bg-lightness';
const PREVIEW_BG_LIGHTNESS_VALUES = ['100', '75', '50', '25', '0'];
const DEFAULT_PREVIEW_BG_LIGHTNESS = '0';
let lastSourceLabel = DEFAULT_NAME;

const getSourceLabel = (pageUrl) => {
  const rawLabel = getSourceLabelFromUrl(pageUrl, DEFAULT_NAME);
  return sanitizeFilename(rawLabel) || DEFAULT_NAME;
};

const getZipName = (label) => {
  const baseName = sanitizeFilename(label) || DEFAULT_NAME;
  return `svgs-${baseName}.zip`;
};

// Set up 'Download All' button functionality
const setupDownloadAllButton = () => {
  const downloadAllButton = document.querySelector('.btn--download-all');
  if (!downloadAllButton) return;

  downloadAllButton.addEventListener('click', () => {
    const zip = new JSZip();
    const safeLabel = sanitizeFilename(lastSourceLabel) || DEFAULT_NAME;
    document.querySelectorAll('.card').forEach((card, index) => {
      const { rawSvg, filename } = card.dataset;
      if (rawSvg) {
        zip.file(filename || `${safeLabel}-${index}.svg`, rawSvg);
      }
    });

    zip
      .generateAsync({ type: 'blob' })
      .then((content) => {
        downloadBlob(content, getZipName(lastSourceLabel));
      })
      .catch((error) => {
        console.error('Failed to generate SVG zip.', error);
      });
  });
};

// Older versions stored a slider value, where lightness = 100 - value.
const migrateLegacyPreviewBackground = () => {
  const legacyValue = Number.parseInt(
    window.localStorage.getItem(LEGACY_PREVIEW_BG_STORAGE_KEY) ?? '',
    10
  );
  window.localStorage.removeItem(LEGACY_PREVIEW_BG_STORAGE_KEY);
  if (Number.isNaN(legacyValue)) return null;

  const lightness = 100 - legacyValue;
  const nearest = PREVIEW_BG_LIGHTNESS_VALUES.reduce((best, value) =>
    Math.abs(Number(value) - lightness) < Math.abs(Number(best) - lightness) ? value : best
  );
  window.localStorage.setItem(PREVIEW_BG_STORAGE_KEY, nearest);
  return nearest;
};

const setupPreviewBackgroundControl = () => {
  const options = document.querySelectorAll('input[name="preview-bg"]');
  if (options.length === 0) return;

  // The swatch label's --swatch-lightness is the source of truth, so the card matches the chip.
  const applyPreviewBackground = (option) => {
    const lightness =
      option.closest('label')?.style.getPropertyValue('--swatch-lightness').trim() ||
      `${option.value}%`;
    document.documentElement.style.setProperty(
      '--svg-preview-bg',
      `oklch(${lightness} var(--lch-preview-tint))`
    );
  };

  const storedValue =
    window.localStorage.getItem(PREVIEW_BG_STORAGE_KEY) ?? migrateLegacyPreviewBackground();
  const initialValue = PREVIEW_BG_LIGHTNESS_VALUES.includes(storedValue)
    ? storedValue
    : DEFAULT_PREVIEW_BG_LIGHTNESS;
  options.forEach((option) => {
    option.checked = option.value === initialValue;
    option.addEventListener('change', () => {
      if (!option.checked) return;
      applyPreviewBackground(option);
      window.localStorage.setItem(PREVIEW_BG_STORAGE_KEY, option.value);
    });
  });
  const initialOption = [...options].find((option) => option.value === initialValue);
  if (initialOption) applyPreviewBackground(initialOption);
};

const setupCardSizeControl = () => {
  const gallery = document.getElementById('gallery-svg');
  const options = document.querySelectorAll('input[name="card-size"]');
  if (!gallery || options.length === 0) return;

  const applyCardSize = (size) => {
    CARD_SIZES.forEach((name) => gallery.classList.toggle(`gallery--${name}`, name === size));
  };

  const storedSize = window.localStorage.getItem(CARD_SIZE_STORAGE_KEY);
  const initialSize = CARD_SIZES.includes(storedSize) ? storedSize : DEFAULT_CARD_SIZE;
  options.forEach((option) => {
    option.checked = option.value === initialSize;
    option.addEventListener('change', () => {
      if (!option.checked) return;
      applyCardSize(option.value);
      window.localStorage.setItem(CARD_SIZE_STORAGE_KEY, option.value);
    });
  });
  applyCardSize(initialSize);
};

// Ask the background script for the SVGs collected for this tab.
const loadSvgs = async () => {
  const requestId = new URLSearchParams(window.location.search).get(REQUEST_ID_PARAM);
  if (!requestId) {
    showLoadError();
    return;
  }

  try {
    const response = await chrome.runtime.sendMessage({
      message: { type: GET_SVGS_MESSAGE_TYPE, requestId },
    });
    if (!response || !Array.isArray(response.data)) {
      console.warn('No SVG data available for this request.', response?.error);
      showLoadError();
      return;
    }

    lastSourceLabel = getSourceLabel(response.pageUrl);
    setSvgUrl(response.data, response.sender, response.pageUrl, response.failedCount);
  } catch (error) {
    console.error('Failed to load SVGs from the background script.', error);
    showLoadError();
  }
};

const initializePage = () => {
  setupThemeToggle();
  setupDownloadAllButton();
  setupCardButtons();
  setupPreviewBackgroundControl();
  setupCardSizeControl();
  loadSvgs();
};

// Run initialization when the DOM is fully loaded
document.addEventListener('DOMContentLoaded', initializePage);
