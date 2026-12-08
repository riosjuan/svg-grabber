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

const setupPreviewBackgroundControl = () => {
  const slider = document.getElementById('preview-bg');
  if (!slider) return;

  const storedValue = window.localStorage.getItem('preview-bg-lightness');
  const initialValue = storedValue || '100';
  slider.value = initialValue;

  const applyPreviewBackground = (value) => {
    const lightness = 100 - Number.parseInt(value, 10);
    if (Number.isNaN(lightness)) return;
    document.documentElement.style.setProperty('--svg-preview-bg', `oklch(${lightness}% 0% 0)`);
  };

  applyPreviewBackground(slider.value);

  slider.addEventListener('input', (event) => {
    const { value } = event.target;
    applyPreviewBackground(value);
    window.localStorage.setItem('preview-bg-lightness', value);
  });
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
  loadSvgs();
};

// Run initialization when the DOM is fully loaded
document.addEventListener('DOMContentLoaded', initializePage);
